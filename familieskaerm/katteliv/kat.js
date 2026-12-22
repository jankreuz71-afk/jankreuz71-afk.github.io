// En kat som skuespiller: den kan gå, hoppe, vende sig, kigge og skifte positur. Aktiviteterne skriver manuskriptet.
// Metoder med * er generatorer og bruges med yield* i en aktivitet.
export default (K) => {
  const { klem, vinkel } = K;
  const FART = { gå: 0.62, trav: 1.15, løb: 2.5, snig: 0.26, sejr: 0.5 };
  const FRIT_HOVED = new Set(["stå", "sid", "sid_kig", "brød", "lig", "rejst", "boks", "menneske", "klar", "flad", "skræk", "hæng", "snig", "svæv", "land", "luft"]);
  const SOVER = new Set(["kugle", "side", "ryg", "superkat", "hoved_ud", "poter_øjne"]);

  K.Kat = class {
    constructor(def, liv, nr) {
      this.def = def; this.liv = liv; this.nr = nr; this.id = def.id;
      this.x = 0; this.y = 0; this.z = 0; this.ang = K.rnd(0, 6.28); this.S = 2; this.on = null; this.hæv = 0; this.synlig = 1; this.gem = null; this.se = null; this.bærer = null; this.sløjfe = false; this.bund = null; this.kig = null;
      this.krop = new K.Krop(def); this.krop.trin(0.01, this);
      // drifter 0-1 (se motor.js)
      this.d = { energi: 0.7, sult: 0.3, leg: 0.5, nys: 0.5, kærlig: 0.5, humør: 0.7 };
      this.vaner = {}; this.senest = {}; this.kø = []; this.scene = null; this.blunder = 0;
    }
    get verden() { return this.liv.verden; }
    get sover() { return SOVER.has(this.krop.navn) && this.krop.mål.øje < 0.15; }
    get måUde() { const h = this.liv.hus.nu.katte?.[this.nr]; return h === true || (h !== false && (this.def.voksen || this.liv.cfg?.kitten_out !== false)); } // huset ved bedst. Ellers må alle komme ud
    get skalUde() { return this.liv.hus.nu.katte?.[this.nr] === true; }
    get næse() { return 0.27 * this.S * this.def.størrelse; } // fra midten af kroppen til snuden
    get rum() { return this.verden.rumNavn(this); }
    get ude() { return this.verden.erUde(this); }
    trin(dt) {
      if (this.liv.spoler) { this.krop.fart = 0; this.krop.t += dt; return; }
      let mål = null;
      if (this.se && FRIT_HOVED.has(this.krop.navn)) {
        const e = this.liv.g.pr, S = this.S * this.def.størrelse, b = this.krop.nu.bend / 2; let hv, hp;
        if (this.se === "dig") { hv = Math.atan2(e.cs, e.sn); hp = 0.72; }
        else { const q = this.se, dx = q.x - this.x, dy = q.y - this.y, dz = (q.z ?? 0) + (q.krop ? 0.2 * this.S * q.def.størrelse : 0) + (q.hæv || 0) - (this.z + this.hæv + 0.25 * S), l = Math.hypot(dx, dy); hv = l < 0.15 ? this.ang : Math.atan2(dy, dx); hp = klem(Math.atan2(dz, Math.max(0.25, l)), -0.8, 1.05); }
        mål = { hy: klem(vinkel(hv - this.ang) - b, -1.4, 1.4), hp };
      }
      if (mål) { const f = 1 - Math.exp(-dt * 6); this.kig = this.kig ? { hy: this.kig.hy + (mål.hy - this.kig.hy) * f, hp: this.kig.hp + (mål.hp - this.kig.hp) * f } : { hy: this.krop.nu.hy, hp: this.krop.nu.hp }; } else this.kig = null;
      this.krop.sk = this.krop.trin(dt, this);
      if (this.krop.fart > 0) this.krop.fart = Math.max(0, this.krop.fart - dt * 4); // går i stå, hvis ingen holder den i gang
    }
    sæt(n, over, rate) { this.krop.sæt(n, over, rate); }
    stil(p) { this.x = p.x; this.y = p.y; this.z = p.z || 0; this.on = p.plads ? p : null; this.bund = null; }

    *vent(s) { yield s; }
    *pose(n, sek = 1, over = null, rate = 6) { this.krop.sæt(n, over, rate); yield sek; }
    *vend(p, sek = 1.2) { // drej på stedet mod et punkt eller en vinkel
      let t = 0;
      yield (dt) => { const m = typeof p === "number" ? p : p === "dig" ? Math.atan2(this.liv.g.pr.cs, this.liv.g.pr.sn) : Math.atan2(p.y - this.y, p.x - this.x), da = vinkel(m - this.ang); this.ang += da * Math.min(1, dt * 5.5); if (Math.abs(da) > 0.12) this.krop.fart = Math.max(this.krop.fart, 0.16); return (t += dt) > sek || Math.abs(da) < 0.06; };
    }
    _skridt(p, g, dt) { // ét skridt mod p. Svarer med afstanden
      const dx = p.x - this.x, dy = p.y - this.y, l = Math.hypot(dx, dy); if (l < 1e-4) return 0;
      const da = vinkel(Math.atan2(dy, dx) - this.ang); this.ang += da * Math.min(1, dt * (g === "løb" ? 10 : 6.5));
      const v = FART[g] * this.def.fart * klem(1.15 - Math.abs(da) * 0.75, 0.12), m = Math.min(l, v * dt);
      this.x += (dx / l) * m; this.y += (dy / l) * m; this.krop.fart = v; this.krop.slags = g;
      this.d.energi = klem(this.d.energi - dt * (g === "løb" ? 0.004 : 0.0006) / this.def.energi);
      return l - m;
    }
    _gangart(g, over) { const n = g === "snig" ? "snig" : "stå"; if (this.krop.navn !== n || over) this.krop.sæt(n, over || (g === "løb" ? { tb: 0.25, øre: 0.25, nx: 0.03, nz: 0.06 } : g === "sejr" ? { tb: 1.4, tc: 0.03, hp: 0.35, nz: 0.1 } : g === "trav" ? { tb: 1.15, tc: 0.1 } : null)); }
    // Gå til en plads (id eller objekt), et punkt eller en anden kat. Svarer true, hvis den kom frem
    *til(mål, g = "gå", { nær = 0, over = null } = {}) {
      if (typeof mål === "string") mål = this.verden.plads[mål];
      if (!mål) return false;
      if (mål.plads && this.on === mål) return true;
      if (this.on) {
        if (mål.plads && K.afst(this, mål) < 1.7) { yield* this.hop(mål); return true; }
        yield* this.ned();
      }
      const m = mål.plads ? mål.fra : mål, rute = this.verden.nav.rute(this, m, !this.måUde && !this.ude);
      if (!rute) return false;
      if (nær) { const s = rute[rute.length - 1], f = rute.length > 1 ? rute[rute.length - 2] : this, l = K.afst(s, f); if (!s.hop && l > 0.01) { const q = Math.max(0, l - nær) / l; rute[rute.length - 1] = { x: f.x + (s.x - f.x) * q, y: f.y + (s.y - f.y) * q }; } }
      for (const p of rute) {
        if (p.hop) { yield* this.hop({ x: p.x, y: p.y, z: 0 }, { over: p.hop }); continue; }
        this._gangart(g, over); const sidst = p === rute[rute.length - 1]; let t = 0;
        yield (dt) => this._skridt(p, g, dt) < (sidst ? 0.02 : 0.1) || (t += dt) > 60;
      }
      if (!mål.plads) this.krop.fart = 0;
      if (mål.plads) yield* this.hop(mål);
      return true;
    }
    // Følg noget, der flytter sig. Stopper efter sek eller når den er tæt nok på
    *følg(mål, { g = "løb", nær = 0.45, sek = 8, fang = true } = {}) {
      if (this.on) yield* this.ned();
      let t = 0, næste = 0, rute = null, nåede = false, spring = null;
      do { spring = null; yield (dt) => {
        t += dt; næste -= dt; const l = K.afst(this, mål);
        if (l < nær) { if (fang) { nåede = true; return true; } this.krop.fart = 0; if (this.krop.navn !== "sid" && this.krop.navn !== "klar") this.krop.sæt("klar"); return t > sek; }
        if (næste < 0 || !rute) { næste = 0.45; rute = this.verden.nav.rute(this, mål, !this.måUde && !this.ude); if (!rute) return true; }
        this._gangart(g); while (rute.length > 1 && Math.hypot(rute[0].x - this.x, rute[0].y - this.y) < 0.12) rute.shift();
        if (rute[0].hop) { spring = rute[0]; return true; } this._skridt(rute[0], g, dt);
        return t > sek;
      }; if (spring) { yield* this.hop({ x: spring.x, y: spring.y, z: 0 }, { over: spring.hop, klar: 0.15 }); rute = null; } } while (spring);
      return nåede;
    }
    // Gå hen til en ting på gulvet, så snuden når den
    *hen(p, g = "gå", over = null) { const r = yield* this.til({ x: p.x, y: p.y }, g, { nær: this.næse + 0.04, over }); yield* this.vend(p, 0.6); this.se = p; return r; }
    // Små tjat med poten
    *tjat(p, n = 3, f = null) { this.se = p.krop || p.type ? p : { x: p.x, y: p.y, z: p.z || 0 }; for (let i = 0; i < n; i++) { this.sæt("sid", { flx: 0.16, flz: 0.1, nx: 0.02 }, 15); yield 0.13; f?.(i); this.sæt("sid", { flx: 0.1, flz: 0.02, nx: 0.02 }, 15); yield K.rnd(0.12, 0.4); } this.sæt("sid"); }
    // Jag en ting rundt og slå til den, når den er nået
    *jag(p, sek = 14, { v = 2.4, g = "løb" } = {}) {
      const slut = this.krop.t + sek;
      while (this.krop.t < slut && !p.ud) { yield* this.følg(p, { g, nær: this.næse + 0.1, sek: 4 }); if (p.ud) break; this.krop.sæt("klar", { flx: 0.15 }, 14); yield 0.12; const a = this.ang + K.rnd(-1.1, 1.1), f = K.rnd(0.6, 1.1) * v; p.vx = Math.cos(a) * f; p.vy = Math.sin(a) * f; this.se = p; if (K.chance(0.45)) yield* this.pose("klar", K.rnd(0.4, 1.3)); }
    }
    // Bliv liggende et sted, så længe det nu varer. n = positur
    *hvil(sted, n, sek, g = "gå") { if (!sted || !(yield* this.til(sted, g))) return false; yield* this.vend(this.on ? K.rnd(0, 6.28) : "dig", 1); yield* this.pose(n, sek, null, 2.8); return true; }
    // Spring i en bue. over = højde, der skal over (hegn)
    *hop(p, { over = 0, tid = 0, klar = 0.4, stille = false, positur = "luft", bue = 0.16 } = {}) {
      yield* this.vend(p, 0.7);
      if (klar) { this.se = null; yield* this.pose("klar", klar * K.rnd(0.8, 1.6), { hp: 0.45 }, 9); }
      const a = { x: this.x, y: this.y, z: this.z }, z1 = p.z || 0, l = K.afst(a, p), T = tid || 0.3 + l * 0.13 + Math.abs(z1 - a.z) * 0.12 + over * 0.1, top = Math.max(a.z, z1, over) + bue + l * 0.05; let t = 0;
      this.krop.sæt(positur, null, 14); this.on = null;
      const h = top - a.z, h2 = top - z1, tt = Math.sqrt(h) / (Math.sqrt(h) + Math.sqrt(h2)); // rigtig kasteparabel
      yield (dt) => { t = Math.min(1, t + dt / T); this.x = K.lerp(a.x, p.x, t); this.y = K.lerp(a.y, p.y, t); this.z = t < tt ? top - h * (1 - t / tt) ** 2 : top - h2 * ((t - tt) / (1 - tt)) ** 2; this.bund = t < 0.45 ? a.z : z1; return t >= 1; };
      this.x = p.x; this.y = p.y; this.z = z1; this.bund = null; this.on = p.plads ? p : null;
      if (!stille) yield* this.pose("land", 0.16, null, 16);
      this.krop.sæt("stå", null, 9);
    }
    *ned() { // ned på gulvet fra det, den står på
      if (!this.on) { if (this.z > 0.05) { const f = this.verden.nav.fri(this.x, this.y); if (f) yield* this.hop(f, { klar: 0.15 }); } return; }
      const f = this.on.fra; yield* this.hop({ x: f.x, y: f.y, z: 0 }, { klar: 0.2, bue: 0.06 });
    }
    // Uheld: tumler ned uden at ville det
    *fald(retning = null) {
      const f = this.on ? this.on.fra : { x: this.x, y: this.y }; const z = this.z; this.on = null; this.se = null;
      this.krop.sæt("svæv", { øje: 1.35, øre: 0.5, roll: 1.3 }, 12);
      const a = { x: this.x, y: this.y }; let t = 0; const T = 0.25 + Math.sqrt(Math.max(0, z)) * 0.32;
      yield (dt) => { t = Math.min(1, t + dt / T); this.x = K.lerp(a.x, f.x, t); this.y = K.lerp(a.y, f.y, t); this.z = z * (1 - t * t); this.bund = 0; return t >= 1; };
      this.z = 0; this.bund = null; this.liv.støv(this, 5); yield* this.pose("flad", 0.7, { øje: 1.3 }, 16);
    }
    *gab() { const n = this.krop.navn; this.se = null; yield* this.pose("gab", 1.5, null, 4); this.krop.sæt(n === "gab" ? "sid" : n); this.liv.gabte?.(this); yield 0.3; }
    *stræk() { yield* this.pose("stræk", K.rnd(1.6, 2.6), null, 4); if (K.chance(0.4)) yield* this.pose("pukkel", 1.2, null, 4); yield* this.pose("stå", 0.4); }
    *sov(n, sek, over) { this.se = null; this.krop.sæt(n, over, 2.6); let t = 0, z = K.rnd(4, 9); yield (dt) => { t += dt; if ((z -= dt) < 0) { z = K.rnd(6, 13); this.liv.puf("z", this, 1); } return t > sek; }; }
    *forskrækket(kilde = null) { this.se = null; const z = this.z; this.krop.sæt("skræk", null, 18); let t = 0; yield (dt) => { t += dt; this.hæv = Math.max(0, Math.sin(Math.min(1, t / 0.42) * Math.PI)) * 0.42; return t > 0.42; }; this.hæv = 0; this.z = z; if (kilde) this.se = kilde; yield K.rnd(0.7, 1.5); }
  };
  K.FRIT_HOVED = FRIT_HOVED; K.SOVER = SOVER;
};
