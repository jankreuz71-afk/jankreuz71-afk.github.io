// Sammenligner en Google Takeout-eksport med fortegnelsen over SmugMug. Læser kun; intet sendes ud af huset.

/* ---------------------------------------------------------------- zip (også over 4 GB) */
const dec = new TextDecoder();
const bytes = async (file, from, to) => new DataView(await file.slice(from, to).arrayBuffer());
const big = (v, at) => Number(v.getBigUint64(at, true));

export async function zipEntries(file) {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await bytes(file, tailStart, file.size);
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error(`${file.name} er ikke en hel zip-fil`);
  let count = tail.getUint16(e + 10, true), size = tail.getUint32(e + 12, true), start = tail.getUint32(e + 16, true);
  if (count === 0xffff || size === 0xffffffff || start === 0xffffffff) {
    const loc = await bytes(file, tailStart + e - 20, tailStart + e);
    if (loc.getUint32(0, true) !== 0x07064b50) throw new Error(`${file.name} er beskadiget`);
    const at = big(loc, 8), z = await bytes(file, at, at + 56);
    count = big(z, 32); size = big(z, 40); start = big(z, 48);
  }
  const dir = await bytes(file, start, start + size), out = [];
  for (let p = 0, n = 0; n < count; n++) {
    if (p + 46 > dir.byteLength || dir.getUint32(p, true) !== 0x02014b50) throw new Error(`${file.name} er beskadiget`);
    const nameLen = dir.getUint16(p + 28, true), extraLen = dir.getUint16(p + 30, true), noteLen = dir.getUint16(p + 32, true);
    let csize = dir.getUint32(p + 20, true), usize = dir.getUint32(p + 24, true), offset = dir.getUint32(p + 42, true);
    const path = dec.decode(new Uint8Array(dir.buffer, p + 46, nameLen));
    for (let x = p + 46 + nameLen, end = x + extraLen; x + 4 <= end; x += 4 + dir.getUint16(x + 2, true)) {
      if (dir.getUint16(x, true) !== 1) continue;
      let q = x + 4;
      if (usize === 0xffffffff) { usize = big(dir, q); q += 8; }
      if (csize === 0xffffffff) { csize = big(dir, q); q += 8; }
      if (offset === 0xffffffff) offset = big(dir, q);
    }
    if (!path.endsWith("/")) out.push({ path, size: usize, zip: file, csize, offset, method: dir.getUint16(p + 10, true) });
    p += 46 + nameLen + extraLen + noteLen;
  }
  return out;
}

export const folderEntries = (files) => files.map((f) => ({ path: f.webkitRelativePath || f.name, size: f.size, plain: f }));

async function open(entry) {
  if (entry.plain) return entry.plain.stream();
  const head = await bytes(entry.zip, entry.offset, entry.offset + 30);
  if (head.getUint32(0, true) !== 0x04034b50) throw new Error("beskadiget zip-fil");
  const at = entry.offset + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const raw = entry.zip.slice(at, at + entry.csize).stream();
  if (entry.method === 0) return raw;
  if (entry.method === 8) return raw.pipeThrough(new DecompressionStream("deflate-raw"));
  throw new Error("ukendt pakning i zip-filen");
}
export const readBlob = async (entry) => new Response(await open(entry)).blob();

/* ---------------------------------------------------------------- MD5 */
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0);
const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
export class Md5 {
  constructor() { this.s = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476]; this.rest = new Uint8Array(64); this.fill = 0; this.len = 0; this.w = new Int32Array(16); }
  block(b, o) {
    const w = this.w;
    for (let i = 0; i < 16; i++, o += 4) w[i] = b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24);
    let [a, c, d, e] = this.s;
    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) { f = (c & d) | (~c & e); g = i; }
      else if (i < 32) { f = (e & c) | (~e & d); g = (5 * i + 1) & 15; }
      else if (i < 48) { f = c ^ d ^ e; g = (3 * i + 5) & 15; }
      else { f = d ^ (c | ~e); g = (7 * i) & 15; }
      f = (f + a + K[i] + w[g]) | 0;
      const r = S[((i >> 4) << 2) | (i & 3)];
      a = e; e = d; d = c; c = (c + ((f << r) | (f >>> (32 - r)))) | 0;
    }
    const s = this.s;
    s[0] = (s[0] + a) | 0; s[1] = (s[1] + c) | 0; s[2] = (s[2] + d) | 0; s[3] = (s[3] + e) | 0;
  }
  update(b) {
    this.len += b.length;
    let p = 0;
    if (this.fill) {
      p = Math.min(64 - this.fill, b.length);
      this.rest.set(b.subarray(0, p), this.fill);
      if ((this.fill += p) < 64) return this;
      this.block(this.rest, 0); this.fill = 0;
    }
    for (; p + 64 <= b.length; p += 64) this.block(b, p);
    this.rest.set(b.subarray(p)); this.fill = b.length - p;
    return this;
  }
  hex() {
    const len = this.len, pad = new Uint8Array(((this.fill < 56 ? 56 : 120) - this.fill) + 8);
    pad[0] = 0x80;
    const v = new DataView(pad.buffer);
    v.setUint32(pad.length - 8, (len % 2 ** 29) * 8, true); v.setUint32(pad.length - 4, Math.floor(len / 2 ** 29), true);
    this.update(pad);
    return this.s.map((n) => [0, 8, 16, 24].map((k) => ((n >>> k) & 255).toString(16).padStart(2, "0")).join("")).join("");
  }
}
export async function md5Of(entry) {
  const md5 = new Md5(), reader = (await open(entry)).getReader();
  for (let part; !(part = await reader.read()).done;) md5.update(part.value);
  if (md5.len !== entry.size) throw new Error("filen er ikke hel");
  return md5.hex();
}

/* ---------------------------------------------------------------- Takeout: filer + json → billeder */
const VIDEO = /\.(mp4|mov|m4v|avi|3gp|mpg|mpeg|mts|m2ts|wmv|mkv|webm)$/i;
const MEDIA = /\.(jpe?g|png|gif|webp|heic|heif|tiff?|bmp|avif|dng|cr2|cr3|nef|arw|raf|orf|rw2|mp|mp4|mov|m4v|avi|3gp|mpg|mpeg|mts|m2ts|wmv|mkv|webm)$/i;
const EDITED = /-(edited|redigeret)$/i;
const split = (name) => { const m = /^(.*?)(\((\d+)\))?(\.[^.]*)$/.exec(name) || [0, name, "", "", ""]; return { stem: m[1], n: m[3] || "", ext: m[4] }; };
const stemOf = (name) => split(name).stem.replace(EDITED, "").toLowerCase();

async function pool(list, width, work) {
  let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < list.length) { const i = next++; await work(list[i], i); } }));
}

/** Google forkorter lange json-navne og flytter "(1)" rundt, så navnene kan ikke sammenlignes direkte. */
function findSidecar(name, sidecars) {
  const { stem, n, ext } = split(name), full = `${stem}${ext}.supplemental-metadata`;
  let best = null;
  for (const s of sidecars.get(n) || []) {
    const whole = s.base === full || s.base === stem + ext;
    if (!whole && !(full.startsWith(s.base) && s.base.length >= Math.min(40, stem.length + ext.length))) continue;
    if (!best || s.base.length > best.base.length) best = s;
  }
  return best;
}

export async function readExport(entries, progress = () => {}) {
  const dirs = new Map();
  for (const e of entries) {
    const cut = e.path.lastIndexOf("/"), dir = e.path.slice(0, cut + 1), name = e.path.slice(cut + 1);
    if (name.startsWith("._")) continue;
    if (!dirs.has(dir)) dirs.set(dir, { media: [], json: [] });
    if (/\.json$/i.test(name)) dirs.get(dir).json.push({ e, name });
    else if (MEDIA.test(name)) dirs.get(dir).media.push({ e, name });
  }
  const json = [...dirs.values()].flatMap((d) => d.json);
  let read = 0;
  await pool(json, 16, async (j) => {
    try { j.data = JSON.parse(await (await readBlob(j.e)).text()); } catch { j.data = null; }
    if (++read % 200 === 0) progress(read, json.length);
  });
  const found = new Map();
  for (const [dir, { media, json }] of dirs) {
    const sidecars = new Map();
    for (const j of json) {
      if (!j.data?.photoTakenTime) continue; // albummets egen metadata.json
      const m = /^(.*?)(?:\((\d+)\))?$/.exec(j.name.slice(0, -5));
      if (!sidecars.has(m[2] || "")) sidecars.set(m[2] || "", []);
      sidecars.get(m[2] || "").push({ base: m[1], j });
    }
    const items = new Map(), loose = [];
    const byStem = new Map();
    const add = (m, s) => {
      const item = { dir, name: m.name, main: m.e, extra: [], meta: s?.j.data, video: VIDEO.test(m.name) };
      const { stem, n } = split(m.name);
      const key = `${stem}|${n}`.toLowerCase();
      if (!byStem.has(key) || byStem.get(key).video) byStem.set(key, item);
      return item;
    };
    for (const m of media) {
      const edited = EDITED.test(split(m.name).stem), s = edited ? null : findSidecar(m.name, sidecars);
      if (s && !items.has(s)) items.set(s, add(m, s)); else loose.push(m);
    }
    for (const m of loose) {
      const { stem, n } = split(m.name), edited = EDITED.test(stem);
      const parent = byStem.get(`${stem.replace(EDITED, "")}|${n}`.toLowerCase());
      if (parent && (edited || /\.(mp4|mov|mp)$/i.test(m.name))) parent.extra.push({ e: m.e, kind: edited ? "redigeret udgave" : "Live-bevægelse" });
      else items.set(m, add(m, null));
    }
    for (const item of items.values()) {
      const t = Number(item.meta?.photoTakenTime?.timestamp);
      item.time = Number.isFinite(t) && item.meta ? t : null;
      item.url = /^https:\/\/photos\.google\.com\//.test(item.meta?.url || "") ? item.meta.url : null;
      item.title = item.meta?.title || item.name;
      item.size = item.main.size + item.extra.reduce((a, x) => a + x.e.size, 0);
      // Samme billede eksporteres både under året og i hvert album
      const id = item.url || `${item.title}|${item.time}|${item.main.size}`, old = found.get(id);
      if (!old || item.extra.length > old.extra.length) found.set(id, item);
    }
  }
  return [...found.values()];
}

/* ---------------------------------------------------------------- sammenligning */
export function indexCatalog({ columns, files }) {
  const cat = { size: new Map(), stem: new Map(), second: new Map(), count: files.length, md5: 0, videos: 0 };
  const put = (map, key, f) => { if (map.has(key)) map.get(key).push(f); else map.set(key, [f]); };
  for (const row of files) {
    const f = Object.fromEntries(columns.map((c, i) => [c, row[i]]));
    f.t = f.taken ? Date.parse(`${f.taken}Z`) / 1000 : null;
    if (f.md5) { put(cat.size, f.size, f); cat.md5++; }
    if (f.video) cat.videos++;
    if (f.name) put(cat.stem, stemOf(f.name), f);
    if (f.t !== null) put(cat.second, f.t, f);
  }
  return cat;
}

const dk = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Copenhagen", hour: "numeric", hourCycle: "h23" });
const danish = (t) => (Number(dk.format(t * 1000)) - new Date(t * 1000).getUTCHours() + 24) % 24 * 3600;
/** SmugMug gemmer kameraets lokale tid uden tidszone, Google gemmer UTC: forskellen skal være en hel tidszone. */
function sameMoment(utc, local) {
  const d = local - utc, zone = Math.round(d / 900) * 900;
  return Math.abs(d - zone) <= 2 && zone >= -43200 && zone <= 50400;
}

export async function compare(items, cat, progress = () => {}) {
  const need = items.filter((i) => cat.size.has(i.main.size)), total = need.reduce((a, i) => a + i.size, 0);
  let done = 0;
  const exact = async (e) => { const c = cat.size.get(e.size); if (!c) return null; const h = await md5Of(e); return c.find((f) => f.md5 === h) || null; };
  await pool(need, 2, async (i) => {
    try {
      i.same = await exact(i.main);
      if (i.same) for (const x of i.extra) x.same = !!(await exact(x.e));
    } catch (err) { i.fault = String(err.message || err); }
    progress(done += i.size, total);
  });
  for (const i of items) classify(i, cat);
  return items;
}

function classify(i, cat) {
  i.near = [];
  if (i.same) {
    const missing = [...new Set(i.extra.filter((x) => !x.same).map((x) => x.kind))];
    if (i.video || i.same.video) return set(i, "usikker", "Videoen ligger på SmugMug, men SmugMug gemmer en omkodet udgave på højst 1080p");
    if (missing.length) return set(i, "delvis", `Selve billedet er identisk, men ${missing.join(" og ")} findes kun i Google`);
    return set(i, "sikker", "Identisk fil på SmugMug");
  }
  const named = (cat.stem.get(stemOf(i.title)) || []).filter((f) => !!f.video === i.video);
  const timed = i.time === null ? [] : named.filter((f) => f.t !== null && sameMoment(i.time, f.t));
  if (timed.length) {
    i.near = timed.slice(0, 5);
    return set(i, "usikker", i.video ? "Samme navn og tidspunkt. SmugMug omkoder videoer, så originalen kan mangle" : "Samme navn og tidspunkt, men filen er ikke identisk");
  }
  if (i.time !== null) {
    const local = i.time + danish(i.time), hit = [-1, 0, 1].flatMap((d) => cat.second.get(local + d) || []).filter((f) => !!f.video === i.video);
    if (hit.length) return set(i, "usikker", "Samme tidspunkt, men et andet filnavn");
  }
  if (named.some((f) => f.t === null) || (i.time === null && named.length)) return set(i, "usikker", "Samme filnavn, men datoen mangler");
  if (i.fault) return set(i, "usikker", `Filen kunne ikke læses: ${i.fault}`);
  return set(i, "kun", "Ikke fundet på SmugMug");
}
function set(i, group, why) { i.group = group; i.why = why; }

/* ---------------------------------------------------------------- billedindhold */
async function print(blob) {
  const img = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(9, 8), ctx = canvas.getContext("2d", { willReadFrequently: true });
  // Trinvis nedskalering, så resultatet er det samme fra et stort og et lille billede
  let src = img;
  for (let side = 512; side >= 32; side /= 2) {
    const c = new OffscreenCanvas(side, side), x = c.getContext("2d");
    x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, side, side); src = c;
  }
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(src, 0, 0, 9, 8);
  const p = ctx.getImageData(0, 0, 9, 8).data, grey = [], tone = [0, 0, 0], bits = [];
  for (let k = 0; k < 72; k++) { grey.push(p[k * 4] * 0.3 + p[k * 4 + 1] * 0.59 + p[k * 4 + 2] * 0.11); for (let c = 0; c < 3; c++) tone[c] += p[k * 4 + c] / 72; }
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push(grey[y * 9 + x] > grey[y * 9 + x + 1]);
  const out = { bits, tone, w: img.width, h: img.height, flat: Math.max(...grey) - Math.min(...grey) < 12 };
  img.close();
  return out;
}
export function alike(a, b) {
  if (a.flat || b.flat || Math.abs(a.w / a.h / (b.w / b.h) - 1) > 0.03) return false;
  return a.bits.filter((v, k) => v !== b.bits[k]).length <= 6 && a.tone.every((v, k) => Math.abs(v - b.tone[k]) < 14);
}

/** Bekræfter usikre billeder ved at se på dem. thumb(key) henter SmugMugs billede. */
export async function confirmImages(items, thumb, progress = () => {}) {
  const todo = items.filter((i) => i.group === "usikker" && !i.video && i.near.length);
  let done = 0;
  await pool(todo, 3, async (i) => {
    let mine = null;
    try { mine = await print(await readBlob(i.main)); } catch { i.why += ". Browseren kan ikke vise formatet"; i.undecoded = true; }
    for (const f of mine ? i.near : []) {
      try {
        if (!alike(mine, await print(await thumb(f.key)))) continue;
        const smaller = f.w * f.h < mine.w * mine.h * 0.95, lost = [...new Set(i.extra.map((x) => x.kind))];
        set(i, "ens", `Samme billede, men en anden fil${smaller ? `. SmugMugs udgave er mindre (${f.w}×${f.h} mod ${mine.w}×${mine.h})` : ""}${lost.length ? `. ${lost.join(" og ")} findes kun i Google` : ""}`);
        break;
      } catch { /* skjult på SmugMug eller ingen forbindelse: forbliver usikker */ }
    }
    progress(++done, todo.length);
  });
}

/* ---------------------------------------------------------------- resultat */
export const GROUPS = ["sikker", "ens", "delvis", "usikker", "kun"];
export const summary = (items) => Object.fromEntries(GROUPS.map((g) => {
  const list = items.filter((i) => i.group === g), sum = (l) => l.reduce((a, i) => a + i.size, 0);
  return [g, { count: list.length, bytes: sum(list), videos: list.filter((i) => i.video).length, videoBytes: sum(list.filter((i) => i.video)) }];
}));
const cell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
export const csv = (items, names) => "\ufeff" + [["Gruppe", "Fil", "Dato", "MB", "Type", "Begrundelse", "Google Fotos"], ...items.map((i) => [
  names[i.group], i.title, i.time === null ? "" : new Date(i.time * 1000).toISOString().slice(0, 10), (i.size / 1e6).toFixed(1).replace(".", ","), i.video ? "Video" : "Billede", i.why, i.url,
])].map((r) => r.map(cell).join(";")).join("\r\n");
