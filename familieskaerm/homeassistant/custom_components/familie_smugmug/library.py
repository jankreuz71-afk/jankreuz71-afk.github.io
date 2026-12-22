"""Lokalt indeks over album og billeder (SQLite). Alle metoder kører i en arbejdstråd."""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, timedelta
from pathlib import Path
import sqlite3
import threading
from typing import Any

SCHEMA = """
CREATE TABLE IF NOT EXISTS albums(
  key TEXT PRIMARY KEY, name TEXT, path TEXT, count INTEGER, stamp TEXT, synced TEXT,
  changed TEXT, latest TEXT, search TEXT);
CREATE TABLE IF NOT EXISTS images(
  key TEXT PRIMARY KEY, uri TEXT, taken TEXT, md TEXT, uploaded TEXT, updated TEXT,
  title TEXT, caption TEXT, w INTEGER, h INTEGER, thumb TEXT, screen TEXT, search TEXT);
CREATE TABLE IF NOT EXISTS album_images(
  album TEXT, image TEXT, pos INTEGER, PRIMARY KEY(album, image)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS ix_ai_image ON album_images(image);
CREATE INDEX IF NOT EXISTS ix_ai_pos ON album_images(album, pos);
CREATE INDEX IF NOT EXISTS ix_img_md ON images(md);
CREATE INDEX IF NOT EXISTS ix_img_taken ON images(taken);
CREATE TABLE IF NOT EXISTS favourites(kind TEXT, id TEXT, PRIMARY KEY(kind, id));
CREATE TABLE IF NOT EXISTS files(name TEXT PRIMARY KEY, size INTEGER, used REAL);
"""

_ALBUM_COLS = """a.key, a.name, a.path, a.count, a.latest, a.synced IS NOT NULL AS ready,
  (SELECT image FROM album_images WHERE album = a.key ORDER BY pos LIMIT 1) AS cover,
  EXISTS(SELECT 1 FROM favourites WHERE kind = 'album' AND id = a.key) AS fav"""
_IMAGE_COLS = """i.key, i.taken, i.title, i.caption, i.w, i.h,
  (SELECT name FROM albums JOIN album_images ON key = album WHERE image = i.key LIMIT 1) AS album,
  EXISTS(SELECT 1 FROM favourites WHERE kind = 'photo' AND id = i.key) AS fav"""


def fold(*parts: Any) -> str:
    """Søgetekst uden forskel på store og små bogstaver, også æ, ø og å."""
    return " ".join(str(p) for p in parts if p).casefold()


def day_keys(today: date, spread: int = 0) -> list[str]:
    """MM-DD for datoen plus/minus spread dage. 29. februar følger med 28. i ikke-skudår."""
    out = []
    for offset in range(-spread, spread + 1):
        day = today + timedelta(days=offset)
        out.append(day.strftime("%m-%d"))
        if out[-1] == "02-28" and (day + timedelta(days=1)).month == 3:
            out.append("02-29")
    return out


class Library:
    """Trådsikker adgang til indekset."""

    def __init__(self, path: Path) -> None:
        self._path = path
        self._lock = threading.RLock()
        self._db: sqlite3.Connection | None = None

    def open(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        try:
            self._connect()
        except sqlite3.DatabaseError:
            # Indekset kan altid bygges igen, så en ødelagt fil kasseres
            self.close()
            for suffix in ("", "-wal", "-shm"):
                Path(f"{self._path}{suffix}").unlink(missing_ok=True)
            self._connect()

    def _connect(self) -> None:
        self._db = sqlite3.connect(self._path, check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        self._db.execute("PRAGMA journal_mode=WAL")
        self._db.execute("PRAGMA synchronous=NORMAL")
        self._db.executescript(SCHEMA)

    def close(self) -> None:
        with self._lock:
            if self._db:
                self._db.close()
                self._db = None

    def _rows(self, sql: str, args: Iterable[Any] = ()) -> list[sqlite3.Row]:
        with self._lock:
            return self._db.execute(sql, tuple(args)).fetchall()

    # ------------------------------------------------------------ synkronisering
    def save_albums(self, albums: list[dict[str, Any]]) -> tuple[list[str], bool]:
        """Gem albumlisten. Returnerer (album der skal hentes, om noget blev ændret)."""
        with self._lock, self._db as db:
            before = {r["key"]: r for r in db.execute("SELECT * FROM albums")}
            changed = False
            for a in albums:
                old = before.pop(a["key"], None)
                changed |= old is None or old["name"] != a["name"] or old["stamp"] != a["stamp"]
                db.execute(
                    """INSERT INTO albums(key, name, path, count, stamp, changed, search)
                       VALUES(:key, :name, :path, :count, :stamp, :changed, :search)
                       ON CONFLICT(key) DO UPDATE SET name=:name, path=:path, count=:count,
                       stamp=:stamp, changed=:changed, search=:search""",
                    {**a, "search": fold(a["name"], a["path"], a.pop("words", ""))},
                )
            for key in before:
                db.execute("DELETE FROM album_images WHERE album = ?", (key,))
                db.execute("DELETE FROM albums WHERE key = ?", (key,))
            if before:
                self._drop_orphans(db)
            todo = db.execute(
                """SELECT key FROM albums WHERE synced IS NULL OR synced <> stamp
                   ORDER BY changed DESC"""
            )
            return [r["key"] for r in todo], changed or bool(before)

    def save_images(self, album: str, stamp: str, images: list[dict[str, Any]]) -> None:
        """Erstat et albums indhold i én transaktion."""
        with self._lock, self._db as db:
            db.execute("DELETE FROM album_images WHERE album = ?", (album,))
            for pos, i in enumerate(images):
                db.execute(
                    """INSERT INTO images(key, uri, taken, md, uploaded, updated, title, caption,
                         w, h, thumb, screen, search)
                       VALUES(:key, :uri, :taken, :md, :uploaded, :updated, :title, :caption,
                         :w, :h, :thumb, :screen, :search)
                       ON CONFLICT(key) DO UPDATE SET uri=:uri, taken=:taken, md=:md,
                         uploaded=:uploaded, updated=:updated, title=:title, caption=:caption,
                         w=:w, h=:h, thumb=:thumb, screen=:screen, search=:search""",
                    {**i, "search": fold(i["title"], i["caption"], i.pop("words", ""))},
                )
                db.execute("INSERT OR IGNORE INTO album_images VALUES(?, ?, ?)", (album, i["key"], pos))
            db.execute(
                """UPDATE albums SET synced = ?, latest = COALESCE((SELECT MAX(taken) FROM images
                     JOIN album_images ON image = images.key WHERE album = albums.key), changed)
                   WHERE key = ?""",
                (stamp, album),
            )
            self._drop_orphans(db)

    @staticmethod
    def _drop_orphans(db: sqlite3.Connection) -> None:
        db.execute("DELETE FROM images WHERE key NOT IN (SELECT image FROM album_images)")

    def album_stamp(self, key: str) -> str | None:
        rows = self._rows("SELECT stamp FROM albums WHERE key = ?", (key,))
        return rows[0]["stamp"] if rows else None

    def set_urls(self, key: str, urls: dict[str, str]) -> None:
        with self._lock, self._db as db:
            db.execute("UPDATE images SET thumb = ?, screen = ? WHERE key = ?", (urls.get("thumb"), urls.get("screen"), key))

    # ------------------------------------------------------------ opslag
    def image(self, key: str) -> dict[str, Any] | None:
        rows = self._rows("SELECT * FROM images WHERE key = ?", (key,))
        return dict(rows[0]) if rows else None

    def counts(self) -> dict[str, int]:
        row = self._rows(
            """SELECT (SELECT COUNT(*) FROM albums) AS albums,
                 (SELECT COUNT(*) FROM albums WHERE synced = stamp) AS albums_ready,
                 (SELECT COUNT(*) FROM images) AS photos,
                 (SELECT COUNT(*) FROM files) AS cache_files,
                 (SELECT COALESCE(SUM(size), 0) FROM files) AS cache_bytes"""
        )[0]
        return dict(row)

    def albums(self, *, q: str = "", fav: bool = False, keys: list[str] | None = None,
               sort: str = "new", offset: int = 0, limit: int = 24) -> dict[str, Any]:
        where, args = ["1"], []
        for term in fold(q).split():
            where.append("instr(a.search, ?) > 0")
            args.append(term)
        if fav:
            where.append("a.key IN (SELECT id FROM favourites WHERE kind = 'album')")
        if keys is not None:
            where.append(f"a.key IN ({','.join('?' * len(keys))})")
            args += keys
        cond = " AND ".join(where)
        order = {"name": "a.name COLLATE NOCASE, a.key", "old": "COALESCE(a.latest, a.changed), a.key"}.get(
            sort, "COALESCE(a.latest, a.changed) DESC, a.key"
        )
        return self._page("albums a", _ALBUM_COLS, cond, args, order, offset, limit)

    def photos(self, *, q: str = "", source: str = "all", albums: list[str] | None = None,
               days: list[str] | None = None, before_year: int | None = None,
               sort: str = "new", offset: int = 0, limit: int = 40) -> dict[str, Any]:
        """Billeder fra alle album, udvalgte album, favoritter eller bestemte datoer."""
        where, args = ["1"], []
        for term in fold(q).split():
            where.append(
                """(instr(i.search, ?) > 0 OR i.key IN (SELECT image FROM album_images
                    JOIN albums ON key = album WHERE instr(search, ?) > 0))"""
            )
            args += [term, term]
        if source == "albums":
            keys = albums or []
            where.append(f"i.key IN (SELECT image FROM album_images WHERE album IN ({','.join('?' * len(keys))}))")
            args += keys
        elif source == "favourites":
            where.append(
                """(i.key IN (SELECT id FROM favourites WHERE kind = 'photo') OR i.key IN
                    (SELECT image FROM album_images JOIN favourites ON kind = 'album' AND id = album))"""
            )
        elif source == "day":
            keys = days or []
            where.append(f"i.md IN ({','.join('?' * len(keys))}) AND i.taken < ?")
            args += [*keys, f"{before_year:04d}"]
        order_args: list[Any] = []
        if sort == "random":
            order = "random()"
        elif sort == "album" and source == "albums" and len(albums or []) == 1:
            order = "(SELECT pos FROM album_images WHERE album = ? AND image = i.key)"
            order_args = [albums[0]]
        else:
            order = "COALESCE(i.taken, i.uploaded) DESC, i.key"
        return self._page("images i", _IMAGE_COLS, " AND ".join(where), args, order, offset, limit, order_args)

    def _page(self, table: str, cols: str, cond: str, args: list[Any], order: str,
              offset: int, limit: int, order_args: Iterable[Any] = ()) -> dict[str, Any]:
        with self._lock:
            total = self._rows(f"SELECT COUNT(*) AS n FROM {table} WHERE {cond}", args)[0]["n"]
            rows = self._rows(
                f"SELECT {cols} FROM {table} WHERE {cond} ORDER BY {order} LIMIT ? OFFSET ?",
                [*args, *order_args, limit, offset],
            )
        return {"total": total, "offset": offset, "items": [{**dict(r), "fav": bool(r["fav"])} for r in rows]}

    # ------------------------------------------------------------ favoritter
    def load_favourites(self, favourites: dict[str, list[str]]) -> None:
        with self._lock, self._db as db:
            db.execute("DELETE FROM favourites")
            db.executemany(
                "INSERT OR IGNORE INTO favourites VALUES(?, ?)",
                [(kind, key) for kind, keys in favourites.items() for key in keys],
            )

    # ------------------------------------------------------------ billedcache
    def files(self) -> list[tuple[str, int, float]]:
        return [tuple(r) for r in self._rows("SELECT name, size, used FROM files ORDER BY used")]

    def touch_file(self, name: str, size: int, used: float) -> None:
        with self._lock, self._db as db:
            db.execute("INSERT OR REPLACE INTO files VALUES(?, ?, ?)", (name, size, used))

    def forget_files(self, names: Iterable[str]) -> None:
        with self._lock, self._db as db:
            db.executemany("DELETE FROM files WHERE name = ?", [(n,) for n in names])
