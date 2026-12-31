"""Endpoints til familieskærmen. Alle kræver et gyldigt Home Assistant-login."""

from __future__ import annotations

from http import HTTPStatus
from pathlib import Path
import re
from typing import Any

from aiohttp import web
import probatio

from homeassistant.components.http import HomeAssistantView
from homeassistant.util import dt as dt_util

from .api import SmugMugError
from .cache import image_type
from .catalog import COLUMNS
from .const import DOMAIN, SIZES, SOURCES
from .library import day_keys

_BASE = f"/api/{DOMAIN}"
_KEY = re.compile(r"^[A-Za-z0-9]{1,32}$")
_MAX_KEYS = 2000


def _key(value: Any) -> str:
    if not isinstance(value, str) or not _KEY.match(value):
        raise probatio.Invalid("ugyldig nøgle")
    return value


SETTINGS_SCHEMA = probatio.Schema(
    {
        probatio.Optional("interval"): probatio.All(int, probatio.Range(min=5, max=3600)),
        probatio.Optional("shuffle"): bool,
        probatio.Optional("kenburns"): bool,
        probatio.Optional("info"): bool,
        probatio.Optional("saver"): bool,
        probatio.Optional("source"): probatio.In(SOURCES),
        probatio.Optional("albums"): probatio.All([_key], probatio.Length(max=_MAX_KEYS)),
    }
)
FAVOURITE_SCHEMA = probatio.Schema(
    {
        probatio.Required("kind"): probatio.In(("album", "photo")),
        probatio.Required("id"): _key,
        probatio.Required("on"): bool,
    }
)


def _int(request: web.Request, name: str, default: int, low: int, high: int) -> int:
    try:
        return min(high, max(low, int(request.query.get(name, default))))
    except ValueError as err:
        raise web.HTTPBadRequest from err


async def _body(request: web.Request, schema: probatio.Schema) -> dict[str, Any]:
    try:
        return schema(await request.json())
    except (ValueError, probatio.Invalid) as err:
        raise web.HTTPBadRequest(text="Ugyldigt indhold") from err


class _View(HomeAssistantView):
    requires_auth = True

    def __init__(self, runtime: Any) -> None:
        self.rt = runtime


class StatusView(_View):
    url = f"{_BASE}/status"
    name = f"api:{DOMAIN}:status"

    async def get(self, request: web.Request) -> web.Response:
        sync = self.rt.sync
        counts = await self.rt.hass.async_add_executor_job(self.rt.library.counts)
        return self.json(
            {
                **counts,
                "cache_max_bytes": self.rt.cache_bytes,
                "syncing": sync.running,
                "revision": sync.revision,
                "last_sync": sync.last_sync,
                "error": sync.error,
                "settings": self.rt.settings,
            }
        )


class AlbumsView(_View):
    url = f"{_BASE}/albums"
    name = f"api:{DOMAIN}:albums"

    async def get(self, request: web.Request) -> web.Response:
        query = request.query
        offset, limit = _int(request, "offset", 0, 0, 10**7), _int(request, "limit", 24, 1, 200)
        chosen = self.rt.settings["albums"] if query.get("chosen") == "1" else None
        return self.json(
            await self.rt.hass.async_add_executor_job(
                lambda: self.rt.library.albums(
                    q=query.get("q", "")[:200], fav=query.get("fav") == "1", keys=chosen,
                    sort=query.get("sort", "new"), offset=offset, limit=limit,
                )
            )
        )


class PhotosView(_View):
    url = f"{_BASE}/photos"
    name = f"api:{DOMAIN}:photos"

    async def get(self, request: web.Request) -> web.Response:
        query = request.query
        source = query.get("source", "all")
        if source not in SOURCES:
            raise web.HTTPBadRequest
        offset, limit = _int(request, "offset", 0, 0, 10**7), _int(request, "limit", 40, 1, 200)
        spread = _int(request, "spread", 0, 0, 7)
        albums = [query["album"]] if "album" in query else self.rt.settings["albums"]
        today = dt_util.now().date()
        return self.json(
            await self.rt.hass.async_add_executor_job(
                lambda: self.rt.library.photos(
                    q=query.get("q", "")[:200], source=source, albums=albums,
                    days=day_keys(today, spread), before_year=today.year,
                    sort=query.get("sort", "new"), offset=offset, limit=limit,
                )
            )
        )


class ImageView(_View):
    url = f"{_BASE}/image/{{key}}/{{size}}"
    name = f"api:{DOMAIN}:image"

    async def get(self, request: web.Request, key: str, size: str) -> web.Response:
        if size not in SIZES or not _KEY.match(key):
            return web.Response(status=HTTPStatus.BAD_REQUEST)
        try:
            data = await self.rt.cache.get(key, size)
        except SmugMugError as err:
            return self.json_message(str(err), HTTPStatus.BAD_GATEWAY)
        if data is None:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        return web.Response(
            body=data,
            content_type=image_type(data) or "application/octet-stream",
            headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"},
        )


class FavouriteView(_View):
    url = f"{_BASE}/favourite"
    name = f"api:{DOMAIN}:favourite"

    async def post(self, request: web.Request) -> web.Response:
        data = await _body(request, FAVOURITE_SCHEMA)
        await self.rt.async_set_favourite(data["kind"], data["id"], data["on"])
        return self.json({"ok": True})


class SettingsView(_View):
    url = f"{_BASE}/settings"
    name = f"api:{DOMAIN}:settings"

    async def post(self, request: web.Request) -> web.Response:
        data = await _body(request, SETTINGS_SCHEMA)
        return self.json(await self.rt.async_update_settings(data))


class SyncView(_View):
    url = f"{_BASE}/sync"
    name = f"api:{DOMAIN}:sync"

    async def post(self, request: web.Request) -> web.Response:
        self.rt.sync.request()
        return self.json({"ok": True})


class CatalogView(_View):
    """Fortegnelsen over filer på SmugMug: POST starter hentningen, GET viser hvor langt den er."""

    url = f"{_BASE}/catalog"
    name = f"api:{DOMAIN}:catalog"

    async def get(self, request: web.Request) -> web.Response:
        return self.json(self.rt.catalog.status())

    async def post(self, request: web.Request) -> web.Response:
        self.rt.catalog.start()
        return self.json(self.rt.catalog.status())


class CatalogFilesView(_View):
    url = f"{_BASE}/catalog/files"
    name = f"api:{DOMAIN}:catalog:files"

    async def get(self, request: web.Request) -> web.Response:
        if not self.rt.catalog.finished:
            return self.json_message("Fortegnelsen er ikke færdig", HTTPStatus.CONFLICT)
        rows = await self.rt.hass.async_add_executor_job(self.rt.catalog.read)
        return self.json({"columns": COLUMNS, "files": rows})


class ComparePage(HomeAssistantView):
    """Siden, der sammenligner. Den indeholder ingen data; de hentes med brugerens eget login."""

    requires_auth = False
    url = f"{_BASE}/compare/{{name}}"
    name = f"api:{DOMAIN}:compare"
    _FILES = {"index.html": "text/html", "motor.js": "text/javascript"}

    def __init__(self, runtime: Any) -> None:
        self.rt = runtime

    async def get(self, request: web.Request, name: str) -> web.Response:
        if name not in self._FILES:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        body = await self.rt.hass.async_add_executor_job((Path(__file__).parent / "compare" / name).read_bytes)
        return web.Response(
            body=body, content_type=self._FILES[name], charset="utf-8", headers={"Cache-Control": "no-cache"}
        )


VIEWS = (
    StatusView, AlbumsView, PhotosView, ImageView, FavouriteView, SettingsView, SyncView,
    CatalogView, CatalogFilesView, ComparePage,
)
