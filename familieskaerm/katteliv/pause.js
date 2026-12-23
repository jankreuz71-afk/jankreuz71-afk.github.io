// Pauseskærmen: de tre katte fra kalenderbillederne går, sidder og sover på felterne under uret, og en sjælden gang kigger et par øjne frem fra mørket.
// Her skal være stille og roligt: ét optrin ad gangen, lange pauser og langsomme bevægelser.
// Lærredet ligger bag ur og felter, så felternes overkant af sig selv skjuler det, der er nedenunder.
// Alt er pynt: intet her læser eller ændrer noget i huset ud over vejret, der bestemmer, om paraplyen kommer frem.
export default (K) => {
  const { rnd, chance, vælg, klem, lerp } = K, TAU = Math.PI * 2, GULV = 617, SKALA = 0.8, SYNK = 6, SKRIDT = 38; // GULV: felternes overkant, SYNK: så meget står poterne nede bag kanten, SKRIDT: benenes sving i billedpunkter
  const blød = (t) => t * t * (3 - 2 * t);

  // En kat på pauseskærmen. x, y er midten af bunden. op: 0 = helt skjult bag kanten, 1 = fremme.
  // Leddene styres af led(): små, langsomme bevægelser, der aldrig er helt ens, plus det, optrinnet beder om i this.vil
  const BEN = { HN: [0, 1], FN: [0.25, 1], HF: [0.5, 1], FF: [0.75, 1] }; // hvornår i skridtet hvert ben løftes (som en rigtig kat i skridt)
  class Figur {
    constructor(p, navn, x, o = {}) {
      Object.assign(this, { p, navn, x, y: GULV + SYNK, op: 0, vend: false, ånd: 1, t: rnd(0, 60), blink: rnd(2, 5), lukket: 0, holdLukket: false, k: SKALA, fase: rnd(0, 1), gang: 0, vil: {}, nu: {}, øre: [0, 0], øreT: rnd(3, 8), frø: rnd(0, 99) }, o);
      this.m = K.PAUSEKATTE[navn]; this.b = p.billede(navn); p.figurer.push(this);
    }
    get w() { return this.m.w * this.k; } get h() { return this.m.h * this.k; }
    trin(dt) {
      this.t += dt; if ((this.blink -= dt) < 0) this.blink = chance(0.15) ? 0.4 : rnd(3, 8);
      const mål = this.holdLukket || this.blink < 0.15 ? 1 : 0; this.lukket = klem(this.lukket + klem(mål - this.lukket, -dt * 7, dt * 9), 0, 1);
      if ((this.øreT -= dt) < 0) { this.øreT = rnd(4, 14); this.øre[chance(0.5) ? 0 : 1] = 0.5; } this.øre = this.øre.map((e) => Math.max(0, e - dt));
      for (const n of ["hoved", "arm", "haand", "krop", "hale", "sænk"]) { const m = this.vil[n] || 0; this.nu[n] = (this.nu[n] || 0) + (m - (this.nu[n] || 0)) * (1 - Math.exp(-dt * (this.vil.fart || 3))); }
    }
    // Rolig, uregelmæssig svingning
    sving(n, f) { const t = this.t * f + this.frø + n * 7.3; return Math.sin(t) * 0.6 + Math.sin(t * 0.61 + n) * 0.4; }
    led() {
      const n = this.nu, å = Math.sin(this.t * 1.5), L = {}, ryk = (e) => (e > 0 ? Math.sin((0.5 - e) * 25) * 0.2 * (e / 0.5) : 0), hale = n.hale || 0, søv = this.ånd > 1.3;
      L.krop = [(n.krop || 0), 0, 0]; const hv = søv ? 0.012 : 0.045; L.hoved = [(n.hoved || 0) + this.sving(1, 0.55) * hv, this.sving(4, 0.4) * (søv ? 0.3 : 1.3), -å * 0.9 * this.ånd]; L.lille = [this.sving(2, 0.5) * 0.035, 0, -å * 0.8]; L.sov = [0, 0, -å * 1.1];
      L.o1 = [ryk(this.øre[0]) + this.sving(5, 0.3) * 0.03, 0, 0]; L.o2 = [-ryk(this.øre[1]) + this.sving(6, 0.3) * 0.03, 0, 0];
      const hs = søv ? 0.35 : 1; L.h1 = [(this.sving(7, 0.7) * 0.09 + hale) * hs, 0, 0]; L.h2 = [this.sving(7.12, 0.7) * 0.14 * hs, 0, 0]; L.h3 = [this.sving(7.24, 0.7) * 0.2 * hs, 0, 0];
      L.arm = [(n.arm || 0) + this.sving(8, 0.5) * 0.03, 0, 0]; L.haand = [(n.haand || 0) + this.sving(9, 0.6) * 0.04, 0, 0]; if (this.navn.startsWith("gaa")) this.skridt(L); return L;
    }
    // Gang: hver pote står stille på underlaget, mens kroppen glider frem over den, og løftes så i en bue til næste sted
    skridt(L) {
      const g = this.gang, d = this.b.d; if (!d) return; const vugge = Math.sin(this.fase * TAU * 2); L.krop = [Math.sin(this.fase * TAU * 2 + 1) * 0.012 * g, 0, (vugge * 1.2 - 1) * g - Math.sin(this.t * 1.5) * 0.4 * (1 - g)]; L.hoved[0] += Math.sin(this.fase * TAU * 2 + 2.2) * 0.02 * g; L.hoved[2] += Math.sin(this.fase * TAU * 2 + 0.8) * 1.2 * g;
      const P = (e) => d.led[d.nr[e]], TRÆD = 0.68;
      for (const b in BEN) {
        const for_ = b[0] === "F", h = P(b + "l"), k = P(b + "u"), f = P(b + "f"), q = (this.fase + BEN[b][0]) % 1, midt = b === "FN" ? SKRIDT * 0.24 : for_ ? -SKRIDT * 0.42 : SKRIDT * 0.3; let dx, dy = 0;
        if (q < TRÆD) dx = lerp(0.5, -0.5, q / TRÆD) * SKRIDT; else { const u = (q - TRÆD) / (1 - TRÆD), v = blød(u); dx = lerp(-0.5, 0.5, v) * SKRIDT; dy = -Math.sin(u * Math.PI) * (for_ ? 11 : 14); }
        dx = (dx + midt) * g; dy *= g; const a = Math.hypot(k[2] - h[2], k[3] - h[3]), c = Math.hypot(f[2] - k[2], f[3] - k[3]), mx = f[2] + dx - h[2] - L.krop[1], m0 = f[3] + dy - h[3] - L.krop[2], bov = Math.max(0, (a + c) * (for_ ? 0.95 : 0.9) - Math.hypot(mx, m0)) * 0.85 * g, my = m0 + bov, // bov: skulder og hofte løftes, når poten er lige under, så benet ikke knækker
          D = klem(Math.hypot(mx, my), Math.abs(a - c) + 2, (a + c) * 0.999), r0 = Math.atan2(k[3] - h[3], k[2] - h[2]), r1 = Math.atan2(f[3] - k[3], f[2] - k[2]), side = Math.sign((f[2] - h[2]) * (k[3] - h[3]) - (f[3] - h[3]) * (k[2] - h[2])) || 1;
        const w = Math.atan2(my, mx) + side * Math.acos(klem((a * a + D * D - c * c) / (2 * a * D), -1, 1)), kx = Math.cos(w) * a, ky = Math.sin(w) * a, w2 = Math.atan2(my - ky, mx - kx), n = (z) => Math.atan2(Math.sin(z), Math.cos(z)), A = n(w - r0), B = n(w2 - r1);
        L[b + "l"] = [A - L.krop[0], 0, -bov]; L[b + "u"] = [B - A, 0, 0]; L[b + "f"] = [-B + (q >= TRÆD ? Math.sin(((q - TRÆD) / (1 - TRÆD)) * Math.PI) * 0.35 * g : 0), 0, 0];
      }
    }
    // Fra billedets punkt til skærmen
    pkt(u, v) { return [this.x + (u - this.m.w / 2) * this.k * (this.vend ? -1 : 1), this.y + (1 - this.op) * (this.h + 8) + (v - this.m.h) * this.k]; }
    tegn(x) {
      if (!this.b.klar || this.op <= 0.01) return; const { w, h } = this.m, s = this.k * this.p.d, r = this.p.tegner().tegn(this.b.d, this.m, this.led(), blød(this.lukket), s);
      if (!r && this.navn.startsWith("gaa")) return; x.save(); x.translate(this.x, this.y + (1 - this.op) * (this.h + 8)); const v = Math.sin(this.t * 1.5) * 0.008 * this.ånd; x.scale((this.vend ? -1 : 1) * this.k * (1 - v * 0.4), this.k * (1 + v)); x.translate(-w / 2, -h);
      if (r) x.drawImage(r.c, 0, 0, r.bw, r.bh, r.x, r.y, r.W, r.H); else x.drawImage(this.b.d.i, 0, 0, w, h, 0, 0, w, h); x.restore();
      const P = this.pkt(w / 2, h / 2), M = 50 * this.k + 6; this.p.snavs(P[0] - this.w / 2 - M, P[1] - this.h / 2 - M, this.w + M * 2, this.h + M * 2);
    }
    // --- bevægelser (bruges med yield*)
    *over(sek, f, kurve = blød) { let t = 0; yield (dt) => { t = Math.min(1, t + dt / sek); f(kurve(t)); return t >= 1; }; }
    *til(mål, sek = 2.4) { const a = this.op; yield* this.over(sek, (t) => (this.op = lerp(a, mål, t))); }
    *ned(sek = 2.4) { this.vil = {}; yield* this.til(0, sek); this.væk(); }
    *gå(x, fart = 30) { // fart i px pr. sekund; benene følger vejen, så poterne ikke skrider
      this.vend = x < this.x; const r = Math.sign(x - this.x), vej = Math.abs(x - this.x), x0 = this.x; let s = 0, v = 0;
      yield (dt) => { const rest = vej - s; v = Math.min(fart, v + dt * 26, Math.max(3, Math.sqrt(rest * 40))); const d = Math.min(rest, v * dt); s += d; this.x = x0 + r * s; this.gang = klem(v / 16, 0, 1); this.fase = (this.fase + (d / (SKRIDT * this.k)) * 0.68) % 1; return rest <= 0.5; };
      const g = this.gang; yield* this.over(0.6, (t) => (this.gang = g * (1 - t)));
    }
    *vink(n = 2) { this.vil = { arm: -0.08, fart: 4 }; yield 0.6; for (let i = 0; i < n; i++) { this.vil = { arm: -0.05, haand: 0.4, hoved: 0.05, fart: 5 }; yield 0.5; this.vil = { arm: 0.02, haand: -0.3, hoved: 0.03, fart: 5 }; yield 0.5; } this.vil = {}; yield 0.8; }
    // Lidt af hvert, mens katten sidder: kigger, lægger hovedet på skrå, lukker øjnene af velbehag
    *hygge(sek) {
      let t = 0; while (t < sek) {
        const v = vælg(["skrå", "skrå", "kig", "luk", "luk", "hale", "vink"]), a = this.t; if (v === "skrå") { this.vil = { hoved: rnd(0.09, 0.15) * vælg([-1, 1]), fart: 2 }; yield rnd(2, 4); this.vil = {}; } if (v === "kig") { this.vil = { hoved: -0.1, fart: 1.6 }; yield rnd(2, 4); this.vil = { hoved: 0.08, fart: 1.6 }; yield rnd(1.5, 3); this.vil = {}; }
        if (v === "luk") { this.vil = { hoved: 0.05, fart: 1.5 }; this.holdLukket = true; yield rnd(2, 4.5); this.holdLukket = false; this.vil = {}; } if (v === "hale") { for (let i = 0; i < 3; i++) { this.vil = { hale: 0.16, fart: 3 }; yield 0.9; this.vil = { hale: -0.12, fart: 3 }; yield 0.9; } this.vil = {}; } if (v === "vink" && /vink|favn|graeskar|paraply/.test(this.navn) && !this.harVinket) { this.harVinket = true; yield* this.vink(2); }
        yield rnd(2.5, 7); t += this.t - a;
      }
    }
    væk() { this.p.figurer = this.p.figurer.filter((f) => f !== this); }
  }

  // Et par øjne i mørket. De følger det, der sker, og blinker
  class Øjne {
    constructor(p, x, y, r, o = {}) { Object.assign(this, { p, x, y, r, a: 0, mål: 1, luk: 1, blink: rnd(0.6, 2), t: rnd(0, 9), hæld: rnd(-0.12, 0.12), farve: vælg(["#e0a030", "#e0a030", "#c9b866", "#9fb86a"]), gx: 0, gy: 0, kig: null, blinke: 0 }, o); p.øjne.push(this); }
    trin(dt) {
      this.t += dt; if ((this.blink -= dt) < 0) this.blink = chance(0.3) ? 0.35 : rnd(1.6, 5);
      const l = this.blink < 0.14 || this.mål === 0 ? 0 : this.søvnig ? 0.45 : 1; this.luk += klem(l - this.luk, -dt * 9, dt * 7); this.a = klem(this.a + (this.mål ? dt * 2 : this.luk < 0.05 ? -dt * 6 : 0), 0, 1); if (this.blinke > 0) this.blinke -= dt;
      const k = this.kig, d = k ? [k.x - this.x, k.y - this.y] : [Math.sin(this.t * 0.5) * 90, Math.cos(this.t * 0.37) * 40], n = Math.max(60, Math.hypot(...d)); this.gx = lerp(this.gx, d[0] / n, dt * 2.5); this.gy = lerp(this.gy, d[1] / n, dt * 2.5);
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
    constructor(liv) { this.liv = liv; this.c = document.createElement("canvas"); this.c.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"; this.billeder = {}; this.d = 1; this.nulstil(); }
    nulstil() { this.figurer = []; this.øjne = []; this.smådele = []; this.opg = []; this.sidste = [[0, 0, 4000, 4000]]; this.flue = this.kæde = this.scene = this.bag = this.klok = null; this.felter = []; this.næste = 4; this.næsteBag = rnd(40, 90); }
    billede(n) { return (this.billeder[n] ||= (() => { const b = { klar: false }; this.tegner().hent(n).then((d) => { b.d = d; b.klar = true; }).catch((e) => { console.warn("Katteliv, pauseskærm:", n, e); b.fejl = true; delete this.billeder[n]; }); return b; })()); }
    // iPad'en kan smide grafikken ud, når skærmen har været i baggrunden. Så laves den bare igen (men ikke i det uendelige)
    tegner() { return (this.gl ||= new K.Ledtegner(() => { if ((this.tabt = (this.tabt || 0) + 1) < 20) this.gl = null; })); }
    snavs(x, y, w, h) { this.felter.push([x, y, w, h]); }
    kør(g) { const o = new K.Opgave(g); this.opg.push(o); return o; }
    *hent(...n) { const b = n.map((e) => this.billede(e)); let t = 0; yield (dt) => (t += dt) > 15 || b.every((e) => e.klar || e.fejl); return b.every((e) => e.klar); }
    // Høje katte holder sig fri af datoen midt på skærmen
    plads(b) { return chance(0.5) ? rnd(60 + b / 2, Math.max(61 + b / 2, this.W * 0.38 - b / 2)) : rnd(Math.min(this.W - 61 - b / 2, this.W * 0.62 + b / 2), this.W - 60 - b / 2); }
    drys(slags, x, y) { this.smådele.push({ slags, x: x + rnd(-4, 4), y, vx: rnd(-6, 6), vy: rnd(-16, -11), t: 0, liv: rnd(3, 4), s: rnd(0.8, 1.1), v: rnd(-0.3, 0.3) }); }

    // Hvem der kan sidde på felterne lige nu
    siddere() {
      const t = this.liv.tid(), m = t.getMonth() + 1, l = ["vink", "vink", "favn", "wow", "lur", "snig"]; if (m === 12 || m < 3) l.push("kig", "kig"); if (m === 3 || m === 4) l.push("kurv", "kurv"); if (m === 10) l.push("graeskar", "graeskar"); if (m >= 9 && m <= 11) l.push("blade", "blade"); if (/rain|pouring|lightning/.test(this.vejr || "")) l.push("paraply", "paraply", "paraply"); return l;
    }

    // --- optrin foran, bag felternes kant. Kun ét ad gangen, og med god tid imellem
    optrin() {
      const jul = this.liv.tid().getMonth() === 11, l = this.nat ? [["sove", 1]] : [["gåtur", this.tegner().g ? 4 : 0], ["sidde", 5], ["sove", 3], ["bunke", 1.5], ["lyskæde", jul ? 1.5 : 0]].filter((e) => e[0] !== this.forrige); let r = rnd(0, l.reduce((a, e) => a + e[1], 0)); for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return l[0][0];
    }
    *gåtur() { // en kat går stille langs felterne, standser og ser sig om. Nogle gange går den lille med
      const n = vælg(["gaastor", "gaastor", "gaalille"]), følge = n === "gaastor" && chance(0.35); if (!(yield* this.hent(...(følge ? [n, "gaalille"] : [n])))) return; const h = chance(0.5), q = (x) => (h ? this.W - x : x), a = this.W * 0.13, b = this.W * 0.87, k = n === "gaastor" ? 0.72 : 0.58;
      const f = new Figur(this, n, q(a), { vend: h, k }); if (følge) this.kør(this.følger(q, a, b, h)); yield* f.til(1, 2.2); yield 1.2; const stop = følge ? [0.5] : vælg([[0.36], [0.62], [0.3, 0.68]]);
      for (const s of stop) { yield* f.gå(q(this.W * s + (følge ? 60 : 0)), 34); yield* f.hygge(rnd(5, 10)); } yield* f.gå(q(b), 34); yield 1; yield* f.ned();
    }
    *følger(q, a, b, h) { yield 5.5; const g = new Figur(this, "gaalille", q(a), { vend: h, k: 0.55 }); yield* g.til(1, 1.6); yield 0.6; yield* g.gå(q(this.W * 0.5 - 110), 34); yield* g.hygge(4); yield 3; yield* g.gå(q(b - 165), 32); yield 1; yield* g.ned(2); }
    *sidde() { const n = vælg(this.siddere()); if (!(yield* this.hent(n))) return; const f = new Figur(this, n, 0, { vend: !/kurv|graeskar|paraply|blade/.test(n) && chance(0.5) }); f.x = this.plads(f.w); yield* f.til(1, 3); yield rnd(2, 4); yield* f.hygge(rnd(35, 80)); yield* f.ned(3); }
    *sove() {
      const n = this.liv.tid().getMonth() === 11 && chance(0.6) ? "gaver" : "sov"; if (!(yield* this.hent(n))) return; const f = new Figur(this, n, 0, { vend: n === "sov" && chance(0.5), ånd: 1.7 }); f.x = this.plads(f.w); yield* f.til(1, 3);
      const hoved = n === "gaver" ? [0.2, 0.12] : [0.72, 0.15]; let t = 0, z = 4; const slut = this.nat ? rnd(1200, 2400) : rnd(90, 200); yield (dt) => { t += dt; if ((z -= dt) < 0) { z = rnd(6, 11); this.drys("z", ...f.pkt(f.m.w * hoved[0], f.m.h * hoved[1])); } return t > slut; }; yield* f.ned(3);
    }
    *bunke() { if (!(yield* this.hent("bunke"))) return; const f = new Figur(this, "bunke", 0); f.x = this.plads(f.w); yield* f.til(1, 3); let t = 0, z = 5; const slut = rnd(50, 90); yield (dt) => { t += dt; if ((z -= dt) < 0) { z = rnd(12, 20); this.drys("hjerte", ...f.pkt(f.m.w * 0.4, f.m.h * 0.12)); f.holdLukket = true; } if (f.holdLukket && z < 10) f.holdLukket = false; return t > slut; }; f.holdLukket = false; yield* f.ned(3); }
    *lyskæde() { // den ene er viklet ind, den anden trækker blidt
      if (!(yield* this.hent("lys", "hiv"))) return; const x0 = chance(0.5) ? 190 : this.W - 400, a = new Figur(this, "lys", x0, { y: GULV + 22, k: 0.68 }), b = new Figur(this, "hiv", x0 + 238, { y: GULV + 10, k: 0.68 }); yield* a.til(1, 2.6); yield 1; yield* b.til(1, 2.4); const kæde = (this.kæde = { a, b, slæk: 26, t: 0 }), bx = b.x; yield 3;
      for (let i = K.heltal(4, 6); i > 0; i--) { b.vil = { hoved: 0.09, krop: 0.03, fart: 2 }; a.vil = { arm: 0.12, haand: -0.14, fart: 2 }; yield* b.over(2, (t) => { b.x = bx + t * 9; kæde.slæk = 26 - t * 18; }); yield 1; b.vil = {}; a.vil = { arm: -0.1, haand: 0.12, hoved: 0.06, fart: 2 }; yield* b.over(1.6, (t) => { b.x = bx + 9 - t * 9; kæde.slæk = 8 + t * 18; }); a.vil = {}; yield rnd(3, 7); }
      this.kæde = null; this.kør(b.ned()); yield 0.6; yield* a.ned();
    }

    // --- i mørket bagved: sjældent, og aldrig mere end ét par øjne
    fri(b, h) { for (let i = 0; i < 40; i++) { const x = rnd(90 + b, this.W - 90 - b), y = rnd(90 + h, GULV - 230); if (Math.abs(x - this.W / 2) < 280 + b && y > 205 - h) continue; if (x < 330 && y < 130 + h) continue; return [x, y]; } return null; }
    bagved() { const l = [["øjnene", 6], ["ildflue", 1.5], ["klokken", this.nat ? 0 : 1.5]].filter((e) => e[0] !== this.forrigeBag || e[0] === "øjnene"); let r = rnd(0, l.reduce((a, e) => a + e[1], 0)); for (const e of l) if ((r -= e[1]) <= 0) return e[0]; return "øjnene"; }
    *øjnene() { const s = this.fri(40, 25); if (!s) return; const e = new Øjne(this, ...s, rnd(9, 13), { søvnig: this.nat }), f = this.figurer[0]; yield rnd(4, 6); if (f) e.kig = f; yield rnd(4, 7); if (chance(0.4)) { e.kig = { x: e.x, y: e.y }; yield 1.2; e.side = vælg([-1, 1]); e.blinke = 0.5; yield 1.6; } e.mål = 0; }
    *ildflue() { const d = { x: 0, y: 0, t: 0, a: 0, fx: rnd(0.08, 0.13), fy: rnd(0.2, 0.3), p: rnd(0, 6) }; this.flue = d; yield (dt) => { d.t += dt; d.a = Math.min(1, d.t / 3) * klem((30 - d.t) / 4, 0, 1); d.x = this.W / 2 + Math.sin(d.t * d.fx + d.p) * this.W * 0.42; d.y = 140 + Math.sin(d.t * d.fy + d.p) * 45; return d.t > 30; }; this.flue = null; }
    *klokken() { // prikken i uret er måske slet ikke en prik
      const k = (this.klok = { luk: 0, pup: 0, gx: 0 }); const g = function* (s, f) { let t = 0; yield (dt) => { t = Math.min(1, t + dt / s); f(blød(t)); return t >= 1; }; };
      yield* g(0.4, (t) => (k.luk = t)); k.pup = 1; yield 0.2; yield* g(0.6, (t) => (k.luk = 1 - t)); yield 1.6; yield* g(0.8, (t) => (k.gx = -t)); yield 1.8; yield* g(1, (t) => (k.gx = -1 + 2 * t)); yield 1.8; yield* g(0.8, (t) => (k.gx = 1 - t)); yield 1.4; yield* g(0.4, (t) => (k.luk = t)); k.pup = 0; yield 0.2; yield* g(0.6, (t) => (k.luk = 1 - t)); this.klok = null;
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
        const rolig = this.nat && !this.øjne.length; setTimeout(() => requestAnimationFrame(step), rolig ? 90 : 22);
      }; step();
    }
    trin(dt) {
      if (!this.scene && (this.næste -= dt) < 0) { const n = this.optrin(); this.forrige = n; this.scene = this.kør(this[n]()); }
      if (!this.bag && (this.næsteBag -= dt) < 0) { const n = this.bagved(); this.forrigeBag = n; this.bag = this.kør(this[n]()); }
      for (const o of this.opg.slice()) if (o.trin(dt)) this.opg.splice(this.opg.indexOf(o), 1);
      if (this.scene && !this.opg.includes(this.scene)) { this.scene = null; this.næste = this.nat ? rnd(180, 500) : rnd(20, 55); }
      if (this.bag && !this.opg.includes(this.bag)) { this.bag = null; this.næsteBag = this.nat ? rnd(150, 400) : rnd(70, 180); }
      for (const f of this.figurer) f.trin(dt); this.øjne = this.øjne.filter((e) => e.trin(dt)); for (const p of this.smådele) { p.t += dt; p.x += (p.vx + Math.sin(p.t * 3 + p.s * 9) * 10 * (p.vx ? 1 : 0)) * dt; p.y += p.vy * dt; } this.smådele = this.smådele.filter((p) => p.t < p.liv); if (this.kæde) this.kæde.t += dt;
    }
    tegn() {
      const x = this.c.getContext("2d"), d = this.d; x.setTransform(d, 0, 0, d, 0, 0); for (const [a, b, c, e] of this.sidste) x.clearRect(a - 2, b - 2, c + 4, e + 4); this.felter = [];
      for (const e of this.øjne) e.tegn(x);
      if (this.flue) { const q = this.flue, r = 13 + Math.sin(q.t * 5) * 3; this.glød(x, q.x, q.y, r, `255,226,140`, q.a * (0.65 + 0.35 * Math.sin(q.t * 3.1))); }
      x.save(); x.beginPath(); x.rect(0, 0, this.W, GULV + 18); x.clip(); if (this.kæde) this.lyskæden(x); for (const f of this.figurer) f.tegn(x); for (const p of this.smådele) this.småting(x, p); x.restore();
      x.globalAlpha = 1; this.sidste = this.felter; this.prik();
    }
    glød(x, X, Y, r, f, a) { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,255,240,${a})`); g.addColorStop(0.18, `rgba(${f},${a * 0.9})`); g.addColorStop(1, `rgba(${f},0)`); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); this.snavs(X - r, Y - r, r * 2, r * 2); }
    lyskæden(x) {
      const { a, b, slæk, t } = this.kæde, p = a.pkt(a.m.w * 0.985, a.m.h * 0.7), q = b.pkt(2, b.m.h * 0.57), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + slæk * 2]; x.globalAlpha = 1; x.strokeStyle = "#8f6d2c"; x.lineWidth = 1.8; x.beginPath(); x.moveTo(...p); x.quadraticCurveTo(...m, ...q); x.stroke(); this.snavs(Math.min(p[0], q[0]) - 20, Math.min(p[1], q[1]) - 20, Math.abs(q[0] - p[0]) + 40, Math.abs(q[1] - p[1]) + slæk * 2 + 40);
      for (let i = 0; i < 6; i++) { const u = (i + 0.5) / 6, v = 1 - u; this.glød(x, v * v * p[0] + 2 * v * u * m[0] + u * u * q[0], v * v * p[1] + 2 * v * u * m[1] + u * u * q[1] + 3, 11, "255,196,90", 0.7 + 0.3 * Math.sin(t * 2.4 + i * 2.1)); }
    }
    småting(x, p) {
      const u = p.t / p.liv, a = Math.min(1, u * 4) * klem((1 - u) * 2, 0, 1) * 0.8; x.save(); x.globalAlpha = a; x.translate(p.x, p.y);
      if (p.slags === "z") { x.fillStyle = "#a9c3bd"; x.font = `600 ${Math.round(12 + u * 10)}px system-ui, sans-serif`; x.fillText("z", 0, 0); }
      if (p.slags === "hjerte") { const s = 6.5 * p.s; x.rotate(p.v); x.fillStyle = "#d8707a"; x.beginPath(); x.moveTo(0, s); x.bezierCurveTo(-s * 1.7, -s * 0.2, -s * 0.8, -s * 1.4, 0, -s * 0.45); x.bezierCurveTo(s * 0.8, -s * 1.4, s * 1.7, -s * 0.2, 0, s); x.fill(); }
      x.restore(); this.snavs(p.x - 26, p.y - 26, 52, 52);
    }
  };
};
