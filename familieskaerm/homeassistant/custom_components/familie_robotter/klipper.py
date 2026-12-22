"""Plæneklipperens position og spor.

Klipperen sender hele tiden sin position på kanalen "location", men Navimow-integrationen
abonnerer ikke på den. Her lyttes der med på integrationens egen forbindelse.

Positionen er i meter på klipperens eget kort (ikke GPS). Sporet fra seneste tur og de
felter, der er kørt i tidligere, gemmes, så plænens form tegner sig efterhånden.
"""

from __future__ import annotations

from datetime import timedelta
import json
import logging
from math import dist, floor, isfinite
from time import time
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store

_LOGGER = logging.getLogger(__name__)

NAVIMOW = "navimow"
EMNE = "/downlink/vehicle/{}/realtimeDate/location"
NY_TUR = 4 * 3600  # så lang en pause i kørslen, før der begyndes på et nyt spor
MIN_SKRIDT = 0.15
MAX_SKRIDT = 3.0  # større spring er et hul i data og tegnes ikke som en streg
MAX_PUNKTER = 12000
FELT = 0.5
MAX_FELTER = 20000


class Klipper:
    def __init__(self, hass: HomeAssistant) -> None:
        self._hass = hass
        self._store: Store = Store(hass, 1, "familie_robotter.klipper")
        self._mqtt: Any = None
        self._id: str | None = None
        self.robot: list[float] | None = None
        self.dock: list[float] | None = None
        self.set: float | None = None
        self.forloeb: float | None = None
        self._flyttet = 0.0
        self.rute: list[list[list[float]]] = []
        self.felter: set[tuple[int, int]] = set()

    async def start(self) -> None:
        gemt = await self._store.async_load() or {}
        self.robot, self.dock, self.set = gemt.get("robot"), gemt.get("dock"), gemt.get("set")
        self._flyttet = gemt.get("flyttet", 0.0)
        self.rute = gemt.get("rute", [])
        self.felter = {(x, y) for x, y in gemt.get("felter", [])}
        async_track_time_interval(self._hass, self._forbind, timedelta(seconds=30))

    def _gem(self) -> dict[str, Any]:
        return {"robot": self.robot, "dock": self.dock, "set": self.set, "flyttet": self._flyttet, "rute": self.rute, "felter": sorted(self.felter)}

    @callback
    def _forbind(self, _nu=None) -> None:
        """Lyt med på Navimows forbindelse. Efter en genindlæsning er den ny."""
        for data in (self._hass.data.get(NAVIMOW) or {}).values():
            sdk = data.get("sdk") if isinstance(data, dict) else None
            mqtt = getattr(sdk, "_mqtt", None)
            if mqtt is None:
                continue
            if mqtt is not self._mqtt:
                try:
                    self._lyt(mqtt, [d.id for d in data.get("devices") or []])
                except Exception:  # noqa: BLE001 - klipperen skal virke, selv om kortet ikke gør
                    _LOGGER.warning("Kan ikke læse plæneklipperens position", exc_info=True)
            return

    def _lyt(self, mqtt, ids: list[str]) -> None:
        if not ids:
            return
        self._id = ids[0]
        emne = EMNE.format(self._id)
        abonner, besked = mqtt.subscribe_all, mqtt.on_message

        def subscribe_all(*args) -> None:
            abonner(*args)
            mqtt.client.subscribe(emne)

        async def on_message(topic: str, payload: bytes, device_id: str) -> None:
            if topic == emne:
                self.modtag(payload)
            elif besked is not None:
                await besked(topic, payload, device_id)

        # subscribe_all kaldes af integrationen igen, hver gang forbindelsen genoprettes
        mqtt.subscribe_all, mqtt.on_message = subscribe_all, on_message
        self._mqtt = mqtt
        if mqtt.is_connected:
            mqtt.client.subscribe(emne)

    @callback
    def modtag(self, payload: bytes) -> None:
        try:
            dele = json.loads(payload)
        except ValueError:
            return
        for d in dele if isinstance(dele, list) else []:
            if not isinstance(d, dict):
                continue
            try:
                if d.get("type") == 1:
                    self._flyt(float(d["postureX"]), float(d["postureY"]), float(d.get("postureTheta") or 0))
                elif d.get("type") == 2 and "currentMowProgress" in d:
                    self.forloeb = min(100.0, max(0.0, float(d["currentMowProgress"]) / 100))
            except (KeyError, TypeError, ValueError):
                continue

    def _status(self) -> str | None:
        k = (self._hass.data.get(NAVIMOW) or {}).values()
        for data in k:
            koordinator = (data.get("coordinators") or {}).get(self._id) if isinstance(data, dict) else None
            if koordinator is not None:
                return getattr(koordinator.get_device_state(), "state", None)
        return None

    def _flyt(self, x: float, y: float, vinkel: float) -> None:
        if not all(map(isfinite, (x, y, vinkel))):
            return
        nu = time()
        punkt = [round(x, 2), round(y, 2)]
        self.robot, self.set = [*punkt, round(vinkel, 3)], nu
        status = self._status()
        if status in ("docked", "charging"):
            if self.dock is None or dist(self.dock, punkt) > 0.3:
                self.dock = punkt
                self._store.async_delay_save(self._gem, 60)
            return
        sidst = self.rute[-1][-1] if self.rute else None
        if sidst is not None and dist(sidst, punkt) < MIN_SKRIDT:
            return
        if sidst is None or nu - self._flyttet > NY_TUR:
            self.rute = [[punkt]]
        elif dist(sidst, punkt) > MAX_SKRIDT:
            self.rute.append([punkt])
        else:
            self.rute[-1].append(punkt)
        self._flyttet = nu
        if sum(map(len, self.rute)) > MAX_PUNKTER:
            self.rute[0] = self.rute[0][500:]
            if not self.rute[0]:
                self.rute.pop(0)
        if status == "mowing" and len(self.felter) < MAX_FELTER:
            self.felter.add((floor(x / FELT), floor(y / FELT)))
        self._store.async_delay_save(self._gem, 60)

    def data(self) -> dict[str, Any]:
        """y vendes, så opad på klipperens kort også er opad på skærmen."""
        vend = lambda p: [p[0], -p[1]]  # noqa: E731
        return {
            "forbundet": bool(self._mqtt is not None and self._mqtt.is_connected),
            "set": self.set,
            "forloeb": self.forloeb,
            "robot": [*vend(self.robot), self.robot[2]] if self.robot else None,
            "dock": vend(self.dock) if self.dock else None,
            "rute": [[vend(p) for p in del_] for del_ in self.rute],
            "felt": FELT,
            "felter": [[x, -y - 1] for x, y in self.felter],
        }
