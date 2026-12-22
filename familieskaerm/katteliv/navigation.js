// Navigation: et gitter over hus og have, A* med luft til vægge og møbler, spring over lave hegn og udglattede ruter.
export default (K) => {
  const C = 0.15; // cellestørrelse i meter
  K.Navigation = class {
    constructor(v) {
      this.v = v;
      const æ = v.ægte;
      this.x0 = æ ? -6.4 : -0.3; this.y0 = æ ? -1.7 : -0.3;
      this.w = Math.ceil(((æ ? 33.3 : v.hs.w + 0.3) - this.x0) / C); this.h = Math.ceil(((æ ? 14.15 : v.hs.h + 0.3) - this.y0) / C);
      const n = this.w * this.h, f = (this.felt = new Uint8Array(n)); // 0 = spærret, 1 = inde, 2 = ude
      for (let i = 0; i < n; i++) { const p = this.punkt(i); f[i] = v.rumVed(p.x, p.y) ? 1 : æ ? 2 : 0; }
      for (const k of v.kasser) if (k.z0 < 0.4 && k.z1 > 0.08) this.spær(k, 0.13);
      this._luft();
      // spring over hegn: [fra, til, højde]
      this.spring = new Map();
      if (æ) for (const [a, b, h] of [[[10.4, 12.2], [11.2, 12.2], 1.4], [[9.3, -0.85], [10.1, -0.85], 1.25]]) { const i = this.celle(...a), j = this.celle(...b); this.spring.set(i, { j, h }); this.spring.set(j, { j: i, h }); }
      const cs = (this.g = new Float64Array(n)); cs.fill(1e9); this.fra = new Int32Array(n); this.mærke = new Uint32Array(n); this.nr = 0;
      this._zoner();
    }
    celle(x, y) { const i = Math.floor((x - this.x0) / C), j = Math.floor((y - this.y0) / C); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
    punkt(i) { return { x: this.x0 + ((i % this.w) + 0.5) * C, y: this.y0 + (Math.floor(i / this.w) + 0.5) * C, z: 0 }; }
    spær(k, m, væk = false) {
      const i0 = Math.max(0, Math.floor((k.x0 - m - this.x0) / C + 0.5)), i1 = Math.min(this.w - 1, Math.floor((k.x1 + m - this.x0) / C - 0.5)), j0 = Math.max(0, Math.floor((k.y0 - m - this.y0) / C + 0.5)), j1 = Math.min(this.h - 1, Math.floor((k.y1 + m - this.y0) / C - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.felt[j * this.w + i] = 0;
    }
    _luft() { // afstand til nærmeste forhindring i celler (0-4)
      const { w, h, felt } = this, a = (this.afst = new Uint8Array(w * h)); a.fill(4);
      for (let i = 0; i < a.length; i++) if (!felt[i]) a[i] = 0;
      for (let r = 1; r < 4; r++) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; if (a[q] < r) continue; let m = 9; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const X = i + x, Y = j + y; if (X >= 0 && Y >= 0 && X < w && Y < h) m = Math.min(m, a[Y * w + X]); } if (m === r - 1) a[q] = Math.min(a[q], r); }
    }
    _zoner() { // sammenhængende områder, så vi aldrig leder efter en rute, der ikke findes
      const z = (this.zone = new Uint16Array(this.felt.length)); let nr = 0;
      for (let s = 0; s < z.length; s++) { if (z[s] || !this.felt[s]) continue; nr++; const kø = [s]; z[s] = nr; while (kø.length) { const q = kø.pop(), sp = this.spring.get(q); for (const n of [q - 1, q + 1, q - this.w, q + this.w, sp ? sp.j : -1]) if (n >= 0 && n < z.length && !z[n] && this.felt[n]) { z[n] = nr; kø.push(n); } } }
      const antal = {}; for (const q of z) if (q) antal[q] = (antal[q] || 0) + 1;
      this.stor = +Object.entries(antal).sort((a, b) => b[1] - a[1])[0]?.[0] || 1;
    }
    luft(x, y) { const i = this.celle(x, y); return i < 0 || this.zone[i] !== this.stor ? 0 : this.afst[i]; }
    // nærmeste frie gulv til et punkt, helst i samme rum
    fri(x, y, rum = null, _ = null, maks = 2.2) {
      let b = null, bd = 1e9; const n = Math.ceil(maks / C), I = Math.floor((x - this.x0) / C), J = Math.floor((y - this.y0) / C);
      for (let j = J - n; j <= J + n; j++) for (let i = I - n; i <= I + n; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const q = j * this.w + i; if (!this.felt[q] || this.zone[q] !== this.stor) continue;
        const p = this.punkt(q), d = Math.hypot(p.x - x, p.y - y) + (this.afst[q] < 2 ? 0.12 : 0);
        if (d < bd && d <= maks && (!rum || this.v.rumNavn(p) === rum)) { bd = d; b = p; }
      }
      return b;
    }
    // Rute fra a til b: liste af punkter {x, y, hop?}. inde = katten må ikke gå ud
    rute(a, b, inde = false) {
      const s = this._start(a, inde), m = this._start(b, inde);
      if (s < 0 || m < 0) return null;
      if (s === m) return [{ x: b.x, y: b.y }];
      const { w, g, fra, mærke, felt, afst } = this, nr = ++this.nr, hob = [], mx = m % w, my = Math.floor(m / w);
      const gæt = (i) => { const dx = Math.abs((i % w) - mx), dy = Math.abs(Math.floor(i / w) - my); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
      const ind = (i, f) => { hob.push([f, i]); let c = hob.length - 1; while (c) { const p = (c - 1) >> 1; if (hob[p][0] <= hob[c][0]) break; [hob[p], hob[c]] = [hob[c], hob[p]]; c = p; } };
      const op = () => { const r = hob[0], l = hob.pop(); if (hob.length) { hob[0] = l; let c = 0; for (;;) { let k = 2 * c + 1; if (k >= hob.length) break; if (k + 1 < hob.length && hob[k + 1][0] < hob[k][0]) k++; if (hob[k][0] >= hob[c][0]) break; [hob[k], hob[c]] = [hob[c], hob[k]]; c = k; } } return r[1]; };
      const sæt = (i, v, f) => { if (mærke[i] === nr && g[i] <= v + 1e-9) return; mærke[i] = nr; g[i] = v; fra[i] = f; ind(i, v + gæt(i)); };
      sæt(s, 0, -1);
      let fundet = false;
      while (hob.length) {
        const i = op(); if (i === m) { fundet = true; break; }
        const x = i % w, y = Math.floor(i / w);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= this.h) continue;
          const j = Y * w + X; if (!felt[j] || (inde && felt[j] === 2)) continue;
          if (dx && dy && (!felt[y * w + X] || !felt[Y * w + x])) continue;
          sæt(j, g[i] + (dx && dy ? 1.414 : 1) * (1 + [0, 1.6, 0.6, 0.15, 0][afst[j]]), i);
        }
        const sp = this.spring.get(i); if (sp && !inde) sæt(sp.j, g[i] + 14, i);
      }
      if (!fundet) return null;
      const r = []; for (let i = m; i !== -1; i = fra[i]) r.unshift(i);
      return this._glat(r, a, b, inde);
    }
    _start(p, inde) {
      const i = this.celle(p.x, p.y);
      if (i >= 0 && this.felt[i] && this.zone[i] === this.stor && !(inde && this.felt[i] === 2)) return i;
      const f = this.fri(p.x, p.y, inde ? this.v.rumVed(p.x, p.y)?.name || null : null) || this.fri(p.x, p.y);
      return f && !(inde && this.v.erUde(f)) ? this.celle(f.x, f.y) : -1;
    }
    frit(a, b, inde) { // kan man gå lige fra a til b?
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (C * 0.5));
      for (let i = 1; i < n; i++) { const q = this.celle(K.lerp(a.x, b.x, i / n), K.lerp(a.y, b.y, i / n)); if (q < 0 || !this.felt[q] || this.afst[q] < 2 || (inde && this.felt[q] === 2)) return false; }
      return true;
    }
    _glat(r, a, b, inde) {
      const ud = []; let p = { x: a.x, y: a.y }, i = 0;
      while (i < r.length - 1) {
        const sp = this.spring.get(r[i]);
        if (sp && r[i + 1] === sp.j) { const f = this.punkt(r[i]), t = this.punkt(sp.j); if (Math.hypot(p.x - f.x, p.y - f.y) > 0.05) ud.push(f); ud.push({ ...t, hop: sp.h }); p = t; i++; continue; }
        let j = i + 1;
        for (let k = Math.min(r.length - 1, i + 60); k > i + 1; k--) {
          let hop = false; for (let q = i; q < k; q++) if (this.spring.get(r[q])?.j === r[q + 1]) { hop = true; break; }
          if (!hop && this.frit(p, this.punkt(r[k]), inde)) { j = k; break; }
        }
        p = this.punkt(r[j]); ud.push(p); i = j;
      }
      const i2 = this.celle(b.x, b.y);
      if (i2 >= 0 && this.felt[i2]) { if (ud.length && !ud[ud.length - 1].hop) ud[ud.length - 1] = { x: b.x, y: b.y }; else ud.push({ x: b.x, y: b.y }); }
      return ud;
    }
  };
};
