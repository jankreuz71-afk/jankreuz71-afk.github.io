"""Støvsugerens kort, hentet direkte fra robotten.

Home Assistants eget kortbillede opdateres kun, når robotten kører på et gemt kort. Her
hentes kortet hver gang, og grundkort, rute og position sendes hver for sig, så skærmen
kan tegne dem i sine egne farver og flytte robotten glidende.

Alle punkter er i kortpixel (5 cm) med y nedad.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import io
import logging
import struct
from time import monotonic
from typing import Any

from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)

KOERER = 3  # sekunder mellem hentninger, mens robotten kører
STILLE = 60
NAVNE = 600
SKALA = 4
ENHED = 50  # mm pr. kortpixel

VAEG = (143, 163, 160, 255)
GULV = (58, 78, 74, 255)
RUM = [(63, 86, 81), (72, 84, 78), (58, 80, 90), (82, 82, 68), (80, 70, 70), (66, 92, 82), (74, 78, 92), (90, 86, 62)]


def _tegner():
    from vacuum_map_parser_base.config.color import ColorsPalette, SupportedColor as C
    from vacuum_map_parser_base.config.image_config import ImageConfig
    from vacuum_map_parser_base.config.size import Sizes
    from vacuum_map_parser_roborock.map_data_parser import RoborockMapDataParser

    farver = {
        C.MAP_OUTSIDE: (0, 0, 0, 0),
        C.MAP_INSIDE: GULV,
        C.SCAN: (44, 56, 55, 255),
        C.MAP_WALL: VAEG,
        C.MAP_WALL_V2: VAEG,
        C.GREY_WALL: VAEG,
        C.CARPETS: (92, 110, 104, 255),
        C.UNKNOWN: (0, 0, 0, 0),
    }
    rum = {str(n): (*RUM[(n - 1) % len(RUM)], 255) for n in range(1, 33)}
    return RoborockMapDataParser(ColorsPalette(farver, rum), Sizes(), [], ImageConfig(scale=SKALA), [])


def _punkt(p) -> list[float]:
    return [round(p.x / ENHED, 1), round(-p.y / ENHED, 1)]


def _rum(raa: bytes) -> list[dict[str, Any]]:
    """Omrids og midte for hvert rum. Biblioteket giver kun rummenes yderste mål."""
    i = struct.unpack_from("<H", raa, 2)[0]
    while i < len(raa):
        type_, hoved, laengde = struct.unpack_from("<HHI", raa, i)
        if type_ == 2:
            break
        i += hoved + laengde
    else:
        return []
    top, venstre, h, b = struct.unpack_from("<iiii", raa, i + hoved - 16)
    pix = raa[i + hoved : i + hoved + h * b]
    felter: dict[int, list[tuple[int, int, int]]] = {}
    for r in range(h):
        x = 0
        while x < b:
            v, x0 = pix[r * b + x], x
            while x < b and pix[r * b + x] == v:
                x += 1
            # 7 i de nederste tre bit er gulv i et rum, og resten er rummets nummer. 7 og 255 er gulv uden rum
            if v & 7 == 7 and 7 < v < 255:
                felter.setdefault(v >> 3, []).append((r, x0, x - x0))
    ud = []
    for nr, striber in sorted(felter.items()):
        antal = sum(n for _, _, n in striber)
        mx = sum(n * (x + n / 2) for _, x, n in striber) / antal
        my = sum(n * r for r, _, n in striber) / antal
        # Midten skal ligge inde i rummet, også når rummet er vinkelformet
        r, x, n = min(striber, key=lambda s: (s[0] - my) ** 2 + (s[1] + s[2] / 2 - mx) ** 2)
        sti = "".join(f"M{venstre + x} {-(top + r)}h{n}v1h{-n}z" for r, x, n in striber)
        ud.append({"id": nr, "midt": [round(venstre + x + n / 2, 1), -(top + r)], "sti": sti})
    return ud


def tegn(raa: bytes) -> dict[str, Any] | None:
    """Lav robottens rå kort om til det, skærmen skal bruge."""
    kort = _tegner().parse(raa)
    if kort.image is None or kort.image.is_empty:
        return None
    ud = io.BytesIO()
    kort.image.data.save(ud, format="PNG")
    png = ud.getvalue()
    d = kort.image.dimensions
    robot = kort.vacuum_position
    rum = _rum(raa)
    return {
        "v": hashlib.sha1(png + repr((d.left, d.top, [r["id"] for r in rum])).encode()).hexdigest()[:12],
        "billede": "data:image/png;base64," + base64.b64encode(png).decode(),
        "ramme": [d.left, -(d.top + d.height - 1), d.width, d.height],
        "rum": rum,
        "rute": [[_punkt(p) for p in del_] for del_ in (kort.path.path if kort.path else []) if del_],
        "robot": [*_punkt(robot), robot.a] if robot else None,
        "dock": _punkt(kort.charger) if kort.charger else None,
    }


class Stoevsuger:
    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._laas = asyncio.Lock()
        self._naeste = 0.0
        self._raa: bytes | None = None
        self._data: dict[str, Any] | None = None
        self._navne: dict[int, str] = {}
        self._navne_igen = 0.0

    def _api(self):
        for entry in self._hass.config_entries.async_loaded_entries("roborock"):
            for koordinator in entry.runtime_data.values():
                api = getattr(koordinator, "properties_api", None)
                if api is not None and getattr(api, "map_content", None) is not None:
                    return api
        return None

    async def _hent_navne(self, api) -> dict[int, str]:
        """Rumnavnene fra Roborock-appen."""
        if monotonic() >= self._navne_igen:
            self._navne_igen = monotonic() + NAVNE
            try:
                await api.rooms.refresh()
            except Exception as err:  # noqa: BLE001
                _LOGGER.debug("Kunne ikke hente rumnavne: %s", err)
            self._navne = {r.segment_id: r.raw_name for r in api.rooms.rooms or [] if r.raw_name}
        return self._navne

    async def hent(self) -> dict[str, Any] | None:
        """Seneste kort. Flere skærme deler samme hentning."""
        async with self._laas:
            if monotonic() < self._naeste:
                return self._data
            api = self._api()
            if api is None:
                return None
            pause = KOERER
            try:
                await api.map_content.refresh()
                raa = api.map_content.raw_api_response
                if raa and raa != self._raa:
                    data = await self._hass.async_add_executor_job(tegn, raa)
                    if data and (self._data is None or {r["id"] for r in data["rum"]} != {r["id"] for r in self._data["rum"]}):
                        self._navne_igen = 0
                    if data:
                        data["navne"] = await self._hent_navne(api)
                    self._data, self._raa = data, raa
                elif not api.status.in_cleaning:
                    pause = STILLE
            except Exception as err:  # noqa: BLE001 - kortet er pynt og må aldrig vælte noget
                _LOGGER.debug("Kunne ikke hente støvsugerens kort: %s", err)
                pause = 10
            self._naeste = monotonic() + pause
            return self._data
