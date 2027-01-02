// Kør: node --test tests/motor.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { Md5, zipEntries, readExport, indexCatalog, compare, summary, csv } from "../custom_components/familie_smugmug/compare/motor.js";

const md5 = (b) => createHash("md5").update(b).digest("hex");
function zip(files, zip64 = false) {
  const parts = [], dir = []; let at = 0;
  for (const [path, data] of files) {
    const name = Buffer.from(path), deflate = path.endsWith(".json"), body = deflate ? deflateRawSync(data) : data;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(deflate ? 8 : 0, 8); h.writeUInt16LE(name.length, 26);
    const extra = zip64 ? Buffer.alloc(28) : Buffer.alloc(0);
    if (zip64) { extra.writeUInt16LE(1, 0); extra.writeUInt16LE(24, 2); [data.length, body.length, at].forEach((v, i) => extra.writeBigUInt64LE(BigInt(v), 4 + i * 8)); }
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(deflate ? 8 : 0, 10);
    c.writeUInt32LE(zip64 ? 0xffffffff : body.length, 20); c.writeUInt32LE(zip64 ? 0xffffffff : data.length, 24);
    c.writeUInt16LE(name.length, 28); c.writeUInt16LE(extra.length, 30); c.writeUInt32LE(zip64 ? 0xffffffff : at, 42);
    parts.push(h, name, body); dir.push(c, name, extra); at += 30 + name.length + body.length;
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(22), out = [...parts, d];
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(zip64 ? 0xffff : files.length, 10); end.writeUInt32LE(zip64 ? 0xffffffff : d.length, 12); end.writeUInt32LE(zip64 ? 0xffffffff : at, 16);
  if (zip64) {
    const z = Buffer.alloc(56), l = Buffer.alloc(20);
    z.writeUInt32LE(0x06064b50, 0); z.writeBigUInt64LE(BigInt(files.length), 32); z.writeBigUInt64LE(BigInt(d.length), 40); z.writeBigUInt64LE(BigInt(at), 48);
    l.writeUInt32LE(0x07064b50, 0); l.writeBigUInt64LE(BigInt(at + d.length), 8); out.push(z, l);
  }
  return new File([...out, end], "takeout.zip");
}
const T = Date.UTC(2020, 6, 1, 12, 0, 0) / 1000; // 14.00 i Danmark
const meta = (title, t = T, id = title) => Buffer.from(JSON.stringify({ title, photoTakenTime: { timestamp: String(t) }, url: `https://photos.google.com/photo/${id}` }));
const S = ".supplemental-metadata";
const catalog = (list) => indexCatalog({ columns: ["key", "name", "size", "md5", "taken", "w", "h", "video"], files: list });
const row = (key, name, data, taken = "2020-07-01T14:00:00", video = 0) => [key, name, data?.length || 1, data ? md5(data) : null, taken, 4000, 3000, video];

test("md5 svarer til Nodes", () => {
  for (const n of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000, 70001]) {
    const b = randomBytes(n), m = new Md5();
    for (let i = 0; i < n; i += 37) m.update(new Uint8Array(b.subarray(i, i + 37)));
    assert.equal(m.hex(), md5(b), String(n));
  }
});

for (const big of [false, true]) test(`grupper, zip64=${big}`, async () => {
  const f = Object.fromEntries(["same", "live", "mov", "edit", "edited", "dup", "dup1", "vid", "near", "other", "only", "long"].map((k) => [k, randomBytes(5000)]));
  const Y = "Takeout/Google Fotos/Billeder fra 2020/", long = "x".repeat(50) + ".jpg";
  const files = [
    [`${Y}same.jpg`, f.same], [`${Y}same.jpg${S}.json`, meta("same.jpg")],
    ["Takeout/Google Fotos/Ferie/same.jpg", f.same], [`Takeout/Google Fotos/Ferie/same.jpg${S}.json`, meta("same.jpg")],
    ["Takeout/Google Fotos/Ferie/metadata.json", Buffer.from('{"title":"Ferie"}')],
    [`${Y}IMG_1.HEIC`, f.live], [`${Y}IMG_1.MP4`, f.mov], [`${Y}IMG_1.HEIC${S}.json`, meta("IMG_1.HEIC")],
    [`${Y}edit.jpg`, f.edit], [`${Y}edit-redigeret.jpg`, f.edited], [`${Y}edit.jpg${S}.json`, meta("edit.jpg")],
    [`${Y}dup.jpg`, f.dup], [`${Y}dup(1).jpg`, f.dup1], [`${Y}dup.jpg${S}.json`, meta("dup.jpg", T, "d0")], [`${Y}dup.jpg${S}(1).json`, meta("dup.jpg", T + 5000, "d1")],
    [`${Y}vid.mp4`, f.vid], [`${Y}vid.mp4${S}.json`, meta("vid.mp4")],
    [`${Y}near.jpg`, f.near], [`${Y}near.jpg.suppl.json`, meta("near.jpg", T + 60)],
    [`${Y}IMG_7.jpg`, f.other], [`${Y}IMG_7.jpg${S}.json`, meta("IMG_7.jpg", T + 1e6)],
    [`${Y}${long.slice(0, 47)}.jpg`, f.long], [`${Y}${long.slice(0, 46)}.json`, meta(long, T + 7777)],
  ];
  const items = await readExport(await zipEntries(zip(files, big)));
  const cat = catalog([
    row("a", "same.jpg", f.same), row("b", "IMG_1.HEIC", f.live), row("c", "edit.jpg", f.edit), row("d", "dup.jpg", f.dup),
    row("e", "vid.mp4", f.vid, undefined, 1), row("g", "near.JPG", randomBytes(10), "2020-07-01T14:01:01"),
    row("h", "IMG_7.jpg", randomBytes(5000), "2013-01-01T10:00:00"), // samme navn og størrelse, andet billede
  ]);
  await compare(items, cat);
  const got = Object.fromEntries(items.map((i) => [i.url.split("/").pop(), i.group]));
  assert.deepEqual(got, { "same.jpg": "sikker", "IMG_1.HEIC": "delvis", "edit.jpg": "delvis", d0: "sikker", d1: "kun", "vid.mp4": "usikker", "near.jpg": "usikker", "IMG_7.jpg": "kun", [long]: "kun" });
  assert.equal(items.find((i) => i.title === "IMG_1.HEIC").size, 10000);
  const s = summary(items);
  assert.equal(s.sikker.count, 2); assert.equal(s.sikker.bytes, 10000);
});

test("ødelagt eksport afvises, og en ulæselig fil er aldrig sikker", async () => {
  const whole = zip([["a/x.jpg", randomBytes(3000)], [`a/x.jpg${S}.json`, meta("x.jpg")]]);
  await assert.rejects(zipEntries(new File([whole.slice(0, 2000)], "halv.zip")), /ikke en hel zip/);
  const entries = await zipEntries(whole), items = await readExport(entries);
  items[0].main.size = 2999;
  await compare(items, catalog([["k", "x.jpg", 2999, "0".repeat(32), null, 1, 1, 0]]));
  assert.equal(items[0].group, "usikker");
});

test("csv er uskadelig i Excel", () => {
  assert.match(csv([{ group: "kun", title: '=HYPERLINK("x")', time: null, size: 1e6, why: "", url: null }], { kun: "K" }), /"'=HYPERLINK\(""x""\)"/);
});
