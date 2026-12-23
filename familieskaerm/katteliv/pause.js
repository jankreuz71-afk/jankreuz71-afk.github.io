// Pauseskærmen: de tre katte fra kalenderbillederne dukker op bag felterne under uret, og i mørket bagved er der også nogen.
// Lærredet ligger bag ur og felter, så felternes overkant af sig selv skjuler det, der er nedenunder.
// Alt er pynt: intet her læser eller ændrer noget i huset ud over vejret, der bestemmer, om paraplyen kommer frem.
export default (K) => {
  const { rnd, chance, vælg, klem, lerp } = K, TAU = Math.PI * 2, GULV = 617, SKALA = 0.8, SYNK = 7; // GULV: felternes overkant, SYNK: så meget står poterne nede bag kanten
  const blød = (t) => t * t * (3 - 2 * t), hop = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // hop: lidt over målet og tilbage

  // En kat på pauseskærmen. x, y er midten af bunden. op: 0 = helt skjult bag kanten, 1 = fremme
  class Figur {
    constructor(p, navn, x, o = {}) {
      Object.assign(this, { p, navn, x, y: GULV + SYNK, op: 0, sx: 1, sy: 1, rot: 0, lys: 1, vend: false, luft: false, ånd: 1, t: rnd(0, 9), blink: rnd(1.5, 4), lukket: 0, holdLukket: false, kunØjne: 0, k: SKALA }, o);
      this.m = K.PAUSEKATTE[navn]; this.b = p.billede(navn); p.figurer.push(this);
    }
    get w() { return this.m.w * this.k; } get h() { return this.m.h * this.k; }
    trin(dt) {
      this.t += dt; if ((this.blink -= dt) < 0) this.blink = chance(0.2) ? 0.32 : rnd(2.2, 6.5);
      const mål = this.holdLukket || this.blink < 0.13 ? 1 : 0; this.lukket = klem(this.lukket + Math.sign(mål - this.lukket) * dt * 14, 0, 1);
    }
    // Fra billedets punkt til skærmen
    pkt(u, v) { const x = (u - this.m.w / 2) * this.k * (this.vend ? -1 : 1) * this.sx, y = (v - this.m.h) * this.k * this.sy, c = Math.cos(this.rot), s = Math.sin(this.rot); return [this.x + x * c - y * s, this.y + (1 - this.op) * (this.luft ? 0 : this.h + 8) + x * s + y * c]; }
    tegn(x) {
      if (!this.b.klar || this.lys <= 0.01 || (!this.luft && this.op <= 0.01)) return; const { w, h, låg, øjne } = this.m, å = this.ånd;
      x.save(); x.translate(this.x, this.y + (1 - this.op) * (this.luft ? 0 : this.h + 8)); x.rotate(this.rot + (å ? Math.sin(this.t * 0.9) * 0.008 : 0));
      const v = å ? Math.sin(this.t * 1.7) * 0.011 * å : 0; x.scale((this.vend ? -1 : 1) * this.k * this.sx * (1 - v * 0.5), this.k * this.sy * (1 + v)); x.translate(-w / 2, -h);
      const krop = this.lys * (1 - this.kunØjne);
      if (krop > 0.01) { x.globalAlpha = krop; x.drawImage(this.b.i, 0, 0, w, h, 0, 0, w, h); }
      if (this.kunØjne > 0 && øjne && this.lukket < 0.95) { x.save(); x.globalAlpha = this.lys * this.kunØjne; x.beginPath(); for (const [a, b, r, s] of øjne) { const ry = s * (1 - this.lukket) * 1.05; x.moveTo(a + r * 1.05, b); x.ellipse(a, b, r * 1.05, ry, 0, 0, TAU); } x.clip(); x.drawImage(this.b.i, 0, 0, w, h, 0, 0, w, h); x.restore(); }
      if (låg && this.lukket > 0.02 && krop > 0.01) { const [a, b, c, d] = låg, n = d * blød(this.lukket); x.globalAlpha = krop; x.drawImage(this.b.i, 0, h + 2, c, n, a, b, c, n); }
      x.restore();
      const M = Math.max(this.w, this.h) * 0.62 + 14, P = this.pkt(w / 2, h / 2); this.p.snavs(P[0] - M, P[1] - M, M * 2, M * 2);
    }
    // --- bevægelser (bruges med yield*)
    *over(sek, f, kurve = blød) { let t = 0; yield (dt) => { t = Math.min(1, t + dt / sek); f(kurve(t)); return t >= 1; }; }
    *til(mål, sek = 0.7, kurve = blød) { const a = this.op; yield* this.over(sek, (t) => (this.op = lerp(a, mål, t)), kurve); }
    *frem() { yield* this.til(1, 0.55, hop); }
    *ned(sek = 0.5) { yield* this.til(0, sek); this.væk(); }
    *vip(n = 2, grad = 0.05) { yield* this.over(n * 0.5, (t) => (this.rot = Math.sin(t * n * TAU) * grad * (1 - t * 0.4)), (t) => t); this.rot = 0; }
    *spjæt() { yield* this.over(0.35, (t) => { this.sy = 1 + Math.sin(t * Math.PI) * 0.09; this.sx = 1 - Math.sin(t * Math.PI) * 0.05; }); }
    *glid(x, sek) { const a = this.x; yield* this.over(sek, (t) => { this.x = lerp(a, x, t); this.sy = 1 + Math.abs(Math.sin(t * sek * 7)) * 0.03; }); this.sy = 1; }
    // En bue gennem luften fra a til b med toppen h px oppe
    *flyv(a, b, h, sek) { this.luft = true; this.op = 1; const y0 = GULV + this.h, r = this.vend ? -1 : 1; yield* this.over(sek, (t) => { this.x = lerp(a, b, t); this.y = y0 - (h + this.h) * 4 * t * (1 - t); this.rot = r * lerp(-0.24, 0.34, t); }, (t) => t); }
    væk() { this.p.figurer = this.p.figurer.filter((f) => f !== this); }
  }

  // Et par øjne i mørket. De følger det, der sker, og blinker
  class Øjne {
    constructor(p, x, y, r, o = {}) { Object.assign(this, { p, x, y, r, a: 0, mål: 1, luk: 1, blink: rnd(0.6, 2), t: rnd(0, 9), hæld: rnd(-0.12, 0.12), farve: vælg(["#e0a030", "#e0a030", "#c9b866", "#9fb86a"]), gx: 0, gy: 0, kig: null, blinke: 0 }, o); p.øjne.push(this); }
    trin(dt) {
      this.t += dt; if ((this.blink -= dt) < 0) this.blink = chance(0.3) ? 0.35 : rnd(1.6, 5);
      const l = this.blink < 0.14 || this.mål === 0 ? 0 : this.søvnig ? 0.45 : 1; this.luk += klem(l - this.luk, -dt * 9, dt * 7); this.a = klem(this.a + (this.mål ? dt * 2 : this.luk < 0.05 ? -dt * 6 : 0), 0, 1); if (this.blinke > 0) this.blinke -= dt;
      const k = this.kig || this.p.blikfang, d = k ? [k.x - this.x, k.y - this.y] : [Math.sin(this.t * 0.5) * 90, Math.cos(this.t * 0.37) * 40], n = Math.max(60, Math.hypot(...d)); this.gx = lerp(this.gx, d[0] / n, dt * 5); this.gy = lerp(this.gy, d[1] / n, dt * 5);
      return !(this.mål === 0 && this.a <= 0);
    }
    tegn(x) {
      const r = this.r; if (this.a < 0.02) return;
      for (const s of [-1, 1]) {
        const åb = s === this.side && this.blinke > 0 ? 0 : this.luk, X = this.x + s * r * 1.35, Y = this.y + s * r * this.hæld; x.save(); x.globalAlpha = this.a; x.translate(X, Y);
        if (åb < 0.08) { if (this.mål) { x.strokeStyle = "#7d5a26"; x.lineWidth = Math.max(1.2, r * 0.13); x.lineCap = "round"; x.beginPath(); x.moveTo(-r * 0.8, r * 0.15); x.quadraticCurveTo(0, -r * 0.45, r * 0.8, r * 0.15); x.stroke(); } x.restore(); continue; }
        x.beginPath(); x.ellipse(0, 0, r * 0.92, r * åb, 0, 0, TAU); x.clip(); x.fillStyle = "#f3ead8"; x.fillRect(-r, -r, r * 2, r * 2);
        const gx = this.gx * r * 0.24, gy = this.gy * r * 0.24, c = (q, f) => { x.fillStyle = f; x.beginPath(); x.arc(gx, gy, q, 0, TAU); x.fill(); }; c(r * 0.74, "#5a3410"); c(r * 0.67, this.farve); c(r * 0.47, "#0e0806"); x.fillStyle = "#fff"; x.beginPath(); x.arc(gx - r * 0.24, gy - r * 0.28, r * 0.17, 0, TAU); x.arc(gx + r * 0.2, gy + r * 0.24, r * 0.07, 0, TAU); x.fill(); x.restore();
      }
      this.p.snavs(this.x - r * 2.7, this.y - r * 1.7, r * 5.4, r * 3.4);
    }
  }

  K.Pause = class {
    constructor(liv) { this.liv = liv; this.c = document.createElement("canvas"); this.c.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"; this.billeder = {}; this.nulstil(); }
    nulstil() { this.figurer = []; this.øjne = []; this.smådele = []; this.opg = []; this.felter = []; this.sidste = [[0, 0, 4000, 4000]]; this.blikfang = this.jagt = this.mus = this.flue = this.skud = this.kæde = this.scene = this.bag = null; this.klok = null; this.næste = 1.2; this.næsteBag = 6; }
    billede(n) { return (this.billeder[n] ||= (() => { const b = { i: new Image(), klar: false }; b.i.onload = () => (b.klar = true); b.i.onerror = () => { b.fejl = true; delete this.billeder[n]; }; b.i.src = K.pausebillede(n); return b; })()); }
    snavs(x, y, w, h) { this.felter.push([x, y, w, h]); }
    kør(g) { const o = new K.Opgave(g); this.opg.push(o); return o; }
    *hent(...n) { const b = n.map((e) => this.billede(e)); let t = 0; yield (dt) => (t += dt) > 15 || b.every((e) => e.klar || e.fejl); return b.every((e) => e.klar); }
    // Høje katte holder sig fri af datoen midt på skærmen
    plads(b, undgå = []) { if (b > this.W * 0.3) return chance(0.5) ? this.W * 0.2 : this.W * 0.8; for (let i = 0; i < 30; i++) { const x = chance(0.5) ? rnd(70 + b / 2, this.W * 0.38 - b / 2) : rnd(this.W * 0.62 + b / 2, this.W - 70 - b / 2); if (undgå.every((u) => Math.abs(u - x) > b)) return x; } return b / 2 + 80; }
    drys(slags, x, y, n = 1, o = {}) { for (let i = 0; i < n; i++) this.smådele.push({ slags, x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: rnd(-14, 14), vy: rnd(-34, -20), t: 0, liv: rnd(1.8, 2.8), s: rnd(0.8, 1.2), v: rnd(-0.3, 0.3), ...o }); }

    // --- hvad passer lige nu
    sæson() {
      const t = this.liv.tid(), m = t.getMonth() + 1, d = t.getDate(), regn = /rain|pouring|lightning/.test(this.vejr || ""), sid = ["vink", "vink", "favn", "wow", "lur", "snig", "prik", "strut"], luft = ["flyv", "fang", "spring", "forskraekket"];
      if (m === 12 || m < 3) sid.push("kig", "kig", "kig"); if (m === 3 || m === 4) sid.push("kurv", "kurv"); if (m === 10) sid.push("graeskar", "graeskar"); if (m >= 9 && m <= 11) sid.push("blade", "blade"); if (regn) { sid.push("paraply", "paraply", "paraply"); luft.push("hat", "hat"); }
      return { sid, luft, jul: m === 12, gaver: m === 12, sne: m === 12 || m < 3, kærlig: m === 2 && d < 16, regn };
    }

    // --- optrin foran, bag felternes kant
    optrin() {
      const S = this.sæson(), l = this.nat ? [["sove", 10], ["titte", 1]] : [["titte", 5], ["halen", 1.6], ["spring", 2.4], ["sove", S.gaver ? 3 : 2], ["bunke", S.kærlig ? 4 : 1.6], ["kilde", 1.5], ["skiftevis", 1.5], ["musejagt", 1.3], ["lyskæde", S.jul ? 4 : 0], ["forskræk", 1.3]].filter((e) => e[0] !== this.forrige);
      let r = rnd(0, l.reduce((a, e) => a + e[1], 0)); for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return l[0][0];
    }
    *titte() { // ørerne først, så øjnene, så hele katten
      const n = vælg(this.sæson().sid); if (!(yield* this.hent(n))) return; const m = K.PAUSEKATTE[n], f = new Figur(this, n, 0, { vend: !/kurv|graeskar|paraply|blade/.test(n) && chance(0.5) }); f.x = this.plads(f.w);
      const øj = Math.max(...m.øjne.map((e) => e[1] + e[3])); yield* f.til(klem((øj + 6) / m.h, 0.2, 0.8), 1.3); yield rnd(1.2, 2.4); if (chance(0.35)) { yield* f.til(0.06, 0.25); yield rnd(0.5, 1.2); }
      yield* f.frem(); yield rnd(2, 5); for (let i = K.heltal(2, 4); i > 0; i--) { if (chance(0.5)) yield* f.vip(vælg([1, 2, 3])); else if (chance(0.5)) yield* f.spjæt(); else { f.holdLukket = true; yield rnd(1, 2); f.holdLukket = false; } yield rnd(4, 11); }
      yield* f.ned();
    }
    *halen() { // kun halen stikker op, og den tror, ingen kan se den
      const n = vælg(["snig", "lur", "strut"]); if (!(yield* this.hent(n))) return; const f = new Figur(this, n, 0, { vend: chance(0.5), ånd: 0 }); f.x = this.plads(f.w); const top = { snig: 0.36, lur: 0.31, strut: 0.25 }[n];
      yield* f.til(top, 1.6); let t = 0; const x0 = f.x, vej = f.vend ? -1 : 1; yield (dt) => { t += dt; f.rot = Math.sin(t * 2.2) * 0.05; f.x = x0 + vej * t * 9; return t > 9; }; f.rot = 0; yield 0.4; yield* f.til(0, 0.18); yield 1.1; yield* f.frem(); yield rnd(2, 3); f.holdLukket = true; yield 1.4; f.holdLukket = false; yield 1.5; yield* f.ned();
    }
    *spring() { // en kat flyver over felterne efter noget, der er hurtigere
      const S = this.sæson(), n = vælg(S.luft); if (!(yield* this.hent(n))) return; const f = new Figur(this, n, -200, { vend: chance(0.5), ånd: 0, luft: true }), a = this.W * 0.1, b = this.W * 0.42, h = 95, q = (x) => (f.vend ? this.W - x : x);
      const jagt = { x: q(a + 80), y: GULV - 60, slags: S.sne ? "fnug" : "sommerfugl", a: 0 }; this.jagt = jagt; this.blikfang = jagt; let t = 0;
      this.kør((function* () { yield (dt) => { t += dt; jagt.a = Math.min(1, t) * klem((7 - t) / 1, 0, 1); jagt.x = q(a + 80 + t * this.W * 0.125); jagt.y = GULV - 95 - Math.sin(t * 1.9) * 42 - (t > 6 ? (t - 6) * 60 : 0); return t > 7; }; if (this.jagt === jagt) this.jagt = this.blikfang = null; }).call(this));
      yield 1.6; yield* f.flyv(q(a), q(b), h, 1.5); yield 0.7; yield* f.flyv(q(b + this.W * 0.06), q(this.W * 0.86), h + 20, 1.7); f.væk(); yield 1.5;
      if (chance(0.7)) { const g = /flyv|fang/.test(n) ? vælg(["wow", "kig"]) : "vink"; if (yield* this.hent(g)) { const e = new Figur(this, g, q(this.W * 0.8), { vend: g === "wow" !== f.vend }); yield* e.frem(); yield 3.5; yield* e.ned(); } }
    }
    *sove() {
      const S = this.sæson(), n = S.gaver && chance(0.6) ? "gaver" : chance(0.25) && !this.nat ? "latter" : "sov"; if (!(yield* this.hent(n))) return; const f = new Figur(this, n, 0, { vend: n === "sov" && chance(0.5), ånd: 1.8 }); f.x = this.plads(f.w); yield* f.til(1, 2);
      const hoved = n === "gaver" ? [0.2, 0.15] : n === "sov" ? [0.72, 0.2] : [0.3, 0.2]; let t = 0, z = 2; const slut = this.nat ? rnd(1200, 2400) : rnd(45, 100);
      yield (dt) => { t += dt; if ((z -= dt) < 0) { z = rnd(2.6, 4.5); this.drys("z", ...f.pkt(f.m.w * hoved[0], f.m.h * hoved[1])); } return t > slut; }; yield* f.ned(1.6);
    }
    *bunke() {
      if (!(yield* this.hent("bunke"))) return; const f = new Figur(this, "bunke", 0, { ånd: 1.4 }); f.x = this.plads(f.w); yield* f.til(1, 1.4); let t = 0, z = 1; const slut = rnd(18, 35);
      yield (dt) => { t += dt; if ((z -= dt) < 0) { z = rnd(1.6, 4); this.drys("hjerte", ...f.pkt(f.m.w * rnd(0.3, 0.6), f.m.h * 0.12)); } f.rot = Math.sin(t * 0.8) * 0.012; return t > slut; }; yield* f.ned(0.9);
    }
    *kilde() { // den ene prikker, den anden kan ikke lade være med at grine
      if (!(yield* this.hent("latter", "prik"))) return; const x = this.plads(400) - 8, a = new Figur(this, "latter", x - 100), b = new Figur(this, "prik", x + 118); yield* a.til(1, 0.9); yield 1; yield* b.frem(); yield 0.8;
      for (let i = K.heltal(3, 5); i > 0; i--) { const x0 = b.x; yield* b.over(0.5, (t) => (b.x = x0 - Math.sin(t * TAU) ** 2 * 9)); let t = 0; yield (dt) => { t += dt; a.rot = Math.sin(t * 21) * 0.018 * (1 - t / 1.3); a.sy = 1 + Math.sin(t * 26) * 0.012; return t > 1.3; }; a.rot = 0; a.sy = 1; if (chance(0.5)) b.blink = 0.2; yield rnd(0.6, 2); }
      yield 2; this.kør(b.ned()); yield 0.5; yield* a.ned();
    }
    *skiftevis() { // titte-bøh fra hvert sit felt
      const n = K.bland ? K.bland(["vink", "wow", "lur"]) : ["vink", "wow", "lur"]; if (!(yield* this.hent(...n))) return; const X = [0.17, 0.5, 0.83].map((v) => v * this.W);
      for (let i = 0, antal = K.heltal(5, 8); i < antal; i++) { const k = i % 3, m = K.PAUSEKATTE[n[k]], f = new Figur(this, n[k], X[(i * 2) % 3] + rnd(-60, 60), { vend: chance(0.5) }); const midt = Math.abs(f.x - this.W / 2) < 190; yield* f.til(midt ? klem((Math.max(...m.øjne.map((e) => e[1] + e[3])) + 8) / m.h, 0.2, 0.62) : 1, 0.3, hop); yield rnd(0.6, 1.4); yield* f.ned(0.2); yield rnd(0.15, 0.7); }
      const f = new Figur(this, "favn", 0); if (yield* this.hent("favn")) { f.x = this.plads(f.w); yield* f.frem(); yield* f.vip(3); yield 3; } yield* f.ned();
    }
    *musejagt() { // en mus på felternes kant og en kat, der kommer lidt for sent
      if (!(yield* this.hent("snig", "wow"))) return; const h = chance(0.5), q = (x) => (h ? this.W - x : x), mus = { x: q(60), y: GULV - 1, vend: h, a: 1, løb: 0 }; this.mus = mus; this.blikfang = mus;
      const til = function* (x, fart) { yield (dt) => { const d = q(x) - mus.x; mus.løb += dt; mus.x += Math.sign(d) * Math.min(Math.abs(d), fart * dt); return Math.abs(d) < 1; }; mus.løb = 0; };
      yield* til(this.W * 0.34, 210); yield 1.4; const f = new Figur(this, "snig", q(this.W * 0.16), { vend: h }); yield* f.til(0.55, 0.9); yield 1.6; yield* f.frem(); mus.hop = 1; yield 0.35; mus.hop = 0;
      this.kør((function* () { yield* til(this.W * 0.95, 420); yield* f.over(0.4, (t) => (mus.a = 1 - t)); this.mus = this.blikfang = null; }).call(this)); yield 0.25; yield* f.glid(q(this.W * 0.3), 1); yield 1.2; f.holdLukket = true; yield 1.2; f.holdLukket = false; yield 1.5; yield* f.ned();
    }
    *lyskæde() { // den ene er viklet ind, den anden trækker
      if (!(yield* this.hent("lys", "hiv"))) return; const v = chance(0.5), x0 = v ? 190 : this.W - 400, a = new Figur(this, "lys", x0, { y: GULV + 22, k: 0.68 }), b = new Figur(this, "hiv", x0 + 238, { y: GULV + 10, k: 0.68 }); yield* a.til(1, 0.9); yield 0.8; yield* b.frem();
      const kæde = { a, b, slæk: 26, t: 0 }; this.kæde = kæde; const bx = b.x; yield 1.5; for (let i = K.heltal(4, 7); i > 0; i--) { yield* b.over(0.7, (t) => { b.x = bx + t * 13; b.rot = t * 0.05; kæde.slæk = 26 - t * 22; a.rot = t * 0.03; }); yield rnd(0.3, 1.2); yield* b.over(0.25, (t) => { b.x = bx + 13 - t * 13; b.rot = 0.05 - t * 0.05; kæde.slæk = 4 + t * 22; a.rot = 0.03 - t * 0.03; }); yield rnd(0.8, 3); }
      yield 2; this.kæde = null; this.kør(b.ned()); yield* a.ned();
    }
    *forskræk() { // to øjne i mørket er tættere på, end katten tror
      if (!(yield* this.hent("lur", "strut", "forskraekket"))) return; const v = chance(0.5), x = v ? 185 : this.W - 185, f = new Figur(this, "lur", x, { vend: !v }); yield* f.frem(); yield 2; const ø = new Øjne(this, x + (v ? 1 : -1) * 185, GULV - 74, 15, { kig: { x, y: GULV - 40 } }); yield 2.6; f.væk();
      const g = new Figur(this, "strut", x, { vend: !v, op: 1 }); this.drys("streg", x + (v ? 70 : -70), GULV - 175, 1, { vx: 0, vy: 0, liv: 0.9 }); let t = 0; yield (dt) => { t += dt; g.y = GULV + SYNK - Math.abs(Math.sin(t * 7)) * 26 * (1 - t / 0.9); return t > 0.9; }; g.y = GULV + SYNK; yield 1.2;
      ø.mål = 0; yield 0.35; const h = new Figur(this, "vink", ø.x, { vend: v }); if (yield* this.hent("vink")) { yield* h.frem(); yield 1; yield* h.vip(2); } yield 2.5; this.kør(h.ned()); yield 0.6; g.holdLukket = true; yield 1; yield* g.ned();
    }

    // --- i mørket bagved
    fri(b, h) { for (let i = 0; i < 40; i++) { const x = rnd(70 + b, this.W - 70 - b), y = rnd(80 + h, GULV - 190); if (Math.abs(x - this.W / 2) < 260 + b && y > 215 - h && y < 500 + h) continue; if (x < 330 && y < 120 + h) continue; if (this.øjne.every((e) => Math.hypot(e.x - x, (e.y - y) * 1.6) > 120)) return [x, y]; } return null; }
    bagved() {
      const l = [["øjnene", this.nat ? 9 : 5], ["ildflue", 2], ["poter", 1.6], ["smil", this.nat ? 0.6 : 1.8], ["stjerneskud", 1.2], ["klokken", 1.5]].filter((e) => e[0] !== this.forrigeBag); let r = rnd(0, l.reduce((a, e) => a + e[1], 0)); for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return "øjnene";
    }
    *øjnene() {
      const l = []; for (let i = K.heltal(1, this.nat ? 3 : 4); i > 0; i--) { const s = this.fri(40, 25); if (!s) break; l.push(new Øjne(this, ...s, rnd(8, 17), { søvnig: this.nat && chance(0.6) })); yield rnd(0.4, 2.2); }
      if (!l.length) return; yield rnd(5, 10); if (l.length > 1 && chance(0.6)) { l[0].kig = l[1]; l[1].kig = l[0]; yield 2.2; for (const e of l.slice(0, 2)) e.blink = 0.2; yield 1.4; l[0].kig = l[1].kig = null; }
      if (chance(0.5)) { const e = vælg(l); e.kig = { x: e.x, y: e.y }; yield 1; e.side = vælg([-1, 1]); e.blinke = 0.45; yield 1.6; e.kig = null; } yield rnd(4, 12); for (const e of l) { e.mål = 0; yield rnd(0.2, 1.4); }
    }
    *smil() { // øjnene viser sig at høre til nogen
      const lille = /^(lur|wow|kig|sov|strut|spring|forskraekket|hat|gaver)$/, fremme = this.figurer.map((f) => f.navn); // der er kun to store og en lille, så ingen må være to steder
      const n = !fremme.length ? vælg(["vink", "favn", "wow"]) : fremme.includes("bunke") ? null : fremme.some((e) => lille.test(e)) ? (fremme.length < 2 ? "vink" : null) : "wow"; if (!n || !(yield* this.hent(n))) return; const m = K.PAUSEKATTE[n], k = 0.72, s = this.fri(m.w * k * 0.55, m.h * k * 0.5); if (!s) return;
      const f = new Figur(this, n, s[0], { y: s[1] + m.h * k * 0.5, luft: true, op: 1, k, lys: 0, kunØjne: 1, vend: s[0] > this.W / 2 !== /favn|wow/.test(n) }); f.holdLukket = true; f.lukket = 1; f.lys = 1; yield 0.3; f.holdLukket = false; yield rnd(3, 5);
      yield* f.over(1.8, (t) => (f.kunØjne = 1 - t)); yield 1.6; yield* f.vip(2, 0.03); f.holdLukket = true; yield 1.3; f.holdLukket = false; yield 1.2; yield* f.over(2, (t) => (f.kunØjne = t)); yield rnd(1.5, 3); f.holdLukket = true; yield 0.4; f.væk();
    }
    *ildflue() { const d = { x: rnd(80, this.W - 80), y: rnd(120, 200), t: 0, a: 0, fx: rnd(0.16, 0.25), fy: rnd(0.4, 0.6), p: rnd(0, 6) }; this.flue = d; if (!this.blikfang) this.blikfang = d; if (this.øjne.length === 0 && chance(0.7)) this.kør(this.øjnene()); yield (dt) => { d.t += dt; d.a = Math.min(1, d.t / 2) * klem((26 - d.t) / 3, 0, 1); d.x = this.W / 2 + Math.sin(d.t * d.fx + d.p) * this.W * 0.42; d.y = 150 + Math.sin(d.t * d.fy + d.p) * 60; return d.t > 26; }; if (this.blikfang === d) this.blikfang = null; this.flue = null; }
    *poter() { // potespor uden en kat
      const h = chance(0.5), y0 = rnd(130, 185), y1 = rnd(130, 185); let x = 60; for (let i = 0; x < this.W - 60; i++, x += 46) { const u = x / this.W, X = h ? this.W - x : x, Y = lerp(y0, y1, u) + Math.sin(u * 7) * 14 + (i % 2 ? 13 : -13); this.smådele.push({ slags: "pote", x: X, y: Y, vx: 0, vy: 0, t: 0, liv: 6, s: 1, v: h ? -Math.PI / 2 : Math.PI / 2 }); if (i === 14 && chance(0.6)) { yield 1.8; } yield 0.34; }
    }
    *stjerneskud() { const h = chance(0.5), x = rnd(0.15, 0.4) * this.W, s = { x: h ? this.W - x : x, y: rnd(40, 90), a: 1 }; const vx = (h ? -1 : 1) * 620, vy = 170; this.skud = { ...s, vx, vy, t: 0 }; this.blikfang ||= this.skud; const q = this.skud; yield (dt) => { q.t += dt; q.x += vx * dt; q.y += vy * dt; return q.t > 0.95; }; if (this.blikfang === q) this.blikfang = null; this.skud = null; }
    *klokken() { // prikken i uret er måske slet ikke en prik
      const k = (this.klok = { luk: 0, pup: 0, gx: 0 }); const g = function* (s, f) { let t = 0; yield (dt) => { t = Math.min(1, t + dt / s); f(blød(t)); return t >= 1; }; };
      yield* g(0.18, (t) => (k.luk = t)); k.pup = 1; yield 0.12; yield* g(0.25, (t) => (k.luk = 1 - t)); yield 1; yield* g(0.3, (t) => (k.gx = -t)); yield 1.1; yield* g(0.4, (t) => (k.gx = -1 + 2 * t)); yield 1.2; yield* g(0.3, (t) => (k.gx = 1 - t)); yield 0.6; for (let i = 0; i < 2; i++) { yield* g(0.12, (t) => (k.luk = t)); yield* g(0.16, (t) => (k.luk = 1 - t)); } yield 1.6; yield* g(0.18, (t) => (k.luk = t)); k.pup = 0; yield 0.1; yield* g(0.25, (t) => (k.luk = 1 - t)); this.klok = null;
    }
    prik() { // tegner øjet i urets prik; pauseskærmen tegnes om hvert minut, så det sættes hver gang
      const e = this.c.parentNode?.querySelector("[data-prik]"); if (!e) return; const k = this.klok; if (!k) { if (e.dataset.prik) { e.style.background = "#c9b866"; e.style.transform = ""; e.dataset.prik = ""; } return; }
      e.dataset.prik = "1"; e.style.transform = `scaleY(${Math.max(0.08, 1 - k.luk).toFixed(2)})`; e.style.background = k.pup ? `radial-gradient(ellipse 3.5px 9px at ${50 + k.gx * 24}% 50%, #14100a 92%, transparent), #c9b866` : "#c9b866";
    }

    // --- drift
    attach(saver, nat) { // kaldes, hver gang pauseskærmen tegnes
      if (!saver || !this.liv.ind.pause) return; const el = saver.firstElementChild || saver; el.prepend(this.c); this.W = el.clientWidth || 1280; this.H = el.clientHeight || 776; this.nat = nat; this.vejr = this.liv.host.cfg?.weather?.entity && this.liv.host.s?.(this.liv.host.cfg.weather.entity)?.state;
      const d = Math.min(2, globalThis.devicePixelRatio || 1); if (this.c.width !== Math.round(this.W * d) || this.c.height !== Math.round(this.H * d)) { this.c.width = Math.round(this.W * d); this.c.height = Math.round(this.H * d); this.d = d; }
      const min = this.liv.tid().getMinutes(); if (this.min !== undefined && min !== this.min) for (const e of [...this.øjne, ...this.figurer]) e.blink = 0.13; this.min = min; // alle blinker, når minuttet skifter
      if (this.kører) return; this.nulstil(); this.kører = true; let sidst = performance.now(), regn = 0;
      const step = () => {
        if (!this.c.isConnected || !this.liv.host.saver) { this.kører = false; this.nulstil(); return; } const nu = performance.now(), dt = Math.min(0.1, (nu - sidst) / 1000); sidst = nu;
        if (!document.hidden) { try { this.trin(dt); this.tegn(); } catch (e) { if (regn++ < 3) console.error("Katteliv, pauseskærm:", e); this.nulstil(); } }
        const rolig = this.nat && !this.øjne.length && !this.blikfang; setTimeout(() => requestAnimationFrame(step), rolig ? 90 : 22);
      }; step();
    }
    trin(dt) {
      if (!this.scene && !(this.bag && this.forrigeBag === "smil") && (this.næste -= dt) < 0) { const n = this.optrin(); this.forrige = n; this.scene = this.kør(this[n]()); }
      if (!this.bag && (this.næsteBag -= dt) < 0) { const n = this.bagved(); this.forrigeBag = n; this.bag = this.kør(this[n]()); }
      for (const o of this.opg.slice()) if (o.trin(dt)) this.opg.splice(this.opg.indexOf(o), 1);
      if (this.scene && !this.opg.includes(this.scene)) { this.scene = null; this.næste = this.nat ? rnd(120, 400) : rnd(5, 22); }
      if (this.bag && !this.opg.includes(this.bag)) { this.bag = null; this.næsteBag = this.nat ? rnd(40, 140) : rnd(8, 30); }
      for (const f of this.figurer) f.trin(dt); this.øjne = this.øjne.filter((e) => e.trin(dt)); for (const p of this.smådele) { p.t += dt; p.x += (p.vx + Math.sin(p.t * 3 + p.s * 9) * 10 * (p.vx ? 1 : 0)) * dt; p.y += p.vy * dt; } this.smådele = this.smådele.filter((p) => p.t < p.liv); if (this.kæde) this.kæde.t += dt;
    }
    tegn() {
      const x = this.c.getContext("2d"), d = this.d; x.setTransform(d, 0, 0, d, 0, 0); for (const [a, b, c, e] of this.sidste) x.clearRect(a - 2, b - 2, c + 4, e + 4); this.felter = [];
      const sm = (p) => this.småting(x, p); this.smådele.filter((p) => p.slags === "pote").forEach(sm); for (const e of this.øjne) e.tegn(x);
      if (this.skud) { const q = this.skud, g = x.createLinearGradient(q.x, q.y, q.x - q.vx * 0.2, q.y - q.vy * 0.2), a = Math.sin((q.t / 0.95) * Math.PI); g.addColorStop(0, `rgba(255,248,225,${a})`); g.addColorStop(1, "rgba(255,240,200,0)"); x.strokeStyle = g; x.lineWidth = 2; x.lineCap = "round"; x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(q.x - q.vx * 0.2, q.y - q.vy * 0.2); x.stroke(); this.snavs(Math.min(q.x, q.x - q.vx * 0.2) - 4, q.y - 40, 134, 48); }
      if (this.flue) { const q = this.flue, r = 13 + Math.sin(q.t * 5) * 3; this.glød(x, q.x, q.y, r, `255,226,140`, q.a * (0.65 + 0.35 * Math.sin(q.t * 3.1))); }
      x.save(); x.beginPath(); x.rect(0, 0, this.W, GULV + 18); x.clip(); if (this.kæde) this.lyskæden(x); for (const f of this.figurer) f.tegn(x); if (this.jagt) this.jagten(x, this.jagt); if (this.mus) this.musen(x, this.mus); this.smådele.filter((p) => p.slags !== "pote").forEach(sm); x.restore();
      x.globalAlpha = 1; this.sidste = this.felter; this.prik();
    }
    glød(x, X, Y, r, f, a) { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,255,240,${a})`); g.addColorStop(0.18, `rgba(${f},${a * 0.9})`); g.addColorStop(1, `rgba(${f},0)`); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); this.snavs(X - r, Y - r, r * 2, r * 2); }
    lyskæden(x) {
      const { a, b, slæk, t } = this.kæde, p = a.pkt(a.m.w * 0.985, a.m.h * 0.7), q = b.pkt(2, b.m.h * 0.57), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + slæk * 2]; x.globalAlpha = 1; x.strokeStyle = "#8f6d2c"; x.lineWidth = 1.8; x.beginPath(); x.moveTo(...p); x.quadraticCurveTo(...m, ...q); x.stroke(); this.snavs(Math.min(p[0], q[0]) - 20, Math.min(p[1], q[1]) - 20, Math.abs(q[0] - p[0]) + 40, Math.abs(q[1] - p[1]) + slæk * 2 + 40);
      for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, v = 1 - u; this.glød(x, v * v * p[0] + 2 * v * u * m[0] + u * u * q[0], v * v * p[1] + 2 * v * u * m[1] + u * u * q[1] + 3, 11, "255,196,90", 0.7 + 0.3 * Math.sin(t * 2.4 + i * 2.1)); }
    }
    jagten(x, j) {
      x.save(); x.globalAlpha = j.a; x.translate(j.x, j.y); const t = performance.now() / 1000;
      if (j.slags === "fnug") { x.rotate(t * 0.8); x.strokeStyle = "#eaf4f8"; x.lineWidth = 1.7; x.lineCap = "round"; x.beginPath(); for (let i = 0; i < 6; i++) { const c = Math.cos((i * TAU) / 6), s = Math.sin((i * TAU) / 6), l = (r, v, n) => { const w = (i * TAU) / 6 + v; x.moveTo(c * r, s * r); x.lineTo(c * r + Math.cos(w) * n, s * r + Math.sin(w) * n); }; x.moveTo(0, 0); x.lineTo(c * 11, s * 11); l(6, 0.8, 4); l(6, -0.8, 4); } x.stroke(); }
      else { const v = 0.35 + 0.65 * Math.abs(Math.sin(t * 9)); x.rotate(0.25); for (const s of [-1, 1]) { x.save(); x.scale(s * v, 1); x.fillStyle = "#f0cf7a"; x.beginPath(); x.ellipse(6, -5, 7, 6, -0.6, 0, TAU); x.fill(); x.fillStyle = "#e2a94e"; x.beginPath(); x.ellipse(5, 4, 5, 4.4, 0.6, 0, TAU); x.fill(); x.restore(); } x.fillStyle = "#4a3016"; x.beginPath(); x.ellipse(0, 0, 1.3, 7, 0, 0, TAU); x.fill(); }
      x.restore(); this.snavs(j.x - 18, j.y - 18, 36, 36);
    }
    musen(x, m) {
      const b = m.løb ? Math.abs(Math.sin(m.løb * 22)) * 2 : 0, y = m.y - b - (m.hop ? 9 : 0); x.save(); x.globalAlpha = m.a; x.translate(m.x, y); x.scale(m.vend ? -1 : 1, 1); x.lineCap = "round"; x.strokeStyle = "#d9a09a"; x.lineWidth = 2; x.beginPath(); x.moveTo(-13, -4); x.quadraticCurveTo(-24, -2 - b * 2, -30, -9); x.stroke();
      const e = (a, c, r, s, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(a, c, r, s, 0, 0, TAU); x.fill(); }; const g = x.createRadialGradient(-2, -13, 1, 0, -8, 17); g.addColorStop(0, "#cbbfb6"); g.addColorStop(1, "#84776f"); e(0, -8, 14, 8.5, g); e(11, -9, 8, 6.5, g); e(6, -17, 5.5, 5.5, "#9c8f87"); e(6, -17, 3.4, 3.4, "#e6aaa4"); e(13.5, -10.5, 1.9, 2.2, "#120c0a"); e(14.1, -11.3, 0.7, 0.7, "#fff"); e(19, -8, 1.6, 1.4, "#e58d88"); if (m.løb) for (const s of [-7, 6]) e(s + Math.sin(m.løb * 30 + s) * 4, -0.6, 3, 1.5, "#d9a09a"); else { e(-6, -0.8, 3.4, 1.6, "#d9a09a"); e(8, -0.8, 3, 1.5, "#d9a09a"); }
      x.restore(); this.snavs(m.x - 36, y - 28, 72, 34);
    }
    småting(x, p) {
      const u = p.t / p.liv, a = Math.min(1, u * 6) * klem((1 - u) * 2.5, 0, 1); x.save(); x.globalAlpha = a; x.translate(p.x, p.y);
      if (p.slags === "z") { x.fillStyle = "#a9c3bd"; x.font = `600 ${Math.round(12 + u * 10)}px system-ui, sans-serif`; x.fillText("z", 0, 0); }
      if (p.slags === "hjerte") { const s = 6.5 * p.s; x.rotate(p.v); x.fillStyle = "#d8707a"; x.beginPath(); x.moveTo(0, s); x.bezierCurveTo(-s * 1.7, -s * 0.2, -s * 0.8, -s * 1.4, 0, -s * 0.45); x.bezierCurveTo(s * 0.8, -s * 1.4, s * 1.7, -s * 0.2, 0, s); x.fill(); }
      if (p.slags === "pote") { x.globalAlpha = a * 0.3; x.rotate(p.v); x.fillStyle = "#a9c3bd"; x.beginPath(); x.ellipse(0, 3, 6, 5, 0, 0, TAU); for (const [c, d] of [[-6.5, -3], [-2.4, -7], [2.4, -7], [6.5, -3]]) { x.moveTo(c + 2.2, d); x.ellipse(c, d, 2.2, 2.9, 0, 0, TAU); } x.fill(); }
      if (p.slags === "streg") { x.strokeStyle = "#f1c453"; x.lineWidth = 4; x.lineCap = "round"; x.beginPath(); for (const v of [-0.5, 0, 0.5]) { x.moveTo(Math.sin(v) * 8, 14 - Math.cos(v) * 8); x.lineTo(Math.sin(v) * 22, 14 - Math.cos(v) * 22); } x.stroke(); }
      x.restore(); this.snavs(p.x - 26, p.y - 26, 52, 52);
    }
  };
};
