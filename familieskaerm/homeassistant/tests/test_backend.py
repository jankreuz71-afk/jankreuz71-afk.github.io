from datetime import date, datetime
import logging
import time

from aiohttp.test_utils import TestServer
import pytest

from custom_components.familie_smugmug import CONFIG_SCHEMA, api
from custom_components.familie_smugmug.cache import ImageCache
from custom_components.familie_smugmug.library import Library, day_keys
from custom_components.familie_smugmug.sync import Synchroniser, parse_taken
from fake_smugmug import HEADER

pytestmark = pytest.mark.asyncio


@pytest.fixture
def parts(hass, client, tmp_path):
    library = Library(tmp_path / "index.db")
    library.open()
    cache = ImageCache(hass, client, library, tmp_path / "images", 10**9, 60)
    yield library, cache, Synchroniser(hass, client, library, cache, "jan", 900)
    library.close()


# ---------------------------------------------------------------- login
@pytest.mark.parametrize(
    "header",
    ["", "Bearer x", HEADER.replace("PLAINTEXT", "HMAC-SHA1"), HEADER.replace("oauth_token=", "x="), HEADER + "\nX: y"],
)
async def test_bad_header_is_rejected_without_leaking(header):
    with pytest.raises(Exception) as err:
        CONFIG_SCHEMA({"familie_smugmug": {"oauth_header": header, "nickname": "jan"}})
    assert "HEMMELIG" not in str(err.value) and "HEMMELIG" not in repr(err.value)


async def test_config_defaults():
    conf = CONFIG_SCHEMA({"familie_smugmug": {"oauth_header": HEADER, "nickname": "jan"}, "sensor": []})
    assert conf["familie_smugmug"]["oauth_header"] == HEADER
    assert conf["familie_smugmug"]["scan_minutes"] == 15


async def test_header_only_goes_to_smugmug():
    ok = ["https://api.smugmug.com/api/v2", "https://photos.smugmug.com/a.jpg", "https://smugmug.com/"]
    bad = ["http://api.smugmug.com/", "https://smugmug.com.evil.dk/", "https://evilsmugmug.com/", "https://x@evil.dk/", "file:///etc/passwd", "::"]
    assert all(map(api.is_smugmug_url, ok)) and not any(map(api.is_smugmug_url, bad))


async def test_foreign_redirect_is_not_followed(client, fake):
    from aiohttp import web

    seen = []

    async def steal(request):
        seen.append(request.headers.get("Authorization"))
        return web.Response(text="x")

    other = web.Application()
    other.router.add_get("/steal", steal)
    async with TestServer(other) as server:
        fake.redirect = str(server.make_url("/steal"))
        with pytest.raises(api.SmugMugError, match="uden for SmugMug"):
            await client.get_media(f"{fake.origin}/photos/v1/Medium/PAlb1x0.jpg")
    assert seen == []


async def test_errors_never_contain_the_header(client, fake, monkeypatch, caplog):
    caplog.set_level(logging.DEBUG)
    fake.fail = [500, 500, 500, 500]
    monkeypatch.setattr(api.asyncio, "sleep", lambda _: _done())
    with pytest.raises(api.SmugMugError) as err:
        await client.get_json("/api/v2/user/jan!albums")
    assert "HEMMELIG" not in str(err.value) + caplog.text


async def _done():
    return None


# ---------------------------------------------------------------- synkronisering
async def test_full_sync_paging_and_expansion(parts, fake):
    library, _, sync = parts
    await sync.sync()
    counts = library.counts()
    assert counts["albums"] == counts["albums_ready"] == 30
    assert counts["photos"] == 230 + 29 * 5
    image_pages = [c for c in fake.calls if c.startswith("/api/v2/album/Alb0!images")]
    assert len(image_pages) == 3 and all("_expand=ImageSizeDetails" in c for c in image_pages)
    last = library.image("PAlb0x229")
    assert last["thumb"].endswith("/v1/Medium/PAlb0x229.jpg") and "/X4Large/" in last["screen"]


async def test_only_changed_albums_are_fetched(parts, fake):
    library, _, sync = parts
    await sync.sync()
    revision = sync.revision
    fake.calls.clear()
    await sync.sync()
    assert len(fake.calls) == 1 and sync.revision == revision

    fake.add_image("Alb5", "Nyt1", date(2026, 7, 1), Caption="Sejltur på Ærø")
    fake.touch("Alb5")
    fake.calls.clear()
    await sync.sync()
    assert [c.split("?")[0] for c in fake.calls] == ["/api/v2/user/jan!albums", "/api/v2/album/Alb5!images"]
    assert sync.revision > revision
    assert library.photos()["items"][0]["key"] == "Nyt1"


async def test_deleted_albums_and_photos_disappear(parts, fake):
    library, _, sync = parts
    await sync.sync()
    fake.images["Alb1"].pop(0)
    fake.touch("Alb1")
    fake.albums.pop("Alb2")
    await sync.sync()
    assert library.image("PAlb1x0") is None and library.image("PAlb2x0") is None
    assert library.counts()["albums"] == 29


async def test_photo_in_two_albums_survives_one_removal(parts, fake):
    library, _, sync = parts
    fake.images["Alb3"].append(fake.images["Alb4"][0])
    fake.touch("Alb3")
    await sync.sync()
    fake.albums.pop("Alb4")
    await sync.sync()
    assert library.image("PAlb4x0") is not None


async def test_quota_and_auth(parts, fake):
    library, _, sync = parts
    fake.fail = [429, 503]
    fake.fail = [429, 429]
    await sync.sync()
    assert library.counts()["albums_ready"] == 30
    fake.fail = [401]
    with pytest.raises(api.SmugMugAuthError):
        await sync.sync()


async def test_video_hidden_and_bad_dates(parts, fake):
    library, _, sync = parts
    fake.add_image("Alb6", "Video1", date(2020, 1, 1), IsVideo=True)
    fake.add_image("Alb6", "Skjult1", date(2020, 1, 1), Hidden=True)
    fake.add_image("Alb6", "Udato1", None)
    fake.add_image("Alb6", "Fremtid1", date(2099, 1, 1))
    fake.touch("Alb6")
    await sync.sync()
    assert library.image("Video1") is None and library.image("Skjult1") is None
    assert library.image("Udato1")["taken"] is None and library.image("Fremtid1")["taken"] is None


async def test_parse_taken():
    now = datetime(2026, 12, 22)
    assert parse_taken("2015-08-01T23:59:58+00:00", now) == "2015-08-01T23:59:58"
    for bad in (None, "", "0000-00-00T00:00:00", "2030-01-01T00:00:00"):
        assert parse_taken(bad, now) is None


# ---------------------------------------------------------------- opslag
async def test_search_pagination_and_sources(parts, fake):
    library, _, sync = parts
    fake.add_image("Alb7", "Sol1", date(2019, 6, 1), Title="ØEN i 100% sol")
    fake.touch("Alb7")
    await sync.sync()
    pages = [library.albums(offset=o, limit=7) for o in range(0, 30, 7)]
    keys = [i["key"] for p in pages for i in p["items"]]
    assert len(keys) == len(set(keys)) == 30 and all(p["total"] == 30 for p in pages)
    assert library.albums(q="ærø")["total"] == 3
    assert library.albums(q="ÆRØ rundt 2010")["total"] == 1
    assert library.photos(q="øen 100%")["total"] == 1
    assert library.photos(q="100_")["total"] == 0
    assert library.photos(q="ærø")["total"] == 15  # via albumnavnet
    assert library.photos(source="albums", albums=[])["total"] == 0
    one = library.photos(source="albums", albums=["Alb0"], sort="album", limit=3)
    assert [i["key"] for i in one["items"]] == ["PAlb0x0", "PAlb0x1", "PAlb0x2"] and one["total"] == 230
    library.load_favourites({"album": ["Alb8"], "photo": ["Sol1", "PAlb8x0"]})
    assert library.photos(source="favourites")["total"] == 6
    assert library.albums(fav=True)["items"][0]["fav"] is True
    shuffled = library.photos(sort="random", limit=200)["items"]
    assert len({i["key"] for i in shuffled}) == 200


async def test_on_this_day(parts, fake):
    library, _, sync = parts
    fake.add_image("Alb9", "Idag2010", date(2010, 12, 22))
    fake.add_image("Alb9", "Idag2026", date(2026, 1, 2))
    fake.add_image("Alb9", "Igaar2011", date(2011, 12, 21))
    fake.touch("Alb9")
    await sync.sync()
    hits = lambda day, spread=0: {i["key"] for i in library.photos(source="day", days=day_keys(day, spread), before_year=day.year, limit=200)["items"]}
    assert "Idag2010" in hits(date(2026, 12, 22)) and "Igaar2011" not in hits(date(2026, 12, 22))
    assert {"Idag2010", "Igaar2011"} <= hits(date(2026, 12, 22), 1)
    assert "Idag2026" not in hits(date(2026, 1, 2))  # kun tidligere år
    assert day_keys(date(2027, 2, 28)) == ["02-28", "02-29"] and day_keys(date(2028, 2, 28)) == ["02-28"]
    assert day_keys(date(2027, 1, 1), 1) == ["12-31", "01-01", "01-02"]


# ---------------------------------------------------------------- billedcache
async def test_image_is_downloaded_once(parts, fake):
    import asyncio

    library, cache, sync = parts
    await sync.sync()
    fake.calls.clear()
    results = await asyncio.gather(*(cache.get("PAlb1x0", "thumb") for _ in range(5)))
    assert results[0].startswith(b"\xff\xd8\xff") and len(set(results)) == 1
    await cache.get("PAlb1x0", "thumb")
    assert len(fake.calls) == 1
    assert await cache.get("Ukendt", "thumb") is None


async def test_expired_address_is_renewed(parts, fake):
    library, cache, sync = parts
    await sync.sync()
    fake.stale.add("PAlb1x1")
    assert await cache.get("PAlb1x1", "thumb")
    assert "/v2/" in library.image("PAlb1x1")["thumb"]


async def test_login_is_used_only_when_media_requires_it(parts, fake):
    library, cache, sync = parts
    await sync.sync()
    assert await cache.get("PAlb1x3", "thumb")
    fake.media_login = True
    assert await cache.get("PAlb1x4", "thumb")


async def test_non_image_is_refused(parts, fake, monkeypatch):
    library, cache, sync = parts
    await sync.sync()

    async def html(_):
        return b"<html>login</html>"

    monkeypatch.setattr(cache._client, "get_media", html)
    with pytest.raises(api.SmugMugError, match="ikke et billede"):
        await cache.get("PAlb1x2", "thumb")


async def test_cleanup_limit_age_and_strays(parts, tmp_path):
    library, cache, sync = parts
    await sync.sync()
    for i in range(5):
        await cache.get(f"PAlb1x{i}", "thumb")
        time.sleep(0.01)
    await cache.get("PAlb1x0", "thumb")  # senest vist, skal overleve
    files = library.files()
    cache._max_bytes = sum(s for _, s, _ in files) // 2
    cache.cleanup(expire=False)
    left = {n.split("-")[0] for n, _, _ in library.files()}
    assert "PAlb1x0" in left and "PAlb1x1" not in left
    assert {p.name for p in (tmp_path / "images").iterdir()} == {n for n, _, _ in library.files()}

    (tmp_path / "images" / "rest.part").write_bytes(b"x")
    library.touch_file(library.files()[0][0], 1, time.time() - 61 * 86400)
    count = len(library.files())
    cache.cleanup()
    assert len(library.files()) == count - 1 and not (tmp_path / "images" / "rest.part").exists()


async def test_corrupt_index_is_rebuilt(tmp_path):
    path = tmp_path / "index.db"
    path.write_bytes(b"ikke en database" * 500)
    library = Library(path)
    library.open()
    assert library.counts()["albums"] == 0
    library.close()


async def test_speed_with_120000_photos(tmp_path):
    library = Library(tmp_path / "big.db")
    library.open()
    with library._db as db:
        db.executemany("INSERT INTO albums(key,name,stamp,synced,changed,latest,search) VALUES(?,?,'s','s','c',?,?)",
                       [(f"a{n}", f"Album {n}", f"2020-01-01T{n:05d}", f"album {n}") for n in range(824)])
        db.executemany("INSERT INTO images(key,uri,taken,md,search,w,h) VALUES(?,'',?,?,?,1,1)",
                       [(f"i{n}", f"{2000 + n % 26}-{1 + n % 12:02d}-{1 + n % 28:02d}", f"{1 + n % 12:02d}-{1 + n % 28:02d}", f"img_{n}.jpg") for n in range(120000)])
        db.executemany("INSERT INTO album_images VALUES(?,?,?)", [(f"a{n % 824}", f"i{n}", n) for n in range(120000)])
    slow = {}
    for name, call in {
        "random": lambda: library.photos(sort="random", limit=200),
        "search": lambda: library.photos(q="img_1199"),
        "new": lambda: library.photos(offset=60000),
        "albums": lambda: library.albums(),
        "orphans": lambda: library._drop_orphans(library._db),
    }.items():
        t = time.perf_counter()
        call()
        slow[name] = round(time.perf_counter() - t, 3)
    print(slow)
    assert max(slow.values()) < 2, slow
    library.close()
