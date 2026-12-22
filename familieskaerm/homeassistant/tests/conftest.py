"""Kør: pip install homeassistant==2026.12.3 pytest pytest-asyncio pillow && pytest"""

from pathlib import Path
import sys

import pytest_asyncio

from aiohttp import ClientSession
from aiohttp.test_utils import TestServer
from homeassistant import loader
from homeassistant.core import HomeAssistant
from homeassistant.helpers import frame
from homeassistant.helpers.template import Template

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parents[1])]

from custom_components.familie_smugmug import api, const  # noqa: E402
from fake_smugmug import HEADER, Fake  # noqa: E402


@pytest_asyncio.fixture
async def hass(tmp_path):
    hass = HomeAssistant(str(tmp_path))
    hass.config.skip_pip = True
    frame.async_setup(hass)
    loader.async_setup(hass)
    yield hass
    await hass.async_stop(force=True)


@pytest_asyncio.fixture
async def fake(monkeypatch):
    fake = Fake(albums=30, per_album=5)
    async with TestServer(fake.app()) as server:
        fake.origin = str(server.make_url("")).rstrip("/")
        monkeypatch.setattr(const, "API_ORIGIN", fake.origin)
        monkeypatch.setattr(api, "is_smugmug_url", lambda url: url.startswith(fake.origin))
        yield fake


@pytest_asyncio.fixture
async def client(hass, fake):
    async with ClientSession() as session:
        yield api.SmugMugClient(session, lambda: str(Template(HEADER, hass).async_render(parse_result=False)))
