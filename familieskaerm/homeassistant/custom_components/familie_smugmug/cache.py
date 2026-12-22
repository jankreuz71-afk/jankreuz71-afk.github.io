"""Lokal billedcache uden for www, med automatisk oprydning."""

from __future__ import annotations

import asyncio
import hashlib
import logging
from pathlib import Path
import shutil
import time

from homeassistant.core import HomeAssistant

from . import const
from .api import SmugMugClient, SmugMugError, SmugMugNotFound, pick_sizes
from .library import Library

_LOGGER = logging.getLogger(__name__)


def image_type(data: bytes) -> str | None:
    """Genkend billedformatet på de første bytes, så andet indhold aldrig sendes videre."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


class ImageCache:
    """Henter hvert billede højst én gang og holder cachen under grænsen."""

    def __init__(self, hass: HomeAssistant, client: SmugMugClient, library: Library,
                 folder: Path, max_bytes: int, max_days: int) -> None:
        self._hass = hass
        self._client = client
        self._library = library
        self._folder = folder
        self._max_bytes = max_bytes
        self._max_age = max_days * 86400
        self._slots = asyncio.Semaphore(6)
        self._busy: dict[str, asyncio.Task[bytes]] = {}

    async def get(self, key: str, size: str) -> bytes | None:
        """Billedets bytes, fra disken eller SmugMug. None hvis det ikke er i indekset."""
        image = await self._hass.async_add_executor_job(self._library.image, key)
        if image is None:
            return None
        version = hashlib.sha256(f"{image['updated']}".encode()).hexdigest()[:8]
        name = f"{key}-{size}-{version}"
        if (data := await self._hass.async_add_executor_job(self._read, name)) is not None:
            return data
        if (task := self._busy.get(name)) is None:
            # Egen opgave: afbryder én skærm, får de andre stadig billedet
            task = self._hass.async_create_background_task(
                self._download(image, size, name), f"{const.DOMAIN} {name}"
            )
            self._busy[name] = task
            task.add_done_callback(lambda _: self._busy.pop(name, None))
        return await asyncio.shield(task)

    async def _download(self, image: dict, size: str, name: str) -> bytes:
        async with self._slots:
            data = None
            if url := image[size]:
                try:
                    data = await self._client.get_media(url)
                except SmugMugNotFound:
                    _LOGGER.debug("Adressen til %s er udløbet, henter en ny", image["key"])
            if data is None:
                reply = await self._client.get_json(f"{image['uri']}!sizedetails")
                urls = pick_sizes(reply["Response"].get("ImageSizeDetails"))
                if not urls:
                    raise SmugMugError("SmugMug har ingen visning af billedet")
                await self._hass.async_add_executor_job(self._library.set_urls, image["key"], urls)
                data = await self._client.get_media(urls[size])
        if image_type(data) is None:
            raise SmugMugError("SmugMug sendte ikke et billede")
        await self._hass.async_add_executor_job(self._write, name, data)
        return data

    def _read(self, name: str) -> bytes | None:
        try:
            data = (self._folder / name).read_bytes()
        except OSError:
            return None
        self._library.touch_file(name, len(data), time.time())
        return data

    def _write(self, name: str, data: bytes) -> None:
        try:
            self._folder.mkdir(parents=True, exist_ok=True)
            if shutil.disk_usage(self._folder).free < const.MIN_FREE_DISK + len(data):
                _LOGGER.warning("Under 1 GB ledig plads: billeder gemmes ikke lokalt")
                return
            temp = self._folder / f"{name}.part"
            temp.write_bytes(data)
            temp.replace(self._folder / name)
        except OSError as err:
            _LOGGER.warning("Kunne ikke gemme billede i cachen: %s", err)
            return
        self._library.touch_file(name, len(data), time.time())
        self.cleanup(expire=False)

    def cleanup(self, *, expire: bool = True) -> None:
        """Slet de billeder der er vist for længst siden, når grænsen er nået."""
        files = self._library.files()
        total = sum(size for _, size, _ in files)
        drop: list[str] = []
        if expire:
            on_disk = {p.name for p in self._folder.glob("*")} if self._folder.is_dir() else set()
            known = {name for name, _, _ in files}
            for stray in on_disk - known:
                (self._folder / stray).unlink(missing_ok=True)
            oldest = time.time() - self._max_age
            for name, size, used in files:
                if name not in on_disk or used < oldest or self._library.image(name.split("-")[0]) is None:
                    drop.append(name)
                    total -= size
        if total > self._max_bytes:
            gone = set(drop)
            for name, size, _ in files:
                if total <= self._max_bytes * 0.9:
                    break
                if name not in gone:
                    drop.append(name)
                    total -= size
        for name in drop:
            (self._folder / name).unlink(missing_ok=True)
        if drop:
            self._library.forget_files(drop)
