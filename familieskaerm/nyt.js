/*
 * Familieskærm – det nye design (mørkt, varmt, med billeder af huset bagved)
 * Alle sider, knapper og data er de samme som før. Denne fil giver dem kun et nyt udseende og en ny forside:
 *  - tone():  oversætter de grøngrå farver til varme brune og rav. Farver med en betydning røres ikke
 *  - CSS:     topbjælken, faner nederst og boksene
 *  - home():  den nye forside
 * Skift mellem nyt og klassisk design med paletten i topbjælken. Valget gemmes på den enkelte skærm (fs_design).
 */
(() => {
  const BASE = new URL("./nyt/", import.meta.url).href;
  const KEY = "fs_design";

  // --------------------------------------------------------------------------- farver
  // Betyder noget (grøn = tændt/høj, rød = fra, blå = kulde/data) og beholdes
  const KEEP = new Set(["8b9f96", "8db596", "5b8f73", "9fd3a8", "101412", "b9d0c6", "d3e3dc"]);
  const seen = new Map();
  const warm = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 4 || mx !== g || b < r) return null; // kun grøn til teal
    const hue = 120 + ((b - r) / d) * 60;
    if (hue < 140 || hue > 190) return null;
    const l = mx / 255, s = d / mx;
    // Lyse toner bliver rav, mørke flader bliver mørkebrune
    const k = l > 0.38 ? Math.min(0.55, s * 1.6 + 0.12) : Math.min(0.34, s * 0.9 + 0.06);
    const v = l > 0.38 ? Math.min(1, l * 1.22) : l * 0.9;
    return [v, v * (1 - k * 0.42), v * (1 - k)].map((x) => Math.round(x * 255));
  };
  // rgb(…) uden gennemsigtighed er beregnede farver (elpris, temperatur) og beholdes
  const RE = /#([0-9a-f]{6})\b|rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi;
  const tone = (text) => String(text).replace(RE, (m, hex, r, g, b) => {
    const k = m.toLowerCase();
    if (seen.has(k)) return seen.get(k);
    let out = m;
    if (hex) {
      const w = KEEP.has(hex.toLowerCase()) ? null : warm(...[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));
      if (w) out = "#" + w.map((x) => x.toString(16).padStart(2, "0")).join("");
    } else {
      const w = warm(+r, +g, +b);
      if (w) out = `${m.slice(0, m.indexOf("("))}(${w.join(",")}`;
    }
    seen.set(k, out);
    return out;
  });
  // Sider med egen DOM (musik, fotos, fester …) tegner selv. De følges, og nye dele tones, før de vises
  const paint = (n) => {
    if (n.nodeType !== 1) return;
    if (n.tagName === "STYLE") { const t = tone(n.textContent); if (t !== n.textContent) n.textContent = t; return; }
    for (const a of ["style", "fill", "stroke", "stop-color"]) {
      const v = n.getAttribute(a);
      if (v) { const t = tone(v); if (t !== v) n.setAttribute(a, t); }
    }
    if (n.shadowRoot) follow(n.shadowRoot);
    for (const c of n.children) paint(c);
  };
  const watched = new WeakSet();
  const follow = (root) => {
    if (!root || watched.has(root)) return;
    watched.add(root);
    paint(root);
    for (const c of root.children) paint(c);
    new MutationObserver((l) => { for (const m of l) m.type === "attributes" ? paint1(m.target, m.attributeName) : m.addedNodes.forEach(paint); })
      .observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "fill", "stroke"] });
  };
  // Sidernes egne <style> ligger ved siden af skærmen, og dialogerne ligger i #ov
  const styles = new WeakSet();
  const followAll = (host) => {
    for (const x of host.shadowRoot.children) if (x.tagName === "STYLE" && !styles.has(x)) { styles.add(x); paint(x); }
    follow(host.shadowRoot.getElementById("ov"));
    const main = host.stage.querySelector("main");
    if (!main._fsHtml) for (const c of main.children) follow(c);
  };
  const paint1 = (n, a) => { const v = n.getAttribute(a); if (v) { const t = tone(v); if (t !== v) n.setAttribute(a, t); } };

  // --------------------------------------------------------------------------- udseende
  const CSS = `
  :host { background:#0c0a08; --card:#1c1713; --card2:#2a221b; --line:rgba(255,226,190,.12); --muted:#b9ada0; --muted2:#7d7268;
    --cardbg:linear-gradient(150deg,rgba(52,39,28,.80),rgba(24,19,15,.86) 55%,rgba(17,14,12,.90)); --accent:#f0bd78; --accent2:#c08a4c; --yellow:#f0bd78; --amber:#f0bd78; }
  .bg { position:absolute; inset:0; overflow:hidden; background:#0f0c0a; }
  .bg i { position:absolute; inset:0; background-size:cover; background-position:50% 50%; transition:opacity .6s; }
  .bg::after { content:""; position:absolute; inset:0; background:linear-gradient(rgba(14,10,7,.38),rgba(14,10,7,.46)); }
  .bg.klar::after { background:linear-gradient(90deg,rgba(10,7,5,.80) 0,rgba(10,7,5,.30) 34%,rgba(10,7,5,.22) 56%,rgba(10,7,5,.86) 74%),linear-gradient(rgba(10,7,5,.35),rgba(10,7,5,0) 30%,rgba(10,7,5,0) 60%,rgba(10,7,5,.88) 92%); }
  header { left:0; right:0; top:0; height:58px; padding:0 20px; background:linear-gradient(#12171a,#0f1315); border-bottom:1px solid rgba(255,255,255,.07); }
  .brand { min-width:0; width:190px; gap:12px; }
  .brand .vej { display:flex; align-items:center; gap:10px; }
  .brand .vej b { font-size:20px; line-height:1.1; } .brand .vej small { font-size:12px; }
  nav { gap:3px; }
  nav button { width:49px; height:46px; border-radius:12px; color:#b9b9b7; }
  nav button.on { background:rgba(240,189,120,.13); color:#f5c583; }
  nav button.on::after { bottom:3px; width:20px; height:2.5px; background:#f0bd78; }
  .clock { width:190px; display:flex; align-items:center; justify-content:flex-end; gap:14px; }
  .clock b { font-size:24px; line-height:1.15; } .clock small { display:block; font-size:12px; line-height:1.2; }
  .clock button.pal { width:44px; height:44px; border-radius:12px; color:#8f867c; display:flex; align-items:center; justify-content:center; }
  main { top:68px; bottom:60px; }
  .seasonbg { top:68px; height:652px; }
  main.season .card { height:652px !important; background:rgba(20,15,11,.35); }
  .card { border-color:rgba(255,216,170,.13); box-shadow:0 10px 30px rgba(0,0,0,.28); }
  .dialog { background:linear-gradient(150deg,#33271d,#1b1511 60%,#14100d); border-color:rgba(255,216,170,.2); }
  .btn.primary, .btn.primary svg { color:#1c140b; }
  .bvalg { position:fixed; inset:0; z-index:60; display:flex; align-items:center; justify-content:center; background:rgba(8,5,3,.72); color:#f4ece2; font-size:15px; }
  .bvalg .ark { width:min(1040px,94vw); max-height:94vh; overflow:auto; border-radius:22px; padding:22px 24px; background:#1b1511; border:1px solid rgba(255,216,170,.16); }
  .bvalg .top { display:flex; justify-content:space-between; align-items:center; } .bvalg h2 { margin:0; font-size:24px; font-weight:600; } .bvalg .top button { width:44px; height:44px; font-size:26px; color:#b9ada0; }
  .bvalg p { margin:2px 0 16px; color:#b9ada0; line-height:1.45; }
  .bvalg .rum { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; }
  .bvalg .rum label { display:flex; flex-direction:column; justify-content:flex-end; aspect-ratio:1.65; border-radius:14px; padding:12px 14px; box-sizing:border-box; background-size:cover; background-position:center; border:1px solid rgba(255,216,170,.16); cursor:pointer; }
  .bvalg .rum b { font-size:16px; font-weight:600; } .bvalg .rum small { color:#d8cbbd; font-size:12.5px; } .bvalg .rum button { height:44px; color:#f0bd78; font-size:14px; }
  .bvalg .bund { display:flex; gap:10px; align-items:center; margin-top:16px; } .bvalg .bund span { margin-right:auto; color:#f0bd78; }
  .bvalg .kn { height:44px; padding:0 18px; border-radius:22px; border:1px solid rgba(255,216,170,.2); font-weight:600; font-size:14px; display:flex; align-items:center; cursor:pointer; }
  .undernav { position:absolute; left:0; right:0; top:728px; height:40px; display:flex; justify-content:center; pointer-events:none; z-index:5; }
  .undernav .subs { pointer-events:auto; margin:0; padding:3px; border-radius:20px; background:rgba(22,17,13,.92); border-color:rgba(255,216,170,.16); }
  .undernav .subs button { height:34px; padding:0 20px; border-radius:17px; color:#b9ada0; font-size:14px; }
  .undernav .subs button.on { background:rgba(240,189,120,.18); color:#f8d9ac; }
  .bar > i { background:linear-gradient(90deg,#b97b3c,#f5c583); }
  .primary { background:#f0bd78; border-color:#f0bd78; color:#22170b; } .primary svg { color:#22170b; }
  .btn.on { background:rgba(240,189,120,.2); border-color:#b98a50; color:#fbe3c0; }
  .btn svg { color:#f0bd78; }
  .pcell:hover::after { color:#f0bd78; }
  /* forsiden */
  .nh { position:absolute; text-shadow:0 1px 10px rgba(0,0,0,.55); }
  .nh h1 { margin:0; font-size:43px; line-height:1.1; font-weight:500; letter-spacing:-1.2px; }
  .nh .hd { display:flex; align-items:center; justify-content:space-between; width:100%; min-height:44px; text-align:left; font-size:19px; font-weight:600; }
  .nh .hd span { display:flex; align-items:center; gap:10px; } .nh .hd em { font-style:normal; font-size:13.5px; font-weight:600; color:#f5c583; }
  .nh .hd svg { color:#f0bd78; }
  .nmood { display:flex; flex-direction:column; align-items:center; gap:6px; min-width:84px; min-height:64px; font-size:12.5px; white-space:nowrap; text-shadow:0 1px 8px #000; }
  .nmood i { width:44px; height:44px; border-radius:50%; display:flex; align-items:center; justify-content:center; }
  .nmaal { position:absolute; left:0; right:0; bottom:-44px; display:grid; gap:4px; }
  .nmaal button { display:flex; align-items:center; gap:10px; text-align:left; min-width:0; height:66px; padding:0 6px; border-radius:12px; text-shadow:0 1px 8px #000; }
  .nmaal svg { flex:none; color:#f0bd78; }
  .nmaal div { min-width:0; } .nmaal b { display:block; font-size:19px; line-height:1.2; white-space:nowrap; } .nmaal span { display:block; font-size:12.5px; line-height:1.25; } .nmaal small { display:block; font-size:11.5px; color:#b9ada0; line-height:1.25; }
  .nmaal span, .nmaal small { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .nbil { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; }
  .nbil button { height:44px; border-radius:11px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font-size:10.5px; background:rgba(28,21,16,.72); border:1px solid rgba(255,216,170,.12); color:#e9dfd3; }
  .nbil button svg { color:#f0bd78; } .nbil button.on { background:rgba(240,189,120,.26); border-color:#b98a50; }
  .nmus .rund { width:46px; height:46px; border-radius:50%; display:flex; align-items:center; justify-content:center; }
  .nmus .rund.play { background:#f0bd78; color:#22170b; }
  `;

  // Billede bag hver side. Forsiden viser det klart, resten dæmpet
  const BG = { home: "alrum", light: "stue", music: "udestue", juke: "udestue", photo: "stue", cal: "udestue", appl: "koekken", opskrifter: "koekken", serier: "stue", fest: "udestue", festplan: "udestue", skriv: "kontor", car: "gaard" };
  // Rum uden eget 3D-billede låner et andet, til der er valgt et foto
  const LAAN = { udestue: "alrum", koekken: "alrum", kontor: "stue" };
  const RUM = [["alrum", "Alrum", "Forsiden"], ["stue", "Stue", "Lys, Fotos, Serier"], ["udestue", "Udestue", "Kalender, Musik, Fester"], ["koekken", "Køkken", "Opskrifter, Apparater"], ["kontor", "Kontor", "Skrivehjælp"], ["hus", "Huset", "Vejr, Kameraer, Strøm"], ["gaard", "Indkørsel", "Bil"]];
  // Egne fotos ligger i Home Assistants billedarkiv, aldrig her. Kun adresserne gemmes på Home Assistant-brugeren
  const DATA = "familie_baggrunde";
  const egne = { v: {}, t: 0 };
  const billede = (k) => egne.v[k] || `${BASE}${LAAN[k] || k}.webp`;
  const hentEgne = async (host) => {
    if (!host.hass || Date.now() - egne.t < 600000) return;
    egne.t = Date.now();
    try {
      const v = (await host.hass.callWS({ type: "frontend/get_user_data", key: DATA }))?.value || {};
      const ok = {};
      // Er et foto slettet i Home Assistant, bruges 3D-billedet igen
      await Promise.all(RUM.map(([k]) => /^\/api\/image\/serve\/[\w-]+\/original$/.test(v[k] || "") && new Promise((f) => { const i = new Image(); i.onload = () => { ok[k] = v[k]; f(); }; i.onerror = f; i.src = v[k]; })));
      egne.v = ok; egne.laest = true; background(host);
    } catch (e) { egne.t = Date.now() - 540000; } // prøv igen om et minut
  };

  const PAL = `<svg width="22" height="22" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M12 3a9 9 0 0 0 0 18c1.100 0 1.800-.9 1.800-1.800 0-.5-.2-.9-.5-1.200-.3-.3-.5-.7-.5-1.100 0-1 .8-1.700 1.700-1.700h2A4.500 4.500 0 0 0 21 10.700C21 6.400 17 3 12 3zM6.800 12.300a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zM9.600 8.500a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zM14.400 8.500a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600zM17.200 12.300a1.300 1.300 0 1 1 0-2.600 1.300 1.300 0 0 1 0 2.600z"/></svg>`;

  const on = () => { try { return localStorage.getItem(KEY) !== "klassisk"; } catch (e) { return true; } };
  const toggle = () => { try { localStorage.setItem(KEY, on() ? "klassisk" : "nyt"); } catch (e) {} location.reload(); };

  // Baggrunden ligger uden for <main>, så den ikke tegnes om hvert minut
  const background = (host) => {
    let el = host.shadowRoot.querySelector(".bg");
    if (!el) { el = document.createElement("div"); el.className = "bg"; el.innerHTML = "<i></i>"; host.stage.before(el); }
    hentEgne(host);
    const src = `url("${billede(BG[host.page] || "hus")}")`;
    if (el._src !== src) { el._src = src; el.firstChild.style.backgroundImage = src; }
    el.classList.toggle("klar", host.page === "home");
    el.style.visibility = host.saver ? "hidden" : ""; // pauseskærmen er helt sort om natten
  };

  // Bilen vises i dæmpet, varm hvid. Fotoet i Home Assistant røres ikke: kun den teal lak omfarves her på skærmen
  const biler = {};
  const hvidBil = (host, src) => {
    if (biler[src] !== undefined) return biler[src] || src;
    biler[src] = "";
    const i = new Image();
    i.onload = () => {
      try {
        const c = document.createElement("canvas"), f = Math.min(1, 1200 / (i.naturalWidth || 1200));
        c.width = Math.round((i.naturalWidth || 1200) * f); c.height = Math.round((i.naturalHeight || 550) * f);
        const x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(i, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height), p = d.data, lum = (k) => (0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2]) / 255;
        const lak = (k) => { const m = Math.max(p[k], p[k + 1], p[k + 2]); return m < 34 ? 0 : Math.min(1, Math.max(0, (Math.min(p[k + 1], p[k + 2]) - p[k]) / m / 0.22)) * Math.min(1, (m - 34) / 40); };
        const Y = [];
        for (let k = 0; k < p.length; k += 4) if (p[k + 3] > 230 && lak(k) > 0.8) Y.push(lum(k));
        if (Y.length < p.length / 80) return; // ikke en teal bil: lad billedet være
        const med = Y.sort((a, b) => a - b)[Y.length >> 1];
        for (let k = 0; k < p.length; k += 4) {
          const h = lak(k);
          if (!h) continue;
          let v = 0.74 * Math.pow(Math.min(2, lum(k) / med), 0.62);
          if (v > 0.8) v = 0.8 + 0.17 * Math.tanh((v - 0.8) / 0.17);
          [1, 0.965, 0.905].forEach((w, n) => { p[k + n] = p[k + n] * (1 - h) + v * w * 255 * h; });
        }
        x.putImageData(d, 0, 0);
        c.toBlob((b) => { if (b) { biler[src] = URL.createObjectURL(b); host._render(); } });
      } catch (e) { console.warn("Familieskærm: bilens farve", e); }
    };
    i.src = src;
    return src;
  };

  // Vælg design og egne baggrundsbilleder
  const upload = async (host, blob) => {
    const img = await createImageBitmap(blob), f = Math.min(1, 2000 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * f); c.height = Math.round(img.height * f);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const body = new FormData();
    body.append("file", new File([await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.9))], "baggrund.jpg", { type: "image/jpeg" }));
    const r = await host.hass.fetchWithAuth("/api/image/upload", { method: "POST", body });
    if (!r.ok) throw new Error(r.status);
    return `/api/image/serve/${(await r.json()).id}/original`;
  };
  const gemEgne = async (host, v) => { await host.hass.callWS({ type: "frontend/set_user_data", key: DATA, value: v }); egne.v = v; background(host); };
  const panel = (host) => {
    const old = host.shadowRoot.querySelector(".bvalg");
    if (old) return old.remove();
    const el = document.createElement("div");
    el.className = "bvalg";
    const tegn = (note = "") => {
      el.innerHTML = `<div class="ark" role="dialog" aria-label="Udseende"><div class="top"><h2>Udseende</h2><button data-b="luk" aria-label="Luk">×</button></div>
        <p>Tryk på et rum for at vælge jeres eget foto. Fotos gemmes i Home Assistant og ses på alle skærme med samme login.</p>
        <div class="rum">${RUM.map(([k, n, u]) => `<div><label style="background-image:linear-gradient(transparent 45%,rgba(10,7,5,.85)),url('${billede(k)}')"><b>${n}</b><small>${u}</small><input type="file" accept="image/*" data-k="${k}" hidden></label>${egne.v[k] ? `<button data-b="fjern" data-k="${k}">Fjern foto</button>` : ""}</div>`).join("")}</div>
        <div class="bund"><span role="status">${note}</span><label class="kn">Hent billedpakke<input type="file" accept=".json,application/json" data-k="pakke" hidden></label><button class="kn" data-b="design">Klassisk design</button></div></div>`;
    };
    el.addEventListener("click", async (e) => {
      if (e.target === el) return el.remove();
      const b = e.target.closest("[data-b]");
      if (!b) return;
      if (b.dataset.b === "luk") el.remove();
      else if (b.dataset.b === "design") toggle();
      else if (b.dataset.b === "fjern") {
        const v = { ...egne.v }; delete v[b.dataset.k];
        try { await gemEgne(host, v); tegn("3D-billedet er tilbage"); } catch (x) { tegn("Det blev ikke gemt. Prøv igen."); }
      }
    });
    el.addEventListener("change", async (e) => {
      const f = e.target.files?.[0], k = e.target.dataset.k;
      if (!f || el._i) return;
      if (!egne.laest) return tegn("Home Assistant svarer ikke. Prøv igen om lidt."); // gem aldrig oven i valg, der ikke er læst
      el._i = true;
      el.querySelector("[role=status]").textContent = "Gemmer …";
      try {
        const v = { ...egne.v };
        let n = 1;
        if (k === "pakke") {
          const p = Object.entries(JSON.parse(await f.text())).filter(([x, d]) => RUM.some(([y]) => y === x) && /^data:image\//.test(d));
          if (!(n = p.length)) throw new Error("tom pakke");
          for (const [x, d] of p) v[x] = await upload(host, await (await fetch(d)).blob());
        } else v[k] = await upload(host, f);
        await gemEgne(host, v);
        tegn(n === 1 ? "Billedet er skiftet" : `${n} billeder er skiftet`);
      } catch (x) { console.warn("Familieskærm: baggrund", x); tegn("Filen kunne ikke bruges. Prøv en anden."); }
      el._i = false;
    });
    tegn();
    host.shadowRoot.append(el);
  };

  const header = (h, T, { now, nav, subs }) => {
    const w = h.s(h.cfg.weather.entity);
    h.stage.querySelector("header").innerHTML = `
      <button class="brand" data-a="page" data-v="weather" aria-label="Vejret"><span class="vej">${T.wIcon(w?.state, 38)}<span style="text-align:left"><b>${T.nf(w?.attributes?.temperature, 0)}°</b><small>${T.esc(T.COND[w?.state] || "")}</small></span></span></button>
      ${nav}
      <div class="clock"><button class="pal" data-a="design" aria-label="Udseende">${PAL}</button><div><b>${T.hhmm(now)}</b><small>${T.cap(T.DAYS[now.getDay()].slice(0, 3))}. ${now.getDate()}. ${T.MON3[now.getMonth()]}</small></div></div>`;
    let u = h.stage.querySelector(".undernav");
    if (!u) { u = document.createElement("div"); u.className = "undernav"; h.stage.querySelector("main").after(u); }
    if (u._h !== subs) u.innerHTML = u._h = subs;
  };

  // --------------------------------------------------------------------------- forsiden
  const home = (h, T, now) => {
    const { esc, nf, I, hhmm, cap, DAYS, MON3, evT } = T;
    const t = now.getHours(), hej = t < 5 ? "Godnat" : t < 10 ? "Godmorgen" : t < 12 ? "God formiddag" : t < 18 ? "God eftermiddag" : "Godaften";
    const lys = h._lightIds().filter((i) => !h._isApLed(i)), lit = lys.filter((i) => h.v(i) === "on").length;
    const today = h._todayAllDay(now), evs = [...(today ? [today] : []), ...h._upcoming(now, 5).filter((e) => e !== today)].slice(0, 4);
    const dag = (e) => (e.start <= now || T.sameDay(e.start, now) ? "I dag" : `${cap(DAYS[e.start.getDay()].slice(0, 3))} ${e.start.getDate()}. ${MON3[e.start.getMonth()]}`);
    const todo = h.data.todo.filter((i) => i.status === "needs_action").length, netto = h.netto()?.length || 0;
    const mp = h.s(h.player()), plays = mp?.state === "playing", cover = T.safeUrl(mp?.attributes?.entity_picture);
    const pr = h._prices(), cheap = h._cheapest(pr, now);
    const w = h.s(h.cfg.weather.entity), d0 = h.data.daily[0] || {};
    const rooms = h._rooms().map((r) => ({ n: r.name, ...h._roomInfo(r) })), known = rooms.filter((r) => r.cur != null), al = known.find((r) => r.n === "Alrum") || known[0];
    const bat = h.n(h.ce("battery")), range = h.n(h.ce("range")), locked = h.v(h.ce("lock")) === "locked", charging = h.v(h.ce("charge_switch")) === "on";
    const isOn = (k) => !/^(off|fra|unknown|unavailable|undefined|null|)$/i.test(String(h.v(h.ce(k))));
    const clim = isOn("climate");
    const bil = (act, o, ic, txt) => `<button ${act} class="${o ? "on" : ""}">${ic(16)}${txt}</button>`;
    const tog = (k, o) => `data-a="toggle" data-e="${esc(h.ce(k))}" data-v="${o ? "off" : "on"}"`;
    const maal = (pg, ic, v, l, s) => `<button data-a="page" data-v="${pg}">${ic}<div><b>${v}</b><span>${l}</span><small>${s}</small></div></button>`;
    const M = [
      maal("weather", T.wIcon(w?.state, 40), `${nf(w?.attributes?.temperature, 0)}°`, "Ude", `${nf(d0.templow, 0)}° til ${nf(d0.temperature, 0)}°`),
      maal("heat", I.thermo(28), al ? `${nf(al.cur, 1)}°` : "–", al ? esc(al.n) : "Inde", known.length ? `${rooms.filter((r) => r.heating).length} rum varmer` : "Ingen data"),
      maal("power", I.bolt(28), pr.current == null ? "–" : `${nf(pr.current, 2)} kr`, "Elpris pr. kWh", cheap ? `Billigst kl. ${T.pad(cheap.from.getHours())}–${T.pad(cheap.to.getHours())}` : "Ingen prisdata"),
      maal("light", I.bulb(28), `${lit} af ${lys.length}`, "Lamper tændt", lit ? "Tryk for at styre" : "Alt er slukket"),
      maal("house", I.house(28), "Kameraer", "Se huset", "Live og historik"),
      maal("opskrifter", I.chef(28), "Opskrifter", "Hvad skal vi have?", netto ? `${netto} madspild i Netto` : "Læg på indkøbslisten"),
    ];
    return `
    <div class="nh" style="left:14px;top:4px;width:430px"><div style="font-size:15px;font-weight:500;color:#e9d9c4">${esc(h.cfg.title)}</div><h1>${hej}</h1>
      <div class="row" style="gap:8px;font-size:14.5px;margin-top:4px;color:#eadfd2"><span style="color:#f0bd78;display:flex">${I.bulb(17)}</span>${lit ? `${lit} af ${lys.length} lamper er tændt` : "Alle lamper er slukket"}</div></div>
    <div style="position:absolute;left:14px;top:126px;width:390px;height:176px"><div data-memories></div></div>
    <div style="position:absolute;left:412px;top:10px;width:446px;display:flex;justify-content:space-between">${h._moods().slice(0, 5).map((m) => {
      const g = T.moodGlow(m);
      return `<button class="nmood" data-a="mood" data-v="${esc(m.id)}" style="min-width:76px"><i style="background:radial-gradient(circle,${g}88,${g}26 60%,transparent 74%);color:${m.off ? "#d8d2ca" : "#fff3d6"}">${m.off ? `<svg width="24" height="24" viewBox="0 0 24 24"><path d="M12 3v9M6.500 7a8 8 0 1 0 11 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>` : I.bulb(24)}</i>${esc(m.name)}</button>`;
    }).join("")}</div>
    <div class="nh nmus" style="left:14px;top:404px;width:430px">
      <button data-a="page" data-v="music" class="row" style="gap:16px;width:100%;text-align:left">
        <div style="width:92px;height:92px;border-radius:12px;flex:none;overflow:hidden;background:#2a211a;color:#f0bd78;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.5)">${cover ? `<img src="${esc(cover)}" style="width:100%;height:100%;object-fit:cover">` : I.note(34)}</div>
        <div style="min-width:0;flex:1"><div style="font-size:13px;color:#f5c583">${esc(mp?.attributes?.friendly_name || "Musik")}</div><div class="ellipsis" style="font-size:22px;font-weight:600">${esc(mp?.attributes?.media_title || "Ingen musik lige nu")}</div><div class="ellipsis" style="font-size:14px;color:#d8ccbf">${esc(mp?.attributes?.media_artist || "Tryk for at vælge musik")}</div></div></button>
      <div class="row" style="gap:14px;margin-top:10px"><button class="rund" data-a="mp" data-v="media_previous_track" aria-label="Forrige">${I.prev(20)}</button><button class="rund play" data-a="mp" data-v="media_play_pause" aria-label="Afspil eller pause">${plays ? I.pause(22) : I.play(22)}</button><button class="rund" data-a="mp" data-v="media_next_track" aria-label="Næste">${I.next(20)}</button></div></div>
    <div class="nh" style="left:878px;top:2px;width:358px">
      <button class="hd" data-a="page" data-v="cal"><span>${I.cal(20)}Kommende aftaler</span><em>›</em></button>
      ${h.vEvMiss() ? `<div style="font-size:12.5px">${h.vEvMiss()}</div>` : ""}
      ${evs.length ? evs.map((e) => `<div style="display:flex;gap:10px;padding:5px 0;align-items:baseline"><i style="width:7px;height:7px;border-radius:50%;flex:none;background:${esc(e.color || "#f0bd78")};transform:translateY(-1px)"></i><span style="width:92px;flex:none;font-size:13px;color:#cfc3b6;white-space:nowrap">${dag(e)}</span><span class="ellipsis" style="flex:1;font-size:15px;font-weight:500">${evT(e)}</span><span style="font-size:13px;color:#cfc3b6">${e.allDay ? "" : hhmm(e.start)}</span></div>`).join("") : `<div class="muted" style="padding:6px 0">Ingen aftaler i kalenderen</div>`}
    </div>
    <div class="nh" style="left:878px;top:186px;width:358px;border-top:1px solid var(--line);padding-top:4px"><button class="hd" data-a="dialog" data-v="shopping"><span>${I.cart(20).replace("#fff", "currentColor")}Indkøb</span><em>${todo ? `${todo} ${todo === 1 ? "vare" : "varer"}` : "Listen er tom"} ›</em></button></div>
    <div class="nh" style="left:878px;top:242px;width:358px;border-top:1px solid var(--line);padding-top:4px">
      <button class="hd" data-a="page" data-v="car"><span>${I.car(20)}${esc(h.cfg.car.name)}</span><em>${bat == null ? "" : `${nf(bat, 0)} %`} ›</em></button>
      <div class="between" style="font-size:13px;color:#cfc3b6"><span>${charging ? "Lader" : h._carCable() ? "Tilsluttet" : "Ikke tilsluttet"}${range ? ` · ${nf(range, 0)} km` : ""}</span>${h._carLockPill()}</div>
      <button data-a="page" data-v="car" aria-label="Åbn bilen" style="display:block;width:100%;height:142px;margin:2px 0 6px">${h.carVis()}</button>
      <div class="nbil">
        ${bil(`data-a="car_clim" data-v="${clim ? "off" : "on"}"`, clim, I.fan, clim ? "Sluk klima" : "Klima")}
        ${bil('data-a="car_seat"', isOn("seat_fl"), I.seat, "Sædevarme")}
        ${bil('data-a="car_seat" data-v="wheel"', isOn("wheel"), I.wheel, "Ratvarme")}
        ${bil(tog("defrost", isOn("defrost")), isOn("defrost"), I.defrost, "Afis rude")}
        ${bil(`data-a="car_lock" data-v="${locked ? "unlock" : "lock"}"`, locked && h.ui.unlockAsk, locked ? I.unlock : I.lock, locked ? (h.ui.unlockAsk ? "Tryk igen" : "Lås op") : "Lås")}
        ${bil(tog("charge_switch", charging), charging, I.plug, charging ? "Stop ladning" : "Start ladning")}
        ${bil(tog("sentry", isOn("sentry")), isOn("sentry"), I.shield, "Sentry")}
        ${bil(`data-a="press" data-e="${esc(h.ce("flash"))}"`, false, I.lights, "Blink lys")}
      </div></div>
    <div class="nmaal" style="grid-template-columns:repeat(${M.length},minmax(0,1fr))">${M.join("")}</div>`;
  };

  globalThis.FSNyt = { on, toggle, tone, followAll, CSS, header, background, billede, hvidBil, home, panel, PAL };
})();
