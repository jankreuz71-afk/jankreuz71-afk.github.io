/*
 * Familieskærm – Serier: hvad ser vi, hvor langt er vi, og hvornår kommer næste afsnit?
 * Søgning, plakater og afsnit kommer fra TVmaze (gratis, uden konto, CC BY-SA). Listen gemmes i Home Assistant.
 * TVmaze kender kanalen, serien er lavet til, men ikke hvilken dansk tjeneste der viser den. Den vælger man selv.
 */
const { Side, esc, ico } = await import(new URL(`./side.js?t=${Date.now()}`, import.meta.url).href);
const API = "https://api.tvmaze.com", KEY = "familie_serier";
const CSS = `
  .ser .net { display:grid; grid-template-columns:repeat(5,1fr); gap:12px; align-content:start; }
  .ser .pl { position:relative; display:block !important; aspect-ratio:210/295; border-radius:14px; overflow:hidden; background:#2a221b center/cover; text-align:left; border:1px solid var(--line); }
  .ser .pl.on { border:2px solid var(--accent); }
  .ser .pl::after { content:""; position:absolute; inset:40% 0 0; background:linear-gradient(transparent,rgba(10,8,6,.94) 72%); }
  .ser .pl .ov { position:absolute; left:8px; right:8px; top:8px; display:flex; justify-content:space-between; }
  .ser .pl .ned { position:absolute; left:12px; right:12px; bottom:10px; z-index:1; } .ser .pl b { display:block; font-size:16px; line-height:1.2; } .ser .pl small { font-size:12.5px; color:#dcd2c6; }
  .ser .saes { display:flex; flex-wrap:wrap; gap:8px; } .ser .saes button { width:46px; height:44px; border-radius:12px; border:1px solid var(--line); font-weight:600; } .ser .saes button.on { background:#8b9f96; color:#101412; }
  .ser .kom { display:flex; gap:12px; align-items:center; min-width:250px; height:72px; border-radius:14px; background:rgba(20,17,14,.6); border:1px solid var(--line); padding:0 14px 0 0; overflow:hidden; text-align:left; justify-content:flex-start !important; } .ser .kom i { width:52px; height:72px; background:#2a221b center/cover; flex:none; }
`;
const GR = [["igang", "I gang", "tv"], ["ajour", "Ajour", "hak"], ["liste", "Vil se", "bogm"], ["slut", "Set færdig", "stjerne"], ["droppet", "Droppet", "luk"]];
const TJ = ["Netflix", "Prime Video", "TV 2 Play", "DR TV", "Viaplay", "Disney+", "HBO Max", "Apple TV", "SkyShowtime"];
const MD = ["jan.", "feb.", "mar.", "apr.", "maj", "jun.", "jul.", "aug.", "sep.", "okt.", "nov.", "dec."];
const dato = (d) => { const x = new Date(d); return `${x.getDate()}. ${MD[x.getMonth()]}`; };
const billede = (s) => (/^https:\/\/static\.tvmaze\.com\//.test(s.img || "") ? `style="background-image:url('${esc(s.img)}')"` : "");

class FSSerier extends Side {
  constructor(h, T) {
    super(h, T, CSS); this.el.classList.add("ser");
    Object.assign(this, { l: null, gr: "igang", valgt: null, q: "", fund: null });
    this.el.innerHTML = `<div class="kort" style="left:0;top:0;width:214px;height:552px;padding:12px" data-k="menu"></div>
      <div class="felt" style="position:absolute;left:226px;top:0;width:708px">${ico("soeg")}<input data-k="q" type="search" enterkeyhint="search" placeholder="Søg efter en serie, og tilføj den" autocomplete="off"></div>
      <div class="rul" data-k="net" style="left:226px;top:56px;width:708px;height:496px;border-radius:14px"></div>
      <div class="kort" data-k="info" style="left:946px;top:0;right:0;height:552px;padding:18px"></div>
      <div data-k="kom" class="rul" style="left:0;right:0;bottom:0;height:80px;display:flex;gap:10px;overflow-x:auto;align-items:flex-end"></div>`;
    this.el.querySelector('[data-k="q"]').addEventListener("input", (e) => { this.q = e.target.value.trim(); clearTimeout(this.st); this.st = setTimeout(() => this.soeg(), 450); });
    this.el.addEventListener("change", (e) => { if (e.target.dataset.k === "tj") { const s = this.s(this.valgt); if (s) { s.tj = e.target.value; this.skriv(); } } });
  }
  s(id) { return (this.l || []).find((x) => x.id === +id); }
  async aaben() {
    try { this.l = (await this.hent(KEY))?.serier || []; } catch (e) { this.l = null; }
    if (this.l?.length && !this.l.some((s) => s.gr === this.gr)) this.gr = this.l[0].gr;
    this.tegn();
    this.opdater();
  }
  async api(p) { const r = await fetch(API + p); if (!r.ok) throw new Error(r.status); return r.json(); }
  // Næste afsnit og nye sæsoner hentes højst to gange i døgnet pr. serie
  async opdater() {
    let nyt = false;
    for (const s of (this.l || []).filter((x) => x.gr !== "droppet" && Date.now() - (x.t || 0) > 432e5)) {
      try { Object.assign(s, this.fra(await this.api(`/shows/${s.id}?embed[]=seasons&embed[]=nextepisode`))); nyt = true; } catch (e) { break; }
      if (s.gr === "ajour" && s.set < s.ude) s.gr = "igang";
    }
    if (nyt) this.skriv();
  }
  fra(d) {
    const nu = new Date().toISOString().slice(0, 10), sae = (d._embedded?.seasons || []).filter((x) => x.premiereDate && x.premiereDate <= nu), n = d._embedded?.nextepisode;
    return { id: d.id, navn: d.name, img: d.image?.medium || "", stj: d.rating?.average || null, genre: (d.genres || []).slice(0, 3), kanal: d.webChannel?.name || d.network?.name || "", aar: (d.premiered || "").slice(0, 4), slut: d.status === "Ended", om: String(d.summary || "").replace(/<[^>]*>/g, "").replace(/^(.{420}\S*)\s[^]*$/, "$1 …"), ude: d._embedded ? sae.length : undefined, naeste: n ? { d: n.airstamp || n.airdate, s: n.season, e: n.number, navn: n.name } : null, t: Date.now() };
  }
  async soeg() {
    const q = this.q;
    if (q.length < 2) { this.fund = null; return this.tegn(); }
    try { const r = await this.api(`/search/shows?q=${encodeURIComponent(q)}`); if (q === this.q) this.fund = r.map((x) => this.fra(x.show)); }
    catch (e) { if (q === this.q) this.fund = "fejl"; }
    if (q === this.q) this.tegn();
  }
  async skriv() { this.tegn(); if (this.l) await this.gem(KEY, { serier: this.l }); }
  tegn() {
    const T = this.T, L = this.l || [], q = Array.isArray(this.fund) ? this.fund : null;
    const vis = q || L.filter((s) => s.gr === this.gr).sort((a, b) => a.navn.localeCompare(b.navn, "da"));
    this.html('[data-k="menu"]', `<h3 style="padding:6px 8px 10px">Serier</h3>${GR.map(([k, n, i]) => `<button class="side ${!q && k === this.gr ? "on" : ""}" data-g="gr" data-v="${k}">${ico(i)}${n}<em>${L.filter((s) => s.gr === k).length}</em></button>`).join("")}<div class="muted" style="position:absolute;left:20px;bottom:16px;font-size:12px">Data fra TVmaze.com</div>`);
    const st = (s) => { const m = this.s(s.id); return !m ? s.aar || "" : m.gr === "liste" ? "På listen" : `${m.set} af ${m.ude ?? "?"} sæsoner`; };
    this.html('[data-k="net"]', this.fund === "fejl" ? `<div class="tom" style="height:460px"><b>TVmaze svarer ikke</b>Prøv igen om lidt. Din liste er stadig gemt.</div>`
      : vis.length ? `<div class="net">${vis.map((s) => `<button class="pl ${s.id === this.valgt ? "on" : ""}" data-g="vaelg" data-v="${s.id}" ${billede(s)}><span class="ov"><span class="chip">${esc(this.s(s.id) ? GR.find((g) => g[0] === this.s(s.id).gr)[1] : "Ny")}</span>${s.stj ? `<span class="chip">★ ${T.nf(s.stj, 1)}</span>` : ""}</span><span class="ned"><b>${esc(s.navn)}</b><small>${esc(st(s))}</small></span></button>`).join("")}</div>`
      : `<div class="tom" style="height:460px">${ico("tv", 54)}<b>${q ? "Ingen serier fundet" : this.l === null ? "Listen kunne ikke hentes" : "Her er ingen serier endnu"}</b>${q ? "Prøv den engelske titel" : this.l === null ? "Home Assistant svarer ikke lige nu" : "Søg øverst, og tilføj den, I ser"}</div>`);
    if (!vis.some((x) => x.id === this.valgt)) this.valgt = vis[0]?.id ?? null;
    this.el.querySelectorAll(".pl").forEach((p) => p.classList.toggle("on", +p.dataset.v === this.valgt));
    this.info(vis);
    const kom = L.filter((s) => s.naeste && s.gr !== "droppet" && new Date(s.naeste.d) > Date.now() - 864e5).sort((a, b) => new Date(a.naeste.d) - new Date(b.naeste.d));
    this.html('[data-k="kom"]', kom.length ? kom.map((s) => `<button class="kom" data-g="vaelg" data-v="${s.id}"><i ${billede(s)}></i><span style="min-width:0"><span style="font-size:13px;font-weight:600;color:var(--accent)">${dato(s.naeste.d)}</span><br><b style="font-size:14.5px">${esc(s.navn)}</b><br><small class="muted">Sæson ${s.naeste.s}${s.naeste.e ? `, afsnit ${s.naeste.e}` : ""}</small></span></button>`).join("") : `<div class="muted" style="height:72px;display:flex;align-items:center;gap:10px;padding-left:8px">${ico("kal")}Kommende afsnit af jeres serier vises her</div>`);
  }
  info(vis) {
    const m = this.s(this.valgt), s = m || vis.find((x) => x.id === this.valgt);
    if (!s) return this.html('[data-k="info"]', `<div class="tom" style="height:100%">${ico("tv", 44)}Tryk på en serie for at se, hvor langt I er</div>`);
    const n = m ? Math.max(m.ude || 0, m.set || 0) : 0;
    this.html('[data-k="info"]', `<div class="rul" style="left:18px;right:18px;top:18px;bottom:${m ? 18 : 78}px"><h2>${esc(s.navn)}</h2><div class="muted" style="font-size:13px;margin:4px 0 12px">${esc([s.aar, s.kanal, s.slut ? "Afsluttet" : ""].filter(Boolean).join(" · "))}</div>
      ${m ? `<h3 style="font-size:14px;margin-bottom:8px">Sæsoner, I har set</h3><div class="saes">${Array.from({ length: Math.min(n, 30) }, (_, i) => `<button class="${i < m.set ? "on" : ""}" data-g="saeson" data-v="${i + 1}">${i + 1}</button>`).join("") || `<span class="muted">Ingen sæsoner endnu</span>`}</div>
        <h3 style="font-size:14px;margin:16px 0 8px">Status</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${GR.map(([k, l]) => `<button class="kn ${m.gr === k ? "on" : ""}" style="padding:0 12px;font-size:13px" data-g="status" data-v="${k}">${l}</button>`).join("")}</div>
        <h3 style="font-size:14px;margin:16px 0 8px">Hvor ser I den?</h3><select data-k="tj"><option value="">Vælg tjeneste</option>${TJ.map((t) => `<option ${m.tj === t ? "selected" : ""}>${t}</option>`).join("")}</select>` : ""}
      <p class="muted" style="font-size:13.5px;line-height:1.5">${esc(s.om)}</p>${m ? `<button class="kn" data-g="fjern">${ico("slet", 18)}${this.spørg === m.id ? "Tryk igen for at fjerne" : "Fjern fra listen"}</button>` : ""}</div>
      ${m ? "" : `<div style="position:absolute;left:18px;right:18px;bottom:18px;display:flex;gap:8px"><button class="kn hoved" style="flex:1" data-g="tilfoej" data-v="igang">${ico("plus")}Vi ser den</button><button class="kn" data-g="tilfoej" data-v="liste">Vil se</button></div>`}`);
  }
  async tryk(g, v, b) {
    const s = this.s(this.valgt);
    if (g === "gr") { this.gr = v; this.fund = null; this.q = ""; this.el.querySelector('[data-k="q"]').value = ""; this.tegn(); }
    else if (g === "vaelg") { this.valgt = +v; this.spørg = 0; this.tegn(); }
    else if (g === "tilfoej") {
      if (!this.l) return this.host._toast("Home Assistant svarer ikke. Prøv igen om lidt."); // gem aldrig oven i en liste, der ikke er læst
      const x = this.fund?.find?.((y) => y.id === this.valgt);
      if (!x || this.s(x.id)) return;
      b.disabled = true;
      let d = x;
      try { d = this.fra(await this.api(`/shows/${x.id}?embed[]=seasons&embed[]=nextepisode`)); } catch (e) { d.t = 0; } // hentes igen senere
      this.l.push({ ...d, gr: v, set: 0, tj: TJ.includes(d.kanal) ? d.kanal : "" });
      this.gr = v;
      this.skriv();
    } else if (!s) return;
    else if (g === "saeson") {
      s.set = s.set === +v ? +v - 1 : +v;
      if (["igang", "ajour", "liste", "slut"].includes(s.gr)) s.gr = s.ude && s.set >= s.ude ? (s.slut ? "slut" : "ajour") : "igang";
      this.gr = this.fund ? this.gr : s.gr;
      this.skriv();
    } else if (g === "status") { s.gr = v; if (!this.fund) this.gr = v; this.skriv(); }
    else if (g === "fjern") {
      if (this.spørg !== s.id) { this.spørg = s.id; return this.tegn(); }
      this.l = this.l.filter((x) => x !== s); this.valgt = null; this.skriv();
    }
  }
}
globalThis.FSSerier = FSSerier;
