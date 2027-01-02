"""Private SmugMug-billeder til familieskærmen.

Loginoplysninger læses fra secrets.yaml, billeder ligger i /config/.cache (ikke i www),
og alt udleveres kun gennem endpoints, der kræver Home Assistant-login.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

import probatio

from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Event, HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.storage import Store
from homeassistant.helpers.template import Template
from homeassistant.helpers.typing import ConfigType

from .api import SmugMugClient, validate_oauth_header
from .cache import ImageCache
from .catalog import Catalog
from .const import (
    CONF_CACHE_DAYS,
    CONF_CACHE_MB,
    CONF_NICKNAME,
    CONF_OAUTH_HEADER,
    CONF_SCAN_MINUTES,
    DEFAULT_SETTINGS,
    DOMAIN,
)
from .library import Library
from .sync import Synchroniser
from .views import VIEWS


def _header(value: Any) -> str:
    try:
        return validate_oauth_header(value)
    except ValueError as err:
        raise probatio.Invalid(str(err)) from None


def _whole(low: int, high: int) -> Any:
    return probatio.All(probatio.Coerce(int), probatio.Range(min=low, max=high))


CONFIG_SCHEMA = probatio.Schema(
    {
        DOMAIN: probatio.Schema(
            {
                probatio.Required(CONF_OAUTH_HEADER): _header,
                probatio.Required(CONF_NICKNAME): probatio.All(str, probatio.Match(r"^[A-Za-z0-9-]+$")),
                probatio.Optional(CONF_CACHE_MB, default=4096): _whole(100, 200000),
                probatio.Optional(CONF_CACHE_DAYS, default=60): _whole(1, 3650),
                probatio.Optional(CONF_SCAN_MINUTES, default=15): _whole(5, 1440),
            }
        )
    },
    extra=probatio.ALLOW_EXTRA,
)


class Runtime:
    """Samler delene og gemmer valg og favoritter (med i Home Assistants backup)."""

    def __init__(self, hass: HomeAssistant, conf: dict[str, Any]) -> None:
        self.hass = hass
        folder = Path(hass.config.cache_path(DOMAIN))
        self.cache_bytes = conf[CONF_CACHE_MB] * 1024 * 1024
        self.library = Library(folder / "index.db")
        # Headeren i secrets.yaml er en skabelon med nonce og tidsstempel, præcis som i rest-sensorerne
        header = Template(conf[CONF_OAUTH_HEADER], hass)
        client = SmugMugClient(
            async_get_clientsession(hass), lambda: str(header.async_render(parse_result=False))
        )
        self.cache = ImageCache(
            hass, client, self.library, folder / "images", self.cache_bytes, conf[CONF_CACHE_DAYS]
        )
        self.sync = Synchroniser(
            hass, client, self.library, self.cache, conf[CONF_NICKNAME], conf[CONF_SCAN_MINUTES] * 60
        )
        self.catalog = Catalog(hass, client, folder / "catalog.db", conf[CONF_NICKNAME])
        self._store: Store[dict[str, Any]] = Store(hass, 1, DOMAIN)
        self.settings: dict[str, Any] = dict(DEFAULT_SETTINGS)
        self.favourites: dict[str, list[str]] = {"album": [], "photo": []}

    async def async_load(self) -> None:
        saved = await self._store.async_load() or {}
        self.settings.update(saved.get("settings", {}))
        self.favourites.update(saved.get("favourites", {}))
        await self.hass.async_add_executor_job(self.library.open)
        await self.hass.async_add_executor_job(self.library.load_favourites, self.favourites)

    async def _async_save(self) -> None:
        await self._store.async_save({"settings": self.settings, "favourites": self.favourites})

    async def async_update_settings(self, changes: dict[str, Any]) -> dict[str, Any]:
        self.settings.update(changes)
        await self._async_save()
        return self.settings

    async def async_set_favourite(self, kind: str, key: str, on: bool) -> None:
        keys = [k for k in self.favourites[kind] if k != key]
        self.favourites[kind] = [*keys, key] if on else keys
        await self._async_save()
        await self.hass.async_add_executor_job(self.library.load_favourites, self.favourites)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Start integrationen fra YAML."""
    if DOMAIN not in config:
        return True
    runtime = Runtime(hass, config[DOMAIN])
    await runtime.async_load()
    hass.data[DOMAIN] = runtime
    for view in VIEWS:
        hass.http.register_view(view(runtime))

    task = None

    async def start(_: HomeAssistant) -> None:
        nonlocal task
        task = hass.async_create_background_task(runtime.sync.run(), f"{DOMAIN} sync")

    async def stop(_: Event) -> None:
        if task:
            task.cancel()
        runtime.catalog.stop()
        await hass.async_add_executor_job(runtime.library.close)

    async_at_started(hass, start)
    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, stop)
    return True
