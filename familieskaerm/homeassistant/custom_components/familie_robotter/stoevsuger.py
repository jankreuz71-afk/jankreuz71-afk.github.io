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
from time import monotonic
from typing import Any

from homeassistant.core import HomeAssistant

_LOGGER = logging.getLogger(__name__)

KOERER = 3  # sekunder mellem hentninger, mens robotten kører
STILLE = 60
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
    return {
        "v": hashlib.sha1(png + repr((d.left, d.top)).encode()).hexdigest()[:12],
        "billede": "data:image/png;base64," + base64.b64encode(png).decode(),
        "ramme": [d.left, -(d.top + d.height - 1), d.width, d.height],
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

    def _api(self):
        for entry in self._hass.config_entries.async_loaded_entries("roborock"):
            for koordinator in entry.runtime_data.values():
                api = getattr(koordinator, "properties_api", None)
                if api is not None and getattr(api, "map_content", None) is not None:
                    return api
        return None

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
                    self._data = await self._hass.async_add_executor_job(tegn, raa)
                    self._raa = raa
                elif not api.status.in_cleaning:
                    pause = STILLE
            except Exception as err:  # noqa: BLE001 - kortet er pynt og må aldrig vælte noget
                _LOGGER.debug("Kunne ikke hente støvsugerens kort: %s", err)
                pause = 10
            self._naeste = monotonic() + pause
            return self._data
