"""Efterligning af SmugMug API v2 til test. Svarene har samme form som de rigtige."""

import colorsys
from datetime import date, datetime, timedelta
import io
import random
import re
import time

from aiohttp import web
from PIL import Image, ImageDraw, ImageFilter

HEADER = (
    'OAuth oauth_consumer_key="ck",oauth_token="tk",oauth_signature_method="PLAINTEXT",'
    'oauth_signature="HEMMELIG%26TOKEN",oauth_nonce="{{ (now().timestamp() * 1000000) | int }}",'
    'oauth_timestamp="{{ now().timestamp() | int }}",oauth_version="1.0"'
)
WIDTHS = {"Medium": 600, "Large": 800, "X3Large": 1600, "X4Large": 2048, "X5Large": 2560}
PLACES = ["Sommerferie", "Jul", "Fødselsdag", "Skagen", "Skiferie", "Efterår i haven", "Ærø rundt", "Påske"]


def picture(key: str, width: int, height: int) -> bytes:
    """Et tegnet landskab, så forløb, beskæring og bevægelse kan ses."""
    rnd = random.Random(key)
    w, h = max(8, width // 2), max(8, height // 2)
    hue = rnd.random()
    rgb = lambda dh, s, v: tuple(int(c * 255) for c in colorsys.hsv_to_rgb((hue + dh) % 1, s, v))
    img = Image.new("RGB", (w, h))
    draw = ImageDraw.Draw(img)
    top, low = rgb(0, 0.55, 0.45), rgb(0.12, 0.45, 0.95)
    for y in range(h):
        t = y / h
        draw.line([(0, y), (w, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(top, low)))
    sx, sy, r = int(w * rnd.uniform(0.2, 0.8)), int(h * 0.42), int(min(w, h) * 0.07)
    draw.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 244, 214))
    for layer in range(4):
        base, pts = h * (0.52 + layer * 0.12), [(0, h)]
        for i in range(13):
            pts.append((w * i / 12, base + rnd.uniform(-0.07, 0.05) * h))
        draw.polygon([*pts, (w, h)], fill=rgb(0.05 * layer, 0.5, 0.42 - layer * 0.09))
    out = io.BytesIO()
    img.filter(ImageFilter.GaussianBlur(1)).resize((width, height)).save(out, "JPEG", quality=82)
    return out.getvalue()


class Fake:
    def __init__(self, albums: int = 824, per_album: int = 6) -> None:
        self.origin = ""
        self.calls: list[str] = []
        self.nonces: set[str] = set()
        self.fail: list[int] = []  # statuskoder til de næste kald
        self.redirect: str | None = None
        self.media_login = False
        self.stale: set[str] = set()  # nøgler hvis gamle billedadresse er udløbet
        self.albums: dict[str, dict] = {}
        self.images: dict[str, list[dict]] = {}
        self.today = date.today()
        self.clock = datetime(2026, 1, 1)
        for n in range(albums):
            self.add_album(f"Alb{n}", f"{PLACES[n % len(PLACES)]} {2004 + n % 22} ({n + 1})", 230 if n == 0 else per_album, n)

    def stamp(self) -> str:
        self.clock += timedelta(seconds=1)
        return self.clock.isoformat() + "+00:00"

    def add_album(self, key: str, name: str, count: int, seed: int = 0) -> None:
        self.albums[key] = {"AlbumKey": key, "Name": name, "UrlPath": f"/Familie/{key}", "Keywords": "", "Description": ""}
        self.images[key] = []
        rnd = random.Random(seed)
        for i in range(count):
            day = date(2004 + seed % 22, 1, 1) + timedelta(days=rnd.randrange(360))
            if i == 1 and seed % 40 == 0:
                day = self.today.replace(year=2004 + seed % 22) if (self.today.month, self.today.day) != (2, 29) else day
            self.add_image(key, f"P{key}x{i}", day, portrait=i % 4 == 3)
        self.touch(key)

    def add_image(self, album: str, key: str, day: date | None, portrait: bool = False, **extra) -> None:
        w, h = (3000, 4000) if portrait else (4000, 2667)
        raw = {
            "ImageKey": key, "Serial": 0, "Title": "", "Caption": "", "Keywords": "", "FileName": f"{key}.JPG",
            "Hidden": False, "IsVideo": False, "Processing": False, "OriginalWidth": w, "OriginalHeight": h,
            "DateTimeUploaded": self.stamp(), "LastUpdated": self.stamp(),
            "Uris": {"ImageSizeDetails": {"Uri": f"/api/v2/image/{key}-0!sizedetails", "Locator": "ImageSizeDetails"}},
            **extra,
        }
        if day:
            raw["DateTimeOriginal"] = f"{day.isoformat()}T14:05:09+00:00"
        self.images[album].append(raw)

    def touch(self, key: str) -> None:
        self.albums[key].update(ImageCount=len(self.images[key]), ImagesLastUpdated=self.stamp(), LastUpdated=self.stamp())

    def raw(self, key: str) -> dict:
        return next(i for imgs in self.images.values() for i in imgs if i["ImageKey"] == key)

    def sizes(self, raw: dict, version: str) -> dict:
        w, h = raw["OriginalWidth"], raw["OriginalHeight"]
        out = {"UsableSizes": [f"ImageSize{n}" for n in WIDTHS]}
        for name, side in WIDTHS.items():
            scale = side / max(w, h)
            out[f"ImageSize{name}"] = {
                "Url": f"{self.origin}/photos/{version}/{name}/{raw['ImageKey']}.jpg", "Ext": "jpg",
                "Width": round(w * scale), "Height": round(h * scale),
            }
        return {"Uri": f"/api/v2/image/{raw['ImageKey']}-0!sizedetails", "ImageSizeDetails": out}

    @web.middleware
    async def guard(self, request, handler):
        self.calls.append(request.path_qs)
        header = request.headers.get("Authorization", "")
        if request.path.startswith("/photos/") and not self.media_login:
            # Den rigtige billedserver afviser OAuth-headere
            return web.Response(status=400) if header else await handler(request)
        nonce = re.search(r'oauth_nonce="(\d+)"', header)
        stamp = re.search(r'oauth_timestamp="(\d+)"', header)
        fresh = nonce and stamp and nonce[1] not in self.nonces and abs(time.time() - int(stamp[1])) < 300
        if "HEMMELIG%26TOKEN" not in header or not fresh:
            return web.Response(status=401)
        self.nonces.add(nonce[1])
        if self.fail:
            status = self.fail.pop(0)
            return web.Response(status=status, headers={"Retry-After": "0"} if status == 429 else {})
        return await handler(request)

    def page(self, request, locator: str, items: list[dict], expansions=None):
        start, count = int(request.query.get("start", 1)), min(100, int(request.query.get("count", 10)))
        part = items[start - 1 : start - 1 + count]
        body = {"Response": {"Locator": locator, locator: part, "Pages": {"Total": len(items), "Start": start, "Count": len(part), "RequestedCount": count}}, "Code": 200, "Message": "Ok"}
        if not part:
            del body["Response"][locator]
        if expansions:
            body["Expansions"] = expansions(part)
        return web.json_response(body)

    async def user_albums(self, request):
        return self.page(request, "Album", list(self.albums.values()))

    async def album_images(self, request):
        expand = request.query.get("_expand") == "ImageSizeDetails"
        return self.page(
            request, "AlbumImage", self.images[request.match_info["key"]],
            (lambda part: {i["Uris"]["ImageSizeDetails"]["Uri"]: self.sizes(i, "v1") for i in part}) if expand else None,
        )

    async def size_details(self, request):
        return web.json_response({"Response": self.sizes(self.raw(request.match_info["key"]), "v2")})

    async def photo(self, request):
        if self.redirect:
            raise web.HTTPFound(self.redirect)
        key, size = request.match_info["key"], request.match_info["size"]
        if request.match_info["version"] == "v1" and key in self.stale:
            return web.Response(status=403)
        raw = self.raw(key)
        scale = WIDTHS[size] / max(raw["OriginalWidth"], raw["OriginalHeight"])
        data = picture(key, round(raw["OriginalWidth"] * scale), round(raw["OriginalHeight"] * scale))
        return web.Response(body=data, content_type="image/jpeg")

    def app(self) -> web.Application:
        app = web.Application(middlewares=[self.guard])
        app.add_routes([
            web.get("/api/v2/user/{nick}!albums", self.user_albums),
            web.get("/api/v2/album/{key}!images", self.album_images),
            web.get("/api/v2/image/{key}-0!sizedetails", self.size_details),
            web.get("/photos/{version}/{size}/{key}.jpg", self.photo),
        ])
        return app
