// Tegning: projicerer kroppe og rekvisitter ned på lærredet med samme vinkel, lys og skygger som huset,
// og skærer alt væk, som en væg eller et møbel dækker for. Kun de felter, der er brugt, bliver ryddet.
export default (K) => {
  const { TAU, klem, rgb } = K;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  K.Tegner = class {
    constructor() {
      this.c = document.createElement("canvas"); this.x = this.c.getContext("2d");
      this.b = document.createElement("canvas"); this.bx = this.b.getContext("2d"); // kladde til afskæring
      this.brugt = []; this.tone = [1, 1, 1]; this.paletter = new Map();
    }
    // g = { pr, W, H, d } fra huset
    geo(g, verden) {
      const w = Math.round(g.W * g.d), h = Math.round(g.H * g.d);
      if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; this.b.width = this.b.height = 256; }
      this.g = g; this.pr = g.pr; this.s = g.pr.s; this.d = g.d; this.v = verden;
      const e = this.pr; this.V = [e.Q * e.sn, e.Q * e.cs, e.P]; // retningen mod den, der kigger
      this.brugt = []; this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, w, h);
      this.masker = verden.kasser.map((k) => this._maske(k));
    }
    // Rekvisitter kan tegnes i en anden størrelse omkring deres eget punkt, så de passer til kattene
    ved(p, k) { this.o = k === 1 ? null : { x: p.x, y: p.y, z: p.z || 0, k }; this.s = this.pr.s * k; }
    P(x, y, z) { const o = this.o; if (o) { x = o.x + (x - o.x) * o.k; y = o.y + (y - o.y) * o.k; z = o.z + (z - o.z) * o.k; } const p = this.pr.p(x, y, z); return [p[0], p[1], p[2] * this.pr.Q + z * this.pr.P]; }
    _maske(k) { // omridset af en kasse på skærmen (syd-, øst- og topflade)
      const P = (x, y, z) => this.pr.p(x, y, z), f = k.omrids
        ? [k.omrids.map((q) => P(q[0], q[1], k.z1)), ...k.omrids.map((a, i) => { const b = k.omrids[(i + 1) % k.omrids.length]; return [P(...a, k.z0), P(...b, k.z0), P(...b, k.z1), P(...a, k.z1)]; })]
        : [[P(k.x0, k.y0, k.z1), P(k.x1, k.y0, k.z1), P(k.x1, k.y1, k.z1), P(k.x0, k.y1, k.z1)], [P(k.x0, k.y1, k.z0), P(k.x1, k.y1, k.z0), P(k.x1, k.y1, k.z1), P(k.x0, k.y1, k.z1)], [P(k.x1, k.y0, k.z0), P(k.x1, k.y1, k.z0), P(k.x1, k.y1, k.z1), P(k.x1, k.y0, k.z1)]];
      const q = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of f) { // alle flader samme vej rundt, så foreningen bliver helt tæt
        let ar = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; ar += a[0] * b[1] - b[0] * a[1]; }); if (ar < 0) p.reverse();
        p.forEach((e, i) => { x0 = Math.min(x0, e[0]); x1 = Math.max(x1, e[0]); y0 = Math.min(y0, e[1]); y1 = Math.max(y1, e[1]); i ? q.lineTo(e[0], e[1]) : q.moveTo(e[0], e[1]); }); q.closePath();
      }
      return { k, q, x0, y0, x1, y1 };
    }
    ryd() { const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); for (const r of this.brugt) x.clearRect(r[0], r[1], r[2], r[3]); this.brugt = []; }
    // Tegn en ting. boks = { x, y, z, r } i verden (til dybde), felt = [x0, y0, x1, y1] på skærmen
    ting(boks, felt, tegn, frit = false) {
      const d = this.d, x0 = Math.max(0, Math.floor(felt[0] * d) - 2), y0 = Math.max(0, Math.floor(felt[1] * d) - 2), x1 = Math.min(this.c.width, Math.ceil(felt[2] * d) + 2), y1 = Math.min(this.c.height, Math.ceil(felt[3] * d) + 2);
      if (x1 <= x0 || y1 <= y0) return;
      const { x, y, z, r } = boks, dæk = frit ? [] : this.masker.filter((m) => m.k.x1 > x - r && m.k.y1 > y - r && m.k.z1 > z + 0.03 && m.x1 > felt[0] && m.x0 < felt[2] && m.y1 > felt[1] && m.y0 < felt[3] && !(boks.i && m.k.navn === boks.i));
      this.brugt.push([x0, y0, x1 - x0, y1 - y0]);
      if (!dæk.length) { this.x.setTransform(d, 0, 0, d, 0, 0); tegn(this.x); return; }
      // kladden er kun så stor som det største felt, så der aldrig kopieres et helt lærred
      const b = this.bx, w = x1 - x0, h = y1 - y0; if (this.b.width < w || this.b.height < h) { this.b.width = Math.max(this.b.width, Math.ceil(w / 128) * 128); this.b.height = Math.max(this.b.height, Math.ceil(h / 128) * 128); }
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = "source-over"; b.clearRect(0, 0, w, h); b.setTransform(d, 0, 0, d, -x0, -y0);
      tegn(b);
      b.globalCompositeOperation = "destination-out"; b.fillStyle = "#000"; for (const m of dæk) { b.globalAlpha = m.k.d; b.fill(m.q); } b.globalAlpha = 1; b.globalCompositeOperation = "source-over";
      this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.drawImage(this.b, 0, 0, w, h, x0, y0, w, h);
    }
    farve(h, a = 1) { return K.farve(h, this.tone, a); }
    palet(def) { // kattens farver i lyset, hvor den er
      const n = def.id + this.tone.map((v) => v.toFixed(2)).join();
      let p = this.paletter.get(n);
      if (!p) {
        if (this.paletter.size > 80) this.paletter.clear();
        const F = def.farver, m = K.mix, f = (h, a) => this.farve(h, a); p = {};
        for (const [k, v] of Object.entries(F)) p[k] = f(v);
        p.kant = f(m(F.mørk, F.base, 0.28)); p.streg = f(m(F.mørk, "#1a0c06", 0.6));
        p.lag = [f(m(F.base, F.mørk, 0.42)), f(m(F.base, F.mørk, 0.16)), f(F.base), f(m(F.base, F.lys, 0.5)), f(F.lys)]; // skygge → lys
        p.fin = []; const st = [m(F.base, F.mørk, 0.5), m(F.base, F.mørk, 0.2), F.base, m(F.base, F.lys, 0.55), F.lys]; for (let i = 0; i < 11; i++) { const u = (i / 10) * 4, a = Math.min(3, Math.floor(u)); p.fin.push(f(m(st[a], st[a + 1], u - a))); }
        p.creme0 = f(F.creme, 0); p.cremeS = f(m(F.creme, F.base, 0.3)); p.pote = f(m(F.creme, F.base, 0.14)); p.lys0 = f(F.lys, 0); p.snudeM = f(m(F.snude, "#5a1a18", 0.45));
        this.paletter.set(n, p);
      }
      return p;
    }
    // Blød plet, der toner ud mod kanten
    plet(x, p, r, f, f0, sx = 1, a = 1) { if (r < 0.4) return; x.save(); x.translate(p[0], p[1]); x.scale(sx, 1); const g = x.createRadialGradient(0, 0, r * 0.25, 0, 0, r); g.addColorStop(0, f); g.addColorStop(1, f0); x.globalAlpha *= a; x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.restore(); }
    // Et rør af kugler med blød skygge: hvert lag er lidt mindre og flyttet mod lyset
    rør(x, l, farver, kant = 0, stil = 1) {
      const lag = (f, k, fx, fy, ud = 0) => {
        x.fillStyle = f; x.beginPath();
        for (let i = 0; i < l.length; i++) {
          const a = l[i], ra = Math.max(0.3, a[2] * k + ud), ax = a[0] + a[2] * fx, ay = a[1] + a[2] * fy;
          x.moveTo(ax + ra, ay); x.arc(ax, ay, ra, 0, TAU);
          const b = l[i + 1]; if (!b) continue;
          const rb = Math.max(0.3, b[2] * k + ud), bx = b[0] + b[2] * fx, by = b[1] + b[2] * fy, dx = bx - ax, dy = by - ay, q = Math.hypot(dx, dy); if (q < 0.4) continue;
          const nx = -dy / q, ny = dx / q; x.moveTo(ax + nx * ra, ay + ny * ra); x.lineTo(ax - nx * ra, ay - ny * ra); x.lineTo(bx - nx * rb, by - ny * rb); x.lineTo(bx + nx * rb, by + ny * rb); x.closePath();
        }
        x.fill("nonzero");
      };
      if (kant) lag(farver[0], 1, 0, 0, kant);
      const n = farver.length - 1; for (let i = 1; i <= n; i++) { const t = (i - 1) / Math.max(1, n - 1); lag(farver[i], 1 - t * 0.62 * stil, -0.16 * t, -0.3 * t); }
    }

    // Vi ser huset skråt oppefra. Derfor løfter hovedet sig lidt mod kameraet, når katten vender den vej, så ansigtet kan ses
    kigop(sk, ang) {
      const { F, U, V, o } = sk; if (Math.abs(o.roll) > 0.6 || Math.abs(o.hr) > 0.9) return sk;
      const V0 = this.V, h = Math.hypot(V0[0], V0[1]) || 1, l = Math.hypot(F[0], F[1]) || 1, mod = ((F[0] * Math.cos(ang) - F[1] * Math.sin(ang)) * V0[0] + (F[0] * Math.sin(ang) + F[1] * Math.cos(ang)) * V0[1]) / h / l;
      let w = o.øje < 0.2 && o.hp < 0.3 ? 0.95 : 0.55 * klem((mod + 0.45) / 1.1, 0, 1) * (o.hp < -0.5 ? 0.6 : 1) * klem((0.75 - o.hp) / 0.5, 0, 1); w *= klem(V0[2] / Math.hypot(...V0) * 1.4 - 0.3, 0, 1); if (w < 0.01) return sk;
      const c = Math.cos(w), s = Math.sin(w); return { ...sk, F: F.map((v, i) => v * c + U[i] * s), U: U.map((v, i) => v * c - F[i] * s), V };
    }
    // --- katten. Forbilledet er kattene på kalenderbillederne: stort rundt hoved, store øjne med hvidt i, lys snude,
    // brede bløde striber, tyk ringet hale med lys spids og lyse sokker
    kat(k) {
      const s = this.s, S = k.S * k.def.størrelse, q = S * s, ca = Math.cos(k.ang), sa = Math.sin(k.ang), sk = this.kigop(k.krop.sk, k.ang), z0 = k.z + sk.o.løft * S + (k.hæv || 0);
      const P = (p) => this.P(k.x + (p[0] * ca - p[1] * sa) * S, k.y + (p[0] * sa + p[1] * ca) * S, z0 + p[2] * S), D3 = (v) => [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca, v[2]], V = this.V;
      const pal = this.palet(k.def), kant = klem(q * 0.004, 0.3, 1.1), dele = [], lille = q < 75, stor = q > 130, puf = 1 + sk.o.tp * 0.25;
      const rør = [pal.kant, ...(stor ? pal.fin : q < 42 ? [pal.lag[0], pal.lag[2], pal.lag[4]] : pal.lag)], unge = !k.def.voksen;
      const blend = (a, b, t) => [0, 1, 2].map((i) => K.lerp(a[i], b[i], t));
      // blød stribe gennem skærmpunkter: bred og svag underst, smal og tydelig øverst
      const stribe = (x, l, b, a = 0.6) => { if (l.length < 2) return; x.strokeStyle = pal.stribe; x.lineCap = x.lineJoin = "round"; const g = x.globalAlpha; for (const [w, o] of lille ? [[1, 1]] : [[1.25, 0.45], [0.75, 0.75]]) { x.globalAlpha = g * a * o; x.lineWidth = Math.max(0.7, b * w); x.beginPath(); l.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.stroke(); } x.globalAlpha = g; };
      // krop
      const kp = sk.pt.map(P), kr = kp.map((p, i) => [p[0], p[1], sk.r[i] * q]), mave = dot(D3(sk.ned), V), op = [-sk.ned[0], -sk.ned[1], -sk.ned[2]];
      const dyb = (l) => l.reduce((a, p) => a + p[2], 0) / l.length;
      const snit = (u) => { const i = Math.min(5, Math.floor(u)), f = u - i, φ = K.lerp(sk.ret[i], sk.ret[i + 1], f), si = sk.o.roll ? [0, Math.cos(sk.o.roll), Math.sin(sk.o.roll)] : [-Math.sin(φ), Math.cos(φ), 0]; return { c: blend(sk.pt[i], sk.pt[i + 1], f), r: K.lerp(sk.r[i], sk.r[i + 1], f) * 0.97, si, φ }; };
      const flade = (t, a) => { const co = Math.cos(a), sn = Math.sin(a), n = [0, 1, 2].map((e) => op[e] * co + t.si[e] * sn); return { v: dot(D3(n), V), p: [t.c[0] + n[0] * t.r, t.c[1] + n[1] * t.r, t.c[2] + n[2] * t.r] }; };
      dele.push([dyb(kp), (x) => {
        this.rør(x, kr, rør, kant);
        if (mave > -0.3) { const m = klem(mave + 0.35), l = sk.pt.slice(1, 7).map((p, i) => P([0, 1, 2].map((e) => p[e] + sk.ned[e] * sk.r[i + 1] * 0.45))); this.rør(x, l.map((p, i) => [p[0], p[1], sk.r[i + 1] * q * (0.4 + 0.32 * m) * [0.8, 1, 1.05, 1, 0.95, 0.85][i]]), [pal.cremeS, pal.cremeS, pal.creme], 0, 0.6); }
        const nS = lille ? 5 : 7;
        for (let j = 0; j < nS; j++) { const t = snit(0.25 + (j / (nS - 1)) * 5.2), l = []; const slut = () => { stribe(x, l, q * (j % 2 ? 0.0165 : 0.022), 0.62); l.length = 0; }; for (let a = -1.45; a <= 1.46; a += 0.29) { const w = flade(t, a); if (w.v < 0.1) { slut(); continue; } l.push(P([w.p[0] - Math.cos(t.φ) * Math.abs(a) * 0.012, w.p[1] - Math.sin(t.φ) * Math.abs(a) * 0.012, w.p[2]])); } slut(); }
        const r0 = snit(0.1), r1 = snit(3), r2 = snit(5.6); if (flade(r1, 0).v > 0.2) stribe(x, [r0, snit(1.5), r1, snit(4.4), r2].map((t) => P(flade(t, 0).p)), q * 0.02, 0.4);
        if (stor) { // korte hår, der ligger med pelsen
          x.lineCap = "round"; x.lineWidth = Math.max(0.5, q * 0.0032); for (const [f, o, m] of [[pal.lys, 0.26, 0], [pal.stribe, 0.16, 1]]) { x.strokeStyle = f; x.globalAlpha = o; x.beginPath(); for (let i = m; i < 260; i += 2) { const u = ((i * 0.6180339) % 1) * 5.9, a = ((i * 0.7548777) % 1) * 3.6 - 1.8, t = snit(u), w = flade(t, a); if (w.v < 0.06) continue; const A = P(w.p), B = P([w.p[0] - Math.cos(t.φ) * 0.022, w.p[1] - Math.sin(t.φ) * 0.022, w.p[2] - 0.005]); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); } x.stroke(); } x.globalAlpha = 1;
        }
      }]);
      // hale: tyk, med ringe og lys spids
      const hp = sk.hale.map(P), hv = hp.map((p, i) => [p[0], p[1], sk.hr[i] * q]); dele.push([dyb(hp) - 0.02, (x) => {
        this.rør(x, hv, rør, kant);
        for (let i = 1; i < 6.6; i += lille ? 1.5 : 1.15) { const e = Math.floor(i), a = hp[e], b = hp[e + 1], f = i - e, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 0.5) continue; const m = [a[0] + dx * f, a[1] + dy * f], r = sk.hr[e] * q * 0.74, bu = r * 0.35; stribe(x, [-1, -0.5, 0, 0.5, 1].map((w) => [m[0] - (dy / l) * r * w + (dx / l) * bu * (1 - w * w), m[1] + (dx / l) * r * w + (dy / l) * bu * (1 - w * w)]), q * 0.021, 0.66); }
        this.rør(x, hv.slice(7).map((p) => [p[0], p[1], p[2] * 0.96]), [pal.cremeS, pal.cremeS, pal.creme], 0, 0.7);
        if (q > 60) { const a = hv[7], b = hv[8], v = Math.atan2(b[1] - a[1], b[0] - a[0]); x.strokeStyle = pal.creme; x.lineWidth = Math.max(0.5, q * 0.005); x.lineCap = "round"; x.beginPath(); for (let i = -7; i <= 7; i++) { const w = v + i * 0.2; x.moveTo(b[0] + Math.cos(w) * b[2] * 0.7, b[1] + Math.sin(w) * b[2] * 0.7); x.lineTo(b[0] + Math.cos(w - i * 0.05) * b[2] * (1.08 + (i % 2 ? 0.07 : 0)) * puf, b[1] + Math.sin(w - i * 0.05) * b[2] * (1.08 + (i % 2 ? 0.07 : 0)) * puf); } x.stroke(); }
      }]);
      // ben og poter: striber på låret, lyse sokker (killingens går helt op til knæet)
      for (const b of sk.ben) {
        const p = b.p.map(P), r = b.forben ? [0.037, 0.029, 0.025] : [0.058, 0.034, 0.026];
        dele.push([dyb(p) + (b.p[2][2] > sk.pt[3][2] ? 0.12 : -0.05), (x) => {
          this.rør(x, p.map((e, i) => [e[0], e[1], r[i] * q]), rør, kant);
          for (const t of b.forben ? [0.35, 0.8] : [0.15, 0.5, 0.85]) { const a = p[0], c = p[1], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); if (l < q * 0.02) continue; const w = K.lerp(r[0], r[1], t) * q * 0.6; stribe(x, [-1, 0, 1].map((e) => [a[0] + dx * t - (dy / l) * w * e, a[1] + dy * t + (dx / l) * w * e + w * 0.18 * (1 - e * e)]), q * 0.013, 0.5); }
          const f = p[2], o = blend(p[1], p[2], unge ? 0.2 : 0.62), R = 0.0275 * q; this.rør(x, [[o[0], o[1], K.lerp(r[1], r[2], unge ? 0.2 : 0.62) * q * 0.98], [f[0], f[1], R]], [pal.pote, pal.pote, pal.creme], 0, 0.8);
          if (q > 95) { const u = b.p[2], v = P([u[0] + 0.03, u[1], u[2]]), dx = v[0] - f[0], dy = v[1] - f[1], l = Math.hypot(dx, dy) || 1; x.strokeStyle = pal.stribe; x.globalAlpha = 0.5; x.lineCap = "round"; x.lineWidth = Math.max(0.5, q * 0.0045); x.beginPath(); for (const e of [-0.36, 0.36]) { const a = f[0] - (dy / l) * R * e, c = f[1] + (dx / l) * R * e; x.moveTo(a + (dx / l) * R * 0.35, c + (dy / l) * R * 0.35); x.lineTo(a + (dx / l) * R * 0.85, c + (dy / l) * R * 0.85); } x.stroke(); x.globalAlpha = 1; }
        }]);
      }
      // hoved
      const H = (f, l, u, r = sk.hr0) => { const e = [0, 1, 2].map((i) => sk.hoved[i] + (sk.F[i] * f + sk.V[i] * l + sk.U[i] * u) * r); return P(e); };
      const n = (f, l, u) => { const e = [0, 1, 2].map((i) => sk.F[i] * f + sk.V[i] * l + sk.U[i] * u), m = Math.hypot(...e); return dot(D3(e), V) / m; };
      const hc = P(sk.hoved), hR = sk.hr0 * q, hals = P(sk.pt[6]);
      dele.push([hals[2] + 0.001, (x) => {
        this.rør(x, [[hals[0], hals[1], 0.06 * q], [hc[0], hc[1], 0.058 * q]], rør);
        const br = P([0, 1, 2].map((i) => sk.pt[6][i] + (i < 2 ? [Math.cos(sk.ret[6]), Math.sin(sk.ret[6])][i] : 0) * 0.03 + sk.ned[i] * 0.022)); if (dot(D3([Math.cos(sk.ret[6]), Math.sin(sk.ret[6]), 0]), V) > -0.25) this.rør(x, [[br[0], br[1], 0.045 * q]], [pal.cremeS, pal.cremeS, pal.creme], 0, 0.8);
      }]);
      const pynt = Object.keys(k.bærer || {}), varm = k.tørklæde && !pynt.some((e) => /^(halstørklæde|sløjfe|kappe|medalje)$/.test(e));
      if (k.def.klokke && !varm) { const m = blend(sk.pt[6], sk.hoved, 0.45), a = P(m), kl = P([m[0] + sk.F[0] * 0.058, m[1] + sk.F[1] * 0.058, m[2] - 0.045]); dele.push([K.lerp(hals[2], hc[2], 0.6), (x) => { this.rør(x, [[a[0], a[1], 0.061 * q]], [pal.kant, this.farve("#1f1a1b"), this.farve("#3a3234")]); this.rør(x, [[kl[0], kl[1], 0.021 * q]], [this.farve("#8a6a1c"), this.farve("#d9ae3c"), this.farve("#ffe28a")], 0.3); }]); }
      dele.push([hc[2] + 0.03, (x) => this._hoved(x, k, { H, n, hc, hR, pal, rør, kant, q, stribe, stor, o: sk.o })]);
      const bær = K.TILBEHØR ? [...Object.values(k.bærer || {}), ...(varm ? ["halstørklæde"] : []), ...(k.sløjfe && !K.påHovedet(k) ? ["hårsløjfe"] : [])] : [];
      for (const t of bær) { const T = K.TILBEHØR[t]; if (T) dele.push([T.dybde ? T.dybde(hc[2], dyb(kp)) : hc[2] + 0.06, (x) => T.tegn(this, x, { H, P, sk, q, hR, k, n, D3 })]); }
      dele.sort((a, b) => a[0] - b[0]);
      // felt på skærmen
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const m = q * (pynt.length || k.sløjfe ? 0.4 : 0.19);
      for (const p of [...kp, ...hp, hc, ...sk.ben.map((b) => P(b.p[2]))]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const felt = [x0 - m, y0 - m, x1 + m, y1 + m]; k.felt = felt; k.skærm = [hc[0], hc[1], hR];
      const rad = 0.075 * S;
      return { d: dyb(kp), felt, boks: { x: k.x, y: k.y, z: k.z, r: rad, i: k.gem }, tegn: (x) => { if (k.synlig < 1) x.globalAlpha = k.synlig; for (const e of dele) e[1](x); x.globalAlpha = 1; } };
    }
    _hoved(x, k, { H, n, hc, hR, pal, rør, kant, o, stribe, stor }) {
      const el = (p, a, b, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(p[0], p[1], a, b, 0, 0, TAU); x.fill(); }, L = Math.max;
      const ører = [1, -1].map((s) => {
        const ryk = k.krop.øre[s > 0 ? 0 : 1] * 0.25, ø = klem(o.øre + ryk, -0.3, 1), a = H(0.3, s * 0.2, 0.86), b = H(0.02, s * 1.0, 0.2), t = H(0.04 - ø * 0.6, s * (0.86 + ø * 0.5), 1.5 - ø * 0.8), c = H(-0.3, s * 0.5, 0.66), m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
        const bue = (A, T, B, r) => { const u = [K.lerp(T[0], A[0], r), K.lerp(T[1], A[1], r)], v = [K.lerp(T[0], B[0], r), K.lerp(T[1], B[1], r)], ud = (p, q, w) => [(p[0] + q[0]) / 2 + ((p[0] + q[0]) / 2 - m[0]) * w, (p[1] + q[1]) / 2 + ((p[1] + q[1]) / 2 - m[1]) * w], e = ud(A, T, 0.14), g = ud(B, T, 0.14); x.beginPath(); x.moveTo(A[0], A[1]); x.quadraticCurveTo(e[0], e[1], u[0], u[1]); x.quadraticCurveTo(T[0], T[1], v[0], v[1]); x.quadraticCurveTo(g[0], g[1], B[0], B[1]); };
        return { d: t[2], tegn: () => {
          const tyk = Math.abs((b[0] - a[0]) * (t[1] - a[1]) - (b[1] - a[1]) * (t[0] - a[0])) / (hR * hR), kegle = klem(1 - tyk / 0.75, 0, 1); // set fra kanten har øret stadig tykkelse
          if (kegle > 0) this.rør(x, [[m[0], m[1], hR * 0.3 * kegle], [K.lerp(m[0], t[0], 0.5), K.lerp(m[1], t[1], 0.5), hR * 0.2 * kegle], [K.lerp(m[0], t[0], 0.9), K.lerp(m[1], t[1], 0.9), hR * 0.07 * kegle]], [pal.lag[1], pal.lag[2]], kant * 0.5, 0.3);
          x.lineJoin = x.lineCap = "round"; bue(a, t, b, 0.16); x.lineTo(c[0], c[1]); x.closePath(); const bagfra = n(0.8, s * 0.3, 0.1) <= 0; x.fillStyle = x.strokeStyle = pal.lag[bagfra ? 1 : 2]; x.fill(); x.lineWidth = L(0.5, hR * 0.07); x.stroke();
          bue(a, t, b, 0.16); x.lineWidth = L(0.4, kant * 1.2); x.strokeStyle = pal.kant; x.globalAlpha *= 0.55; x.stroke(); x.globalAlpha /= 0.55;
          if (n(0.8, s * 0.3, 0.1) > 0) {
            const f = (p, w) => [K.lerp((a[0] + b[0]) / 2, p[0], w), K.lerp((a[1] + b[1]) / 2, p[1], w)], A = f(a, 0.68), B = f(b, 0.7), T = f(t, 0.8); bue(A, T, B, 0.18); x.closePath(); x.fillStyle = pal.snude; x.fill();
            if (hR > 7) { x.globalAlpha *= 0.4; x.fillStyle = pal.snudeM; const g = f(t, 0.32); x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(g[0], g[1]); x.lineTo(B[0], B[1]); x.closePath(); x.fill(); x.globalAlpha /= 0.4; x.strokeStyle = pal.creme; x.lineWidth = L(0.5, hR * 0.035); x.lineCap = "round"; x.beginPath(); for (let i = 0; i < 4; i++) { const u = K.lerp(0.15, 0.7, i / 3), p = [K.lerp(A[0], B[0], u), K.lerp(A[1], B[1], u)], e = f(t, 0.48 - i * 0.06); x.moveTo(p[0], p[1]); x.lineTo(K.lerp(p[0], e[0], 0.75), K.lerp(p[1], e[1], 0.75)); } x.stroke(); }
          }
        } };
      }).sort((a, b) => a.d - b.d);
      const bag = ører.filter((e) => e.d < hc[2]), for_ = ører.filter((e) => e.d >= hc[2]), front = n(1, 0, -0.1);
      bag.forEach((e) => e.tegn());
      // rundt hoved med fyldige kinder
      const kl = [H(0.18, 0.5, -0.3), H(0.18, -0.5, -0.3)];
      this.rør(x, [[kl[0][0], kl[0][1], hR * 0.72], [hc[0], hc[1], hR], [kl[1][0], kl[1][1], hR * 0.72]], rør, kant);
      for_.forEach((e) => e.tegn());
      x.save(); x.beginPath(); for (const [p, r] of [[hc, 1], [kl[0], 0.72], [kl[1], 0.72]]) { x.moveTo(p[0] + hR * r, p[1]); x.arc(p[0], p[1], hR * r, 0, TAU); } x.clip();
      if (hR > 5) for (const s of [1, -1]) if (n(0.45, s * 0.6, -0.6) > -0.05) this.plet(x, H(0.5, s * 0.42, -0.5), hR * 0.6, pal.creme, pal.creme0, 1, 0.95);
      x.restore();
      // striber i panden og på kinderne
      const st = (l, b, a) => { if (l.every((p) => n(...p) > 0.06)) stribe(x, l.map((p) => H(...p)), hR * b, a); };
      for (const l of [-0.26, 0, 0.26]) st([[0.74, l * 0.8, 0.62], [0.5, l * 1.1, 0.86], [0.12, l * 1.5, 0.98]], 0.12, 0.68);
      if (hR > 5) for (const s of [1, -1]) { st([[0.62, s * 0.74, 0.0], [0.36, s * 0.92, 0.0], [0.05, s * 1.0, 0.08]], 0.1, 0.6); st([[0.55, s * 0.8, -0.26], [0.28, s * 0.98, -0.3], [0.0, s * 1.06, -0.24]], 0.1, 0.6); st([[0.5, s * 0.5, 0.7], [0.2, s * 0.72, 0.66]], 0.1, 0.5); }
      if (stor && hR > 14) { x.lineCap = "round"; x.lineWidth = L(0.5, hR * 0.03); for (const [f, a, m] of [[pal.lys, 0.24, 0], [pal.stribe, 0.14, 1]]) { x.strokeStyle = f; x.globalAlpha = a; x.beginPath(); for (let i = m; i < 90; i += 2) { const v = ((i * 0.6180339) % 1) * TAU, u = ((i * 0.7548777) % 1) * 1.7 - 0.7, r = Math.sqrt(L(0, 1 - u * u)), p = [Math.cos(v) * r, Math.sin(v) * r, u]; if (p[0] > 0.62 && p[2] < 0.5 || n(...p) < 0.08) continue; const A = H(...p), B = H(p[0] - 0.13, p[1] * 1.08, p[2] - 0.02); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); } x.stroke(); } x.globalAlpha = 1; }
      // snude
      if (front > -0.35) {
        const m1 = H(0.86, 0.2, -0.3), m2 = H(0.86, -0.2, -0.3), hg = H(0.7, 0, -0.56), ny = H(1.08, 0, -0.1), M = o.mund > 0.05 && front > -0.1;
        this.rør(x, [[hg[0], hg[1], hR * 0.29]], [pal.cremeS, pal.cremeS, pal.creme], 0, 0.7);
        if (M) { const m = H(0.95, 0, -0.52 - o.mund * 0.12), a = H(0.9, 0.3, -0.5), b = H(0.9, -0.3, -0.5), w = L(hR * 0.12, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.44), h = hR * 0.38 * o.mund * (0.55 + 0.45 * Math.abs(front)); x.fillStyle = this.farve("#4a1614"); x.beginPath(); x.moveTo(m[0] - w, m[1] - h * 0.55); x.quadraticCurveTo(m[0], m[1] - h * 0.25, m[0] + w, m[1] - h * 0.55); x.bezierCurveTo(m[0] + w * 0.95, m[1] + h * 0.9, m[0] + w * 0.4, m[1] + h * 1.1, m[0], m[1] + h * 1.1); x.bezierCurveTo(m[0] - w * 0.4, m[1] + h * 1.1, m[0] - w * 0.95, m[1] + h * 0.9, m[0] - w, m[1] - h * 0.55); x.fill(); if (o.tunge > 0.1 || o.mund > 0.3) el([m[0], m[1] + h * 0.62], w * 0.55, h * 0.42, this.farve("#ea7f86")); }
        this.rør(x, [[m1[0], m1[1], hR * 0.3], [m2[0], m2[1], hR * 0.3]], [pal.cremeS, pal.cremeS, pal.creme], 0, 0.75);
        if (front > -0.2) {
          if (hR > 6) { const c = H(1.06, 0, -0.32), u = [1, -1].map((s) => [H(1.0, s * 0.14, -0.47), H(0.9, s * 0.32, -0.34)]); x.strokeStyle = pal.streg; x.lineCap = "round"; x.lineWidth = L(0.6, hR * 0.05); x.beginPath(); x.moveTo(ny[0], ny[1]); x.lineTo(c[0], c[1]); for (const [a, b] of u) { x.moveTo(c[0], c[1]); x.quadraticCurveTo(a[0], a[1], b[0], b[1]); } x.stroke(); }
          const w = hR * 0.155, h = hR * 0.115; x.fillStyle = pal.snudeM; x.beginPath(); x.moveTo(ny[0] - w, ny[1] - h * 0.6); x.quadraticCurveTo(ny[0], ny[1] - h * 1.3, ny[0] + w, ny[1] - h * 0.6); x.quadraticCurveTo(ny[0] + w * 0.7, ny[1] + h * 0.6, ny[0], ny[1] + h * 1.1); x.quadraticCurveTo(ny[0] - w * 0.7, ny[1] + h * 0.6, ny[0] - w, ny[1] - h * 0.6); x.fill(); if (hR > 6) el([ny[0], ny[1] - h * 0.25], w * 0.72, h * 0.6, pal.snude);
        }
        if (hR > 9) { x.strokeStyle = this.farve("#fff6e6", 0.7); x.lineCap = "round"; x.lineWidth = L(0.5, hR * 0.022); for (const s of [1, -1]) for (const [u, v] of [[-0.2, 0.1], [-0.3, -0.08], [-0.4, -0.28]]) { const a = H(0.92, s * 0.32, u), b = H(0.75, s * 1.5, u + v), c = H(0.95, s * 0.95, u + v * 0.3 + 0.06); x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(c[0], c[1], b[0], b[1]); x.stroke(); } }
      }
      // øjne: hvidt, stor ravgul iris, stor pupil og to glimt. Lukkede øjne er glade buer
      for (const s of [1, -1]) {
        const v = n(0.8, s * 0.42, 0.24); if (v < 0.03) continue;
        const p = H(0.84, s * 0.4, 0.14), r = hR * 0.31, å = klem(o.øje, 0, 1.35), kn = Math.min(1, 0.38 + v);
        if (å < 0.2) { const a = H(0.8, s * 0.16, 0.06), b = H(0.74, s * 0.66, 0.04), c = H(0.78, s * 0.42, 0.56); x.strokeStyle = pal.streg; x.lineCap = "round"; x.lineWidth = L(0.8, hR * 0.09); x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(c[0], c[1], b[0], b[1]); x.stroke(); continue; }
        const h = r * Math.min(1.15, å) * (0.8 + 0.2 * kn), w = r * 0.88 * kn, f = H(1, s * 0.34, 0.14), px = (f[0] - p[0]) * 0.3, py = (f[1] - p[1]) * 0.3;
        if (r < 2.4) { el(p, L(0.9, w * 1.12), L(0.8, h * 1.1), k.lyser ? "#e8f59a" : this.farve("#fffaf0")); el([p[0] + px, p[1] + py], L(0.7, w * 0.74), L(0.65, h * 0.8), "#24120c"); continue; }
        el([p[0], p[1] - h * 0.05], w * 1.12, h * 1.11, pal.streg); el(p, w, h, k.lyser ? "#dff08a" : this.farve("#fffaf0"));
        x.save(); x.beginPath(); x.ellipse(p[0], p[1], w, h, 0, 0, TAU); x.clip(); const c = [p[0] + px, p[1] + py + h * 0.05], ir = r * 0.72;
        el(c, ir * kn, ir, k.lyser ? "#b9d95a" : this.farve("#5f3410")); el([c[0], c[1] + ir * 0.1], ir * kn * 0.88, ir * 0.86, pal.øje); el(c, ir * kn * klem(0.42 + o.pup * 0.34, 0.3, 0.86), ir * klem(0.56 + o.pup * 0.24, 0.4, 0.88), "#140a08"); x.restore();
        el([c[0] - ir * 0.3 * kn, c[1] - ir * 0.4], L(0.5, r * 0.2), L(0.5, r * 0.2), "rgba(255,255,255,.96)"); if (r > 4) el([c[0] + ir * 0.3 * kn, c[1] + ir * 0.36], r * 0.09, r * 0.09, "rgba(255,255,255,.75)");
        if (r > 3.5) { const a = H(0.72, s * 0.2, 0.66), b = H(0.62, s * 0.62, 0.62), e = H(0.7, s * 0.42, 0.82 + klem(å - 1, 0, 0.3) * 0.4); x.strokeStyle = pal.stribe; x.globalAlpha *= 0.8; x.lineCap = "round"; x.lineWidth = hR * 0.07; x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(e[0], e[1], b[0], b[1]); x.stroke(); x.globalAlpha /= 0.8; }
      }
    }
    skygge(k) { // blød skygge på underlaget; bliver mindre og lysere, når katten er i luften
      const S = k.S * k.def.størrelse, sk = k.krop.sk, ca = Math.cos(k.ang), sa = Math.sin(k.ang), gz = k.bund ?? k.z, h = Math.max(0, k.z + sk.o.løft * S + (k.hæv || 0) - gz), f = klem(1 - h * 0.45, 0.35), q = S * this.s;
      const l = sk.pt.map((p, i) => { const w = this.pr.p(k.x + (p[0] * ca - p[1] * sa) * S + 0.03, k.y + (p[0] * sa + p[1] * ca) * S + 0.02, gz); return [w[0], w[1], sk.r[i] * q * 1.12 * f]; });
      const x0 = Math.min(...l.map((p) => p[0] - p[2])), x1 = Math.max(...l.map((p) => p[0] + p[2])), y0 = Math.min(...l.map((p) => p[1] - p[2])), y1 = Math.max(...l.map((p) => p[1] + p[2]));
      this.ting({ x: k.x, y: k.y, z: gz, r: 0.075 * S, i: k.gem }, [x0 - 2, y0 - 2, x1 + 2, y1 + 2], (x) => { for (const [e, a] of [[1.45, 0.05], [1.28, 0.06], [1.12, 0.07], [0.95, 0.09]]) { x.globalAlpha = a * f * (k.synlig ?? 1) * 1.4; this.rør(x, l.map((p) => [p[0], p[1], p[2] * e]), ["#04080a", "#04080a"], 0, 0); } x.globalAlpha = 1; });
    }

    // --- enkle former til rekvisitter, alt i meter
    kugle(x, X, Y, Z, r, f, kant = 0.4) { const p = this.P(X, Y, Z), R = r * this.s; this.rør(x, [[p[0], p[1], R]], [this.farve(K.mix(f, "#000000", 0.5)), this.farve(K.mix(f, "#000000", 0.22)), this.farve(f), this.farve(K.mix(f, "#ffffff", 0.28))], kant); }
    skive(x, X, Y, Z, r, f, a = 1) { const p = this.P(X, Y, Z), e = this.pr; x.fillStyle = this.farve(f, a); x.beginPath(); x.ellipse(p[0], p[1], r * this.s, r * this.s * e.P, 0, 0, TAU); x.fill(); }
    flade(x, l, f, a = 1, kant = null) { x.fillStyle = this.farve(f, a); x.beginPath(); l.forEach((q, i) => { const p = this.P(q[0], q[1], q[2] || 0); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.closePath(); x.fill(); if (kant) { x.strokeStyle = this.farve(kant); x.lineWidth = Math.max(0.5, 0.012 * this.s); x.stroke(); } }
    streg(x, l, b, f, a = 1) { x.strokeStyle = this.farve(f, a); x.lineWidth = Math.max(0.6, b * this.s); x.lineCap = x.lineJoin = "round"; x.beginPath(); l.forEach((q, i) => { const p = this.P(q[0], q[1], q[2] || 0); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke(); }
    // Kasse med midte (X, Y), bund Z, mål b × d × h og drejning v. dele: "bag", "for" eller begge
    kasse(x, X, Y, Z, b, d, h, v, f, { top = true, del = null, topfarve = null } = {}) {
      const c = Math.cos(v), s = Math.sin(v), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [X + (i * b * c - j * d * s) / 2, Y + (i * b * s + j * d * c) / 2]), e = this.pr;
      for (let i = 0; i < 4; i++) { const a = q[i], n = q[(i + 1) % 4], nx = n[1] - a[1], ny = -(n[0] - a[0]), l = Math.hypot(nx, ny) || 1, syn = (nx / l) * e.sn + (ny / l) * e.cs; if (del === "bag" ? syn > 0 : syn <= 0) continue; const m = del === "bag" ? 0.38 : 0.34 - 0.2 * Math.abs(syn) + (nx > 0 ? 0 : 0.04); this.flade(x, [[...a, Z], [...n, Z], [...n, Z + h], [...a, Z + h]], K.mix(f, "#000000", m)); }
      if (top && del !== "bag") this.flade(x, q.map((p) => [...p, Z + h]), topfarve || f);
      return q;
    }
    tekst(x, t, X, Y, Z, h, f, a = 1) { const p = this.P(X, Y, Z); x.globalAlpha = a; x.fillStyle = f; x.font = `700 ${Math.max(6, h * this.s).toFixed(1)}px system-ui, sans-serif`; x.textAlign = "center"; x.fillText(t, p[0], p[1]); x.globalAlpha = 1; }
    skærmfelt(X, Y, Z, r) { const p = this.P(X, Y, Z), q = r * this.s; return [p[0] - q, p[1] - q, p[0] + q, p[1] + q]; }
  };
};
