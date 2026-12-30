/*
 * Familieskærm – QR-kode til korte links
 * Laves her på skærmen, så hjemmets adresse aldrig sendes til en tjeneste på nettet.
 * Version 1–5, fejlretning L, bytes: højst 106 tegn. Giver en liste af rækker med 0 og 1.
 */
const DATA = [19, 34, 55, 80, 108], FIX = [7, 10, 15, 20, 26]; // bytes til data og fejlretning pr. version
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
const MASK = [(y, x) => (y + x) % 2, (y) => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2,
  (y, x) => (y * x) % 2 + (y * x) % 3, (y, x) => ((y * x) % 2 + (y * x) % 3) % 2, (y, x) => ((y + x) % 2 + (y * x) % 3) % 2];

const fixBytes = (data, n) => {
  let g = [1]; // generatorpolynomiet
  for (let i = 0; i < n; i++) g = [...g, 0].map((c, j) => c ^ (j ? mul(g[j - 1], EXP[i]) : 0));
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => (r[i + j] ^= mul(c, f))); }
  return r.slice(data.length);
};
// Jo færre ens felter i klumper og striber, jo lettere er koden at læse
const penalty = (m) => {
  const n = m.length, lines = [...m, ...m.map((_, x) => m.map((r) => r[x]))].map((r) => r.join(""));
  let p = 0;
  for (const l of lines) {
    for (const s of l.match(/0{5,}|1{5,}/g) || []) p += s.length - 2;
    for (let i = 0; i <= n - 11; i++) if (["10111010000", "00001011101"].includes(l.slice(i, i + 11))) p += 40;
  }
  for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) if (m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
  return p + Math.floor(Math.abs(m.flat().reduce((a, b) => a + b, 0) * 20 / (n * n) - 10)) * 10;
};

export function qr(text) {
  const b = [...new TextEncoder().encode(text)], v = DATA.findIndex((d) => b.length <= d - 2);
  if (v < 0) return null;
  const bits = "0100" + [b.length, ...b].map((c) => c.toString(2).padStart(8, "0")).join("") + "0000";
  const d = bits.match(/.{8}/g).map((s) => parseInt(s, 2));
  for (let i = 0; d.length < DATA[v]; i++) d.push(i % 2 ? 17 : 236);
  const stream = [...d, ...fixBytes(d, FIX[v])].map((c) => c.toString(2).padStart(8, "0")).join("");

  const n = 21 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(null));
  const put = (cy, cx, r, f) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (m[cy + y]?.[cx + x] !== undefined) m[cy + y][cx + x] = f(Math.max(Math.abs(y), Math.abs(x))); };
  for (const [y, x] of [[3, 3], [3, n - 4], [n - 4, 3]]) put(y, x, 4, (k) => +(k !== 2 && k !== 4));
  if (v) put(n - 7, n - 7, 2, (k) => +(k !== 1));
  for (let i = 8; i < n - 8; i++) m[6][i] = m[i][6] = +(i % 2 === 0);
  // Formatfelterne findes to steder
  const A = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  const B = [...Array.from({ length: 7 }, (_, i) => [n - 1 - i, 8]), ...Array.from({ length: 8 }, (_, i) => [8, n - 8 + i])];
  for (const [y, x] of [...A, ...B]) m[y][x] = 0;
  m[n - 8][8] = 1;

  const free = [];
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) for (const x of [c, c - 1]) { const y = up ? n - 1 - i : i; if (m[y][x] === null) free.push([y, x]); }
  }
  let best = null;
  MASK.forEach((f, k) => {
    const q = m.map((r) => [...r]);
    free.forEach(([y, x], i) => (q[y][x] = +(stream[i] || 0) ^ +(f(y, x) === 0)));
    const head = 8 | k; // 01 = fejlretning L
    let r = head << 10;
    for (let i = 14; i >= 10; i--) if (r >> i & 1) r ^= 0x537 << (i - 10);
    const fmt = (head << 10 | r) ^ 0x5412;
    [A, B].forEach((l) => l.forEach(([y, x], i) => (q[y][x] = fmt >> (14 - i) & 1)));
    const p = penalty(q);
    if (!best || p < best.p) best = { p, q };
  });
  return best.q;
}
