/*
 * Familieskærm – Opskrifter: jeres egne retter, mængder til antal personer og varer direkte på indkøbslisten.
 * Listen gemmes i Home Assistant. Billeder gemmes for sig (én nøgle pr. ret), så selve listen er lille.
 */
const { Side, esc, ico } = await import(new URL(`./side.js?t=${Date.now()}`, import.meta.url).href);
const KOEKKEN = new URL("./nyt/alrum.webp", import.meta.url).href;
const KEY = "familie_opskrifter", FOTO = "familie_opskriftfoto_";
const CSS = `
  .ops .top { position:absolute; left:0; top:0; width:846px; height:440px; border-radius:16px; overflow:hidden; background:linear-gradient(120deg,#4a3422,#1a1410); border:1px solid var(--line); }
  .ops .top .f { position:absolute; inset:0; background:center/cover; } .ops .top .f::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg,rgba(12,9,7,.92) 0,rgba(12,9,7,.62) 45%,rgba(12,9,7,.1)); }
  .ops .top .ind { position:absolute; left:26px; right:26px; top:74px; bottom:22px; display:flex; flex-direction:column; }
  .ops h1 { margin:4px 0 6px; font-size:38px; line-height:1.12; letter-spacing:-1px; font-weight:700; max-width:620px; }
  .ops .st { color:var(--accent); height:44px; width:36px; }
  .ops .vare { display:flex !important; width:100%; justify-content:flex-start !important; gap:12px !important; min-height:46px; border-top:1px solid var(--line); text-align:left; font-size:15px; } .ops .vare:first-child { border:0; }
  .ops .vare i { width:24px; height:24px; border-radius:7px; border:2px solid var(--accent); flex:none; display:flex; align-items:center; justify-content:center; } .ops .vare.on i { background:var(--accent); color:#1c140b; }
  .ops .ret { position:relative; flex:0 0 196px; height:150px; border-radius:14px; overflow:hidden; background:linear-gradient(140deg,#5a4029,#1f1712) center/cover; border:1px solid var(--line); display:block !important; text-align:left; }
  .ops .ret.on { border:2px solid var(--accent); } .ops .ret::after { content:""; position:absolute; inset:35% 0 0; background:linear-gradient(transparent,rgba(10,8,6,.92) 75%); }
  .ops .ret > span { position:absolute; z-index:1; } .ops .ret .g { left:50%; top:26px; transform:translateX(-50%); color:rgba(240,189,120,.55); }
  .ops form { position:absolute; inset:0; padding:18px 22px; display:grid; grid-template-columns:1fr 1fr; gap:10px 18px; align-content:start; } .ops form label { font-size:13px; color:var(--muted); display:block; } .ops form label > * { margin-top:4px; }
`;
// Mængde først på linjen: "500 g hakket oksekød", "1/2 agurk", "1-2 løg"
const tal = (s) => (s.includes("/") ? s.split("/").reduce((a, b) => a / b) : parseFloat(s.replace(",", ".")));
const pyn = (x) => (x >= 20 ? Math.round(x) : Math.round(x * 4) / 4).toLocaleString("da-DK", { maximumFractionDigits: 2 });
const gang = (l, f) => l.replace(/^(\d+\/\d+|\d+(?:,\d+)?)(\s*[-–]\s*)?(\d+(?:,\d+)?)?/, (m, a, s, b) => (s && !b ? m : pyn(tal(a) * f) + (b ? "–" + pyn(tal(b) * f) : "")));
const varen = (l) => { const x = l.replace(/^(\d+\/\d+|\d+(?:,\d+)?)(\s*[-–]\s*\d+(?:,\d+)?)?\s*/, "").replace(/^(kg|g|dl|cl|ml|l|spsk|tsk|stk|fed|dåser?|pakker?|poser?|skiver|bundt|knivspids|håndfuld)\.?\s+/i, "").replace(/\s*[,(].*$/, "").trim(); return x ? x[0].toUpperCase() + x.slice(1) : l; };
const START = [
  ["Spaghetti med kødsovs", 45, "500 g hakket oksekød|1 løg|2 fed hvidløg|2 gulerødder|2 dåser hakkede tomater|2 spsk tomatpuré|400 g spaghetti|Parmesan|Salt og peber", "Hak løg og hvidløg, og riv gulerødderne.|Brun kødet i en gryde. Kom grønt og tomatpuré i, og steg det med et par minutter.|Tilsæt tomaterne, og lad sovsen simre i 25 minutter. Smag til.|Kog spaghettien, og servér med revet parmesan."],
  ["Frikadeller med kartofler", 50, "500 g hakket svinekød|1 løg|1 æg|1 dl mælk|4 spsk hvedemel|1 kg kartofler|50 g smør|Salt og peber", "Rør kødet sejt med salt. Tilsæt revet løg, æg, mel, mælk og peber.|Lad farsen hvile på køl i 20 minutter. Sæt kartoflerne over.|Form frikadellerne, og steg dem i smør ved middel varme, cirka 6 minutter på hver side.|Servér med kartofler og det grønt, I har."],
  ["Kylling i karry", 35, "500 g kyllingebryst|1 løg|1 æble|1 spsk karry|2 dl madlavningsfløde|2 dl kyllingebouillon|3 dl ris|Salt og peber", "Kog risene.|Skær kyllingen i tern, og brun den. Tag den op.|Svits løg, æble og karry. Tilsæt fløde og bouillon, og lad det koge ind i 5 minutter.|Kom kyllingen i, og lad den simre, til den er gennemstegt, cirka 8 minutter."],
  ["Brændende kærlighed", 40, "1 kg kartofler|300 g bacon|3 løg|2 dl mælk|50 g smør|1 glas syltede rødbeder|Purløg|Salt og peber", "Kog kartoflerne møre i usaltet vand.|Steg bacon i tern sprødt. Steg løgene gyldne i lidt af fedtet.|Mos kartoflerne med varm mælk og smør. Smag til.|Top mosen med bacon og løg, og servér med rødbeder og purløg."],
  ["Tomatsuppe", 30, "2 dåser hakkede tomater|1 løg|2 fed hvidløg|5 dl grøntsagsbouillon|1 dl madlavningsfløde|Frisk basilikum|1 flûte|Salt og peber", "Svits løg og hvidløg i olie.|Tilsæt tomater og bouillon, og lad suppen koge i 15 minutter.|Blend den glat, rør fløden i, og smag til.|Servér med basilikum og lunt brød."],
  ["Pandekager", 40, "4 æg|250 g hvedemel|5 dl mælk|1 tsk sukker|1 knivspids salt|50 g smør|Is|Syltetøj", "Pisk æg, mel, sukker og salt med lidt af mælken til en klumpfri dej.|Pisk resten af mælken i, og lad dejen hvile i 15 minutter.|Bag tynde pandekager i lidt smør.|Servér med is og syltetøj."],
].map(([navn, min, v, t], i) => ({ id: "s" + i, navn, min, pers: 4, varer: v.split("|"), trin: t.split("|"), stj: 0, fav: false, noter: "" }));

class FSOpskrifter extends Side {
  constructor(h, T) {
    super(h, T, CSS); this.el.classList.add("ops");
    Object.assign(this, { l: null, fotos: {}, fane: "varer", kun: "", q: "", af: new Set(), pers: 4 });
    this.el.innerHTML = `<div class="top"><div class="f"></div><div class="felt" style="position:absolute;left:26px;top:18px;width:430px">${ico("soeg")}<input data-k="q" type="search" placeholder="Søg i ret eller ingrediens" autocomplete="off"></div>
        <button class="kn" style="position:absolute;right:20px;top:18px" data-g="ny">${ico("plus")}Ny opskrift</button><div class="ind" data-k="hoved"></div></div>
      <div class="kort" style="left:858px;top:0;right:0;height:440px;padding:16px" data-k="info"></div>
      <div style="position:absolute;left:4px;right:0;top:450px;height:44px;display:flex;align-items:center;gap:8px" data-k="titel"></div>
      <div class="rul" data-k="liste" style="left:0;right:0;top:498px;height:152px;display:flex;gap:12px;overflow-x:auto"></div><div data-k="form"></div>`;
    this.el.querySelector('[data-k="q"]').addEventListener("input", (e) => { this.q = e.target.value.trim().toLowerCase(); this.liste(); });
    this.el.addEventListener("submit", (e) => { e.preventDefault(); this.gemForm(e.target); });
    this.el.addEventListener("change", (e) => { if (e.target.type === "file" && e.target.files[0]) this.foto(e.target.files[0]); });
  }
  get r() { return (this.l || []).find((x) => x.id === this.valgt); }
  async aaben() {
    let ok = true;
    try { this.l = (await this.hent(KEY))?.opskrifter || START; } catch (e) { ok = false; this.l = null; }
    if (ok && !this.r) this.vaelg(this.l[new Date().getDate() % this.l.length]?.id); else this.tegn();
    for (const r of (this.l || []).filter((x) => x.foto && this.fotos[x.id] !== x.foto && !this.fotos["v" + x.id])) {
      try { const d = await this.hent(FOTO + r.id); if (/^data:image\//.test(d || "")) { this.fotos["v" + r.id] = d; this.tegn(); } } catch (e) {}
    }
  }
  bill(r) { const f = this.fotos["v" + r?.id]; return f ? `style="background-image:url('${f}')"` : ""; }
  vaelg(id) { this.valgt = id; this.af = new Set(); this.pers = this.r?.pers || 4; this.spørg = false; this.tegn(); }
  async skriv() { this.tegn(); if (this.l) return this.gem(KEY, { opskrifter: this.l }); }
  tegn() { this.hoved(); this.info(); this.liste(); }
  hoved() {
    const r = this.r, f = this.el.querySelector(".top .f");
    f.style.backgroundImage = r && this.fotos["v" + r.id] ? `url("${this.fotos["v" + r.id]}")` : `url("${globalThis.FSNyt?.billede("alrum") || KOEKKEN}")`;
    this.html('[data-k="hoved"]', !r ? `<div class="tom" style="flex:1">${ico("gryde", 54)}<b>${this.l ? "Ingen opskrifter endnu" : "Opskrifterne kunne ikke hentes"}</b>${this.l ? "Tryk på Ny opskrift for at skrive den første" : "Home Assistant svarer ikke lige nu"}</div>`
      : `<div style="margin-top:auto"><span style="color:var(--accent);font-weight:600;font-size:14px">${r.fav ? "Favorit" : "Forslag til i dag"}</span><h1>${esc(r.navn)}</h1>
        <div style="display:flex;align-items:center;margin-left:-6px">${[1, 2, 3, 4, 5].map((i) => `<button class="st" data-g="stj" data-v="${i}" aria-label="${i} stjerner">${ico("stjerne", 24, i <= r.stj)}</button>`).join("")}<span class="muted" style="margin-left:8px">${r.stj ? `${r.stj} af 5` : "Giv stjerner"}</span></div>
        <div style="display:flex;gap:26px;margin:8px 0 18px"><span style="display:flex;gap:8px;align-items:center">${ico("ur")}${r.min ? `${r.min} min` : "Tid ikke angivet"}</span><span style="display:flex;gap:8px;align-items:center">${ico("liste")}${r.varer.length} ingredienser</span></div>
        <div style="display:flex;gap:8px"><button class="kn ${r.fav ? "on" : ""}" data-g="fav">${ico("hjerte", 20, r.fav)}${r.fav ? "Favorit" : "Gør til favorit"}</button><button class="kn" data-g="ret">${ico("pen")}Ret</button><label class="kn" style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;box-sizing:border-box">${ico("foto")}${this.fotos["v" + r.id] ? "Skift billede" : "Tilføj billede"}<input type="file" accept="image/*" style="display:none"></label></div></div>`);
  }
  info() {
    const r = this.r;
    if (!r) return this.html('[data-k="info"]', "");
    const f = this.pers / (r.pers || 4), F = [["varer", "Ingredienser"], ["trin", "Sådan gør du"], ["noter", "Noter"]];
    const krop = this.fane === "varer" ? r.varer.map((v, i) => `<button class="vare ${this.af.has(i) ? "on" : ""}" role="checkbox" aria-checked="${this.af.has(i)}" data-g="vare" data-v="${i}"><i>${this.af.has(i) ? ico("hak", 16) : ""}</i>${esc(gang(v, f))}</button>`).join("")
      : this.fane === "trin" ? r.trin.map((t, i) => `<div style="display:flex;gap:12px;padding:10px 0;line-height:1.5"><b style="color:var(--accent);width:18px;flex:none">${i + 1}</b><span>${esc(t)}</span></div>`).join("") || `<p class="muted">Ingen fremgangsmåde endnu. Tryk på Ret for at skrive den.</p>`
      : `<p style="line-height:1.5;white-space:pre-wrap" class="${r.noter ? "" : "muted"}">${esc(r.noter || "Ingen noter endnu. Tryk på Ret for at skrive en.")}</p>`;
    this.html('[data-k="info"]', `<div class="lseg">${F.map(([k, n]) => `<button class="${k === this.fane ? "on" : ""}" style="height:40px" data-g="fane" data-v="${k}">${n}</button>`).join("")}</div>
      ${this.fane === "varer" ? `<div style="display:flex;align-items:center;gap:10px;margin:10px 4px 0;height:44px"><span style="color:var(--accent);display:flex">${ico("folk")}</span><b style="font-weight:600;margin-right:auto">${this.pers} personer</b><button class="rund" data-g="pers" data-v="-1" aria-label="Færre">${ico("minus", 18)}</button><button class="rund" data-g="pers" data-v="1" aria-label="Flere">${ico("plus", 18)}</button></div>` : ""}
      <div class="rul" style="left:18px;right:18px;top:${this.fane === "varer" ? 124 : 74}px;bottom:${this.fane === "varer" ? 72 : 12}px">${krop}</div>
      ${this.fane === "varer" ? `<button class="kn hoved" style="position:absolute;left:16px;right:16px;bottom:14px;height:48px" data-g="koeb">${ico("kurv")}${this.af.size ? `Læg ${this.af.size} på indkøbslisten` : "Læg alt på indkøbslisten"}</button>` : ""}`);
  }
  liste() {
    const L = this.l || [], vis = L.filter((r) => (!this.kun || r.fav) && (!this.q || (r.navn + " " + r.varer.join(" ")).toLowerCase().includes(this.q)));
    this.html('[data-k="titel"]', `<h2 style="margin-right:auto">Vores opskrifter <span class="muted" style="font-size:15px;font-weight:500">${vis.length}</span></h2><button class="kn ${this.kun ? "" : "on"}" data-g="kun" data-v="">Alle</button><button class="kn ${this.kun ? "on" : ""}" data-g="kun" data-v="1">${ico("hjerte", 18)}Favoritter</button>`);
    this.html('[data-k="liste"]', vis.map((r) => `<button class="ret ${r.id === this.valgt ? "on" : ""}" data-g="vaelg" data-v="${esc(r.id)}" ${this.bill(r)}>${this.fotos["v" + r.id] ? "" : `<span class="g">${ico("gryde", 44)}</span>`}${r.stj || r.fav ? `<span class="chip" style="right:8px;top:8px">${r.fav ? "♥ " : ""}${r.stj ? `★ ${r.stj}` : ""}</span>` : ""}<span style="left:12px;right:10px;bottom:9px"><b style="display:block;font-size:15px;line-height:1.2">${esc(r.navn)}</b><small class="muted">${r.min ? `${r.min} min` : ""}</small></span></button>`).join("") || `<div class="muted" style="padding:20px 8px">${this.kun && !this.q ? "Ingen favoritter endnu. Tryk på hjertet på en ret." : "Ingen opskrifter passer til søgningen."}</div>`);
  }
  form(r) {
    this.ny = !r;
    r ||= { navn: "", min: "", pers: 4, varer: [], trin: [], noter: "" };
    this.html('[data-k="form"]', `<div class="kort" style="inset:0;z-index:4;background:#1b1511"><form><h2 style="grid-column:1/3">${this.ny ? "Ny opskrift" : "Ret opskrift"}</h2>
      <label>Navn<input name="navn" required maxlength="80" value="${esc(r.navn)}"></label><div style="display:grid;grid-template-columns:1fr 1fr;gap:18px"><label>Minutter<input name="min" type="number" inputmode="numeric" min="0" max="999" value="${esc(r.min)}"></label><label>Antal personer<input name="pers" type="number" inputmode="numeric" min="1" max="30" required value="${esc(r.pers)}"></label></div>
      <label>Ingredienser, én pr. linje (fx 500 g hakket oksekød)<textarea name="varer" style="height:300px" required>${esc(r.varer.join("\n"))}</textarea></label><label>Sådan gør du, ét trin pr. linje<textarea name="trin" style="height:300px">${esc(r.trin.join("\n"))}</textarea></label>
      <label style="grid-column:1/3">Noter<input name="noter" maxlength="500" value="${esc(r.noter)}"></label>
      <div style="grid-column:1/3;display:flex;gap:10px;margin-top:6px">${this.ny ? "" : `<button type="button" class="kn" data-g="slet">${ico("slet", 18)}Slet</button>`}<button type="button" class="kn" style="margin-left:auto" data-g="luk">Annullér</button><button class="kn hoved">Gem opskrift</button></div></form></div>`);
  }
  async gemForm(f) {
    if (!this.l) return this.host._toast("Home Assistant svarer ikke. Prøv igen om lidt."); // gem aldrig oven i en liste, der ikke er læst
    const d = new FormData(f), lin = (k) => String(d.get(k)).split("\n").map((x) => x.trim()).filter(Boolean);
    const x = { navn: d.get("navn").trim(), min: +d.get("min") || 0, pers: +d.get("pers") || 4, varer: lin("varer"), trin: lin("trin"), noter: d.get("noter").trim() };
    const før = this.l, r = this.r, id = this.ny ? "o" + Date.now().toString(36) : r.id;
    this.l = this.ny ? [{ id, stj: 0, fav: false, ...x }, ...før] : før.map((o) => (o === r ? { ...r, ...x } : o));
    if (!(await this.gem(KEY, { opskrifter: this.l }))) { this.l = før; return; } // formularen bliver stående
    this.luk(); this.vaelg(id);
  }
  luk() { this.html('[data-k="form"]', ""); }
  // Billedet gøres lille (højst 1000 px), før det gemmes
  async foto(fil) {
    const r = this.r;
    if (!r || !this.l) return;
    try {
      const u = URL.createObjectURL(fil), i = new Image();
      await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; });
      const k = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
      c.width = i.naturalWidth * k; c.height = i.naturalHeight * k;
      c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      const d = c.toDataURL("image/jpeg", 0.72);
      if (!(await this.gem(FOTO + r.id, d))) return;
      this.fotos["v" + r.id] = d; r.foto = Date.now();
      this.skriv();
    } catch (e) { this.host._toast("Billedet kunne ikke læses. Prøv et andet."); }
  }
  async tryk(g, v, b) {
    const r = this.r;
    if (g === "vaelg") this.vaelg(v);
    else if (g === "fane") { this.fane = v; this.info(); }
    else if (g === "kun") { this.kun = v; this.liste(); }
    else if (g === "ny") this.form();
    else if (g === "luk") this.luk();
    else if (!r) return;
    else if (g === "ret") this.form(r);
    else if (g === "pers") { this.pers = Math.max(1, Math.min(30, this.pers + +v)); this.info(); }
    else if (g === "vare") { const i = +v; this.af.has(i) ? this.af.delete(i) : this.af.add(i); this.info(); }
    else if (g === "stj") { r.stj = r.stj === +v ? 0 : +v; this.skriv(); }
    else if (g === "fav") { r.fav = !r.fav; this.skriv(); }
    else if (g === "slet") {
      if (!b.dataset.ask) { b.dataset.ask = 1; b.lastChild.textContent = "Tryk igen for at slette"; return; }
      const l = this.l.filter((x) => x !== r);
      if (!(await this.gem(KEY, { opskrifter: l }))) return;
      this.l = l; this.luk();
      if (r.foto) this.gem(FOTO + r.id, null);
      this.vaelg(this.l[0]?.id);
    } else if (g === "koeb") {
      const valg = (this.af.size ? [...this.af].map((i) => r.varer[i]) : r.varer).flatMap((x) => (/^salt og peber$/i.test(x) ? [] : [varen(x)]));
      b.disabled = true;
      // Står varen der allerede, røres den ikke. Ellers ville antallet stige, hver gang en ret lægges på
      const har = new Set(this.host.data.todo.filter((t) => t.status === "needs_action").map((t) => t.summary.toLowerCase())), nye = [...new Set(valg)].filter((x) => !har.has(x.toLowerCase()));
      for (const x of nye) await this.host._todoAdd(x);
      this.af = new Set(); this.info();
      this.host._toast(nye.length ? `${nye.length} ${nye.length === 1 ? "vare" : "varer"} er lagt på indkøbslisten` : "Det hele står allerede på listen");
    }
  }
}
globalThis.FSOpskrifter = FSOpskrifter;
