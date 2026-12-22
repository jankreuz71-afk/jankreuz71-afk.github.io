// Adfærdsmotoren: vælger hvad kattene får lyst til, sætter scener op, og lader det ene føre til det andet.
export default (K) => {
  const { klem, rnd, chance, vælg, vægtet, bland, afst } = K, MIN = 60e3;

  // --- kataloget
  K.KATALOG = new Map();
  // K.aktivitet(id, navn, kategori, sjældenhed 1-5, muligheder, function* (s, a, b, c) { ... })
  //   n: antal katte (1) · hvem: [id] der må føre an · med: [id] som skal være de næste roller · ude: foregår ude (kun katte, der må komme ud)
  //   hvis: (l) => bool · vægt: (l, kat) => tal · cd: hviletid i minutter · spek: stort optrin, kun ét ad gangen · før: gør klar, når testpanelet tvinger den i gang · ved: "hændelse" der udløser den · p: chance for at reagere
  //   kun: kun som følge af noget andet · hem: hemmelig, til den er set · blid: må afbrydes · virk: ændringer i drifterne
  K.aktivitet = (id, navn, kat, sj, o, gen) => { if (K.KATALOG.has(id)) console.warn("Katteliv: to aktiviteter hedder", id); K.KATALOG.set(id, { id, navn, kat, sj, n: 1, ...o, gen, cd: o.cd ?? [0, 4, 15, 180, 3 * 1440, 30 * 1440][sj], blid: o.blid ?? /søvn|pleje|nysgerrig/.test(kat), spek: o.spek ?? sj >= 4 }); };

  const VIRK = { søvn: {}, mad: { sult: -0.75, humør: 0.08 }, pleje: { humør: 0.04 }, leg: { leg: -0.5, humør: 0.12 }, jagt: { leg: -0.4, nys: -0.2, humør: 0.06 }, nysgerrig: { nys: -0.5 }, udforsk: { nys: -0.45 }, social: { kærlig: -0.55, humør: 0.12 }, ballade: { leg: -0.35, humør: 0.1 }, uheld: { humør: -0.05 }, møbler: { nys: -0.2 }, teknik: { nys: -0.3 }, ude: { nys: -0.4, humør: 0.08 }, absurd: { humør: 0.15 }, sæson: { humør: 0.1, nys: -0.2 } };
  const LYST = { // hvor meget drifterne trækker i hver kategori
    søvn: (d, l) => (1.25 - d.energi) ** 2 * 4 * l.døgn.søvn, mad: (d) => d.sult ** 2 * 3.2, pleje: () => 0.8, leg: (d, l) => d.leg * d.energi * 1.9 * l.døgn.fart, jagt: (d, l) => (d.leg + d.nys) * d.energi * 0.8 * l.døgn.fart, nysgerrig: (d) => d.nys * 1.4, udforsk: (d) => d.nys * d.energi * 1.3,
    social: (d) => 0.25 + d.kærlig * 1.2, ballade: (d, l) => d.leg * d.energi * 1.4 * l.døgn.fart, uheld: () => 0.6, møbler: () => 0.8, teknik: (d) => 0.4 + d.nys * 0.8, ude: (d, l) => d.energi * 1.5 * l.udevejr, absurd: () => 1, sæson: () => 1.6,
  };

  // --- en scene: de medvirkende, rekvisitterne og manuskriptet
  K.Scene = class {
    constructor(liv, akt, katte, data = {}) {
      Object.assign(this, { liv, akt, katte, data, ting_: [], t: 0, id: ++K.Scene.nr }); this.v = liv.verden; this.hus = liv.hus.nu; this.g = liv.g; this.mærker = liv.mærker;
      this.kat = katte[0]; this.opg = new K.Opgave(akt.gen(this, ...katte)); for (const k of katte) k.scene = this;
    }
    trin(dt) { this.t += dt; try { if (this.opg.trin(dt)) return true; } catch (e) { console.warn("Katteliv:", this.akt.id, e); this.liv.fejl.push(`${this.akt.id}: ${e.message}`); return true; } return this.t > (this.akt.maks || 420); }
    slut() { this.opg.stop(); for (const p of this.ting_) if (!p.blive) p.ud = 1; for (const k of this.katte) { if (k.scene === this) k.scene = null; Object.assign(k, { hæv: 0, gem: null, synlig: 1, se: null, bærer: null, bund: null, kappe: null, vest: null, plan: null }); k.krop.fart = 0; } }
    // rekvisitter
    ting(type, sted, mere = {}) { const p = this.liv.nyTing(type, sted, mere); this.ting_.push(p); return p; }
    bliv(p, sek = 40) { p.blive = true; p.levetid = p.t + sek; return p; } // står lidt endnu, efter scenen er slut
    væk(p) { if (p) p.ud = 1; }
    puf(type, sted, n = 6) { this.liv.puf(type, sted, n); }
    lyd(sted, styrke = 5) { this.liv.motor.lyd(sted, styrke, this); }
    klæd(k, ...navne) { k.bærer = { ...(k.bærer || {}) }; for (const n of navne) k.bærer[n] = n; }
    af(k, n) { if (k.bærer) { if (n) delete k.bærer[n]; else k.bærer = null; if (k.bærer && !Object.keys(k.bærer).length) k.bærer = null; } }
    *glid(p, til, sek, { bue = 0, blød = true } = {}) { const a = { x: p.x, y: p.y, z: p.z || 0 }; let t = 0; yield (dt) => { t = Math.min(1, t + dt / sek); const u = blød ? K.blød(t) : t; p.x = K.lerp(a.x, til.x, u); p.y = K.lerp(a.y, til.y, u); p.z = K.lerp(a.z, til.z ?? a.z, u) + Math.sin(u * Math.PI) * bue; return t >= 1; }; }
    *imens(sek, f) { let t = 0; yield (dt) => { t += dt; return f(dt, t) === true || t > sek; }; }
    // steder
    fri(p, k) { return !this.liv.katte.some((q) => q !== k && (q.on === p || q.plan === p || (!q.on && q.z < 0.1 && p.z < 0.1 && afst(q, p) < 0.45) || (q.on && p.plads && afst(q, p) < 0.62))); }
    sted(m, k = this.kat, { rum = null, nær = 0 } = {}) { // en ledig plads med et af mærkerne ("sov høj" = begge)
      const krav = [].concat(m), l = this.v.pladser.filter((p) => krav.some((q) => q.split(" ").every((w) => p.m.includes(w))) && (k.måUde || p.rum !== "ude") && (!rum || p.rum === rum) && this.fri(p, k) && (this.liv.udevejr > 0.25 || p.rum !== "ude" || this.akt.ude));
      const p = vægtet(l, (p) => (1 + (k.def.yndling.includes(p.id) ? 1.6 : 0) + (k.vaner[p.id] || 0) * 1.5) / (1 + afst(p, k) * (nær || 0.07)) * (k.sidstePlads === p.id ? 0.35 : 1) * (this.g.dark > 0.5 && p.m.includes("varm") ? 1.4 : 1)); if (p) k.plan = p; return p;
    }
    gulv(rum = null, luft = 2, k = this.kat) { // en god gulvplads i et rum. Uden rum vælges et i nærheden
      const v = this.v; rum = rum || (this.akt.ude ? null : vægtet(["Alrum", "Opholdsstue", "Udestue", "Værelse 10", "Værelse 20", "Soveværelse", "Bryggers", "Kontor", "Garage"].filter((r) => v.rum.some((q) => q.name === r)), (r) => { const q = v.rum.find((q) => q.name === r); return (q.w * q.h * (/Alrum|Opholds/.test(r) ? 1.5 : 0.7)) / (4 + Math.hypot(q.x + q.w / 2 - k.x, q.y + q.h / 2 - k.y)); }));
      let b = null; for (let i = 0; i < 24; i++) { const p = rum ? v.gulv(rum) : v.tilfældig(v.zoner[vælg(this.liv.udeZoner)]); if (!p) continue; b = b || p; if (v.nav.luft(p.x, p.y) >= luft && this.fri(p, k)) return { ...p, rum }; } return { ...(b || { x: k.x, y: k.y, z: 0 }), rum };
    }
    ved(p, r = 0.8, k = this.kat) { // frit gulv omtrent r meter fra p
      for (let i = 0; i < 30; i++) { const a = rnd(0, K.TAU), q = { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: 0 }; if (this.v.nav.luft(q.x, q.y) > 1 && this.v.erUde(q) === this.v.erUde(p) && this.v.nav.frit(q, p, false)) return q; } return this.v.nav.fri(p.x + r, p.y, this.v.rumVed(p.x, p.y)?.name || null) || { x: k.x, y: k.y, z: 0 };
    }
    foran(p, r = 0.8) { return this.v.nav.fri(p.x, p.y + r, this.v.rumVed(p.x, p.y)?.name || null) || this.ved(p, r); } // mod den, der kigger
    vindue(k = this.kat) { return vægtet(this.v.vinduer.filter((v) => this.fri(v, k)), (v) => 1 / (3 + afst(v, k))); }
    nabo(p, r = 3) { return this.v.pladser.filter((q) => q !== p && q.rum === p.rum && afst(p, q) < r && this.fri(q)).sort((a, b) => afst(a, p) - afst(b, p))[0] || null; }
    // fortælling
    næste(id, katte, om = 2, data = {}) { this.liv.motor.kø.push({ id, katte, om, data }); }
    forhold(a, b, ven = 0, sur = 0) { this.liv.motor.forhold(a, b, ven, sur); }
    alle(...g) { return { alle: g }; }
    *publikum(p, katte, pos = "sid") { for (const k of katte) k.se = p; yield { alle: katte.map((k) => (function* () { yield* k.vend(p, 0.8); k.sæt(pos); })()) }; }
  };
  K.Scene.nr = 0;

  // --- små indskud, der ikke er med i kataloget
  const MINI = (id, navn, gen, o = {}) => ({ id, navn, kat: "mini", sj: 0, n: 1, cd: 0, blid: true, gen, ...o });
  // Har killingen sløjfe på nu? Afgøres for tre timer ad gangen ud fra uret, så svaret er det samme efter en genindlæsning
  K.sløjfetid = (ms, andel) => { const n = Math.sin(Math.floor(ms / 108e5) * 12.9898) * 43758.5453; return n - Math.floor(n) < andel; };
  // Hatte, masker og briller går forud for sløjfen. Det, katten har i munden eller om halsen, gør ikke
  // Om vinteren har kattene hver deres halstørklæde på, ligesom på kalenderbillederne
  K.tørklædetid = (t, til) => til !== false && (t.getMonth() < 2 || t.getMonth() === 11);
  K.påHovedet = (k) => Object.keys(k.bærer || {}).some((n) => !/^(b_|halstørklæde|sløjfe|medalje|kappe)/.test(n));

  K.MINI = {
    sløjfe: MINI("sløjfe", "Får sløjfe i håret", function* (s, a) { yield* a.vend("dig"); a.se = "dig"; yield* a.pose("vask_pote", 2.5); a.sløjfe = true; s.puf("gnist", a, 6); a.sæt("sid", { hr: 0.35 }); yield 1.6; a.sæt("sid", { hr: -0.35 }); yield 1.6; yield* a.pose("sid", 1.5); }),
    sløjfe_af: MINI("sløjfe_af", "Ryster sløjfen af", function* (s, a) { yield* a.pose("klø", 2); a.sløjfe = false; yield* a.pose("sid", 1); }),
    pause: MINI("pause", "Tænker sig om", function* (s, a) { if (a.on || chance(0.6)) { a.sæt(a.on || chance(0.7) ? vælg(["sid", "sid_kig", "lig"]) : "stå"); a.se = chance(0.35) ? "dig" : null; } yield rnd(1, 4.5); }),
    skræk: MINI("skræk", "Blev forskrækket", function* (s, a) { yield* a.forskrækket(s.data.fra); if (chance(0.55 - a.def.voksen * 0.25)) { const p = s.gulv(null, 1); yield* a.til(p, "løb"); a.se = s.data.fra; yield* a.pose("sid", 2); } else yield* a.pose("snus", 1.4); }, { blid: false }),
    gab: MINI("gab", "Gaber med", function* (s, a) { yield* a.gab(); }),
    kig: MINI("kig", "Kigger", function* (s, a) { const p = s.data.fra; if (a.sover) { a.sæt("lig", { øje: 0.6 }); yield 0.6; } else if (!/lig|brød/.test(a.krop.navn)) a.sæt("sid"); a.se = p; yield rnd(1.5, 4); }),
    klap: MINI("klap", "Bliver nusset", function* (s, a) {
      a.klap = (a.klap || 0) + 1; const op = a.klap; a.d.kærlig = klem(a.d.kærlig - 0.12); a.d.humør = klem(a.d.humør + 0.08); a.se = "dig";
      if (op % 6 === 0 && a.id !== "krudt") { a.sæt("boks", null, 14); yield 0.7; yield* a.vend("dig", 0.4); yield* a.pose("flov", 1.6); a.sæt("vask_pote"); yield 2; return; } // nok er nok
      if (op % 4 === 0) { yield* a.pose("side", 0.8, { øje: 0.3 }, 5); yield* a.pose("ryg", 3.5, { øje: 0.4 }, 5); s.puf("hjerte", a, 1); yield 1; return; }
      yield* a.vend("dig", 0.7); a.sæt("sid_kig", { øje: 0.12, hp: 0.75 }); s.puf("hjerte", a, 1); yield 1.2; a.sæt("ælte"); yield 1.8; s.puf("hjerte", a, 1); yield 0.8;
    }),
    hjem: MINI("hjem", "Går ind", function* (s, a) { const p = s.gulv(vælg(["Alrum", "Udestue"]), 1); yield* a.til(p, s.data.løb ? "løb" : "trav"); if (s.hus.regn) { yield* a.pose("stå", 0.5, { puf: 0.6 }); a.krop.ryst = 1; s.puf("vand", a, 9); yield 0.8; } }, { blid: false }),
    ud: MINI("ud", "Går ud", function* (s, a) { const p = s.v.tilfældig(s.v.zoner.terrasse); yield* a.til(p, "gå"); }, { blid: false }),
  };

  K.Motor = class {
    constructor(liv) { this.liv = liv; this.scener = []; this.kø = []; this.ro = 0; this.venner = {}; this.senest = {}; this.lag = {}; this.set = {}; this.historik = []; this.uret = 0; this.sprængt = {}; }
    forhold(a, b, ven, sur) { const n = `${a.id}>${b.id}`, f = this.venner[n] || (this.venner[n] = { ven: 0.5, sur: 0 }); f.ven = klem(f.ven + ven); f.sur = klem(f.sur + sur); return f; }
    ledig(k, hård = false) { return !k.scene || (k.scene.akt.blid && (hård || k.scene.t > 14 || k.scene.akt.id === "pause")); }
    // må den køre lige nu?
    mulig(A, k, { tving = false } = {}) {
      const l = this.liv, i = l.ind; if (!tving) {
        if (A.kun || (i.fra.has(A.kat)) || A.hvem && !A.hvem.includes(k.id)) return false; if (A.ved && A.hvis === undefined) return false;
        const nu = l.nu(), si = this.senest[A.id] || 0; if (nu - si < A.cd * MIN / Math.max(0.3, i.sjov)) return false; if (A.spek && (this.scener.some((s) => s.akt.spek) || this.ro > 0 || l.spoler)) return false; if (A.sæson && ![].concat(A.sæson).some((m) => l.mærker.has(m))) return false; if (A.hvis && !A.hvis(l, k)) return false;
      } else if (A.hvem && !A.hvem.includes(k.id)) return false;
      if (A.ude && (!k.måUde || (!tving && l.udevejr < 0.12))) return false; if (!A.ude && k.skalUde && A.kat !== "mini") return false; if (!A.ude && !A.hjemme && k.ude && k.skalUde) return false;
      return !!this.hold(A, k, tving);
    }
    hold(A, k, tving) { // find de medvirkende
      if (A.n === 1) return [k]; const andre = this.liv.katte.filter((q) => q !== k && (tving || this.ledig(q)) && !(A.ude && !q.måUde) && !(!A.ude && q.skalUde));
      if (A.med) { const l = A.med.map((m) => andre.find((q) => q.id === m)); return l.every(Boolean) && l.length === A.n - 1 ? [k, ...l] : null; }
      if (andre.length < A.n - 1) return null; const l = []; const pul = andre.slice(); while (l.length < A.n - 1) { const v = vægtet(pul, (q) => { const f = this.forhold(k, q, 0, 0); return A.kat === "ballade" ? 0.4 + f.sur * 2 : 0.4 + f.ven; }); l.push(v); pul.splice(pul.indexOf(v), 1); } return [k, ...l];
    }
    vægt(A, k) {
      const l = this.liv, d = k.d, si = (l.nu() - (this.senest[A.id] || 0)) / MIN, egen = (l.nu() - (k.senest[A.id] || 0)) / MIN;
      let w = (k.def.lyst[A.kat] ?? 1) * LYST[A.kat](d, l) * klem(si / (A.cd * 3 + 1), 0.05) * klem(egen / 12, 0.15) * (1 + klem(k.vaner["a:" + A.id] || 0, 0, 0.8)) * (this.set[A.id] ? 1 : 1.35); if (k.katSidst === A.kat && A.kat !== "søvn") w *= 0.35; if (A.vægt) w *= A.vægt(l, k); if (A.ude) w *= k.ude ? 1.5 : 0.8; return w;
    }
    vælg(k) {
      const l = this.liv, sj = l.ind.sjov, nu = l.nu(); let t = 1, r = K.rand();
      for (const q of [5, 4, 3, 2]) { const S = K.SJÆLDENHED[q], p = S.p * (q > 2 ? sj : 0.5 + sj / 2); if (r < p) { t = q; break; } r -= p; }
      if (l.spoler) t = Math.min(t, 2); if (t > 2 && nu - (this.lag[t] || 0) < K.SJÆLDENHED[t].hvil * MIN / Math.max(0.2, sj)) t = 2;
      for (; t > 0; t--) { const c = [...K.KATALOG.values()].filter((A) => A.sj === t && this.mulig(A, k)); if (!c.length) continue; const w = new Map(c.map((A) => [A, this.vægt(A, k)])); if (t > 1 && !([...w.values()].reduce((a, b) => a + b, 0) > 0.02)) continue; const v = vægtet(c, (A) => w.get(A)); if (v) return v; }
      return null;
    }
    start(A, katte, data = {}) {
      for (const k of katte) if (k.scene) this.stop(k.scene); for (const k of katte) k.plan = null;
      const s = new K.Scene(this.liv, A, katte, data); this.scener.push(s);
      if (A.sj) {
        const nu = this.liv.nu(); this.senest[A.id] = nu; if (A.sj > 2) this.lag[A.sj] = nu; for (const k of katte) { k.senest[A.id] = nu; k.katSidst = A.kat; const V = { ...VIRK[A.kat], ...(A.virk || {}) }; s.virk = V; }
        if (!this.liv.spoler) { const p = this.prøve || this.liv.panel.simulerer; if (!p) this.set[A.id] = (this.set[A.id] || 0) + 1; this.historik.unshift({ t: nu, id: A.id, k: katte.map((k) => k.id), ...(p ? { p: 1 } : {}) }); this.historik.length = Math.min(this.historik.length, 150); } this.liv.gemSnart();
      } return s;
    }
    stop(s, naturligt = false) {
      const i = this.scener.indexOf(s); if (i < 0) return; this.scener.splice(i, 1); s.slut(); if (!s.akt.sj) return;
      const f = klem(s.t / 12); for (const k of s.katte) { for (const [d, v] of Object.entries(s.virk || {})) k.d[d] = klem(k.d[d] + v * f); if (naturligt) { const n = "a:" + s.akt.id; k.vaner[n] = klem((k.vaner[n] || 0) + 0.04 * (0.5 + k.d.humør)); if (k.on) { k.vaner[k.on.id] = klem((k.vaner[k.on.id] || 0) + 0.05); k.sidstePlads = k.on.id; } } }
      if (naturligt && s.katte.length > 1 && s.akt.kat === "social") for (const a of s.katte) for (const b of s.katte) if (a !== b) this.forhold(a, b, 0.03, -0.1); if (s.akt.spek) this.ro = 75; else if (s.akt.sj === 3) this.ro = Math.max(this.ro, 20);
    }
    // Tving en aktivitet i gang (testpanelet). Finder selv katte, der passer
    kør(id, kat = null, data = {}) { const A = K.KATALOG.get(id); if (!A) return null; const l = this.liv.katte, f = [kat && l.find((k) => k.id === kat), ...bland(l)].filter(Boolean).find((k) => this.mulig(A, k, { tving: true })); if (!f) return null; this.prøve = true; const s = this.start(A, this.hold(A, f, true), { ...(A.ved ? { rum: f.rum } : {}), ...data }); this.prøve = false; A.før?.(s); return s; }
    hændelse(navn, data = {}) { // noget skete i huset
      const l = this.liv, k = bland(l.katte).filter((q) => this.ledig(q, true)), A = [...K.KATALOG.values()].filter((A) => A.ved && [].concat(A.ved).includes(navn) && !l.ind.fra.has(A.kat) && l.nu() - (this.senest[A.id] || 0) > Math.min(A.cd, 30) * MIN); let n = 0;
      for (const q of k) { const c = A.filter((A) => chance(A.p ?? 0.6) && (!A.spek || (!this.scener.some((s) => s.akt.spek) && this.ro <= 0)) && (!A.hvem || A.hvem.includes(q.id)) && (!A.ude || (q.måUde && l.udevejr > 0.1)) && (A.ude || !q.skalUde) && (!data.rum || !A.nær || q.rum === data.rum || afst(q, l.midt(data.rum)) < A.nær) && !this.kø.some((e) => e.id === A.id) && this.hold(A, q)); if (!c.length || n > 1) continue; const a = vægtet(c, (A) => K.SJÆLDENHED[A.sj].p * (q.def.lyst[A.kat] || 1)); if (!a) continue; this.kø.push({ id: a.id, katte: this.hold(a, q), om: rnd(0.4, 3.5), data }); this.senest[a.id] = l.nu(); n++; }
    }
    lyd(p, styrke, scene) { // katte i nærheden hører det
      for (const k of this.liv.katte) { if (k.scene === scene || k.skjult) continue; const n = 1 - afst(k, p) / (styrke * 1.6); if (n <= 0 || !this.ledig(k, true)) continue; if (chance(n * (k.sover ? 0.45 : 0.8) * (styrke > 6 ? 1 : 0.55))) this.start(K.MINI.skræk, [k], { fra: { x: p.x, y: p.y, z: 0.2 } }); else if (chance(n + 0.2)) this.start(K.MINI.kig, [k], { fra: { x: p.x, y: p.y, z: 0.2 } }); }
    }
    trin(dt) {
      const l = this.liv; this.ro -= dt; this.uret += dt;
      for (const s of this.scener.slice()) if (this.scener.includes(s) && s.trin(dt)) this.stop(s, true);
      for (const e of this.kø.slice()) { if ((e.om -= dt) > 0) continue; this.kø.splice(this.kø.indexOf(e), 1); const A = K.KATALOG.get(e.id) || K.MINI[e.id]; if (!A || l.ind.fra.has(A.kat) || (A.spek && this.scener.some((s) => s.akt.spek))) continue; const h = e.katte.filter(Boolean); if (h.length !== A.n || h.some((k) => !this.ledig(k, true) || (A.ude && !k.måUde) || (!A.ude && k.skalUde && A.kat !== "mini"))) continue; this.start(A, h, e.data); }
      for (const k of l.katte) {
        const d = k.d, T = dt * l.ind.tempo; if (k.sover) d.energi = klem(d.energi + T / 260); else d.energi = klem(d.energi - T / (900 * k.def.energi) + (/lig|brød|sid/.test(k.krop.navn) ? T / 1500 : 0)); d.sult = klem(d.sult + T / 1300); d.leg = klem(d.leg + T / (520 / k.def.lyst.leg)); d.nys = klem(d.nys + T / 460); d.kærlig = klem(d.kærlig + T / 620); d.humør += (0.65 - d.humør) * T / 900;
        if (k.scene) continue; if (k.tænk > 0) { k.tænk -= dt; continue; }
        if (k.skalUde && !k.ude) { this.start(K.MINI.ud, [k]); continue; } if (k.ude && !k.skalUde && (!k.måUde || l.udevejr < 0.12 || (l.døgn.nat && chance(0.3)))) { this.start(K.MINI.hjem, [k], { løb: l.hus.nu.regn }); continue; }
        k.tørklæde = K.tørklædetid(l.tid(), l.cfg.scarf);
        if (k.def.sløjfe && !k.sover) { const vil = K.sløjfetid(l.nu(), l.cfg.bow); if (vil !== k.sløjfe) { this.start(vil ? K.MINI.sløjfe : K.MINI.sløjfe_af, [k]); continue; } }
        if (k.gabSmitte > 0 && this.uret - k.gabSmitte < 12) { k.gabSmitte = 0; this.start(K.MINI.gab, [k]); continue; }
        if (!k.lige && chance(0.45)) { k.lige = true; this.start(K.MINI.pause, [k]); continue; } k.lige = false; const A = this.vælg(k); if (A) this.start(A, this.hold(A, k)); else this.start(K.MINI.pause, [k]);
      }
      if (this.uret - (this.falmer || 0) > 120) { this.falmer = this.uret; for (const k of l.katte) for (const n in k.vaner) if ((k.vaner[n] *= 0.985) < 0.01) delete k.vaner[n]; for (const f of Object.values(this.venner)) { f.sur *= 0.93; f.ven += (0.5 - f.ven) * 0.01; } }
    }
  };
};
