// Levn: det, der bliver liggende og vokser over tid. Potespor i sne og efter regn, killingens skattelager,
// killingen selv, der langsomt bliver større, og kattenes interesse for fingeren på skærmen.
export default (K) => {
  const { klem, rnd, afst } = K, MÅNED = 30.4 * 864e5;
  K.SKATTE = [{ type: "bold", r0: 0.05, fod: false, f: "#e2c25a" }, { type: "bold", r0: 0.045, fod: false, f: "#abd6df" }, { type: "mus" }, { type: "bold", r0: 0.055, fod: false, f: "#c77d8b" }, { type: "fnug" }, { type: "garn", f: "#6d8883", r0: 0.07 }, { type: "bold", r0: 0.04, fod: false, f: "#c3cacc" }];
  K.LAGERPLADS = { x: 14.55, y: 0.55, z: 0, rum: "Værelse 20" };

  K.Levn = class {
    constructor(liv, gemt = {}) { this.liv = liv; this.skat = gemt.skat || []; this.født = gemt.født || Date.now(); this.finger = null; }
    gem(e) { this.skat.push({ ...e }); if (this.skat.length > 14) this.skat.shift(); this.liv.gemSnart(); }
    tøm() { const l = this.skat; this.skat = []; this.liv.gemSnart(); return l; }
    data() { return { skat: this.skat, født: this.født }; }
    pynt() { return this.skat.map((e, i) => ({ id: "pynt_skat" + i, ...e, x: K.LAGERPLADS.x - (i % 4) * 0.13 + (i > 7 ? 0.05 : 0), y: K.LAGERPLADS.y + Math.floor((i % 8) / 4) * 0.13, z: i > 7 ? 0.09 : 0, v: i * 1.7, skala: 1 })); }
    voks() { // killingen vokser fra lille til næsten voksen på et års tid
      const f = this.liv.cfg.kitten_born ? +new Date(this.liv.cfg.kitten_born) : this.født, m = klem((this.liv.nu() - f) / MÅNED, 0, 12); for (const k of this.liv.katte) if (!k.def.voksen) { k.def.størrelse = 0.7 + 0.22 * (m / 12); k.def.hoved = 1.22 - 0.16 * (m / 12); }
    }
    trin(dt) { // potespor
      const l = this.liv, h = l.hus.nu; for (const k of l.katte) {
        if (k.z > 0.03 || k.on || k.hæv > 0.03 || k.skjult || k.synlig < 0.5) { k.sporVed = null; continue; } const ude = k.ude; if (ude && (h.regn || h.sneLigger || h.sne)) k.våd = 14; if (!(k.krop.fart > 0.05)) continue; const sne = ude && h.sneLigger; if (!sne && !(k.våd > 0 && !ude)) continue;
        const v = k.sporVed; if (v && afst(v, k) < 0.2) continue; k.sporVed = { x: k.x, y: k.y }; if (!v) continue; if (!sne) k.våd--; const type = sne ? "sne" : "våd"; let s = this[type]; if (!s || s.død || s.l.length > 110) { s = this[type] = l.nyTing("spor", k, { l: [], varer: sne ? 95 : 16, f: sne ? "#a9bccb" : "#8fa6b0" }); } s.levetid = s.t + s.varer + 4; const p = (k.side = !k.side) ? 0.06 : -0.06; s.l.push([k.x - Math.sin(k.ang) * p, k.y + Math.cos(k.ang) * p, k.ang, s.t]); s.x = k.x; s.y = k.y;
      }
      if (this.finger && (this.finger.t -= dt) < 0) this.finger = null;
    }
    // En finger, der trækkes hen over huset, er det mest spændende i verden. Lytter kun med og stopper aldrig trykket
    rør(e) {
      const l = this.liv; if (l.host.page !== "light" || l.host.saver || l.host.ui?.lampEdit) return; const T = l.T, r = T.c.getBoundingClientRect(); if (!r.width) return; const X = ((e.clientX - r.left) / r.width) * l.g.W, Y = ((e.clientY - r.top) / r.height) * l.g.H; if (X < 0 || Y < 0 || X > l.g.W || Y > l.g.H) return;
      const p = l.g.pr, o = p.p(0, 0, 0), a = p.p(1, 0, 0), b = p.p(0, 1, 0), d = (a[0] - o[0]) * (b[1] - o[1]) - (b[0] - o[0]) * (a[1] - o[1]); if (!d) return; const x = ((X - o[0]) * (b[1] - o[1]) - (b[0] - o[0]) * (Y - o[1])) / d, y = ((a[0] - o[0]) * (Y - o[1]) - (X - o[0]) * (a[1] - o[1])) / d;
      if (e.type === "pointerdown") { this.start = { X, Y, id: e.pointerId }; return; } if (!this.start || this.start.id !== e.pointerId || Math.hypot(X - this.start.X, Y - this.start.Y) < 26) return;
      if (this.finger) { Object.assign(this.finger, { x, y, t: 1.6 }); return; } this.finger = { x, y, z: 0.1, t: 1.6 }; for (const k of l.katte.filter((k) => !k.sover && k.synlig > 0.9 && !(k.scene?.akt.sj > 2) && afst(k, this.finger) < 8 && (k.scene?.akt.id !== "finger")).slice(0, 2)) l.motor.start(K.MINI.finger, [k], { f: this.finger });
    }
  };
  K.MINI.finger = { id: "finger", navn: "Jager din finger", kat: "mini", sj: 0, n: 1, cd: 0, blid: false, maks: 25, gen: function* (s, a) {
    const f = s.data.f, V = s.v; a.se = f; yield* a.pose("klar", 0.4, { hp: 0.5 }); while (s.liv.levn.finger === f) { const p = V.nav.fri(f.x, f.y); if (!p || afst(p, a) < a.næse + 0.35 || (!a.måUde && V.erUde(p))) { a.sæt("rejst_høj", null, 14); yield 0.35; a.sæt("klar", { hp: 0.5 }, 14); yield 0.3; continue; } if (a.on) yield* a.ned(); const r = V.nav.rute(a, p, !a.måUde); if (!r?.length) { yield 0.4; continue; } let t = 0; a._gangart("løb"); yield (dt) => { t += dt; const q = r[0]; if (q.hop) return true; if (a._skridt(q, "løb", dt) < 0.1) r.shift(); return !r.length || t > 0.6; }; } a.krop.fart = 0; a.se = "dig"; yield* a.pose("sid", 1.6, { hr: 0.4 }); if (rnd(0, 1) < 0.5) yield* a.pose("vask_pote", 2); } };
};
