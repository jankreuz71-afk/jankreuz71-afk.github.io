// Det skjulte værksted: hold fingeren på ordene "Lys i huset" i godt et sekund. Her kan man prøve alt af,
// skrue på kattene og lade som om, der sker noget i huset. Intet herfra sendes til Home Assistant.
export default (K) => {
  const { klem } = K;
  const FARVE = { teal: "#8fb3ad", grå: "#737b70", blå: "#abd6df", creme: "#dedcc3", guld: "#c9b866", rød: "#b9868c" };
  const SJ = ["", FARVE.grå, FARVE.teal, FARVE.blå, FARVE.guld, FARVE.rød];
  const CSS = `
  .kv{position:absolute;right:14px;top:14px;bottom:14px;width:404px;z-index:25;display:flex;flex-direction:column;border-radius:20px;background:rgba(20,27,28,.985);border:1px solid rgba(171,214,223,.18);box-shadow:0 24px 60px rgba(0,0,0,.5);color:#eef2f1;font-size:14px;overflow:hidden}
  .kv button{font:inherit;color:inherit;border:0;cursor:pointer;background:rgba(222,220,195,.08);border-radius:11px;min-height:40px;padding:0 13px;touch-action:manipulation}
  .kv button.til{background:#6d8883;color:#fff}.kv .top{display:flex;align-items:center;justify-content:space-between;padding:14px 16px 8px}.kv h3{margin:0;font-size:18px;font-weight:600}
  .kv .faner{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;padding:0 14px 10px}.kv .faner button{padding:0;font-size:13px}
  .kv .krop{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:2px 16px 16px}
  .kv .lbl2{font-size:12px;color:#a9b5b1;margin:16px 0 7px}.kv .rk{display:flex;flex-wrap:wrap;gap:6px}
  .kv .kat{background:rgba(222,220,195,.06);border-radius:14px;padding:11px 13px;margin-bottom:8px}.kv .kat b{font-weight:600}.kv .kat .gør{color:#dedcc3;margin:2px 0 9px;min-height:19px}
  .kv .mål{display:grid;grid-template-columns:repeat(5,1fr);gap:7px;font-size:10.5px;color:#a9b5b1}.kv .mål i{display:block;height:4px;border-radius:2px;background:rgba(255,255,255,.1);overflow:hidden;margin-bottom:3px}.kv .mål i u{display:block;height:100%;background:#8fb3ad}
  .kv .akt{display:flex;align-items:center;gap:10px;width:100%;text-align:left;margin-bottom:5px;line-height:1.25;padding:8px 12px}.kv .akt span{flex:1}.kv .akt small{color:#a9b5b1;white-space:nowrap}.kv .prik{flex:none;width:9px;height:9px;border-radius:50%}
  .kv input[type=range]{width:100%;height:34px;accent-color:#8fb3ad;margin:0}.kv .sim{padding:9px 16px;background:#a6984f;color:#17191a;font-weight:600;font-size:13px;display:flex;align-items:center;justify-content:space-between;gap:10px}.kv .sim button{background:rgba(0,0,0,.18);min-height:32px}
  .kv p{color:#a9b5b1;font-size:12.5px;line-height:1.45;margin:8px 0}`;
  const DAGE = [["I dag", null], ["Nytårsaften", "12-31"], ["Fastelavn", "f"], ["Påske", "p"], ["Forår", "05-06"], ["Sankthans", "06-23"], ["Sommer", "07-12"], ["Høst", "10-10"], ["Halloween", "10-31"], ["Mortensaften", "11-10"], ["Lucia", "12-13"], ["Juleaften", "12-24"]];
  const VEJR = [["Klart", {}], ["Regn", { regn: true, vejr: "rainy" }], ["Sne", { sne: true, sneLigger: true, vejr: "snowy", ude: -2, frost: true }], ["Torden", { torden: true, regn: true, vejr: "lightning" }], ["Blæst", { blæst: true, vind: 45 }], ["Hedebølge", { varmt: true, ude: 29 }]];
  const HUS = [["Støvsuger", "støvsuger", true], ["Fjernsyn", "tv", true], ["Musik i alrummet", "musik", ["Alrum"]], ["Opvaskemaskine", "opvask", true], ["Bilen er hjemme", "tesla", true], ["Bilen lader", "lader", true], ["Plæneklipper", "klipper", true], ["Fødselsdag", "fødselsdag", true], ["Ingen hjemme", "hjemme", 0]];
  const SKER = [["Nogen kommer hjem", "hjemkomst"], ["Alle går", "alene"], ["Det ringer på", "ringeklokke"], ["En dør åbnes", "dør"], ["Bevægelse i entreen", "bevægelse", { rum: "Bryggers" }], ["Lyset tændes i stuen", "lys_tændt", { rum: "Opholdsstue" }], ["Lyset slukkes i stuen", "lys_slukket", { rum: "Opholdsstue" }], ["Regnen holder op", "regn_slut"], ["Støvsuger færdig", "støvsuger_færdig"]];

  K.Panel = class {
    constructor(liv) { this.liv = liv; this.fane = "nu"; this.kat = "alle"; this.hvem = null; this.vis = false; this.dag = 0; this.vejr = 0; this.time = null; this.sidst = 0; }
    get simulerer() { const l = this.liv; return l.skub !== 0 || l.ind.fart !== 1 || Object.keys(l.hus.sim).length > 0; }
    lyt(rod) { // langt tryk på overskriften
      let t = 0, p = null; const stop = () => { clearTimeout(t); p = null; };
      rod.addEventListener("pointerdown", (e) => { if (!e.composedPath().some((n) => n.hasAttribute?.("data-katte"))) return; p = [e.clientX, e.clientY]; clearTimeout(t); t = setTimeout(() => this.åbn(), 1100); }, { capture: true, passive: true });
      rod.addEventListener("pointermove", (e) => { if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 14) stop(); }, { capture: true, passive: true }); for (const n of ["pointerup", "pointercancel"]) rod.addEventListener(n, stop, { capture: true, passive: true });
    }
    åbn() {
      if (this.el) return; const e = (this.el = document.createElement("div")); e.className = "kv"; e.setAttribute("data-katteliv", ""); this.brugt = Date.now();
      for (const n of ["pointerdown", "pointerup", "click", "input", "change"]) e.addEventListener(n, (ev) => { ev.stopPropagation(); this.brugt = Date.now(); if (n === "click") { const b = ev.target.closest("button[data-k]"); if (b) this.gør(b.dataset.k, b.dataset.v); } if (n === "input" && ev.target.dataset.k) this.gør(ev.target.dataset.k, ev.target.value, true); });
      this.liv.host.stage.appendChild(e); this.tegn();
    }
    luk() { this.el?.remove(); this.el = null; }
    navn(A) { const m = this.liv.motor; return A.hem && !m.set[A.id] && !this.vis ? "Hemmelighed, ikke opdaget endnu" : A.navn; }
    tik() { // kaldes fra løkken
      if (!this.el) return; const nu = Date.now(); if (nu - this.sidst < 600) return; this.sidst = nu; const h = this.liv.host; if (h.page !== "light" || nu - this.brugt > 12 * 60e3) { this.luk(); if (this.simulerer) this.nulstil(); return; } h.lastTouch = nu; if (this.fane === "nu") this.tegn(false, true);
    }
    // Simulering: kattenes hukommelse lægges til side imens, så en jul i juli ikke forstyrrer det rigtige liv
    begynd() { const m = this.liv.motor; if (!this.før) this.før = JSON.stringify({ senest: m.senest, lag: m.lag }); }
    nulstil() { const l = this.liv, m = l.motor; l.skub = 0; l.ind.fart = 1; l.hus.sim = {}; l.hus.før = null; this.dag = this.vejr = 0; this.time = null; if (this.før) { Object.assign(m, JSON.parse(this.før)); for (const k of l.katte) k.senest = {}; this.før = null; } for (const s of m.scener.slice()) m.stop(s); m.kø = []; m.ro = 0; l.opdater(); }
    tidspunkt() { // valgt dag og time → forskydning af kattenes ur
      const nu = new Date(), y = nu.getFullYear(), v = DAGE[this.dag][1]; let d = new Date(nu); if (v === "p" || v === "f") { let p = K.påske(y); if (v === "f") p -= 49 * 864e5; d = new Date(p + 432e5); } else if (v) d = new Date(`${y}-${v}T12:00`); d.setHours(this.time ?? nu.getHours(), this.time == null ? nu.getMinutes() : 0); this.liv.skub = this.dag || this.time != null ? d - nu : 0;
    }
    gør(k, v, glider) {
      const l = this.liv, m = l.motor, i = l.ind;
      if (k === "luk") { this.luk(); return; } if (k === "fane") this.fane = v; if (k === "kat") this.kat = v; if (k === "hvem") this.hvem = v || null; if (k === "vis") this.vis = !this.vis;
      if (k === "kør") { const s = m.kør(v, this.hvem); this.besked = s ? `Nu: ${s.akt.navn}` : "Den valgte kat kan ikke spille den rolle"; this.fane = s ? "nu" : this.fane; }
      if (k === "nulstil") this.nulstil();
      if (/^(dag|time|vejr|hus|sker|fart)$/.test(k)) this.begynd();
      if (k === "dag") { this.dag = +v; this.tidspunkt(); l.opdater(); } if (k === "time") { this.time = v === "" ? null : +v; this.tidspunkt(); l.opdater(); } if (k === "fart") i.fart = +v;
      if (k === "vejr") { for (const [, o] of VEJR) for (const n in o) delete l.hus.sim[n]; this.vejr = +v; Object.assign(l.hus.sim, VEJR[v][1]); l.opdater(); }
      if (k === "hus") { const [, n, val] = HUS[v]; if (n in l.hus.sim) delete l.hus.sim[n]; else l.hus.sim[n] = val; l.opdater(); } if (k === "sker") { const [, n, d] = SKER[v]; m.hændelse(n, d || {}); }
      if (k === "tempo" || k === "sjov") { i[k] = +v; l.gemSnart(); const o = this.el.querySelector(`[data-o="${k}"]`); if (o) o.textContent = this.tal(k); } if (k === "til") { i.fra.has(v) ? i.fra.delete(v) : i.fra.add(v); l.gemSnart(); } if (k === "pause") { i.pause = !i.pause; l.gemSnart(); }
      if (k === "glem") { if (this.sikker) { this.sikker = false; Object.assign(m, { venner: {}, senest: {}, lag: {}, set: {}, historik: [] }); for (const q of l.katte) { q.vaner = {}; q.senest = {}; } l.gemSnart(); } else this.sikker = true; } else if (!glider) this.sikker = false;
      if (!glider) this.tegn(k === "fane" || k === "kat");
    }
    tal(k) { const v = this.liv.ind[k]; return k === "tempo" ? (v < 0.6 ? "Søvnige" : v < 0.9 ? "Rolige" : v < 1.25 ? "Normale" : v < 1.7 ? "Livlige" : "Fuld fart") : v < 0.15 ? "Aldrig" : v < 0.7 ? "Sjældent" : v < 1.4 ? "Normalt" : v < 2.4 ? "Tit" : "Hele tiden"; }
    tegn(top = false, kunKrop = false) {
      if (!this.el) return; const l = this.liv, m = l.motor, f = this.fane, gl = this.el.querySelector(".krop")?.scrollTop || 0, e = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), kn = (k, v, t, til = false) => `<button type="button" data-k="${k}" data-v="${e(v)}"${til ? ' class="til"' : ""}>${e(t)}</button>`, navn = (id) => l.katte.find((q) => q.id === id)?.def.navn || id, alle = [...K.KATALOG.values()];
      let h = "";
      if (f === "nu") {
        h = l.katte.map((k) => { const A = k.scene?.akt, d = k.d, r = k.rum === "ude" ? "haven" : k.rum; return `<div class="kat"><b>${e(k.def.navn)}</b> <span style="color:#a9b5b1">i ${e(String(r || "huset").toLowerCase())}</span><div class="gør">${e(A ? A.navn : "Overvejer næste træk")}</div><div class="mål">${[["Energi", d.energi], ["Sult", d.sult], ["Leg", d.leg], ["Nysgerrig", d.nys], ["Humør", d.humør]].map(([n, v]) => `<div><i><u style="width:${Math.round(klem(v) * 100)}%"></u></i>${n}</div>`).join("")}</div></div>`; }).join("");
        const t = l.tid(), mk = [...l.mærker].filter((q) => !/^(dag|nat|morgen|aften)$/.test(q)).join(", "); h += `${this.besked ? `<p style="color:${FARVE.guld}">${e(this.besked)}</p>` : ""}<p>Kattenes ur: ${e(t.toLocaleString("da-DK", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}<br>Mærker lige nu: ${e(mk || "ingen")}<br>Tegning: ${(l.ms || 0).toFixed(1)} ms pr. billede, ${l.ting.length} ting${l.fejl.length ? `<br>Fejl: ${e(l.fejl.slice(-2).join(" / "))}` : ""}</p><p>Det, du ser her, er fiktion. Rigtige målinger fra huset bliver kun læst.</p>`;
      } else if (f === "prøv") {
        h = `<div class="lbl2">Hvem fører an</div><div class="rk">${kn("hvem", "", "Tilfældig", !this.hvem)}${l.katte.map((k) => kn("hvem", k.id, k.def.navn, this.hvem === k.id)).join("")}</div><div class="lbl2">Slags</div><div class="rk">${kn("kat", "alle", "Alle", this.kat === "alle")}${Object.entries(K.KATEGORIER).map(([k, n]) => kn("kat", k, n, this.kat === k)).join("")}</div><div class="lbl2">Tryk for at sætte i gang</div>`
          + alle.filter((A) => this.kat === "alle" || A.kat === this.kat).sort((a, b) => a.sj - b.sj).map((A) => `<button type="button" class="akt" data-k="kør" data-v="${e(A.id)}"><i class="prik" style="background:${SJ[A.sj]}"></i><span>${e(this.navn(A))}</span><small>${e(K.SJÆLDENHED[A.sj].navn.toLowerCase())}${A.n > 1 ? `, ${A.n} katte` : ""}</small></button>`).join("") + `<div style="margin-top:12px">${kn("vis", "", this.vis ? "Skjul hemmelighederne igen" : "Vis hemmelighederne", this.vis)}</div>`;
      } else if (f === "sim") {
        const nn = l.hus.sim; h = `<p>Lad som om. Kun kattene mærker det, huset bliver ikke rørt.</p><div class="lbl2">Tidens fart</div><div class="rk">${[1, 4, 15, 60].map((x) => kn("fart", x, x === 1 ? "Normal" : `${x} gange`, l.ind.fart === x)).join("")}</div><div class="lbl2">Dag</div><div class="rk">${DAGE.map(([n], j) => kn("dag", j, n, this.dag === j)).join("")}</div><div class="lbl2">Tidspunkt</div><div class="rk">${[["", "Nu"], [7, "Morgen"], [13, "Middag"], [18, "Aften"], [1, "Nat"]].map(([v, n]) => kn("time", v, n, this.time === (v === "" ? null : v))).join("")}</div><div class="lbl2">Vejr</div><div class="rk">${VEJR.map(([n], j) => kn("vejr", j, n, this.vejr === j)).join("")}</div><div class="lbl2">Tilstande i huset</div><div class="rk">${HUS.map(([n, k], j) => kn("hus", j, n, k in nn)).join("")}</div><div class="lbl2">Lad det ske nu</div><div class="rk">${SKER.map(([n], j) => kn("sker", j, n)).join("")}</div>`;
      } else if (f === "indstil") {
        const sk = (k, n, a, b) => `<div class="lbl2" style="display:flex;justify-content:space-between"><span>${n}</span><b data-o="${k}" style="color:${FARVE.creme}">${this.tal(k)}</b></div><input type="range" aria-label="${n}" data-k="${k}" min="${a}" max="${b}" step="0.05" value="${l.ind[k]}">`;
        h = sk("tempo", "Aktivitet", 0.3, 2) + sk("sjov", "Sjove og sjældne optrin", 0, 3) + `<div class="lbl2">Slags, der er slået til</div><div class="rk">${Object.entries(K.KATEGORIER).map(([k, n]) => kn("til", k, n, !l.ind.fra.has(k))).join("")}</div>${l.cfg.on_saver ? `<div class="lbl2">Pauseskærm</div><div class="rk">${kn("pause", "", l.ind.pause ? "Katte på pauseskærmen" : "Ingen katte på pauseskærmen", l.ind.pause)}</div>` : ""}<div class="lbl2">Hukommelse</div><p>Vaner, venskaber og historik gemmes kun på denne skærm.</p>${kn("glem", "", this.sikker ? "Tryk igen for at glemme alt" : "Glem vaner og historik")}`;
      } else {
        const set = alle.filter((A) => m.set[A.id]).length, hem = alle.filter((A) => A.hem), hs = hem.filter((A) => m.set[A.id]).length; h = `<p>I har set ${set} af ${alle.length} optrin og fundet ${hs} af ${hem.length} hemmeligheder.</p>` + (m.historik.length ? m.historik.slice(0, 90).map((r) => { const A = K.KATALOG.get(r.id), d = new Date(r.t); if (!A) return ""; return `<div style="display:flex;gap:10px;padding:7px 0;border-bottom:1px solid rgba(222,220,195,.08)"><span style="color:#a9b5b1;width:78px;flex:none;font-size:12.5px">${e(d.toLocaleDateString("da-DK", { day: "numeric", month: "numeric" }))} ${e(d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }))}</span><i class="prik" style="background:${SJ[A.sj]};margin-top:6px"></i><span style="flex:1">${e(A.navn)}${r.p ? " (prøve)" : ""}<br><small style="color:#a9b5b1">${e(r.k.map(navn).join(", "))}</small></span></div>`; }).join("") : "<p>Der er ikke sket noget endnu.</p>");
      }
      if (kunKrop) { this.el.querySelector(".krop").innerHTML = h; return; }
      this.el.innerHTML = `<style>${CSS}</style><div class="top"><h3>Katteværkstedet</h3><button type="button" data-k="luk">Luk</button></div>${this.simulerer ? `<div class="sim"><span>Simulering. Huset er upåvirket.</span>${kn("nulstil", "", "Tilbage til nu")}</div><div style="height:10px"></div>` : ""}<div class="faner">${[["nu", "Nu"], ["prøv", "Prøv"], ["sim", "Simulér"], ["indstil", "Indstil"], ["hist", "Historik"]].map(([k, n]) => kn("fane", k, n, f === k)).join("")}</div><div class="krop">${h}</div>`; this.el.querySelector(".krop").scrollTop = top ? 0 : gl;
    }
  };
};
