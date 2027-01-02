"""Fortegnelse over alle filer på SmugMug med filaftryk, også videoer og skjulte billeder.

Bruges kun til at sammenligne med Google Fotos. Den bygges først, når nogen beder om det,
og ligger i sin egen database, så fanen Fotos ikke påvirkes.
"""

from __future__ import annotations

import asyncio
import logging
from pathlib import Path
import re
import sqlite3
import threading
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .api import SmugMugClient, SmugMugError
from .sync import parse_album, parse_taken

_LOGGER = logging.getLogger(__name__)
_KEY = re.compile(r"^[A-Za-z0-9]+$")
_MD5 = re.compile(r"^[0-9a-f]{32}$")

SCHEMA = """
CREATE TABLE IF NOT EXISTS albums(key TEXT PRIMARY KEY, stamp TEXT);
CREATE TABLE IF NOT EXISTS files(
  album TEXT, key TEXT, name TEXT, size INTEGER, md5 TEXT, taken TEXT,
  w INTEGER, h INTEGER, video INTEGER, PRIMARY KEY(album, key)) WITHOUT ROWID;
"""
COLUMNS = ("key", "name", "size", "md5", "taken", "w", "h", "video")


def parse_file(raw: dict[str, Any], now: Any) -> tuple[Any, ...] | None:
    """En fil fra API'et. Kun filer, SmugMug er færdig med at behandle, tæller som gemt."""
    key = str(raw.get("ImageKey") or "")
    if not _KEY.match(key) or raw.get("Processing"):
        return None
    md5 = str(raw.get("ArchivedMD5") or "").lower()
    return (
        key,
        str(raw.get("FileName") or ""),
        int(raw.get("ArchivedSize") or raw.get("OriginalSize") or 0),
        md5 if _MD5.match(md5) else None,
        parse_taken(raw.get("DateTimeOriginal"), now),
        int(raw.get("OriginalWidth") or 0),
        int(raw.get("OriginalHeight") or 0),
        int(bool(raw.get("IsVideo"))),
    )


class Catalog:
    """Henter fortegnelsen i baggrunden. Kan afbrydes og fortsætter, hvor den slap."""

    def __init__(self, hass: HomeAssistant, client: SmugMugClient, path: Path, nickname: str) -> None:
        self._hass = hass
        self._client = client
        self._path = path
        self._nickname = nickname
        self._lock = threading.Lock()
        self._task: asyncio.Task[None] | None = None
        self.done = 0
        self.total = 0
        self.finished: str | None = None
        self.error: str | None = None

    # ------------------------------------------------------------ database (arbejdstråd)
    def _db(self) -> sqlite3.Connection:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self._path)
        db.executescript(SCHEMA)
        return db

    def _plan(self, stamps: dict[str, str]) -> list[str]:
        with self._lock:
            db = self._db()
            try:
                with db:
                    known = dict(db.execute("SELECT key, stamp FROM albums"))
                    for key in known.keys() - stamps.keys():
                        db.execute("DELETE FROM files WHERE album = ?", (key,))
                        db.execute("DELETE FROM albums WHERE key = ?", (key,))
                return [key for key, stamp in stamps.items() if known.get(key) != stamp]
            finally:
                db.close()

    def _save(self, album: str, stamp: str, files: list[tuple[Any, ...]]) -> None:
        with self._lock:
            db = self._db()
            try:
                with db:
                    db.execute("DELETE FROM files WHERE album = ?", (album,))
                    db.executemany(
                        "INSERT OR REPLACE INTO files VALUES(?,?,?,?,?,?,?,?,?)", [(album, *f) for f in files]
                    )
                    db.execute("INSERT OR REPLACE INTO albums VALUES(?, ?)", (album, stamp))
            finally:
                db.close()

    def read(self) -> list[tuple[Any, ...]]:
        """Alle filer, hver fil én gang selv om den ligger i flere album."""
        with self._lock:
            db = self._db()
            try:
                return db.execute(f"SELECT {', '.join(COLUMNS)} FROM files GROUP BY key").fetchall()
            finally:
                db.close()

    # ------------------------------------------------------------ hentning
    @property
    def running(self) -> bool:
        return self._task is not None and not self._task.done()

    def status(self) -> dict[str, Any]:
        return {
            "running": self.running, "done": self.done, "total": self.total,
            "finished": self.finished, "error": self.error,
        }

    def start(self) -> None:
        if not self.running:
            self.done = self.total = 0
            self.finished = self.error = None
            self._task = self._hass.async_create_background_task(self._run(), "familie_smugmug catalog")

    def stop(self) -> None:
        if self._task:
            self._task.cancel()

    async def _run(self) -> None:
        try:
            await self.build()
        except SmugMugError as err:
            self.error = str(err)
        except Exception:
            _LOGGER.exception("Uventet fejl i fortegnelsen")
            self.error = "Uventet fejl, se Home Assistants log"

    async def build(self) -> None:
        """Hent alle album, der er ændret siden sidst. finished sættes kun, når alt er med."""
        job = self._hass.async_add_executor_job
        stamps: dict[str, str] = {}
        async for items, _ in self._client.pages(f"/api/v2/user/{self._nickname}!albums", "Album"):
            for raw in items:
                if album := parse_album(raw):
                    stamps[album["key"]] = album["stamp"]
        todo = await job(self._plan, stamps)
        self.total = len(stamps)
        self.done = self.total - len(todo)
        for key in todo:
            files: dict[str, tuple[Any, ...]] = {}
            now = dt_util.now()
            async for items, _ in self._client.pages(f"/api/v2/album/{key}!images", "AlbumImage"):
                for raw in items:
                    if file := parse_file(raw, now):
                        files[file[0]] = file
            await job(self._save, key, stamps[key], list(files.values()))
            self.done += 1
        self.finished = dt_util.utcnow().isoformat()
