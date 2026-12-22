"""Hele Spotify-biblioteket til familieskærmen.

Home Assistants egen Spotify-integration viser kun de første 48 af alting og har
ingen søgning. Denne integration genbruger dens login (gemmer ingen nøgler selv),
henter hele listen, søger og husker, hvornår playlister, album, kunstnere og
podcasts sidst er brugt. Den læser kun: den ændrer intet på Spotify-kontoen.
Slås til med linjen `familie_spotify:` i en package eller configuration.yaml.
"""
from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timedelta
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_STATE_CHANGED
from homeassistant.core import CoreState, HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store

try:
    import probatio as vol
except ImportError:  # ældre Home Assistant
    import voluptuous as vol

_LOGGER = logging.getLogger(__name__)
DOMAIN = "familie_spotify"
CACHE_S = 300
HISTORY_INTERVAL = timedelta(minutes=15)
HISTORY_MAX = 1000
OPENABLE = ("playlist", "album", "artist", "show")
SEARCH_TYPES = ("track", "artist", "album", "playlist", "show")


class SpotifyError(Exception):
    """Fejl, som kan vises på skærmen."""


class Library:
    """Læser biblioteket gennem Spotify-integrationens klient."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.store: Store[dict[str, float]] = Store(hass, 1, DOMAIN)
        self.used: dict[str, float] = {}
        self.cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}

    # ---- adgang
    def _entry(self):
        entries = self.hass.config_entries.async_loaded_entries("spotify")
        if not entries:
            raise SpotifyError("Spotify er ikke logget ind i Home Assistant")
        return entries[0]

    async def _get(self, path: str, **params: Any) -> dict[str, Any]:
        client = self._entry().runtime_data.coordinator.client
        text = await client._get(path, params=params or None)  # noqa: SLF001
        return json.loads(text) if text else {}

    async def _pages(self, path: str, limit: int, size: int = 50, **params: Any) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        offset = 0
        while offset < limit:
            data = await self._get(path, limit=size, offset=offset, **params)
            out += [x for x in data.get("items") or [] if x]
            if not data.get("next"):
                break
            offset += size
        return out[:limit]

    # ---- fælles form, samme felter som Home Assistants mediebrowser
    def _item(self, o: dict[str, Any] | None, thumb: str | None = None) -> dict[str, Any] | None:
        if not o or not o.get("uri") or o.get("is_local"):
            return None
        kind = o.get("type")
        images = o.get("images") or (o.get("album") or {}).get("images") or []
        # mindste billede, der stadig er skarpt på skærmen (listen er sorteret størst først)
        big = [i["url"] for i in images if (i.get("width") or 640) >= 200]
        artists = ", ".join(a["name"] for a in o.get("artists") or [] if a.get("name"))
        sub = artists or (o.get("owner") or {}).get("display_name") or o.get("publisher") or ""
        return {
            "title": o.get("name") or "",
            "subtitle": sub,
            "media_content_id": f"spotify://{self._entry().entry_id}/{o['uri']}",
            "media_content_type": f"spotify://{kind}",
            "thumbnail": (big[-1] if big else images[0]["url"] if images else None) or thumb,
            "uri": o["uri"],
        }

    def _items(self, objs, thumb: str | None = None) -> list[dict[str, Any]]:
        return [i for i in (self._item(o, thumb) for o in objs) if i]

    # ---- senest brugt
    async def load_used(self) -> None:
        self.used = await self.store.async_load() or {}

    @callback
    def mark(self, uri: str, when: float | None = None) -> bool:
        when = when or time.time()
        if self.used.get(uri, 0) >= when:
            return False
        self.used[uri] = when
        if len(self.used) > HISTORY_MAX:
            self.used = dict(sorted(self.used.items(), key=lambda x: -x[1])[:HISTORY_MAX])
        self.store.async_delay_save(lambda: self.used, 10)
        return True

    async def recent(self) -> list[dict[str, Any]]:
        """Seneste 50 afspilninger. Bruges også til at huske, hvad der sidst er brugt."""
        data = await self._get("v1/me/player/recently-played", limit=50)
        plays = [p for p in data.get("items") or [] if p and p.get("track")]
        for p in plays:
            try:
                when = datetime.fromisoformat(p["played_at"]).timestamp()
            except (KeyError, ValueError):
                continue
            track = p["track"]
            uris = [(p.get("context") or {}).get("uri"), (track.get("album") or {}).get("uri")]
            uris += [a.get("uri") for a in track.get("artists") or []]
            for uri in uris:
                if uri:
                    self.mark(uri, when)
        seen: dict[str, dict[str, Any]] = {}
        for i in self._items(p["track"] for p in plays):
            seen.setdefault(i["uri"], i)
        return list(seen.values())

    def by_use(self, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Senest brugte først; resten i Spotifys egen rækkefølge."""
        def last(i: dict[str, Any]) -> float:
            name = self.used.get(f"name:{i['title'].strip()}", 0) if ":playlist:" in i["uri"] else 0
            return max(self.used.get(i["uri"], 0), name)

        return sorted(items, key=lambda i: -last(i))

    @callback
    def played(self, event) -> None:
        """Spotifys historik mangler playlisten, når Sonos spiller. Afspillerne kender dens navn."""
        new, old = event.data.get("new_state"), event.data.get("old_state")
        if new is None or new.state != "playing":
            return
        name = new.attributes.get("media_playlist")
        if name and (old is None or old.state != "playing" or old.attributes.get("media_playlist") != name):
            self.mark(f"name:{str(name).strip()}")

    # ---- biblioteket
    async def _fetch(self, kind: str) -> list[dict[str, Any]]:
        if kind == "playlists":
            return self._items(await self._pages("v1/me/playlists", 1000))
        if kind == "liked":
            return self._items(x.get("track") or x.get("item") for x in await self._pages("v1/me/tracks", 500))
        if kind == "albums":
            return self._items(x.get("album") or x.get("item") for x in await self._pages("v1/me/albums", 500))
        if kind == "shows":
            return self._items(x.get("show") or x.get("item") for x in await self._pages("v1/me/shows", 200))
        if kind == "top":
            return self._items(await self._pages("v1/me/top/tracks", 50))
        if kind == "artists":
            objs: list[dict[str, Any]] = []
            after: dict[str, str] = {}
            for _ in range(10):
                data = (await self._get("v1/me/following", type="artist", limit=50, **after)).get("artists") or {}
                objs += data.get("items") or []
                cursor = (data.get("cursors") or {}).get("after")
                if not cursor:
                    break
                after = {"after": cursor}
            return self._items(objs)
        raise SpotifyError("Ukendt liste")

    async def library(self, kind: str) -> list[dict[str, Any]]:
        if kind == "recent":
            return await self.recent()
        hit = self.cache.get(kind)
        if not hit or time.time() - hit[0] > CACHE_S:
            hit = (time.time(), await self._fetch(kind))
            self.cache[kind] = hit
        return self.by_use(hit[1]) if kind in ("playlists", "albums", "artists", "shows") else hit[1]

    async def open(self, uri: str) -> list[dict[str, Any]]:
        parts = uri.split(":")
        if len(parts) != 3 or parts[0] != "spotify" or parts[1] not in OPENABLE or not parts[2].isalnum():
            raise SpotifyError("Ugyldigt link")
        kind, sid = parts[1], parts[2]
        if kind == "playlist":
            rows = await self._pages(f"v1/playlists/{sid}/items", 500)
            items = self._items(x.get("item") or x.get("track") for x in rows)
            if not items:
                # siden februar 2026 viser Spotify kun sangene i ens egne playlister
                raise SpotifyError("Spotify viser kun sangene i jeres egne playlister, men listen kan godt afspilles")
            return items
        if kind == "album":
            album = await self._get(f"v1/albums/{sid}")
            images = album.get("images") or []
            return self._items(await self._pages(f"v1/albums/{sid}/tracks", 200), images[-1]["url"] if images else None)
        if kind == "artist":
            # Spotify tillader kun 10 album pr. side her
            return self._items(await self._pages(f"v1/artists/{sid}/albums", 50, size=10, include_groups="album,single"))
        return self._items(await self._pages(f"v1/shows/{sid}/episodes", 100))

    async def search(self, query: str) -> dict[str, list[dict[str, Any]]]:
        # Spotify giver højst 10 af hver slags pr. opslag
        data = await self._get("v1/search", q=query, type=",".join(SEARCH_TYPES), limit=10)
        out = {t: self._items((data.get(f"{t}s") or {}).get("items") or []) for t in SEARCH_TYPES}
        if len(out["track"]) >= 10:
            more = await self._get("v1/search", q=query, type="track", limit=10, offset=10)
            out["track"] += self._items((more.get("tracks") or {}).get("items") or [])
        return out


async def _answer(connection, msg, coro) -> None:
    try:
        connection.send_result(msg["id"], await coro)
    except SpotifyError as err:
        connection.send_error(msg["id"], "spotify", str(err))
    except Exception as err:  # noqa: BLE001
        _LOGGER.warning("Spotify svarede med en fejl (%s): %s", msg["type"], err)
        name = type(err).__name__
        text = (
            "Spotify viser ikke sangene i denne liste, men den kan godt afspilles" if "Forbidden" in name or "NotFound" in name
            else "Spotify har travlt, prøv igen om lidt" if "RateLimit" in name
            else "Spotify svarede ikke"
        )
        connection.send_error(msg["id"], "spotify", text)


@websocket_api.websocket_command({vol.Required("type"): "familie_spotify/library", vol.Required("kind"): str})
@websocket_api.async_response
async def ws_library(hass, connection, msg) -> None:
    await _answer(connection, msg, hass.data[DOMAIN].library(msg["kind"]))


@websocket_api.websocket_command({vol.Required("type"): "familie_spotify/open", vol.Required("uri"): str})
@websocket_api.async_response
async def ws_open(hass, connection, msg) -> None:
    await _answer(connection, msg, hass.data[DOMAIN].open(msg["uri"]))


@websocket_api.websocket_command({vol.Required("type"): "familie_spotify/search", vol.Required("q"): str})
@websocket_api.async_response
async def ws_search(hass, connection, msg) -> None:
    await _answer(connection, msg, hass.data[DOMAIN].search(msg["q"][:200]))


@websocket_api.websocket_command({vol.Required("type"): "familie_spotify/used", vol.Required("uri"): str})
@callback
def ws_used(hass, connection, msg) -> None:
    if msg["uri"].startswith("spotify:") and len(msg["uri"]) < 100:
        hass.data[DOMAIN].mark(msg["uri"])
    connection.send_result(msg["id"])


async def async_setup(hass: HomeAssistant, config) -> bool:
    lib = hass.data[DOMAIN] = Library(hass)
    await lib.load_used()
    for cmd in (ws_library, ws_open, ws_search, ws_used):
        websocket_api.async_register_command(hass, cmd)

    @callback
    def is_player(data) -> bool:
        return data["entity_id"].startswith("media_player.")

    hass.bus.async_listen(EVENT_STATE_CHANGED, lib.played, event_filter=is_player)

    async def history(_now=None) -> None:
        try:
            await lib.recent()
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("Kunne ikke hente Spotify-historik: %s", err)

    async def start(_event=None) -> None:
        await history()
        async_track_time_interval(hass, history, HISTORY_INTERVAL)

    if hass.state is CoreState.running:
        hass.async_create_task(start())
    else:
        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, start)
    return True
