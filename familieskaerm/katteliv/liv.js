// Liv: binder det hele sammen på skærmen. Tager imod geometri og lys fra familieskaerm.js, kører tiden og tegner.
export default (K) => {
  const { klem, rnd, lerp, afst } = K;

  K.Liv = class {
    constructor(host, cfg = {}) {
      this.host = host; this.cfg = { ...K.STANDARD, ...(cfg || {}) }; this.hus = new K.Huset(host, this.cfg); this.T = new K.Tegner(); this.fejl = [];
      this.ting = []; this.pufs = []; this.mærker = new Set(); this.skub = 0; this.spoler = false; this.udevejr = 1; this.udeZoner = ["terrasse", "terrasse", "plæne", "plæne", "forhave", "nordgang"]; this.døgn = { søvn: 1, fart: 1, nat: false }; this.g = { dark: 0, pr: null };
      this.gemt = {}; try { this.gemt = JSON.parse(localStorage.getItem(K.LAGER) || "{}"); } catch (e) { /* tomt lager */ }
      const i = this.gemt.ind || {}; this.ind = { tempo: i.tempo ?? this.cfg.activity, sjov: i.sjov ?? this.cfg.fun, fra: new Set(i.fra ?? this.cfg.off), fart: 1, pause: i.pause ?? this.cfg.on_saver };
      this.katte = K.KATTE.map((d, n) => new K.Kat({ ...d, navn: this.cfg.names?.[n] || d.navn }, this, n)); this.motor = new K.Motor(this); this.panel = new K.Panel(this); this.pause = new K.Pause(this);
      for (const k of this.katte) { k.sløjfe = !!k.def.sløjfe && K.sløjfetid(this.nu(), this.cfg.bow); k.tørklæde = K.tørklædetid(this.tid(), this.cfg.scarf); }
      this.levn = new K.Levn(this, this.gemt.levn);
      const m = this.gemt.motor || {}; for (const n of ["venner", "senest", "lag", "set", "historik"]) if (m[n]) this.motor[n] = m[n];
      for (const k of this.katte) { const q = this.gemt.katte?.[k.id]; if (q) { Object.assign(k.d, q.d); k.vaner = q.v || {}; } }
    }
    // --- tid
    nu() { return Date.now() + this.skub; }
    tid() { return new Date(this.nu()); }
    // --- fra skærmen: ny geometri, nyt lys eller nye tilstande
    attach(g) {
      const nyt = !this.verden || this.hs !== g.hs; this.g = g; g.sol = g.sky?.sun ?? 0;
      if (nyt) { this.hs = g.hs; this.verden = new K.Verden(g.hs, g.real); }
      const p = g.pr, n = [p.s, p.s0, ...p.p(0, 0, 0), g.W, g.H, g.d].map((v) => (+v).toFixed(2)).join(); if (nyt || n !== this.geoNøgle) { this.geoNøgle = n; this.T.geo(g, this.verden); }
      const z = p.s / p.s0; this.S = lerp(2.3, 1.65, klem((z - 1) / 2)) * this.cfg.size; for (const k of this.katte) k.S = this.S * (k.vokset || 1);
      this.toner = new Map(); this.levn.voks(); this.opdater();
      if (nyt) { this.ting = []; this._pladsér(); }
      const c = this.T.c, m = this.host.shadowRoot.getElementById("fscat"); c.style.cssText = `position:absolute;left:0;top:0;width:${g.W}px;height:${g.H}px;pointer-events:none`; if (m && m !== c) { m.replaceWith(c); } c.id = "fscat";
      if (!this._klik) { this.panel.lyt(this.host.shadowRoot); this._klik = (e) => this.tryk(e); this.host.shadowRoot.addEventListener("click", this._klik, true); for (const n of ["pointerdown", "pointermove"]) this.host.shadowRoot.addEventListener(n, (e) => { if (n === "pointerdown" || e.buttons) this.levn.rør(e); }, { passive: true, capture: true }); }
      this._start();
    }
    opdater() { // årstid, døgnrytme og nyt fra huset
      const g = this.g, nu = this.tid(); g.nu = nu; this.hus.læs(g, nu); const h = this.hus.nu; if (h.regn) this.senestRegn = this.nu(); if (h.nat !== undefined) g.night = h.nat;
      this.mærker = K.mærkedage(nu, h); for (const k of ["regn", "sne", "torden", "frost", "varmt", "koldt", "blæst", "tåge", "sneLigger", "skrald", "gæster", "rejse", "tv", "støvsuger", "opvask", "tesla"]) if (h[k]) this.mærker.add(k);
      const t = nu.getHours() + nu.getMinutes() / 60, kurve = [[0, 2.6, 0.45], [4, 2.4, 0.6], [5.5, 0.8, 1.5], [8, 0.8, 1.3], [10, 1.5, 0.8], [14, 1.9, 0.7], [16, 1.1, 1.1], [19, 0.75, 1.4], [21.5, 1, 1.1], [23, 2, 0.7], [24, 2.6, 0.45]]; let i = 0; while (kurve[i + 1][0] <= t && i < kurve.length - 2) i++; const [a, b] = [kurve[i], kurve[i + 1]], u = (t - a[0]) / (b[0] - a[0]);
      this.døgn = { søvn: lerp(a[1], b[1], u) / Math.max(0.3, this.ind.tempo) * (h.regn ? 1.25 : 1), fart: lerp(a[2], b[2], u) * this.ind.tempo, nat: t < 5 || t >= 23 };
      const bløde = h.ude == null ? 0.8 : h.ude < -8 ? 0.15 : h.ude < 2 ? 0.4 : h.ude < 8 ? 0.6 : h.ude > 29 ? 0.6 : 1; this.udevejr = h.torden ? 0 : h.regn ? 0.05 : bløde * (h.blæst ? 0.5 : 1) * (this.døgn.nat ? 0.45 : 1) * (h.nat ? 0.7 : 1) * (this.verden?.ægte ? 1 : 0);
      for (const [n, d] of this.hus.nyt()) if (!this.spoler) this.motor.hændelse(n, d);
      if (this.verden) this._pynt();
    }
    _pynt() { // det, der bare er der: pynt, robotstøvsuger, tv-lys. Kun i det rigtige hus
      const h = this.hus.nu, l = this.verden.ægte ? [...K.pynt(this.mærker, h, this.g), ...this.levn.pynt()] : [];
      if (h.støvsuger && this.verden.ægte) l.push({ id: "robot", type: "robot", ...(this.robot || this.verden.gulv("Alrum")), z: 0, v: rnd(0, 6), skala: 1 });
      if (h.tv) { const s = h.tvRum === "Værelse 10" ? { x: 10.6, y: 1.9 } : { x: 24.6, y: 6.6 }; l.push({ id: "tvlys", type: "tvlys", ...s, z: 0, stor: h.tvRum === "Værelse 10" ? 1.1 : 1.9 }); }
      const ønsket = new Map(l.map((e) => [e.id, e])); for (const p of this.ting) if (p.id && !ønsket.has(p.id)) p.ud = p.ud || 1; else if (p.id) ønsket.delete(p.id);
      for (const e of ønsket.values()) this.nyTing(e.type, e, e);
      this.robot = this.ting.find((p) => p.id === "robot" && !p.ud) || null;
    }
    _pladsér() { // hvor kattene er, når skærmen tændes
      const v = this.verden; for (const k of this.katte) { const q = this.gemt.katte?.[k.id]?.p, pl = q && v.plads[q.on]; k.scene = null; k.on = null; if (pl && v.pladser.includes(pl) && !this.katte.some((e) => e !== k && e.on === pl)) k.stil(pl); else { const p = (q && v.nav.fri(q.x, q.y)) || v.gulv(v.rum.some((r) => r.name === "Alrum") ? K.vælg(["Alrum", "Opholdsstue"]) : v.rum[0].name) || { x: 1, y: 1 }; k.stil({ x: p.x, y: p.y, z: 0 }); } if (!k.måUde && k.ude) k.stil({ ...v.gulv(v.rum[0].name), z: 0 }); }
      this.motor.scener = []; this.motor.kø = []; this.spol(150);
    }
    midt(rum) { const r = this.verden.rumVed ? this.verden.rum.find((r) => r.name === rum) : null; return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : { x: -99, y: -99 }; }
    spol(sek) { // lad tiden gå uden at tegne, så livet er i gang, når nogen kigger
      this.spoler = true; for (let t = 0; t < sek; t += 0.12) this.trin(0.12); this.spoler = false; this.pufs = [];
    }
    // --- rekvisitter og partikler
    nyTing(type, sted, mere = {}) { const p = { x: sted.x, y: sted.y, z: sted.z || 0, v: 0, ...mere, type, t: 0, ind: 0 }; delete p.plads; if (!K.TING[type]) { this.fejl.push("ukendt ting: " + type); p.type = "bold"; } this.ting.push(p); return p; }
    puf(type, sted, n = 6) {
      if (this.spoler || this.pufs.length > 24) return; const D = K.PARTIKLER[type]; if (!D) return; const kat = !!sted.krop, S = this.S / 2, z = (sted.z || 0) + (kat ? 0.27 * this.S * sted.def.størrelse * (/^(kugle|side|ryg|superkat|hoved_ud|poter|brød|lig|flad)/.test(sted.krop.navn) ? 0.6 : 1.15) + sted.hæv : 0.05), x = sted.x + (kat && D.t ? Math.cos(sted.ang) * sted.næse * 0.8 : 0), y = sted.y + (kat && D.t ? Math.sin(sted.ang) * sted.næse * 0.8 : 0);
      const zz = D.t || !kat ? z : (sted.z || 0) + 0.05; this.pufs.push({ D, t: 0, x, y, z: zz, l: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: rnd(-1, 1) * D.sp * S, vy: rnd(-1, 1) * D.sp * S, vz: D.op * rnd(0.6, 1.3) * S, o: D.t ? rnd(0, 0.1) : 0, n: K.heltal(0, 9), r: rnd(0.7, 1.3) })) });
    }
    støv(k, n = 4) { this.puf(k.ude && this.hus.nu.sneLigger ? "sne" : "støv", { x: k.x, y: k.y, z: k.z }, n); }
    gabte(k) { for (const q of this.katte) if (q !== k && afst(q, k) < 5 && !q.sover && K.chance(0.55)) q.gabSmitte = this.motor.uret + 0.5; }
    // --- løkken
    trin(dt) {
      this.motor.trin(dt);
      for (const k of this.katte) k.trin(dt); if (!this.spoler) this.levn.trin(dt);
      for (const p of this.ting) { p.t += dt; p.ind = Math.min(1, p.ind + dt * 3.5); K.TING[p.type].trin?.(p, dt, this); if (p.levetid && p.t > p.levetid) p.ud = p.ud || 1; if (p.ud) p.ud -= dt * 2.2; if (p.væk || p.ud < 0) p.død = true; }
      if (this.ting.some((p) => p.død)) this.ting = this.ting.filter((p) => !p.død); if (this.ting.length > 90) this.ting.splice(0, this.ting.length - 90);
      for (const f of this.pufs) { f.t += dt; for (const q of f.l) { q.vz -= (f.D.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z = Math.max(-f.z, q.z + q.vz * dt); if (f.D.t) q.vx *= 1 - dt; } }
      this.pufs = this.pufs.filter((f) => f.t < f.D.liv * 1.2);
    }
    _start() {
      if (this.raf) return; const step = (ts) => {
        const c = this.T.c; if (!c.isConnected) { this.raf = null; this.gem(); this.væk = Date.now(); return; }
        this.raf = requestAnimationFrame(step); if (this.host.saver || document.hidden) { this.væk = this.væk || Date.now(); this.sidst = ts; return; }
        if (this.væk) { const v = (Date.now() - this.væk) / 1000; this.væk = 0; this.sidst = ts; if (v > 25) this.spol(Math.min(150, v)); }
        const ms = ts - (this.sidst ?? ts - 33); if (ms < (this.rolig ? 62 : 31)) return; this.sidst = ts; const t0 = performance.now();
        try { let dt = Math.min(0.1, ms / 1000) * this.ind.fart; if (this.ind.fart !== 1) this.skub += dt * 1000 - Math.min(100, ms); while (dt > 0) { const q = Math.min(0.1, dt); this.trin(q); dt -= q; } this.tegn(); this.panel?.tik(); } catch (e) { console.error("Katteliv:", e); this.fejl.push(String(e.message)); if (this.fejl.length > 40) { cancelAnimationFrame(this.raf); this.raf = null; } }
        this.ms = lerp(this.ms || 5, performance.now() - t0, 0.05); this.rolig = !this.motor.scener.some((s) => s.akt.spek) && this.ting.every((p) => p.id && p.type !== "robot") && !this.pufs.length && this.katte.every((k) => k.krop.fart < 0.02 && /^(kugle|side|ryg|superkat|hoved_ud|poter_øjne|brød|lig|sid)$/.test(k.krop.navn));
        if (!(ts - (this.tjek || 0) < 20000)) { this.tjek = ts; this.opdater(); } if (this.skalGemme && ts - (this.gemtT || 0) > 20000) { this.gemtT = ts; this.gem(); }
      };
      this.raf = requestAnimationFrame(step);
    }
    // --- lyset på et sted, som en tone der ganges på farverne
    tone(p) {
      const v = this.verden, r = v.rumVed(p.x, p.y), n = r ? r.name : "ude"; let t = this.toner.get(n); if (t) return t; const g = this.g, h = this.hus.nu, m = g.dark ?? 0;
      if (!r) { const q = g.sky || { day: 1 }, d = klem(q.day ?? 1), sk = q.clear === false ? 0.86 : 1; t = [lerp(0.4, 1.02 * sk, d), lerp(0.47, 0.99 * sk, d), lerp(0.64, 0.95 * (q.clear === false ? 0.93 : 1), d)]; const gl = klem(q.gold ?? 0); t = [t[0] * (1 + gl * 0.05), t[1] * (1 - gl * 0.06), t[2] * (1 - gl * 0.2)]; }
      else { const ly = klem((h.lys?.[n] || 0) / 70), a = [lerp(0.96, 0.4, m), lerp(0.97, 0.46, m), lerp(0.97, 0.6, m)], b = [1.04, 0.97, 0.84]; t = a.map((x, i) => lerp(x, Math.max(x, b[i]), ly > 0 ? 0.55 + ly * 0.45 : 0)); }
      t.mørk = (t[0] + t[1] + t[2]) / 3 < 0.62; this.toner.set(n, t); return t;
    }
    tegn() {
      const T = this.T, l = []; T.ryd(); T.ved(null, 1);
      const pt = (p, tegn, off = 0) => { const D = K.TING[p.type], pop = p.ud ? klem(p.ud) : p.ind < 1 ? 1 - (1 - p.ind) ** 3 * 1 : 1, k = D.fast ? 1 : (p.skala ?? this.S / 2) * Math.max(0.02, pop); return { d: T.P(p.x, p.y, p.z)[2] + off + (p.over || 0), f: () => { T.tone = p.lys || this.tone(p); T.ved(p, k); const felt = D.felt ? D.felt(T, p) : T.skærmfelt(p.x, p.y, p.z + (D.r > 0.9 && !D.bund ? D.r * 0.35 : 0), D.r * 1.15); T.ting({ x: p.x, y: p.y, z: p.z, r: 0.12 }, felt, (x) => { if (D.fast && pop < 1) x.globalAlpha = pop; tegn(T, x, p); x.globalAlpha = 1; }, D.frit || p.frit); T.ved(null, 1); } }; };
      const bund = this.ting.filter((p) => K.TING[p.type].bund); for (const p of bund) pt(p, K.TING[p.type].tegn).f();
      for (const k of this.katte) { T.tone = this.tone(k); k.lyser = T.tone.mørk && k.krop.nu.øje > 0.6; if (k.synlig > 0.02) T.skygge(k); }
      for (const p of this.ting) { const D = K.TING[p.type]; if (D.bund) continue; l.push(pt(p, D.tegn, D.for ? -0.45 : 0)); if (D.for) l.push(pt(p, D.for, 0.45)); }
      for (const k of this.katte) { if (k.synlig <= 0.02) continue; T.tone = this.tone(k); const q = T.kat(k); l.push({ d: q.d + (k.over || 0), f: () => { T.tone = this.tone(k); T.ting(q.boks, q.felt, q.tegn); } }); }
      l.sort((a, b) => a.d - b.d).forEach((e) => e.f());
      for (const f of this.pufs) this._puf(f);
    }
    _puf(f) {
      const T = this.T, D = f.D, S = this.S / 2; T.tone = D.t || D.f === "#ffe08a" ? [1, 1, 1] : this.tone(f); T.ting({ x: f.x, y: f.y, z: f.z, r: 0.2 }, T.skærmfelt(f.x, f.y, f.z + D.op * D.liv * 0.4 * S, (0.5 + (D.sp + D.op) * D.liv * 0.8) * S), (x) => {
        for (const q of f.l) { const t = f.t - q.o; if (t < 0) continue; const u = t / D.liv; if (u > 1) continue; const a = D.a * (D.t ? Math.sin(u * Math.PI) ** 0.6 : 1 - u), F = Array.isArray(D.f) ? D.f[q.n % D.f.length] : D.f, z = f.z + q.z;
          if (D.t) { const p = T.P(f.x + q.x + Math.sin(t * 2 + q.n) * 0.05, f.y + q.y, z), h = Math.max(9, D.r * T.s * S * 1.2) * (0.7 + u * 0.5); x.globalAlpha = a; x.fillStyle = F; x.font = `700 ${h.toFixed(1)}px Poppins, system-ui, sans-serif`; x.textAlign = "center"; x.shadowColor = "rgba(10,16,18,.65)"; x.shadowBlur = 3; x.fillText(Array.isArray(D.t) ? D.t[q.n % D.t.length] : D.t, p[0], p[1]); x.shadowBlur = 0; }
          else { const p = T.P(f.x + q.x, f.y + q.y, z); x.globalAlpha = klem(a); x.fillStyle = T.farve(F); x.beginPath(); x.arc(p[0], p[1], Math.max(0.6, D.r * q.r * T.s * S * (1 + (D.voks || 0) * u)), 0, 6.3); x.fill(); } } x.globalAlpha = 1; });
    }
    // --- tryk på en kat: den vil nusses. I oversigten zoomer et tryk stadig ind på rummet
    tryk(e) {
      if (this.host.page !== "light" || !this.host._lview || this.host.ui?.lampEdit || this.host.saver) return; const mål = e.composedPath?.()[0]; if (mål?.closest?.('[data-a="lamp"],button,[data-katteliv]')) return; const k = this.katVed(e.clientX, e.clientY); if (!k || k.scene?.akt.spek || k.scene?.akt.id === "klap") return;
      e.stopPropagation(); e.preventDefault(); if (k.scene) this.motor.stop(k.scene); this.motor.start(K.MINI.klap, [k]);
    }
    katVed(cx, cy) { const r = this.T.c.getBoundingClientRect(); if (!r.width) return null; const x = ((cx - r.left) / r.width) * this.g.W, y = ((cy - r.top) / r.height) * this.g.H; return this.katte.find((k) => k.synlig > 0.5 && k.felt && x > k.felt[0] && x < k.felt[2] && y > k.felt[1] && y < k.felt[3]) || null; }
    // --- hukommelse
    gemSnart() { this.skalGemme = true; }
    gem() { this.skalGemme = false; if (this.panel.simulerer) return; try { const m = this.motor, rund = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 1000) / 1000])); localStorage.setItem(K.LAGER, JSON.stringify({ ind: { tempo: this.ind.tempo, sjov: this.ind.sjov, fra: [...this.ind.fra], pause: this.ind.pause }, levn: this.levn.data(), motor: { venner: m.venner, senest: m.senest, lag: m.lag, set: m.set, historik: m.historik }, katte: Object.fromEntries(this.katte.map((k) => [k.id, { d: rund(k.d), v: rund(k.vaner), p: { x: +k.x.toFixed(2), y: +k.y.toFixed(2), on: k.on?.id } }])) })); } catch (e) { /* fuldt eller spærret lager */ } }
  };

  K.hent = (host, cfg) => (host.__katteliv ||= new K.Liv(host, cfg));
};
