"""Live-kort over robotterne til familieskærmen.

Læser kun. Støvsugerens kort hentes via den indbyggede Roborock-integration, og
plæneklipperens position via Navimow-integrationen, så der skal ikke logges ind igen.
Slås til med linjen `familie_robotter:` i en package eller configuration.yaml.
"""

from __future__ import annotations

from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant

from .klipper import Klipper
from .stoevsuger import Stoevsuger

DOMAIN = "familie_robotter"


class StoevsugerView(HomeAssistantView):
    """Støvsugerens kort. ?v= er den udgave af grundkortet, skærmen allerede har."""

    url = f"/api/{DOMAIN}/stoevsuger"
    name = f"api:{DOMAIN}:stoevsuger"

    def __init__(self, robot: Stoevsuger) -> None:
        self._robot = robot

    async def get(self, request):
        data = await self._robot.hent()
        if data is None:
            return self.json_message("Kortet kan ikke hentes lige nu", 503)
        if request.query.get("v") == data["v"]:
            data = {k: val for k, val in data.items() if k not in ("billede", "rum")}
        return self.json(data)


class KlipperView(HomeAssistantView):
    """Plæneklipperens position og spor."""

    url = f"/api/{DOMAIN}/klipper"
    name = f"api:{DOMAIN}:klipper"

    def __init__(self, robot: Klipper) -> None:
        self._robot = robot

    async def get(self, request):
        return self.json(self._robot.data())


async def async_setup(hass: HomeAssistant, config) -> bool:
    klipper = Klipper(hass)
    await klipper.start()
    hass.http.register_view(StoevsugerView(Stoevsuger(hass)))
    hass.http.register_view(KlipperView(klipper))
    return True
