from datetime import date

import pytest

from custom_components.familie_smugmug.api import SmugMugError
from custom_components.familie_smugmug.catalog import COLUMNS, Catalog

pytestmark = pytest.mark.asyncio
DAY = date(2020, 7, 1)


@pytest.fixture
def catalog(hass, client, tmp_path):
    return Catalog(hass, client, tmp_path / "c" / "catalog.db", "jan")


def rows(catalog):
    return {r[0]: dict(zip(COLUMNS, r)) for r in catalog.read()}


async def test_everything_is_listed_once(catalog, fake):
    fake.add_image("Alb1", "Vid", DAY, IsVideo=True, FileName="IMG_1.MOV", ArchivedMD5="A" * 32, ArchivedSize=5)
    fake.add_image("Alb1", "Skjult", DAY, Hidden=True)
    fake.add_image("Alb1", "Undervejs", DAY, Processing=True)
    fake.add_image("Alb2", "PAlb3x0", DAY)  # samme billede i to album
    for key in ("Alb1", "Alb2"):
        fake.touch(key)
    await catalog.build()
    found = rows(catalog)
    assert len(found) == 230 + 29 * 5 + 2 and catalog.finished and catalog.done == catalog.total == 30
    assert found["Vid"] == {"key": "Vid", "name": "IMG_1.MOV", "size": 5, "md5": "a" * 32,
                            "taken": "2020-07-01T14:05:09", "w": 4000, "h": 2667, "video": 1}
    assert "Skjult" in found and "Undervejs" not in found and found["Skjult"]["md5"] is None


async def test_resumes_and_never_claims_to_be_done_after_an_error(catalog, fake, monkeypatch):
    real, seen = catalog._save, []

    def save(*args):
        seen.append(args[0])
        if len(seen) == 10:
            raise SmugMugError("væk")
        real(*args)

    monkeypatch.setattr(catalog, "_save", save)
    catalog.start()
    await catalog._task
    assert catalog.error == "væk" and catalog.finished is None and not catalog.running
    fake.calls.clear()
    monkeypatch.setattr(catalog, "_save", real)
    catalog.start()
    await catalog._task
    assert catalog.finished and catalog.error is None and catalog.done == 30
    assert len({c.split("!")[0] for c in fake.calls if "!images" in c}) == 21


async def test_deleted_album_disappears(catalog, fake):
    await catalog.build()
    del fake.albums["Alb5"]
    await catalog.build()
    assert "PAlb5x0" not in rows(catalog)
