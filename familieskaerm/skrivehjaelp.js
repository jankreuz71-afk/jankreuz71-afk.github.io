/*
 * Familieskærm – Skrivehjælp
 * Vælg en opgave, udfyld et par felter, og kopiér en færdig prompt til ChatGPT. Intet sendes herfra, og det,
 * man skriver i felterne, gemmes ikke. /familie#skriv åbner siden direkte, og på en telefon fylder den hele skærmen.
 *
 * Opgaverne kommer tre steder fra:
 *  - skrivopgaver.js: almindelige opgaver (offentlig fil)
 *  - Home Assistants fælles data, nøgle familie_skrivehjaelp: { titel, opgaver: [...] }, opgaver til et bestemt job
 *  - brugerens egne data, samme nøgle: { job, egne: [{ id, navn, tekst }] }, prompts skrevet på siden
 */
const hent = (f) => import(new URL(`./${f}?t=${Date.now()}`, import.meta.url).href);
const [{ OPGAVER }, { qr }] = await Promise.all([hent("skrivopgaver.js"), hent("qr.js")]);

const KEY = "familie_skrivehjaelp";
const CHAT = "https://chatgpt.com/";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const PATHS = {
  mail: "M3 6h18v12H3zM3 7l9 6 9-6", svar: "M9 7l-5 5 5 5M4 12h10a6 6 0 0 1 6 6", pen: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", liste: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  moede: "M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3", ide: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.900V16h7v-2.100A6 6 0 0 0 12 3z", egen: "M12 4l2.3 5 5.2.6-3.9 3.6 1.1 5.300L12 15.8 7.3 18.500l1.1-5.300L4.5 9.6 9.7 9z",
  bruger: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0", billede: "M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 8.5h.01", stjerne: "M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8zM19 17v4M17 19h4", leg: "M4 20V9l8-5 8 5v11M9 20v-6h6v6", tilbage: "M15 5l-7 7 7 7", plus: "M12 5v14M5 12h14", telefon: "M7 2h10v20H7zM11 18h2",
};
const ico = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[n] || PATHS.pen}"/></svg>`;

// Kun et hint: CPR-nummer, telefonnummer eller mailadresse i det, der er skrevet
const PRIVAT = [[/\b\d{6}[- ]?\d{4}\b/, "et CPR-nummer"], [/(?:^|[^\d])(?:\+45 ?)?\d{2} ?\d{2} ?\d{2} ?\d{2}(?!\d)/, "et telefonnummer"], [/[^\s@]+@[^\s@]+\.[a-zæøå]{2,}/i, "en mailadresse"]];

// Egne prompts: [det her] i teksten bliver til et felt
const fraEgen = (o) => {
  const felter = [];
  const prompt = String(o.tekst || "").replace(/[{}]/g, "").replace(/\[([^\]\n]{1,60})\]/g, (m, l) => {
    let i = felter.findIndex((f) => f.l === l);
    if (i < 0) i = felter.push({ k: `f${felter.length}`, l, t: "lang" }) - 1;
    return `{f${i}}`;
  });
  return { id: `egen-${o.id}`, navn: o.navn, om: felter.length ? felter.map((f) => f.l).join(", ") : "Klar til at kopiere", ikon: "egen", felter, prompt, egen: o.id };
};

export const byg = (o, v, job) => {
  if (o.egen) v = Object.fromEntries(o.felter.map((f) => [f.k, (v[f.k] || "").trim() || `[${f.l}]`])); // egne prompts vises altid hele
  const linjer = o.prompt.split("\n").filter((l) => [...l.matchAll(/\{(\w+)\}/g)].every((m) => (v[m[1]] || "").trim()));
  const tekst = linjer.map((l) => l.replace(/\{(\w+)\}/g, (m, k) => v[k].trim())).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (o.billede) return `${tekst}\n\nSkriv kun den tekst på billedet, jeg har bedt om, og stav den præcis sådan. Lav billedet med det samme.`;
  return `${job ? `Jeg arbejder som ${job}.\n` : ""}${tekst}\n\nSkriv på dansk i et naturligt sprog. Find ikke på oplysninger. Spørg mig først, hvis du mangler noget vigtigt.`;
};

const CSS = `
  :host { all:initial; display:block; position:absolute; inset:0; font-family:Poppins,Inter,"Segoe UI",system-ui,sans-serif; color:#f4f4f5; -webkit-font-smoothing:antialiased; }
  :host(.tlf) { position:fixed; z-index:99999; background:#141a19; overflow-y:auto; -webkit-overflow-scrolling:touch; }
  * { box-sizing:border-box; margin:0; }
  [hidden] { display:none !important; }
  button, a { font:inherit; color:inherit; border:0; background:none; cursor:pointer; -webkit-tap-highlight-color:transparent; text-decoration:none; }
  :focus-visible { outline:2px solid #abd6df; outline-offset:2px; }
  svg { width:22px; height:22px; flex:none; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
  .side { height:100%; display:grid; grid-template-columns:330px 1fr 400px; gap:14px; }
  .kort { background:radial-gradient(circle at 62% 40%,#2c3d39 0,#202c29 40%,#161a19 100%); border-radius:18px; padding:18px; min-height:0; display:flex; flex-direction:column; }
  .midt:has(+ .ud[hidden]) { grid-column:2 / -1; } .midt:has(+ .ud[hidden]) > form { width:100%; max-width:620px; margin:0 auto; }
  .rul { overflow-y:auto; min-height:0; flex:1; scrollbar-width:thin; scrollbar-color:#4a5a56 transparent; }
  .top { display:none; }
  h2 { font-size:21px; font-weight:600; line-height:1.25; text-wrap:balance; } h3 { font-size:14px; font-weight:600; color:#dedcc3; margin:16px 4px 6px; } h3:first-child { margin-top:0; }
  .op { width:100%; display:flex; align-items:center; gap:12px; text-align:left; padding:10px; border-radius:13px; min-height:56px; }
  .op svg { color:#8fb3ad; } .op b { display:block; font-size:16px; font-weight:600; line-height:1.3; } .op small { display:block; font-size:13px; line-height:1.35; color:#b4bfbb; }
  .op.on { background:#36504a; } .op.on svg { color:#dcefe9; } .op.on small { color:#d3deda; }
  .bund { display:flex; gap:8px; padding-top:12px; }
  .knap { display:inline-flex; align-items:center; justify-content:center; gap:8px; min-height:44px; padding:0 14px; border-radius:12px; background:#2b3d39; font-size:15px; font-weight:600; flex:1; white-space:nowrap; }
  .knap svg { width:19px; height:19px; }
  .stor { background:#8fb3ad; color:#10201c; min-height:52px; font-size:17px; width:100%; flex:none; }
  .lille { flex:none; min-height:36px; font-size:14px; }
  .roed { background:#885359; }
  .hoved { display:flex; align-items:flex-start; gap:12px; padding:0 2px 6px; } .hoved > div { flex:1; } .hoved p { font-size:15px; color:#b4bfbb; margin-top:2px; }
  .felt { border:0; padding:0; margin:14px 2px 0; min-width:0; } .felt > label, .felt > legend { display:block; font-size:15px; font-weight:600; margin-bottom:6px; padding:0; }
  input, textarea { display:block; width:100%; font:400 16px/1.45 Poppins,Inter,"Segoe UI",system-ui,sans-serif; color:#fff; background:#141b1a; border:1px solid #42524e; border-radius:12px; padding:11px 13px; }
  textarea { min-height:118px; resize:none; } input { height:48px; } ::placeholder { color:#93a09c; opacity:1; }
  input:focus, textarea:focus { outline:2px solid #8fb3ad; outline-offset:0; }
  .mangler textarea, .mangler input { border-color:#d9959c; } .fejl { font-size:14px; color:#f0b3b8; margin-top:5px; }
  .valg { display:flex; flex-wrap:wrap; gap:8px; } .valg button { min-height:44px; padding:0 15px; border-radius:12px; background:#141b1a; border:1px solid #42524e; font-size:15px; }
  .valg button[aria-pressed=true] { background:#36504a; border-color:#8fb3ad; font-weight:600; }
  .husk { font-size:14px; line-height:1.45; background:#dedcc3; color:#26302d; border-radius:12px; padding:10px 13px; margin-top:12px; }
  .husk.obs { background:#885359; color:#fff; }
  .prompt { white-space:pre-wrap; overflow-wrap:anywhere; font-size:14.500px; line-height:1.55; color:#e6ebe9; background:#141b1a; border-radius:12px; padding:13px; margin-top:8px; user-select:text; -webkit-user-select:text; }
  .handling { display:flex; flex-direction:column; gap:8px; padding-top:12px; }
  .status:empty { display:none; }
  .status { min-height:22px; font-size:14px; line-height:1.4; color:#cfe3dd; text-align:center; }
  summary { display:none; }
  .tom { margin:auto; text-align:center; max-width:380px; } .tom p { color:#b4bfbb; font-size:16px; line-height:1.5; margin-top:8px; }
  .qr { text-align:center; } .qr svg { width:210px; height:210px; background:#fff; border-radius:12px; margin:16px auto 10px; display:block; stroke:none; } .qr p { font-size:15px; line-height:1.5; color:#cdd6d3; } .qr small { font-size:13px; overflow-wrap:anywhere; user-select:all; -webkit-user-select:all; }

  /* Telefon: først listen, så opgaven, og knappen bliver nederst */
  :host(.tlf) .side { display:block; height:auto; min-height:100%; padding:0 16px calc(24px + env(safe-area-inset-bottom)); }
  :host(.tlf) .top { display:flex; align-items:center; gap:6px; position:sticky; top:0; z-index:2; background:#141a19; margin:0 -16px; padding:calc(8px + env(safe-area-inset-top)) 10px 8px; font-size:18px; font-weight:600; }
  :host(.tlf) .top button { width:44px; height:44px; display:grid; place-items:center; }
  :host(.tlf) .kort { background:none; padding:0; border-radius:0; display:block; }
  :host(.tlf) .rul { overflow:visible; }
  :host(.tlf) .op { background:#212c29; margin-bottom:8px; padding:12px 14px; min-height:64px; } :host(.tlf) .op b { font-size:17px; } :host(.tlf) .op small { font-size:14px; }
  :host(.tlf) .side.vis .liste, :host(.tlf) .side:not(.vis) .midt, :host(.tlf) .side:not(.vis) .ud { display:none; }
  :host(.tlf) .side.vis .ud { display:contents; } /* så knappen kan blive nederst på hele siden */ :host(.tlf) .ud h2 { display:none; }
  :host(.tlf) summary { display:list-item; font-size:15px; font-weight:600; padding:12px 2px; cursor:pointer; }
  :host(.tlf) .handling { position:sticky; bottom:0; background:#141a19; flex-flow:row wrap; margin:0 -16px; padding:10px 16px calc(10px + env(safe-area-inset-bottom)); }
  :host(.tlf) .hoved h2 { display:none; } :host(.tlf) .hoved p { font-size:16px; margin:0; }
  :host(.tlf) .status { width:100%; } :host(.tlf) .handling .stor { flex:3; width:auto; } :host(.tlf) .handling .knap { min-height:52px; }
  :host(.tlf) .qrknap { display:none; }
`;

class FSSkriv {
  constructor(host) {
    Object.assign(this, { host, valgt: null, v: {}, mig: { job: "", egne: [] }, pakke: null, vis: "" }); // vis: "" | ret | job | qr
    this.el = document.createElement("div");
    this.root = this.el.attachShadow({ mode: "open" });
    this.root.innerHTML = `<style>${CSS}</style><div class="side"><div class="top"><button data-g="tilbage" aria-label="Tilbage">${ico("tilbage")}</button><span></span></div>
      <div class="kort liste"></div><div class="kort midt"></div><div class="kort ud"></div></div>`;
    this.side = this.root.querySelector(".side");
    this.root.addEventListener("click", (e) => { const b = e.target.closest?.("[data-g]"); if (b) this._gør(b.dataset.g, b.dataset.v, e, b); });
    this.root.addEventListener("input", (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      this.v[k] = e.target.value;
      if (e.target.value.trim()) this._mangler(e.target.closest(".felt"), false);
      this._prompt();
    });
    this.root.addEventListener("submit", (e) => { e.preventDefault(); this._gemForm(e.target); });
    this._fit = () => this.el.isConnected && this._plads();
    addEventListener("resize", this._fit);
    this._tegn();
  }
  get lille() { return Math.min(screen.width, screen.height, innerWidth) < 600; }

  // Kaldes ved hver gentegning af skærmen. Siden har sin egen DOM, så det, man skriver, bliver stående
  mount(main) {
    this.main = main;
    this._plads();
    if (!this._hentet) this._hent();
  }
  _plads() {
    const til = this.lille ? document.body : this.main;
    if (this.el.parentNode !== til) {
      if (this.lille) this.main.replaceChildren(); // skærmen selv er for lille til at bruge på en telefon
      til === this.main ? til.replaceChildren(this.el) : til.append(this.el);
    }
    this.el.classList.toggle("tlf", this.lille);
    this.host.stage.style.display = this.lille ? "none" : ""; // den er 1280 bred og ville ellers gøre telefonens side lige så bred
    clearInterval(this._vagt);
    // Forlader man siden eller Familieskærmen, skal telefonvisningen også væk
    if (this.lille) this._vagt = setInterval(() => { if (!this.host.isConnected || this.host.page !== "skriv") this.luk(); }, 300);
  }
  luk() { clearInterval(this._vagt); this.host.stage.style.display = ""; this.el.remove(); }

  async _hent() {
    this._hentet = true;
    const get = (type) => this.host.hass.callWS({ type, key: KEY }).then((r) => r?.value);
    const [p, m] = await Promise.allSettled([get("frontend/get_system_data"), get("frontend/get_user_data")]);
    if (p.status === "fulfilled" && Array.isArray(p.value?.opgaver)) this.pakke = { titel: p.value.titel, opgaver: p.value.opgaver.filter((o) => o?.id && o.navn && typeof o.prompt === "string" && Array.isArray(o.felter)) };
    if (m.status === "fulfilled") { this.kanGemme = true; if (m.value) this.mig = { job: m.value.job || "", egne: Array.isArray(m.value.egne) ? m.value.egne : [] }; }
    else this._hentet = false; // prøv igen ved næste gentegning, og gem ikke oven i noget, der ikke er læst
    this._liste();
    this._prompt();
  }
  async _gem(ny) {
    if (!this.kanGemme) return "Home Assistant svarer ikke. Prøv igen om lidt.";
    try {
      await this.host.hass.callWS({ type: "frontend/set_user_data", key: KEY, value: ny });
      this.mig = ny;
      return "";
    } catch (e) { return "Det blev ikke gemt. Prøv igen."; }
  }

  _grupper() {
    const g = [];
    if (this.mig.egne.length) g.push(["Mine egne", this.mig.egne.map(fraEgen)]);
    g.push(["Opslag og billeder", OPGAVER.filter((o) => o.billede)]);
    if (this.pakke?.opgaver.length) g.push([this.pakke.titel || "Til jobbet", this.pakke.opgaver]);
    g.push(["Tekster", OPGAVER.filter((o) => !o.billede)]);
    return g;
  }
  _opg() { return this._grupper().flatMap((g) => g[1]).find((o) => o.id === this.valgt); }

  _tegn() { this._liste(); this._midt(); this._ud(); this.side.classList.toggle("vis", !!(this.valgt || this.vis)); this._top(); }
  _top() { this.root.querySelector(".top span").textContent = this.vis === "job" ? "Mit job" : this.vis === "ret" ? "Min egen prompt" : this._opg()?.navn || "Skrivehjælp"; }
  _liste() {
    const l = this.root.querySelector(".liste"), y = l.querySelector(".rul")?.scrollTop || 0;
    l.innerHTML = `<div class="rul">${this._grupper().map(([t, o]) => `<h3>${esc(t)}</h3>${o.map((x) => `<button class="op ${x.id === this.valgt && !this.vis ? "on" : ""}" data-g="opg" data-v="${esc(x.id)}">${ico(x.ikon)}<span><b>${esc(x.navn)}</b><small>${esc(x.om)}</small></span></button>`).join("")}`).join("")}</div>
      <div class="bund"><button class="knap" data-g="ny">${ico("plus")}Egen prompt</button><button class="knap" data-g="job">${ico("bruger")}Mit job</button></div>
      <div class="bund qrknap"><button class="knap" data-g="qr">${ico("telefon")}Åbn på telefonen</button></div>`;
    l.querySelector(".rul").scrollTop = y;
  }
  _midt() {
    const m = this.root.querySelector(".midt"), o = this._opg();
    if (this.vis === "job") {
      m.innerHTML = `<form class="rul"><div class="hoved"><div><h2>Mit job</h2><p>Så passer svarene bedre til din hverdag. Det kommer med øverst i alle prompts.</p></div></div>
        <div class="felt"><label for="job">Jeg arbejder som</label><input id="job" name="job" maxlength="120" value="${esc(this.mig.job)}" placeholder="Fx kok i et stort køkken"></div>
        <div class="husk">Skriv faget, ikke navnet på arbejdspladsen.</div><p class="fejl" role="alert"></p><div class="bund"><button type="button" class="knap" data-g="fortryd">Fortryd</button><button class="knap stor" style="width:auto;flex:2">Gem</button></div></form>`;
    } else if (this.vis === "ret") {
      const r = this.mig.egne.find((x) => x.id === this.ret) || { navn: "", tekst: "" };
      m.innerHTML = `<form class="rul"><div class="hoved"><div><h2>${this.ret ? "Ret din prompt" : "Gem din egen prompt"}</h2><p>Bruger du den samme tekst igen og igen i ChatGPT, så gem den her.</p></div></div>
        <div class="felt"><label for="navn">Navn på knappen</label><input id="navn" name="navn" maxlength="40" value="${esc(r.navn)}" placeholder="Fx Ugens nyhedsbrev"></div>
        <div class="felt"><label for="tekst">Din prompt</label><textarea id="tekst" name="tekst" style="min-height:190px" placeholder="Fx: Skriv et kort nyhedsbrev om [ugens emne]. Husk at nævne [datoer].">${esc(r.tekst)}</textarea></div>
        <div class="husk">Det, du sætter i [firkantede klammer], bliver til et felt, du udfylder hver gang.</div><p class="fejl" role="alert"></p>
        <div class="bund">${this.ret ? `<button type="button" class="knap roed" data-g="slet">Slet</button>` : ""}<button type="button" class="knap" data-g="fortryd">Fortryd</button><button class="knap stor" style="width:auto;flex:2">Gem</button></div></form>`;
    } else if (this.vis === "qr") {
      const url = `${location.origin}${location.pathname}#skriv`, q = qr(url);
      m.innerHTML = `<div class="tom qr"><h2>Åbn på telefonen</h2>${q ? `<svg viewBox="-4 -4 ${q.length + 8} ${q.length + 8}" shape-rendering="crispEdges" role="img" aria-label="QR-kode"><path style="fill:#000" d="${q.map((r, y) => r.map((c, x) => (c ? `M${x},${y}h1v1h-1z` : "")).join("")).join("")}"/></svg>` : ""}
        <small>${esc(url)}</small><p style="margin-top:12px">Ret telefonens kamera mod koden, og tryk på linket. Telefonen skal være på hjemmets wi-fi og logget ind i Home Assistant.</p></div>`;
    } else if (!o) {
      m.innerHTML = `<div class="tom"><h2>Vælg en opgave</h2><p>Skriv et par stikord, og få en færdig prompt til ChatGPT.</p></div>`;
    } else {
      m.innerHTML = `<div class="rul"><div class="hoved"><div><h2>${esc(o.navn)}</h2><p>${esc(o.om)}</p></div>${o.egen ? `<button class="knap lille" data-g="ret" data-v="${esc(o.egen)}">Ret</button>` : ""}</div>
        ${o.felter.map((f, i) => f.valg
    ? `<fieldset class="felt"><legend>${esc(f.l)}</legend><div class="valg">${f.valg.map((x) => `<button type="button" data-g="valg" data-k="${esc(f.k)}" data-v="${esc(x)}" aria-pressed="${this.v[f.k] === x}">${esc(x)}</button>`).join("")}</div></fieldset>`
    : `<div class="felt"><label for="f${i}">${esc(f.l)}</label>${f.t === "lang" ? `<textarea id="f${i}" data-k="${esc(f.k)}" placeholder="${esc(f.p || "")}">${esc(this.v[f.k])}</textarea>` : `<input id="f${i}" data-k="${esc(f.k)}" placeholder="${esc(f.p || "")}" value="${esc(this.v[f.k])}" autocomplete="off">`}</div>`).join("")}</div>
        <div class="husk" role="status"></div>`;
    }
  }
  _ud() {
    const u = this.root.querySelector(".ud"), o = !this.vis && this._opg();
    u.hidden = !o;
    u.innerHTML = o ? `<h2>Din prompt</h2><details class="rul" ${this.lille ? "" : "open"}><summary>Se hele prompten</summary><div class="prompt"></div></details>
      <div class="handling"><div class="status" role="status"></div><a class="knap stor" data-g="aabn" href="${CHAT}" target="_blank" rel="noopener noreferrer">Kopiér og åbn ChatGPT</a><button class="knap" data-g="kopi">Kopiér</button></div>` : "";
    this._prompt();
  }
  _prompt() {
    const o = !this.vis && this._opg(), p = this.root.querySelector(".prompt"), h = this.root.querySelector(".midt .husk");
    if (!o || !p) return;
    this.tekst = byg(o, this.v, this.mig.job);
    p.textContent = this.tekst;
    const alt = Object.values(this.v).join("\n"), fund = PRIVAT.filter(([r]) => r.test(alt)).map((x) => x[1]);
    h.classList.toggle("obs", !!fund.length);
    const t = fund.length ? `Det ligner ${fund.join(" og ")}. Fjern det, før du kopierer.` : "Husk: ingen navne, CPR-numre eller andre personoplysninger fra jobbet. ChatGPT må ikke få dem.";
    if (h.textContent !== t) h.textContent = t;
  }
  _mangler(felt, til) {
    if (!felt) return;
    felt.classList.toggle("mangler", til);
    felt.querySelector(".fejl")?.remove();
    if (til) felt.insertAdjacentHTML("beforeend", `<p class="fejl">Skriv lidt her først.</p>`);
  }
  // Er noget vigtigt tomt, vises det ved feltet i stedet for at kopiere en halv prompt
  _klar() {
    const o = this._opg(), tom = (f) => !(this.v[f.k] || "").trim();
    let i = o.felter.findIndex((f) => f.must && tom(f));
    if (i < 0 && !o.egen && o.felter.every(tom)) i = 0;
    if (i < 0) return true;
    const x = this.root.getElementById(`f${i}`);
    this._mangler(x.closest(".felt"), true);
    x.focus();
    return false;
  }
  // Skærmen kører på http, hvor browserens nye udklipsholder er lukket. Den gamle virker, hvis den kaldes direkte i trykket
  _kopi() {
    const t = Object.assign(document.createElement("textarea"), { value: this.tekst, readOnly: true });
    t.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;min-height:0;opacity:0;font-size:16px";
    this.root.append(t);
    t.focus({ preventScroll: true });
    t.select();
    t.setSelectionRange(0, t.value.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    t.remove();
    return ok;
  }
  _status(t) { const s = this.root.querySelector(".status"); if (s) s.textContent = t; }

  _gør(g, v, e, b) {
    const forfra = () => { this._tegn(); if (this.lille) this.el.scrollTop = 0; this.root.querySelector(".midt .rul")?.scrollTo(0, 0); };
    if (g === "opg") {
      if (this.valgt !== v) this.v = {};
      this.valgt = v;
      this.vis = "";
      return forfra();
    }
    if (g === "tilbage") {
      if (this.vis || this.valgt) { this.vis ? (this.vis = "") : (this.valgt = null); return forfra(); }
      this.luk();
      this.host.page = "home";
      history.replaceState(null, "", "#home");
      return this.host._render();
    }
    if (g === "valg") {
      const k = b.dataset.k;
      this.v[k] = this.v[k] === v ? "" : v;
      for (const x of b.parentNode.children) x.setAttribute("aria-pressed", String(x.dataset.v === this.v[k]));
      return this._prompt();
    }
    if (g === "aabn" || g === "kopi") {
      const ok = this._klar() && this._kopi();
      if (!ok) e.preventDefault();
      if (ok) return this._status(g === "aabn" ? "Kopieret. Sæt teksten ind i ChatGPT." : "Kopieret.");
      if (!this.root.querySelector(".mangler")) {
        this.root.querySelector("details").open = true;
        this._status("Telefonen eller iPad'en ville ikke kopiere. Hold fingeren på teksten, og vælg Kopiér.");
      }
      return;
    }
    if (g === "ny" || g === "ret") { this.ret = v || null; this.vis = "ret"; return forfra(); }
    if (g === "job" || g === "qr") { this.vis = g; return forfra(); }
    if (g === "fortryd") { this.vis = ""; return forfra(); }
    if (g === "slet") {
      if (!b.dataset.sikker) { b.dataset.sikker = 1; b.textContent = "Slet nu?"; return; }
      return this._efter(this._gem({ ...this.mig, egne: this.mig.egne.filter((x) => x.id !== this.ret) }), () => { this.valgt = null; });
    }
  }
  _gemForm(f) {
    const d = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()]));
    if (this.vis === "job") return this._efter(this._gem({ ...this.mig, job: d.job.replace(/\.+$/, "") }));
    if (!d.navn || !d.tekst) return void (f.querySelector(".fejl").textContent = "Udfyld både navn og prompt.");
    const id = this.ret || Date.now().toString(36), ny = { id, ...d }, findes = this.mig.egne.some((x) => x.id === id);
    this._efter(this._gem({ ...this.mig, egne: findes ? this.mig.egne.map((x) => (x.id === id ? ny : x)) : [...this.mig.egne, ny] }), () => { this.valgt = `egen-${id}`; this.v = {}; });
  }
  async _efter(gem, så) {
    const fejl = await gem;
    if (fejl) return void (this.root.querySelector(".midt .fejl").textContent = fejl);
    så?.();
    this.vis = "";
    this._tegn();
  }
}
globalThis.FSSkriv = FSSkriv;
