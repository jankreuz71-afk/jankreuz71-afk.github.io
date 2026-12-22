// Kroppen: et lille skelet i 3D. En positur er blot et sæt tal, og kroppen glider altid blødt fra den ene til den anden.
// Lokale mål i meter for en kat i størrelse 1: x frem, y til siden, z op.
export default (K) => {
  const { klem, lerp } = K;
  const NUL = {
    h: 0.165, hs: 0.175, len: 1, bend: 0, arch: 0, roll: 0, rx: 0, // bækken- og skulderhøjde, længde, sidebøjning, rygbue, rulning
    nx: 0, nz: 0.085, hy: 0, hp: 0, hr: 0, hf: 1, // hals frem/op, hoved: drej, nik, hæld, følg rulning
    øre: 0, øje: 1, pup: 0.5, mund: 0, tunge: 0, tb: 0.9, tc: 0.12, ty: 0, tp: 0, tv: 0.5, // hale: løft, krøl, til siden, strittende, vip
    flx: 0, fly: 0, flz: 0, frx: 0, fry: 0, frz: 0, blx: 0, bly: 0, blz: 0, brx: 0, bry: 0, brz: 0, // poternes flytning fra hvile
    ånd: 1, puf: 0, løft: 0,
  };
  const poter = (o) => o;
  const P = {
    stå: {},
    sid: { h: 0.075, hs: 0.185, len: 0.66, nz: 0.1, nx: -0.01, blx: 0.1, brx: 0.1, bly: 0.02, bry: 0.02, flx: 0.01, frx: 0.01, tb: 0.05, tc: 0.02, ty: 0.42, tv: 0.35 },
    sid_kig: { h: 0.075, hs: 0.19, len: 0.64, nz: 0.115, hp: 0.35, blx: 0.1, brx: 0.1, tb: 0.05, tc: 0.02, ty: 0.42, tv: 0.6 },
    brød: { h: 0.068, hs: 0.072, len: 0.86, nz: 0.075, nx: -0.01, hp: -0.05, øje: 0.45, flx: 0.02, frx: 0.02, fly: -0.025, fry: -0.025, blx: 0.06, brx: 0.06, tb: 0, tc: 0, ty: 0.5, tv: 0.15 },
    lig: { h: 0.065, hs: 0.078, nz: 0.09, flx: 0.13, frx: 0.12, blx: 0.08, brx: 0.08, bly: 0.03, bry: 0.03, tb: 0, tc: 0, ty: 0.3, tv: 0.4 },
    kugle: { h: 0.062, hs: 0.06, len: 1.05, bend: 3.9, nx: -0.005, nz: 0.022, hy: 0.55, hp: -0.25, øje: 0, øre: 0.25, flx: -0.02, frx: 0.02, fly: -0.02, fry: -0.03, blx: 0.05, brx: 0.05, bly: -0.03, bry: -0.03, tb: 0, tc: 0, ty: -0.42, tv: 0.04, ånd: 1.6 },
    side: { h: 0.075, hs: 0.075, len: 1.05, roll: 1.45, bend: 0.25, nx: 0.035, nz: 0.015, hp: -0.1, hf: 0.75, øje: 0, flx: 0.06, frx: 0.1, flz: -0.03, frz: -0.05, blx: -0.05, brx: -0.09, blz: -0.03, brz: -0.05, tb: 0, tc: 0, ty: 0.12, tv: 0.12, ånd: 1.6 },
    ryg: { h: 0.075, hs: 0.075, len: 1.08, roll: 2.95, bend: 0.35, nx: 0.045, nz: -0.01, hp: -0.6, hf: 0.9, øje: 0, flx: 0.02, frx: 0.02, flz: 0.035, frz: 0.05, blx: 0.01, brx: -0.01, bly: 0.035, bry: 0.035, blz: 0.02, brz: 0.035, tb: 0, tc: 0, ty: -0.1, tv: 0.12, ånd: 1.6 },
    superkat: { h: 0.056, hs: 0.056, len: 1.18, nx: 0.03, nz: 0.025, hp: -0.15, øje: 0, flx: 0.19, frx: 0.17, blx: -0.17, brx: -0.18, tb: 0, tc: 0, tv: 0.1, ånd: 1.4 },
    flad: { h: 0.046, hs: 0.046, len: 1.1, nx: 0.05, nz: 0, hp: -0.1, øje: 0.25, øre: 0.4, flx: 0.09, frx: 0.09, fly: 0.08, fry: 0.08, blx: -0.05, brx: -0.05, bly: 0.09, bry: 0.09, tb: 0, tc: 0, tv: 0.1, puf: -0.3 },
    hoved_ud: { h: 0.062, hs: 0.062, len: 1.02, nx: 0.06, nz: -0.055, hp: -0.75, øje: 0, flx: 0.14, frx: 0.09, flz: -0.13, tb: 0, tc: 0, ty: 0.35, tv: 0.08, ånd: 1.5 },
    poter_øjne: { h: 0.062, hs: 0.06, len: 1, bend: 1.7, nx: 0.01, nz: 0.018, hp: -0.55, øje: 0, flx: 0.085, frx: 0.085, fly: -0.02, fry: -0.02, flz: 0.055, frz: 0.055, blx: 0.06, brx: 0.06, tb: 0, tc: 0, ty: 0.5, tv: 0.05, ånd: 1.5 },
    stræk: { h: 0.19, hs: 0.075, len: 1.12, nx: 0.03, nz: 0.055, hp: 0.25, øje: 0.15, flx: 0.17, frx: 0.16, blx: -0.02, brx: -0.02, tb: 1.25, tc: -0.12, tv: 0.2 },
    pukkel: { h: 0.185, hs: 0.185, len: 0.72, arch: 1.25, nz: 0.02, nx: 0.02, hp: -0.3, øje: 0.1, blx: 0.05, brx: 0.05, flx: -0.04, frx: -0.04, tb: 1.2, tc: 0.2 },
    skræk: { h: 0.205, hs: 0.205, len: 0.74, arch: 1.5, nz: 0.03, hp: 0, øje: 1.35, pup: 1, øre: 0.8, mund: 0.35, blx: 0.05, brx: 0.05, flx: -0.03, frx: -0.03, tb: 1.35, tc: 0.03, tp: 1, puf: 1, tv: 0.1 },
    snig: { h: 0.115, hs: 0.095, len: 1.1, nx: 0.045, nz: 0.028, hp: 0.05, øje: 1.1, pup: 0.85, øre: -0.1, tb: -0.15, tc: 0.06, tv: 0.7 },
    klar: { h: 0.12, hs: 0.075, len: 0.98, nx: 0.045, nz: 0.035, hp: 0.15, øje: 1.2, pup: 1, flx: 0.04, frx: 0.04, tb: 0.25, tc: 0.1, tv: 1.3 },
    luft: { h: 0.17, hs: 0.185, len: 1.2, nx: 0.035, nz: 0.06, hp: 0.1, øje: 1.1, flx: 0.13, frx: 0.12, flz: 0.09, frz: 0.08, blx: -0.13, brx: -0.12, blz: 0.06, brz: 0.05, tb: 0.35, tc: 0.03 },
    land: { h: 0.11, hs: 0.09, len: 0.92, nz: 0.05, øje: 0.7, tb: 1.1, tc: 0.1 },
    rejst: { h: 0.115, hs: 0.29, len: 0.42, rx: 0, nx: -0.03, nz: 0.1, hp: 0.05, flx: 0.05, frx: 0.05, flz: 0.17, frz: 0.17, blx: 0.03, brx: 0.03, tb: 0.05, tc: 0.03, ty: 0.15 },
    rejst_høj: { h: 0.135, hs: 0.335, len: 0.36, nx: -0.02, nz: 0.1, hp: 0.5, flx: 0.06, frx: 0.06, flz: 0.36, frz: 0.36, blx: 0.02, brx: 0.02, tb: 0.1, tc: 0.03 },
    menneske: { h: 0.075, hs: 0.215, len: 0.4, nx: -0.03, nz: 0.095, hp: 0.05, flx: 0.05, frx: 0.05, fly: 0.025, fry: 0.025, flz: 0.09, frz: 0.09, blx: 0.16, brx: 0.16, bly: 0.035, bry: 0.035, blz: 0.02, brz: 0.02, tb: 0, tc: 0, ty: 0.5, tv: 0.2 },
    spis: { h: 0.165, hs: 0.115, len: 1, nx: 0.045, nz: -0.035, hp: -0.75, flx: -0.01, frx: -0.01, tb: 0.15, tc: 0.02, tv: 0.25 },
    snus: { h: 0.17, hs: 0.14, nx: 0.055, nz: 0.0, hp: -0.4, øje: 0.9, tb: 0.55, tc: 0.1 },
    vask_pote: { h: 0.075, hs: 0.18, len: 0.66, nz: 0.08, nx: 0.02, hp: -0.3, øje: 0.25, blx: 0.1, brx: 0.1, flx: 0.07, flz: 0.17, fly: -0.02, tb: 0.05, tc: 0.02, ty: 0.42, tv: 0.2 },
    vask_ben: { h: 0.07, hs: 0.135, len: 0.6, bend: 0.7, roll: 0.35, nx: 0.03, nz: 0.02, hy: 0.7, hp: -0.55, øje: 0.2, blx: 0.12, blz: 0.2, bly: 0.05, brx: 0.12, flx: 0.0, frx: 0.02, tb: 0, tc: 0, ty: -0.2, tv: 0.2 },
    vask_side: { h: 0.075, hs: 0.15, len: 0.72, bend: 1.3, nx: 0.02, nz: 0.035, hy: 1.15, hp: -0.5, øje: 0.2, blx: 0.1, brx: 0.1, tb: 0.02, tc: 0, ty: 0.3, tv: 0.2 },
    klø: { h: 0.08, hs: 0.17, len: 0.62, bend: 0.5, nx: 0, nz: 0.075, hy: 0.35, hr: 0.5, øje: 0.15, blx: 0.17, blz: 0.18, bly: 0.03, brx: 0.09, tb: 0, tc: 0.02, ty: 0.3 },
    gab: { h: 0.075, hs: 0.18, len: 0.66, nz: 0.1, hp: 0.45, mund: 1, øje: 0, øre: 0.6, tunge: 0.6, blx: 0.1, brx: 0.1, tb: 0.05, tc: 0.02, ty: 0.42 },
    ælte: { h: 0.12, hs: 0.115, len: 0.95, nz: 0.06, hp: -0.2, øje: 0.15, tb: 0.6, tc: 0.1, tv: 0.3 },
    hæng: { h: 0.02, hs: 0.2, len: 0.35, nx: -0.02, nz: 0.075, hp: 0.3, øje: 1.3, pup: 1, øre: 0.3, flx: 0.07, frx: 0.07, flz: 0.33, frz: 0.33, blx: 0.0, brx: 0.0, blz: -0.06, brz: -0.03, tb: -0.6, tc: 0.12, tv: 1.2 },
    grav: { h: 0.17, hs: 0.115, nx: 0.045, nz: -0.01, hp: -0.55, tb: 0.9, tc: 0.12 },
    buk: { h: 0.17, hs: 0.095, len: 0.9, nz: 0.0, nx: 0.03, hp: -0.9, øje: 0, flx: -0.03, frx: 0.09, tb: 0.9, tc: 0.15 },
    svæv: { h: 0.16, hs: 0.17, len: 1.1, nz: 0.07, hp: 0.2, øje: 1.3, pup: 0.9, flx: 0.09, frx: 0.05, fly: 0.05, fry: 0.05, flz: 0.03, frz: 0.06, blx: -0.08, brx: -0.05, bly: 0.05, bry: 0.05, blz: 0.05, brz: 0.02, tb: 0.5, tc: 0.18, tv: 1.2 },
    flov: { h: 0.07, hs: 0.15, len: 0.68, nx: 0.01, nz: 0.05, hy: 0.85, hp: -0.1, øje: 0.7, øre: 0.75, blx: 0.1, brx: 0.1, tb: 0, tc: 0, ty: 0.5, tv: 0.1 },
  };
  // Små bevægelser oven i posituren (t = sekunder, i = styrke)
  const LIV = {
    vask_pote: (o, t) => { const s = Math.sin(t * 7); o.hp += s * 0.2; o.flz += s * 0.02; },
    vask_ben: (o, t) => { const s = Math.sin(t * 6.5); o.hp += s * 0.16; o.nx += s * 0.008; },
    vask_side: (o, t) => { const s = Math.sin(t * 6.5); o.hp += s * 0.15; o.hy += s * 0.08; },
    klø: (o, t) => { const s = Math.sin(t * 34); o.blz += s * 0.025; o.blx += s * 0.018; o.hr += s * 0.05; },
    spis: (o, t) => { const s = Math.sin(t * 9); o.nz += s * 0.006; o.mund = Math.max(0, s) * 0.45; },
    ælte: (o, t) => { const s = Math.sin(t * 4.2); o.flz += Math.max(0, s) * 0.04; o.frz += Math.max(0, -s) * 0.04; o.hs += Math.abs(s) * 0.006; },
    klar: (o, t) => { const s = Math.sin(t * 13); o.bend += s * 0.14; o.blz += Math.max(0, s) * 0.012; o.brz += Math.max(0, -s) * 0.012; },
    grav: (o, t) => { const s = Math.sin(t * 15); o.flx += s * 0.05; o.frx -= s * 0.05; o.flz += Math.max(0, s) * 0.04; o.frz += Math.max(0, -s) * 0.04; },
    hæng: (o, t) => { o.bend += Math.sin(t * 5) * 0.35; o.blx += Math.sin(t * 9) * 0.05; o.brx -= Math.sin(t * 9) * 0.05; },
    svæv: (o, t) => { o.blx += Math.sin(t * 2.4) * 0.04; o.flx += Math.sin(t * 2.1 + 1) * 0.04; o.frx += Math.sin(t * 1.9) * 0.04; },
    boks: (o, t) => { const s = Math.sin(t * 11); o.flx += Math.max(0, s) * 0.1; o.frx += Math.max(0, -s) * 0.1; },
    dans: (o, t) => { const s = Math.sin(t * 6.3); o.bend += s * 0.5; o.hr += s * 0.25; o.flz += s * 0.06; o.frz -= s * 0.06; o.løft += Math.abs(s) * 0.02; },
    vink: (o, t) => { o.frz += 0.05 + Math.sin(t * 9) * 0.03; o.fry += Math.sin(t * 9) * 0.03; },
    ryg: (o, t) => { o.flz += Math.sin(t * 1.3) * 0.006; },
    spil: (o, t) => { const s = Math.sin(t * 12); o.flz += s * 0.035; o.frz -= s * 0.035; o.hp += Math.sin(t * 6) * 0.12; },
    hvil: () => {},
  };
  P.boks = { ...P.rejst, hp: 0.05, øre: 0.35, øje: 1.1 };
  P.dans = { ...P.rejst, øje: 0.9, mund: 0.25 };
  P.vink = { ...P.sid, frx: 0.05, frz: 0.2, fry: 0.03, hp: 0.15 };
  P.spil = { ...P.menneske, flx: 0.07, frx: 0.07, øje: 0.7 };
  K.POSITURER = P; K.LIV = LIV; K.KROP_NUL = NUL;

  const FELTER = Object.keys(NUL);
  const rotX = (p, a, z0) => { const c = Math.cos(a), s = Math.sin(a), y = p[1], z = p[2] - z0; return [p[0], y * c - z * s, z0 + y * s + z * c]; };
  const L1 = 0.098, L2 = 0.098;

  K.Krop = class {
    constructor(def) { this.def = def; this.nu = { ...NUL, ...P.sid }; this.mål = this.nu; this.navn = "sid"; this.rate = 6; this.t = K.rnd(0, 9); this.gang = 0; this.fart = 0; this.slags = "gå"; this.blink = 2; this.øre = [0, 0]; this.næsteØre = 1; }
    sæt(navn, over = null, rate = 6) { this.navn = navn; this.mål = { ...NUL, ...P[navn], ...over }; this.rate = rate; }
    // Ét tidsskridt: glid mod målet, læg gang og småbevægelser oveni. Resultatet ligger i this.o
    trin(dt, k) {
      this.t += dt;
      const n = this.nu, m = this.mål, f = 1 - Math.exp(-dt * this.rate);
      for (const q of FELTER) n[q] += (m[q] - n[q]) * f;
      const o = (this.o = { ...n }), v = this.fart, S = k.S * this.def.størrelse;
      if (v > 0.02) { // gangarter: poterne følger den tilbagelagte vej, så de ikke glider
        const løb = this.slags === "løb", skridt = (løb ? 0.62 : this.slags === "trav" ? 0.42 : 0.3) * S;
        this.gang += (v * dt) / skridt;
        const g = this.gang, amp = klem(v / (0.25 * S)) * (løb ? 0.12 : 0.065), op = løb ? 0.06 : this.slags === "snig" ? 0.045 : 0.035;
        const faser = løb ? [0.05, 0.15, 0.55, 0.62] : this.slags === "trav" ? [0, 0.5, 0.5, 0] : [0.25, 0.75, 0, 0.5];
        ["fl", "fr", "bl", "br"].forEach((b, i) => { const a = (g + faser[i]) * K.TAU; o[b + "x"] += Math.cos(a) * amp; o[b + "z"] += Math.max(0, -Math.sin(a)) * op; });
        const a = g * K.TAU;
        if (løb) { o.arch += Math.sin(a) * 0.75; o.len += Math.cos(a + 0.6) * 0.13; o.løft += Math.max(0, Math.sin(a + 0.5)) * 0.045; o.hs += Math.sin(a) * 0.02; }
        else { o.bend += Math.sin(a) * 0.1; o.h += Math.sin(a * 2) * 0.004; o.nz += Math.sin(a * 2) * 0.004; }
      }
      LIV[this.navn]?.(o, this.t);
      // blink, øretræk
      this.blink -= dt; if (this.blink < 0) this.blink = K.rnd(2, 7);
      if (this.blink < 0.13) o.øje = Math.min(o.øje, 0.05);
      this.næsteØre -= dt; if (this.næsteØre < 0) { this.næsteØre = K.rnd(2, 11); this.øre[K.chance(0.5) ? 0 : 1] = 1; }
      this.øre = this.øre.map((e) => Math.max(0, e - dt * 4));
      if (k.kig) { o.hy = klem(k.kig.hy, -1.35, 1.35); o.hp = k.kig.hp; }
      return this.skelet(o);
    }
    skelet(o) {
      const D = this.def, fed = D.fedme, N = 6, L = 0.25 * Math.max(0.2, o.len), pt = [], r = [], ret = [];
      let x = 0, y = 0; const å = Math.sin(this.t * (o.øje < 0.1 ? 1.5 : 2.4)) * 0.0035 * o.ånd;
      for (let i = 0; i <= N; i++) {
        const u = i / N, φ = o.bend * (u - 0.5);
        if (i) { x += (Math.cos(φ) * L) / N; y += (Math.sin(φ) * L) / N; }
        ret.push(φ); pt.push([x, y, lerp(o.h, o.hs, u) + o.arch * 0.05 * Math.sin(Math.PI * u)]);
        r.push((lerp(0.074, 0.064, u) + Math.sin(Math.PI * u) * 0.012 * fed + (fed - 1) * 0.035 * Math.sin(Math.PI * klem(u + 0.12))) * (1 + o.puf * 0.12) + å * Math.sin(Math.PI * u));
      }
      const cx = pt.reduce((a, p) => a + p[0], 0) / (N + 1), cy = pt.reduce((a, p) => a + p[1], 0) / (N + 1);
      for (const p of pt) { p[0] -= cx; p[1] -= cy; }
      const zc = (o.h + o.hs) / 2, R = (p) => (o.roll ? rotX(p, o.roll, zc) : p);
      // hale: egen kæde fra bækkenet
      const hale = [], hr = [], b = pt[0]; let hx = b[0] - Math.cos(ret[0]) * 0.05, hy = b[1] - Math.sin(ret[0]) * 0.05, hz = b[2] + 0.018, op = o.tb, si = ret[0] + Math.PI;
      const vip = Math.sin(this.t * (1.3 + o.tv)) * 0.2 * o.tv;
      for (let i = 0; i < 9; i++) { hale.push([hx, hy, Math.max(0.028, hz)]); hr.push((i < 8 ? 0.0275 + Math.sin(i * 0.4) * 0.004 : 0.025) * (1 + o.tp * (0.9 + 0.5 * Math.sin(i * 0.4))) * (0.9 + 0.1 * D.hoved)); const l = 0.036, q = vip * (i / 4); hx += Math.cos(op) * Math.cos(si + q) * l; hy += Math.cos(op) * Math.sin(si + q) * l; hz += Math.sin(op) * l; if (hz < 0.017) hz = 0.017; op += o.tc; si += o.ty; }
      // ben: hofte → knæ → pote
      const ben = [["fl", 5, 1], ["fr", 5, -1], ["bl", 1, 1], ["br", 1, -1]].map(([n, i, s]) => {
        const c = pt[i], φ = ret[i], for_ = n[0] === "f", sx = -Math.sin(φ), sy = Math.cos(φ), w = 0.036, top = [c[0] + sx * s * w, c[1] + sy * s * w, c[2] - 0.012];
        const X = o[n + "x"] + (for_ ? 0.018 : -0.012), Y = 0.042 + o[n + "y"];
        let f = [c[0] + Math.cos(φ) * X + sx * s * Y, c[1] + Math.sin(φ) * X + sy * s * Y, 0.016 + o[n + "z"]];
        const d = Math.min(L1 + L2 - 0.001, Math.hypot(f[0] - top[0], f[1] - top[1], f[2] - top[2])), full = Math.hypot(f[0] - top[0], f[1] - top[1], f[2] - top[2]);
        if (full > L1 + L2) f = f.map((v, q) => top[q] + ((v - top[q]) * d) / full);
        const k = Math.sqrt(Math.max(0, L1 * L1 - (d * d) / 4)) * 0.8, dir = for_ ? -1 : 1, knæ = [(top[0] + f[0]) / 2 + Math.cos(φ) * dir * k * 0.8 + sx * s * k * 0.35, (top[1] + f[1]) / 2 + Math.sin(φ) * dir * k * 0.8 + sy * s * k * 0.35, Math.max(0.02, (top[2] + f[2]) / 2 + k * 0.1)];
        return { n, p: [top, knæ, f].map(R), forben: for_ };
      });
      // hoved
      const c = pt[N], φ = ret[N], a = φ + o.hy * 0.4, hr0 = 0.1 * D.hoved, nk = 0.08 + (D.hoved - 1) * 0.05 + o.nx;
      const hoved = R([c[0] + Math.cos(a) * nk, c[1] + Math.sin(a) * nk, Math.max(hr0 * 0.8, c[2] + o.nz + 0.016)]), ya = φ + o.hy, cp = Math.cos(o.hp), sp = Math.sin(o.hp), rr = o.hr + o.roll * (1 - o.hf) * -1;
      let F = [Math.cos(ya) * cp, Math.sin(ya) * cp, sp], V = [-Math.sin(ya), Math.cos(ya), 0], U = [-Math.cos(ya) * sp, -Math.sin(ya) * sp, cp];
      const cr = Math.cos(rr), sr = Math.sin(rr); [V, U] = [V.map((v, i) => v * cr + U[i] * sr), U.map((v, i) => v * cr - V[i] * sr)];
      if (o.roll) [F, V, U] = [F, V, U].map((q) => rotX(q, o.roll, 0));
      return { o, pt: pt.map(R), r, ret, ned: rotX([0, 0, -1], o.roll, 0), side: rotX([0, 1, 0], o.roll, 0), hale, hr, ben, hoved, hr0, F, V, U };
    }
  };
};
