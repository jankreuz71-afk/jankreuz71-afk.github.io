// Verden: husets rum, møbler og have set med katteøjne. Mål i meter som HOUSE3D (x mod øst, y mod syd, z op).
// Pladser = steder en kat kan ligge eller stå. Kasser = alt der kan skjule en kat eller stå i vejen.
export default (K) => {
  // [id, x, y, z, rum, mærker]. Mærker: sov, varm, høj, kig (udsigt), forbudt (her må man ikke være), bord, blød
  const PLADSER = [
    ["seng_midt", 23.3, 1.75, 0.53, "Soveværelse", "sov blød seng"], ["seng_pude", 22.85, 0.95, 0.6, "Soveværelse", "sov blød seng"], ["seng_fod", 23.95, 2.1, 0.53, "Soveværelse", "sov blød seng"],
    ["skab_sove", 26.0, 1.7, 1.2, "Soveværelse", "høj sov"],
    ["seng_v20", 13.5, 1.75, 0.45, "Værelse 20", "sov blød seng"], ["seng_v20_pude", 12.75, 1.4, 0.58, "Værelse 20", "sov blød seng"],
    ["sofa_v10", 8.35, 1.55, 0.42, "Værelse 10", "sov blød sofa"], ["sofa_v10_ende", 9.05, 2.4, 0.42, "Værelse 10", "sov blød sofa"], ["bord_v10", 9.3, 1.65, 0.45, "Værelse 10", "bord"], ["skrivebord_v10", 9.95, 0.68, 0.74, "Værelse 10", "bord skærm forbudt"], ["tvbord", 11.27, 1.8, 0.4, "Værelse 10", "tv forbudt"],
    ["daybed_kontor", 18.52, 1.95, 0.45, "Kontor", "sov blød kig"], ["skrivebord", 17.35, 0.72, 0.74, "Kontor", "bord skærm kig forbudt"], ["kommode", 18.5, 0.55, 0.8, "Kontor", "høj"],
    ["sofa_hjørne", 24.1, 4.35, 0.42, "Opholdsstue", "sov blød sofa"], ["chaiselong", 25.75, 4.75, 0.42, "Opholdsstue", "sov blød sofa kig"], ["sofa_syd", 23.4, 5.6, 0.42, "Opholdsstue", "sov blød sofa"], ["ryglæn", 24.3, 3.86, 0.8, "Opholdsstue", "sov høj sofa"],
    ["daybed_ude", 23.4, 8.5, 0.42, "Udestue", "sov blød kig"], ["daybed_ude2", 24.1, 8.5, 0.42, "Udestue", "sov blød kig"], ["udebord", 22.3, 10.02, 0.74, "Udestue", "bord kig"], ["udebord_øst", 24.3, 10.02, 0.74, "Udestue", "bord kig"], ["daikin", 26.0, 10.02, 0.6, "Udestue", "varm"], ["oliventræ", 25.35, 11.45, 0.3, "Udestue", "forbudt"],
    ["køkkenø_nord", 15.78, 5.5, 0.9, "Alrum", "bord forbudt"], ["køkkenø_syd", 15.78, 7.6, 0.9, "Alrum", "bord forbudt kig"], ["køkkenbord", 13.52, 7.5, 0.9, "Alrum", "bord forbudt"], ["køkkenvask", 15.78, 6.75, 0.9, "Alrum", "vand forbudt"], ["højskab", 13.5, 5.45, 1.25, "Alrum", "høj sov"], ["ovnskab", 13.5, 8.8, 1.25, "Alrum", "høj"],
    ["spisebord", 17.92, 6.3, 0.74, "Alrum", "bord forbudt"], ["spisebord_syd", 17.92, 7.3, 0.74, "Alrum", "bord forbudt kig"], ["stol_vest", 17.2, 6.67, 0.45, "Alrum", "stol"], ["stol_øst", 18.64, 6.67, 0.45, "Alrum", "stol"], ["stol_vest_n", 17.2, 5.97, 0.45, "Alrum", "stol"], ["stol_øst_n", 18.64, 5.97, 0.45, "Alrum", "stol"],
    ["bryggersbord", 10.35, 7.0, 0.9, "Bryggers", "bord høj"], ["bryggersskab", 8.05, 5.7, 1.25, "Bryggers", "høj sov"],
    ["bænk_bad", 20.0, 2.97, 0.45, "Bad 1", "varm sov"], ["håndvask", 19.39, 1.2, 0.85, "Bad 1", "vand vask"], ["toilet", 20.86, 0.65, 0.45, "Bad 1", "vand"], ["håndvask_2", 12.69, 6.3, 0.85, "Bad 2", "vand vask"],
    ["jolle", 3.5, 1.35, 0.98, "Garage", "båd sov"], ["jolle_stævn", 1.75, 1.35, 0.98, "Garage", "båd kig"], ["jolle_agter", 4.7, 1.35, 0.98, "Garage", "båd"], ["jolle_midt", 2.7, 1.35, 0.98, "Garage", "båd"],
    // ude
    ["plankeværk_v", 6, -1.82, 1.6, "ude", "hegn høj"], ["plankeværk_m", 13, -1.82, 1.6, "ude", "hegn høj"], ["plankeværk_ø", 20, -1.82, 1.6, "ude", "hegn høj"],
    ["hegn_v", 2, 14.25, 1.4, "ude", "hegn høj"], ["hegn_m", 14.2, 14.25, 1.4, "ude", "hegn høj"], ["hegn_ø", 23.5, 14.25, 1.4, "ude", "hegn høj"], ["hegn_have", 31, 14.25, 1.4, "ude", "hegn høj"],
    ["skraldespand", 6.86, 13.66, 1.05, "ude", "affald"], ["havemøbler", 11.9, 9.2, 0.95, "ude", "blød sov kig"], ["havebord", 16.05, 13.55, 0.72, "ude", "bord sol"], ["rød_bænk", 17.35, -1.32, 0.44, "ude", "bænk"],
    ["motorhjelm", -1.7, 1.3, 0.86, "ude", "tesla varm"], ["tesla_tag", -3.6, 1.3, 1.5, "ude", "tesla høj kig"], ["bil2_hjelm", -1.35, 4.7, 0.86, "ude", "bil varm"], ["bil2_tag", -2.8, 4.7, 1.45, "ude", "bil høj"],
  ].map(([id, x, y, z, rum, m]) => ({ id, x, y, z, rum, m: m.split(" "), plads: true }));

  K.BORD = { x: 17.92, y: 6.7, z: 0.74 }; // midten af spisebordet (HOUSE3D.furniture i familieskaerm.js)

  // Udendørs forhindringer: [x0, y0, x1, y1, højde]. Svarer til tegningen i SCENE.drawEnv
  const UDE = [
    [-6.2, -1.9, 21.3, -1.74, 1.55, "plankeværk"], [21.4, -2.55, 33.4, -1.8, 1.45, "hæk"], [33.35, -2.6, 34.7, 14.6, 1.6, "hæk"], [-6, 14.2, 34.2, 14.3, 1.35, "hegn"],
    [10.75, 8, 10.85, 14.2, 1.35, "tværhegn"], [9.65, -1.7, 9.75, -0.1, 1.2, "tværhegn"],
    [11.1, 8.2, 12.65, 10.55, 0.9], [15.7, 13.15, 16.9, 13.95, 0.72], [16.6, -1.6, 18.1, -1.05, 0.44],
    [5.9, 13.35, 7.82, 13.97, 1.05], [-4.45, 3.87, -0.75, 5.53, 0.84, "bil2"], [-4.0, 4.0, -1.6, 5.4, 1.45, "bil2"],
    [-5.72, 0.32, -0.98, 2.28, 0.84, "tesla"], [-4.9, 0.5, -1.9, 2.1, 1.5, "tesla"],
    ...[[19.35, 10.55, 0.27], [19.0, 11.1, 0.24], [19.6, 11.35, 0.27], [18.85, 10.45, 0.22], [18.0, 13.55, 0.25], [17.55, 13.3, 0.22], [17.6, 13.75, 0.22], [14.7, 13.45, 0.24], [14.25, 13.7, 0.22], [14.3, 13.25, 0.2], [11.0, 8.25, 0.2], [30.4, 7.0, 0.4]].map(([x, y, r]) => [x - r, y - r, x + r, y + r, 0.42]),
  ];
  const TERRASSE = { x: 13.2, y: 10.3, w: 5.2, h: 3.1 }, PLÆNE = { x: 27.6, y: 0.2, w: 5.0, h: 12.4 }, FORHAVE = { x: 0.8, y: 8.7, w: 9.2, h: 4.2 }, NORDGANG = { x: 11, y: -1.35, w: 14, h: 0.7 };

  K.Verden = class {
    constructor(hs, ægte) {
      this.hs = hs;
      this.rum = hs.rooms;
      this.pladser = ægte ? PLADSER.filter((p) => p.rum === "ude" || hs.rooms.some((r) => r.name === p.rum)) : [];
      this.plads = Object.fromEntries(this.pladser.map((p) => [p.id, p]));
      this.zoner = { terrasse: TERRASSE, plæne: PLÆNE, forhave: FORHAVE, nordgang: NORDGANG };
      this.ægte = ægte;
      // kasser der kan skjule en kat: [x0, y0, z0, x1, y1, z1, dækning, navn]
      const k = (this.kasser = []), WH = 1.25;
      for (const w of hs.walls) {
        const t = w.t / 2, r = w.h != null ? [w.a, w.h - t, w.b, w.h + t] : [w.v - t, w.a, w.v + t, w.b];
        const lag = w.k === "win" || w.k === "hwin" ? [[0, w.k === "hwin" ? 0.95 : 0.06, 1], [w.k === "hwin" ? 0.95 : 0.06, WH, 0.3]] : w.k === "glass" ? [[0, 0.5, 1], [0.5, WH, 0.25]] : [[0, WH, 1]];
        for (const [a, b, d] of lag) k.push({ x0: r[0], y0: r[1], z0: a, x1: r[2], y1: r[3], z1: b, d });
      }
      for (const f of hs.furniture || []) {
        if (f.shape === "boat") { k.push({ x0: 1.0, y0: 0.5, z0: 0.35, x1: 5.35, y1: 2.2, z1: 0.97, d: 1, omrids: f.pts }); continue; }
        if (f.h < 0.05 && !f.z) continue;
        const z0 = f.z || 0; k.push({ x0: f.x, y0: f.y, z0, x1: f.x + f.w, y1: f.y + f.d, z1: z0 + f.h, d: f.c?.startsWith?.("rgba") ? 0.4 : 1 });
      }
      if (ægte) for (const [x0, y0, x1, y1, h, navn] of UDE) k.push({ x0, y0, z0: 0, x1, y1, z1: h, d: 1, navn, ude: true });
      this.nav = new K.Navigation(this);
      for (const p of this.pladser) { p.fra = this.nav.fri(p.x, p.y, p.rum, p.navn); }
      this.pladser = this.pladser.filter((p) => p.fra);
      // vinduer til gulvet: hvor man sidder, og hvor man kigger hen
      this.vinduer = [];
      for (const o of hs.openings) {
        if (o.k !== "win") continue;
        const m = (o.a + o.b) / 2;
        for (const s of [-1, 1]) {
          const ind = o.h != null ? [m, o.h + s * 0.42] : [o.v + s * 0.42, m], ud = o.h != null ? [m, o.h - s * 2.2] : [o.v - s * 2.2, m], r = this.rumVed(...ind), r2 = this.rumVed(o.h != null ? m : o.v - s * 0.5, o.h != null ? o.h - s * 0.5 : m);
          if (!r || r2 || /garage|depot/i.test(r.name)) continue;
          const f = this.nav.fri(...ind, r.name, null, 0.8);
          if (f) this.vinduer.push({ x: f.x, y: f.y, z: 0, rum: r.name, ud: { x: ud[0], y: ud[1] }, o, s });
        }
      }
      this.døre = { terrasse: { ind: { x: 17.6, y: 9.25, z: 0 }, ud: { x: 17.6, y: 10.5, z: 0 } }, hoved: { ind: { x: 9.3, y: 7.35, z: 0 }, ud: { x: 9.3, y: 8.6, z: 0 } } };
    }
    rumVed(x, y) { return this.rum.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null; }
    rumNavn(p) { return this.rumVed(p.x, p.y)?.name || "ude"; }
    erUde(p) { return !this.rumVed(p.x, p.y); }
    tilfældig(z, forsøg = 40) { // frit gulv i et rektangel {x, y, w, h}
      for (let i = 0; i < forsøg; i++) { const x = K.rnd(z.x + 0.3, z.x + z.w - 0.3), y = K.rnd(z.y + 0.3, z.y + z.h - 0.3); if (this.nav.luft(x, y) > 1) return { x, y, z: 0 }; }
      return this.nav.fri(z.x + z.w / 2, z.y + z.h / 2);
    }
    gulv(navn) { // frit gulv i et rum (rum kan bestå af flere dele)
      const r = this.rum.filter((q) => q.name === navn);
      return r.length ? this.tilfældig(K.vægtet(r, (q) => q.w * q.h)) : null;
    }
    // Solpletten på gulvet inden for et vindue (samme geometri som sollyset på tegningen), eller null
    solpletter(g) {
      if (!(g.sol > 0.15)) return [];
      const [sx, sy] = g.sd, k = Math.min(2.4, 1 / Math.tan((Math.max(g.el, 8) * Math.PI) / 180)), ud = [];
      for (const o of this.hs.openings) {
        if (!/win/.test(o.k)) continue;
        const h = o.h != null, m = (o.a + o.b) / 2, c = h ? o.h : o.v;
        for (const s of [-1, 1]) {
          const ind = this.rumVed(h ? m : c - s * 0.3, h ? c - s * 0.3 : m), ude = this.rumVed(h ? m : c + s * 0.3, h ? c + s * 0.3 : m);
          if (!ind || ude || s * (h ? sy : sx) < 0.15) continue;
          const z = (o.k === "hwin" ? 1.4 : 0.85) * k, x = (h ? m : c) - sx * z, y = (h ? c : m) - sy * z;
          if (this.rumVed(x, y)?.name !== ind.name) continue;
          const f = this.nav.fri(x, y, ind.name, null, 0.7);
          if (f && !/garage|depot/i.test(ind.name)) ud.push({ x: f.x, y: f.y, z: 0, rum: ind.name, sol: true });
        }
      }
      return ud;
    }
  };
};
