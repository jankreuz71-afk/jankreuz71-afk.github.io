// En kat på pauseskærmen: den ligger oven på felterne under uret og sover for det meste. Tegnes sparsomt, få billeder i sekundet.
export default (K) => {
  const { rnd, chance, vælg } = K, S = 2.1, PX = 92, W = 1184, H = 210, BUND = 36; // BUND = plads under poterne til et hoved, der hænger ned
  const verden = { erUde: () => false, rumNavn: () => "pause", rumVed: () => null, nav: { fri: (x, y) => ({ x, y }), rute: (a, b) => [b] } };

  K.Pause = class {
    constructor(liv) { this.liv = liv; const c = (this.c = document.createElement("canvas")); c.width = W * 2; c.height = H * 2; c.style.cssText = `position:absolute;left:48px;top:${617 - H + BUND + 2}px;width:${W}px;height:${H}px;pointer-events:none`; this.t = 0; }
    ny() {
      const pr = { s: PX, s0: PX, P: 0.3, Q: 0.95, sn: 0, cs: 1, p: (x, y, z) => [x * PX, H - BUND + y * PX * 0.3 - z * PX * 0.95, y] }, T = (this.T = new K.Tegner()); T.c = this.c; T.x = this.c.getContext("2d"); Object.assign(T, { pr, s: PX, d: 2, V: [0, 0.95, 0.3], g: { W, H, pr }, masker: [] });
      const liv = { g: { pr }, hus: { nu: {} }, spoler: false, verden, puf: () => {}, støv: () => {}, gabte: () => {} }, def = vælg(K.KATTE), k = (this.k = new K.Kat({ ...def }, liv, 0)); k.S = S; k.sløjfe = !!def.sløjfe && K.sløjfetid(this.liv.nu(), this.liv.cfg.bow); k.tørklæde = K.tørklædetid(this.liv.tid(), this.liv.cfg.scarf); k.x = chance(0.5) ? -0.6 : W / PX + 0.6; k.y = 0; this.opg = new K.Opgave(this.manus(k)); this.nat = false; k.trin(0.01);
    }
    *manus(k) {
      const gå = function* (x) { yield* k.vend(x > k.x ? 0.15 : Math.PI - 0.15, 0.8); k._gangart("gå"); yield (dt) => k._skridt({ x, y: 0 }, "gå", dt) < 0.03; k.krop.fart = 0; k.sæt("stå"); yield 0.3; };
      yield* gå(rnd(1.5, W / PX - 1.5));
      for (;;) {
        yield* k.vend(chance(0.5) ? 0.35 : Math.PI - 0.35, 1); if (chance(0.5)) { k.sæt("ælte"); yield 2.5; } k.sæt("lig", { øje: 0.35 }, 3); yield rnd(2, 5); k.sæt(vælg(["kugle", "kugle", "side", "brød", "superkat"]), { øje: 0 }, 2.4); yield this.nat ? rnd(900, 1800) : rnd(120, 360); if (this.nat) continue;
        k.sæt("lig", { øje: 0.5 }, 3); yield 1.5; yield* k.gab(); for (let i = K.heltal(1, 3); i > 0; i--) {
          const v = vælg(["stræk", "vask", "ur", "gå", "dig"]); if (v === "stræk") yield* k.stræk(); if (v === "vask") yield* k.pose("vask_pote", rnd(4, 9)); if (v === "ur") { k.se = { x: W / PX / 2, y: -0.4, z: 3 }; yield* k.pose("sid_kig", rnd(4, 8)); k.se = null; } if (v === "gå") yield* gå(rnd(1, W / PX - 1)); if (v === "dig") { yield* k.vend("dig"); k.se = "dig"; yield* k.pose("sid", 3); if (chance(0.3)) yield* k.pose("vink", 2); k.se = null; }
        }
      }
    }
    attach(saver, nat) { // kaldes, hver gang pauseskærmen tegnes
      if (!saver || !this.liv.ind.pause) return; if (!this.kører) this.ny(); this.nat = nat; (saver.firstElementChild || saver).appendChild(this.c); if (this.kører) return; this.kører = true; let sidst = performance.now();
      const step = () => {
        if (!this.c.isConnected || !this.liv.host.saver) { this.kører = false; return; } const nu = performance.now(), k = this.k, sover = k.sover || (k.krop.navn === "brød" && k.krop.mål.øje < 0.2); if (!document.hidden) { let dt = Math.min(0.3, (nu - sidst) / 1000); sidst = nu; this.opg.trin(dt); while (dt > 0) { k.trin(Math.min(0.08, dt)); dt -= 0.08; } this.tegn(); }
        setTimeout(() => requestAnimationFrame(step), sover ? 220 : 28);
      }; step();
    }
    tegn() { const T = this.T, k = this.k, d = this.nat ? 0.75 : 0.86; T.tone = [d, d, d]; T.ryd(); T.skygge(k); const q = T.kat(k); T.ting(q.boks, q.felt, q.tegn); }
  };
};
