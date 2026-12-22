"""Holder det lokale indeks ajour med SmugMug."""

from __future__ import annotations

import asyncio
from datetime import datetime, timedelta
import logging
import re
import time
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .api import SmugMugAuthError, SmugMugClient, SmugMugError, pick_sizes
from .cache import ImageCache
from .library import Library

_LOGGER = logging.getLogger(__name__)
_KEY = re.compile(r"^[A-Za-z0-9]+$")


def parse_taken(value: Any, now: datetime) -> str | None:
    """Kameraets lokale tid (ÅÅÅÅ-MM-DDTTT:MM:SS). Umulige datoer giver None."""
    try:
        taken = datetime.fromisoformat(str(value)[:19])
    except ValueError:
        return None
    if taken.year < 1826 or taken > now.replace(tzinfo=None) + timedelta(days=1):
        return None
    return taken.isoformat()


def parse_album(raw: dict[str, Any]) -> dict[str, Any] | None:
    key = str(raw.get("AlbumKey") or "")
    if not _KEY.match(key):
        return None
    changed = raw.get("ImagesLastUpdated") or raw.get("LastUpdated") or ""
    return {
        "key": key,
        "name": raw.get("Name") or raw.get("Title") or "Uden navn",
        "path": raw.get("UrlPath") or "",
        "count": int(raw.get("ImageCount") or 0),
        "stamp": f"{changed}|{raw.get('LastUpdated') or ''}|{raw.get('ImageCount') or 0}",
        "changed": changed,
        "words": f"{raw.get('Keywords') or ''} {raw.get('Description') or ''}",
    }


def parse_image(raw: dict[str, Any], expansions: dict[str, Any], now: datetime) -> dict[str, Any] | None:
    """Et billede fra API'et. Videoer, skjulte og ufærdige billeder springes over."""
    key = str(raw.get("ImageKey") or "")
    if not _KEY.match(key) or raw.get("IsVideo") or raw.get("Hidden") or raw.get("Processing"):
        return None
    ref = (raw.get("Uris") or {}).get("ImageSizeDetails")
    details_uri = (ref.get("Uri") if isinstance(ref, dict) else ref) or ""
    urls = pick_sizes((expansions.get(details_uri) or {}).get("ImageSizeDetails"))
    uri = details_uri.partition("!")[0]
    if not re.fullmatch(rf"/api/v2/image/{key}(-\d+)?", uri):
        uri = f"/api/v2/image/{key}-{int(raw.get('Serial') or 0)}"
    taken = parse_taken(raw.get("DateTimeOriginal"), now)
    return {
        "key": key,
        "uri": uri,
        "taken": taken,
        "md": taken[5:10] if taken else None,
        "uploaded": raw.get("DateTimeUploaded") or raw.get("Date"),
        "updated": raw.get("LastUpdated"),
        "title": raw.get("Title") or "",
        "caption": raw.get("Caption") or "",
        "w": int(raw.get("OriginalWidth") or 0),
        "h": int(raw.get("OriginalHeight") or 0),
        "thumb": urls.get("thumb"),
        "screen": urls.get("screen"),
        "words": f"{raw.get('Keywords') or ''} {raw.get('FileName') or ''}",
    }


class Synchroniser:
    """Tjekker albumlisten jævnligt og henter kun de album, der er ændret."""

    def __init__(self, hass: HomeAssistant, client: SmugMugClient, library: Library,
                 cache: ImageCache, nickname: str, interval: int) -> None:
        self._hass = hass
        self._client = client
        self._library = library
        self._cache = cache
        self._nickname = nickname
        self._interval = interval
        self._wake = asyncio.Event()
        self._cleaned = 0.0
        self.running = False
        self.revision = 0
        self.error: str | None = None
        self.last_sync: str | None = None

    def request(self) -> None:
        """Synkronisér nu."""
        self._wake.set()

    async def run(self) -> None:
        """Baggrundsløkke, der stopper sammen med Home Assistant."""
        while True:
            self._wake.clear()
            self.running = True
            pause = self._interval
            try:
                await self.sync()
            except SmugMugAuthError as err:
                self._set_error(str(err))
                pause = max(self._interval, 3600)
            except SmugMugError as err:
                self._set_error(str(err))
            except Exception:
                _LOGGER.exception("Uventet fejl under synkronisering")
                self.error = "Uventet fejl, se Home Assistants log"
            finally:
                self.running = False
            if time.monotonic() - self._cleaned > 86400 or not self._cleaned:
                self._cleaned = time.monotonic()
                await self._hass.async_add_executor_job(self._cache.cleanup)
            try:
                await asyncio.wait_for(self._wake.wait(), pause)
            except TimeoutError:
                pass

    def _set_error(self, text: str) -> None:
        if text != self.error:
            _LOGGER.warning("Synkronisering med SmugMug fejlede: %s", text)
        self.error = text

    async def sync(self) -> None:
        """Én fuld kontrol. Første gang hentes alt, nyeste album først."""
        job = self._hass.async_add_executor_job
        albums: dict[str, dict[str, Any]] = {}
        async for items, _ in self._client.pages(f"/api/v2/user/{self._nickname}!albums", "Album"):
            for raw in items:
                if album := parse_album(raw):
                    albums[album["key"]] = album
        todo, changed = await job(self._library.save_albums, list(albums.values()))
        if changed:
            self.revision += 1
        failed = 0
        for key in todo:
            try:
                await self._sync_album(key)
            except SmugMugAuthError:
                raise
            except SmugMugError as err:
                # Albummet er ikke markeret som hentet og prøves igen næste gang
                failed += 1
                _LOGGER.debug("Album %s blev ikke hentet: %s", key, err)
                if failed >= 5:
                    raise
                continue
            self.revision += 1
        self.error = f"{failed} album kunne ikke hentes og prøves igen" if failed else None
        self.last_sync = dt_util.utcnow().isoformat()

    async def _sync_album(self, key: str) -> None:
        job = self._hass.async_add_executor_job
        stamp = await job(self._library.album_stamp, key)
        now = dt_util.now()
        images: dict[str, dict[str, Any]] = {}
        async for items, expansions in self._client.pages(
            f"/api/v2/album/{key}!images", "AlbumImage", _expand="ImageSizeDetails"
        ):
            for raw in items:
                if image := parse_image(raw, expansions, now):
                    images[image["key"]] = image
        await job(self._library.save_images, key, stamp, list(images.values()))
