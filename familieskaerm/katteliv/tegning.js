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
      if (!p) { if (this.paletter.size > 80) this.paletter.clear(); p = {}; for (const [k, v] of Object.entries(def.farver)) p[k] = this.farve(v); p.kant = this.farve(K.mix(def.farver.mørk, "#1a0c06", 0.35)); p.lag = [0.16, 0.42, 0.7, 1].map((t) => this.farve(K.mix(def.farver.base, def.farver.lys, t * 0.9))); p.skygge = this.farve(K.mix(def.farver.base, def.farver.mørk, 0.55)); p.pote = this.farve(K.mix(def.farver.creme, def.farver.lys, 0.25)); p.cremeS = this.farve(K.mix(def.farver.creme, def.farver.base, 0.35)); this.paletter.set(n, p); }
      return p;
    }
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

    // --- katten
    kat(k) {
      const s = this.s, S = k.S * k.def.størrelse, q = S * s, ca = Math.cos(k.ang), sa = Math.sin(k.ang), sk = k.krop.sk, z0 = k.z + sk.o.løft * S + (k.hæv || 0);
      const P = (p) => this.P(k.x + (p[0] * ca - p[1] * sa) * S, k.y + (p[0] * sa + p[1] * ca) * S, z0 + p[2] * S), D3 = (v) => [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca, v[2]], V = this.V;
      const pal = this.palet(k.def), kant = klem(q * 0.0065, 0.35, 1.3), dele = [], lille = q < 75;
      const rør = [pal.kant, pal.skygge, ...pal.lag];
      // krop
      const kp = sk.pt.map(P), kr = kp.map((p, i) => [p[0], p[1], sk.r[i] * q]), ned = D3(sk.ned), mave = dot(ned, V);
      const dyb = (l) => l.reduce((a, p) => a + p[2], 0) / l.length;
      dele.push([dyb(kp), (x) => {
        this.rør(x, kr, rør, kant);
        if (mave > -0.25) { const m = klem(mave + 0.3), l = sk.pt.slice(1, 7).map((p, i) => P([p[0] + sk.ned[0] * sk.r[i + 1] * 0.42, p[1] + sk.ned[1] * sk.r[i + 1] * 0.42, p[2] + sk.ned[2] * sk.r[i + 1] * 0.42])); this.rør(x, l.map((p, i) => [p[0], p[1], sk.r[i + 1] * q * (0.42 + 0.3 * m) * [0.8, 1, 1.05, 1, 0.9, 0.75][i]]), [pal.cremeS, pal.cremeS, pal.creme], 0, 0.6); }
        // striber på tværs af ryggen, kun hvor pelsen vender mod os
        x.strokeStyle = pal.stribe; x.lineCap = "round"; x.globalAlpha = 0.72;
        const nS = lille ? 4 : 7; for (let j = 0; j < nS; j++) {
          const u = 0.35 + (j / (nS - 1)) * 5.1, i = Math.min(5, Math.floor(u)), f = u - i, c = [0, 1, 2].map((e) => K.lerp(sk.pt[i][e], sk.pt[i + 1][e], f)), r = K.lerp(sk.r[i], sk.r[i + 1], f) * 0.985, φ = K.lerp(sk.ret[i], sk.ret[i + 1], f), op = [-sk.ned[0], -sk.ned[1], -sk.ned[2]], ty = [-Math.sin(φ), Math.cos(φ), 0], si = sk.o.roll ? [0, Math.cos(sk.o.roll), Math.sin(sk.o.roll)] : ty;
          x.lineWidth = Math.max(0.6, q * (j % 2 ? 0.0105 : 0.0145)); x.beginPath(); let ny = true;
          for (let a = -1.2; a <= 1.21; a += 0.3) { const co = Math.cos(a), sn = Math.sin(a), n = [0, 1, 2].map((e) => op[e] * co + si[e] * sn); if (dot(D3(n), V) < 0.12) { ny = true; continue; } const w = P([c[0] + n[0] * r - Math.abs(a) * 0.006, c[1] + n[1] * r, c[2] + n[2] * r]); ny ? x.moveTo(w[0], w[1]) : x.lineTo(w[0], w[1]); ny = false; }
          x.stroke();
        }
        if (dot(D3([-sk.ned[0], -sk.ned[1], -sk.ned[2]]), V) > 0.2) { x.globalAlpha = 0.45; x.lineWidth = Math.max(0.7, q * 0.013); x.beginPath(); sk.pt.slice(0, 6).forEach((p, i) => { const w = P([p[0] - sk.ned[0] * sk.r[i], p[1] - sk.ned[1] * sk.r[i], p[2] - sk.ned[2] * sk.r[i]]); i ? x.lineTo(w[0], w[1]) : x.moveTo(w[0], w[1]); }); x.stroke(); }
        x.globalAlpha = 1;
      }]);
      // hale
      const hp = sk.hale.map(P); dele.push([dyb(hp) - 0.02, (x) => {
        this.rør(x, hp.map((p, i) => [p[0], p[1], sk.hr[i] * q]), rør, kant);
        x.strokeStyle = pal.stribe; x.globalAlpha = 0.7; x.lineWidth = Math.max(0.6, q * 0.012);
        for (let i = 2; i < 8; i += lille ? 2 : 1.5) { const a = hp[Math.floor(i)], b = hp[Math.min(8, Math.floor(i) + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, r = sk.hr[Math.floor(i)] * q * 0.85; x.beginPath(); x.moveTo(a[0] - (dy / l) * r, a[1] + (dx / l) * r); x.lineTo(a[0] + (dy / l) * r, a[1] - (dx / l) * r); x.stroke(); }
        x.globalAlpha = 1;
      }]);
      // ben og poter
      for (const b of sk.ben) {
        const p = b.p.map(P), r = b.forben ? [0.027, 0.0205, 0.0175] : [0.043, 0.024, 0.0175];
        dele.push([dyb(p) + (b.p[2][2] > sk.pt[3][2] ? 0.12 : -0.05), (x) => { this.rør(x, p.map((e, i) => [e[0], e[1], r[i] * q]), rør, kant); const f = p[2]; this.rør(x, [[f[0], f[1], 0.0185 * q]], [pal.kant, pal.pote, pal.creme], 0, 0.8); }]);
      }
      // hoved
      const H = (f, l, u, r = sk.hr0) => { const e = [0, 1, 2].map((i) => sk.hoved[i] + (sk.F[i] * f + sk.V[i] * l + sk.U[i] * u) * r); return P(e); };
      const n = (f, l, u) => { const e = [0, 1, 2].map((i) => sk.F[i] * f + sk.V[i] * l + sk.U[i] * u), m = Math.hypot(...e); return dot(D3(e), V) / m; };
      const hc = P(sk.hoved), hR = sk.hr0 * q, hals = P(sk.pt[6]);
      if (k.def.klokke) { const m = [0, 1, 2].map((i) => K.lerp(sk.pt[6][i], sk.hoved[i], 0.45)), a = P(m), kl = P([m[0] + sk.F[0] * 0.045, m[1] + sk.F[1] * 0.045, m[2] - 0.03]); dele.push([K.lerp(hals[2], hc[2], 0.6) , (x) => { this.rør(x, [[a[0], a[1], 0.047 * q]], [pal.kant, this.farve("#4a2f22"), this.farve("#5d3c2b")]); this.rør(x, [[kl[0], kl[1], 0.016 * q]], [this.farve("#8a6a1c"), this.farve("#d9ae3c"), this.farve("#ffe28a")], 0.3); }]); }
      else dele.push([hals[2] + 0.001, (x) => this.rør(x, [[hals[0], hals[1], 0.05 * q], [hc[0], hc[1], 0.046 * q]], rör0(rør))]);
      dele.push([hc[2] + 0.03, (x) => this._hoved(x, k, { H, n, hc, hR, pal, rør, kant, q, o: sk.o })]);
      const bær = K.TILBEHØR ? [...Object.values(k.bærer || {}), ...(k.sløjfe && !K.påHovedet(k) ? ["hårsløjfe"] : [])] : [];
      for (const t of bær) { const T = K.TILBEHØR[t]; if (T) dele.push([T.dybde ? T.dybde(hc[2], dyb(kp)) : hc[2] + 0.06, (x) => T.tegn(this, x, { H, P, sk, q, hR, k, n })]); }
      dele.sort((a, b) => a[0] - b[0]);
      // felt på skærmen
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const m = q * (bær.length ? 0.36 : 0.13);
      for (const p of [...kp, ...hp, hc, ...sk.ben.map((b) => P(b.p[2]))]) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const felt = [x0 - m, y0 - m, x1 + m, y1 + m]; k.felt = felt; k.skærm = [hc[0], hc[1], hR];
      const rad = 0.075 * S;
      return { d: dyb(kp), felt, boks: { x: k.x, y: k.y, z: k.z, r: rad, i: k.gem }, tegn: (x) => { if (k.synlig < 1) x.globalAlpha = k.synlig; for (const e of dele) e[1](x); x.globalAlpha = 1; } };
      function rör0(r) { return [r[0], r[1], r[2], r[3]]; }
    }
    _hoved(x, k, { H, n, hc, hR, pal, rør, kant, o, q }) {
      const ører = [1, -1].map((s) => {
        const ryk = k.krop.øre[s > 0 ? 0 : 1] * 0.25, ø = klem(o.øre + ryk, -0.3, 1), a = H(0.32, s * 0.22, 0.86), b = H(-0.25, s * 0.95, 0.3), t = H(-0.02 - ø * 0.6, s * (0.88 + ø * 0.5), 1.62 - ø * 0.85), c = H(-0.35, s * 0.4, 0.75);
        return { d: t[2], tegn: () => {
          x.lineJoin = "round"; x.fillStyle = pal.lag[1]; x.strokeStyle = pal.kant; x.lineWidth = kant * 1.6; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(t[0], t[1]); x.lineTo(b[0], b[1]); x.lineTo(c[0], c[1]); x.closePath(); x.stroke(); x.fill(); this.rør(x, [[(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, hR * 0.3], [(a[0] + b[0] + c[0] + t[0] * 3) / 6, (a[1] + b[1] + c[1] + t[1] * 3) / 6, hR * 0.17], [t[0], t[1], hR * 0.05]], [pal.kant, pal.lag[1]], 0, 0);
          if (n(0.8, s * 0.3, 0.1) > 0.05) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], f = (p, w) => [m[0] + (p[0] - m[0]) * w, m[1] + (p[1] - m[1]) * w], A = f(a, 0.62), B = f(b, 0.62), T = f(t, 0.74); x.fillStyle = pal.snude; x.globalAlpha = 0.85; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(T[0], T[1]); x.lineTo(B[0], B[1]); x.closePath(); x.fill(); x.globalAlpha = 1; }
        } };
      }).sort((a, b) => a.d - b.d);
      const bag = ører.filter((e) => e.d < hc[2]), for_ = ører.filter((e) => e.d >= hc[2]);
      bag.forEach((e) => e.tegn());
      // hoved med små kinder
      const kl = [H(0.25, 0.42, -0.25), H(0.25, -0.42, -0.25)];
      this.rør(x, [[hc[0], hc[1], hR], ...kl.map((p) => [p[0], p[1], hR * 0.72])], rør, kant);
      for_.forEach((e) => e.tegn());
      // striber i panden
      x.strokeStyle = pal.stribe; x.lineCap = "round"; x.lineWidth = Math.max(0.6, hR * 0.13); x.globalAlpha = 0.75;
      for (const l of [-0.3, 0, 0.3]) if (n(0.35, l, 0.9) > 0.1) { const a = H(0.55, l * 0.75, 0.8), b = H(-0.05, l * 1.15, 0.99); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
      x.globalAlpha = 1;
      // snude
      const front = n(1, 0, -0.1);
      if (front > -0.35) {
        const m1 = H(0.86, 0.19, -0.26), m2 = H(0.86, -0.19, -0.26), hg = H(0.72, 0, -0.48);
        this.rør(x, [[m1[0], m1[1], hR * 0.29], [m2[0], m2[1], hR * 0.29]], [pal.cremeS, pal.cremeS, pal.creme], 0, 0.8); this.rør(x, [[hg[0], hg[1], hR * 0.24]], [pal.cremeS, pal.creme, pal.creme], 0, 0.8);
        if (o.mund > 0.05 && front > -0.1) { const m = H(0.98, 0, -0.5 - o.mund * 0.12), a = H(0.9, 0.3, -0.5), b = H(0.9, -0.3, -0.5), w = Math.max(hR * 0.1, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.42); x.fillStyle = this.farve("#5a1f1c"); x.beginPath(); x.ellipse(m[0], m[1], w, hR * 0.34 * o.mund * (0.55 + 0.45 * Math.abs(front)), 0, 0, TAU); x.fill(); if (o.tunge > 0.1 || o.mund > 0.6) { x.fillStyle = this.farve("#e98a8f"); x.beginPath(); x.ellipse(m[0], m[1] + hR * 0.12 * o.mund, w * 0.6, hR * 0.15 * o.mund, 0, 0, TAU); x.fill(); } }
        if (front > -0.2) { const p = H(1.09, 0, -0.08); x.fillStyle = pal.snude; x.beginPath(); x.ellipse(p[0], p[1], hR * 0.12, hR * 0.09, 0, 0, TAU); x.fill(); }
        if (hR > 9) { x.strokeStyle = this.farve("#fff6e6", 0.75); x.lineWidth = Math.max(0.5, hR * 0.025); for (const s of [1, -1]) for (const [u, v] of [[-0.16, 0.05], [-0.27, -0.12], [-0.38, -0.32]]) { const a = H(0.92, s * 0.32, u), b = H(0.75, s * 1.4, u + v); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } }
      }
      // øjne
      for (const s of [1, -1]) {
        const v = n(0.8, s * 0.42, 0.24); if (v < 0.03) continue;
        const p = H(0.82, s * 0.4, 0.2), r = hR * 0.235, å = klem(o.øje, 0, 1.35), kn = Math.min(1, 0.35 + v);
        if (å < 0.18) { const a = H(0.82, s * 0.2, 0.12), b = H(0.8, s * 0.6, 0.12), c = H(0.93, s * 0.42, 0.02); x.strokeStyle = pal.kant; x.lineWidth = Math.max(0.7, hR * 0.075); x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(c[0], c[1] + r * 0.2, b[0], b[1]); x.stroke(); continue; }
        const h = r * Math.min(1.12, å) * (0.8 + 0.2 * kn), w = r * kn;
        if (r < 1.7) { x.fillStyle = k.lyser ? "#e8f59a" : "#1c1210"; x.beginPath(); x.ellipse(p[0], p[1], Math.max(0.75, w * 1.05), Math.max(0.7, h * 1.05), 0, 0, TAU); x.fill(); continue; }
        x.fillStyle = pal.kant; x.beginPath(); x.ellipse(p[0], p[1], w * 1.14, h * 1.12, 0, 0, TAU); x.fill();
        x.fillStyle = k.lyser ? "#dff08a" : pal.øje; x.beginPath(); x.ellipse(p[0], p[1], w, h, 0, 0, TAU); x.fill();
        const f = H(1, s * 0.4, 0.2), px = (f[0] - p[0]) * 0.25, py = (f[1] - p[1]) * 0.25; x.fillStyle = "#120b09"; x.beginPath(); x.ellipse(p[0] + px, p[1] + py, w * klem(0.3 + o.pup * 0.5, 0.2, 0.82), h * klem(0.62 + o.pup * 0.25, 0.4, 0.86), 0, 0, TAU); x.fill();
        x.fillStyle = "rgba(255,255,255,.92)"; x.beginPath(); x.arc(p[0] - w * 0.3, p[1] - h * 0.36, Math.max(0.5, r * 0.24), 0, TAU); x.fill();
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
