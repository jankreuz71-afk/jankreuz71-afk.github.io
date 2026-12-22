"""Robotkortene. Kræver også: python-roborock==7.26.1 vacuum-map-parser-roborock==0.1.5 navimow-sdk paho-mqtt"""

import json
import struct
from types import SimpleNamespace

from custom_components.familie_robotter.klipper import EMNE, Klipper
from custom_components.familie_robotter.stoevsuger import Stoevsuger, tegn
import pytest

B, H, TOP, VENSTRE = 60, 40, 400, 380


def blok(type_, data, ekstra=b""):
    return struct.pack("<HHI", type_, 8 + len(ekstra), len(data)) + ekstra + data


def raakort(rute=((20000, 21000), (20500, 21000), (20500, 21500)), robot=(20500, 21500, 90)):
    """Et lille kort i robottens eget format: ét rum (nr. 1) med væg omkring."""
    pix = bytes(1 if x in (0, B - 1) or y in (0, H - 1) else (1 << 3) | 7 for y in range(H) for x in range(B))
    billede = blok(2, pix, struct.pack("<IIII", TOP, VENSTRE, H, B))
    spor = b"".join(struct.pack("<HH", *p) for p in rute)
    sti = struct.pack("<HHIIII", 3, 20, len(spor), len(rute), 4, 0) + spor
    hoved = b"rr" + struct.pack("<HIHHII", 20, 0, 1, 0, 0, 1)
    return hoved + billede + sti + blok(1, struct.pack("<III", 20000, 21000, 0)) + blok(8, struct.pack("<III", *robot))


def test_tegn_passer_med_bibliotekets_egne_koordinater():
    d = tegn(raakort())
    assert d["ramme"] == [VENSTRE, -(TOP + H - 1), B, H]
    assert d["robot"] == [410.0, -430.0, 90]
    assert d["dock"] == [400.0, -420.0]
    assert d["rute"] == [[[400.0, -420.0], [410.0, -420.0], [410.0, -430.0]]]
    from custom_components.familie_robotter.stoevsuger import SKALA, _tegner

    kort = _tegner().parse(raakort())
    px = kort.vacuum_position.to_img(kort.image.dimensions)
    x0, y0 = d["ramme"][:2]
    assert ((d["robot"][0] - x0) * SKALA, (d["robot"][1] - y0) * SKALA) == (px.x, px.y)


def test_grundkortets_udgave_skifter_kun_med_grundkortet():
    a, b = tegn(raakort()), tegn(raakort(robot=(21000, 21000, 0)))
    assert a["v"] == b["v"] and a["robot"] != b["robot"]


def test_rummets_omrids_og_midte():
    (rum,) = tegn(raakort())["rum"]
    assert rum["id"] == 1 and rum["sti"].count("M") == H - 2
    assert rum["sti"].startswith(f"M{VENSTRE + 1} {-(TOP + 1)}h{B - 2}v1")
    x, y = rum["midt"]
    assert abs(x - (VENSTRE + B / 2)) <= 1 and abs(y + TOP + H / 2) <= 1


class Rum:
    def __init__(self):
        self.antal, self.rooms = 0, [SimpleNamespace(segment_id=1, raw_name="Stue"), SimpleNamespace(segment_id=2, raw_name=None)]

    async def refresh(self):
        self.antal += 1


class Kort:
    def __init__(self):
        self.raw_api_response, self.antal, self.fejl = None, 0, None

    async def refresh(self):
        self.antal += 1
        if self.fejl:
            raise self.fejl
        self.raw_api_response = raakort()


@pytest.mark.asyncio
async def test_stoevsuger_deler_hentning_og_taaler_fejl(hass, monkeypatch):
    kort = Kort()
    api = SimpleNamespace(map_content=kort, status=SimpleNamespace(in_cleaning=1), rooms=Rum())
    robot = Stoevsuger(hass)
    monkeypatch.setattr(robot, "_api", lambda: api)
    foerste = await robot.hent()
    assert foerste["robot"] and await robot.hent() is foerste and kort.antal == 1
    assert foerste["navne"] == {1: "Stue"} and api.rooms.antal == 1
    robot._naeste, kort.fejl = 0, RuntimeError("væk")
    assert await robot.hent() is foerste and kort.antal == 2


class Paho:
    def __init__(self):
        self.emner, self.til = [], True

    def is_connected(self):
        return self.til

    def subscribe(self, emne):
        self.emner.append(emne)


def navimow(loop):
    """Det rigtige SDK, men uden netværk."""
    from mower_sdk.sdk import NavimowSDK

    enhed = SimpleNamespace(id="M1")
    sdk = NavimowSDK(broker="wss://x", port=443, ws_path="/m", loop=loop, records=[enhed])
    sdk._mqtt.client = Paho()
    koordinator = SimpleNamespace(status="mowing")
    koordinator.get_device_state = lambda: SimpleNamespace(state=koordinator.status)
    return sdk, koordinator, {"sdk": sdk, "devices": [enhed], "coordinators": {"M1": koordinator}}


def pose(x, y):
    return json.dumps([{"type": 1, "postureX": x, "postureY": y, "postureTheta": 0.5}, {"type": 2, "currentMowProgress": 4200}]).encode()


@pytest.mark.asyncio
async def test_klipper_lytter_med_uden_at_forstyrre_navimow(hass):
    sdk, koordinator, data = navimow(hass.loop)
    hass.data["navimow"] = {"e": data}
    k = Klipper(hass)
    k._forbind()
    k._forbind()
    emne = EMNE.format("M1")
    assert sdk._mqtt.client.emner == [emne]
    sdk._mqtt.subscribe_all("", "")
    assert sdk._mqtt.client.emner.count(emne) == 2 and len(sdk._mqtt.client.emner) == 5

    tilstande = []
    sdk.on_state(tilstande.append)
    await sdk._mqtt.on_message("/downlink/vehicle/M1/realtimeDate/state", b'{"state":"mowing","battery":80}', "M1")
    assert len(tilstande) == 1

    koordinator.status = "docked"
    await sdk._mqtt.on_message(emne, pose(0.1, 0.2), "M1")
    koordinator.status = "mowing"
    for p in [(1, 1), (1.05, 1), (2, 1), (9, 1), (9, 2)]:
        await sdk._mqtt.on_message(emne, pose(*p), "M1")
    await sdk._mqtt.on_message(emne, b"ikke json", "M1")
    d = k.data()
    assert d["dock"] == [0.1, -0.2] and d["robot"] == [9.0, -2.0, 0.5] and d["forloeb"] == 42
    assert d["rute"] == [[[1.0, -1.0], [2.0, -1.0]], [[9.0, -1.0], [9.0, -2.0]]]
    assert d["forbundet"] and len(d["felter"]) == 4

    # Integrationen genindlæses: ny forbindelse, og sporet er der stadig
    sdk2, _, data2 = navimow(hass.loop)
    hass.data["navimow"] = {"e": data2}
    k._forbind()
    assert sdk2._mqtt.client.emner == [emne] and k.data()["rute"]


@pytest.mark.asyncio
async def test_klipper_gemmer_og_starter_nyt_spor(hass, monkeypatch):
    from custom_components.familie_robotter import klipper

    nu = [1000.0]
    monkeypatch.setattr(klipper, "time", lambda: nu[0])
    k = Klipper(hass)
    k.modtag(pose(1, 1))
    k.modtag(pose(2, 1))
    await k._store.async_save(k._gem())
    ny = Klipper(hass)
    await ny.start()
    assert ny.data()["rute"] == k.data()["rute"]
    nu[0] += klipper.NY_TUR + 1
    ny.modtag(pose(5, 5))
    assert ny.data()["rute"] == [[[5.0, -5.0]]]


@pytest.mark.asyncio
async def test_uden_navimow(hass):
    k = Klipper(hass)
    k._forbind()
    d = k.data()
    assert not d["forbundet"] and d["robot"] is None and d["rute"] == []
