/*
 * Familieskærm – Fotos (SmugMug)
 * Fotobibliotek og digital fotoramme. Taler kun med integrationen familie_smugmug i
 * Home Assistant; billeder hentes med brugerens login og ligger aldrig på en åben adresse.
 * Indlæses af loader.js og bruges af familieskaerm.js som globalThis.FSPhotos.
 */
(() => {
  const API = "familie_smugmug";
  const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
  const INTERVALS = [5, 10, 15, 30, 60, 300];
  const ALBUMS_PER_PAGE = 18;
  const PHOTOS_PER_PAGE = 32;
  const BATCH = 100;
  const FADE = 1900;
  const SINGLE_TIME = 5 * 60000; // et åbnet minde lukker selv, så skærmen ikke bliver stående på det
  const MEMORY_TIME = 30000; // så tit skifter ét af de to minder på forsiden
  const MEMORY_FADE = 3000;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => Number(n || 0).toLocaleString("da-DK");
  const secs = (s) => (s < 60 ? `${s} sek` : `${s / 60} min`);
  // Optagetiden er kameraets lokale tid og må ikke omregnes til en anden tidszone
  const taken = (p) => {
    const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(p.taken || "");
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  };
  const dateText = (p) => {
    const t = taken(p);
    return t ? `${t.d}. ${MONTHS[t.m - 1]} ${t.y}` : "";
  };
  const yearsAgo = (p) => {
    const t = taken(p), now = new Date();
    if (!t || t.y >= now.getFullYear()) return "";
    const n = now.getFullYear() - t.y;
    return t.m === now.getMonth() + 1 && t.d === now.getDate() ? `I dag for ${n} år siden` : "";
  };

  // Hele år siden billedet blev taget. 0, hvis det er fra det seneste år.
  const age = (p, now) => {
    const t = taken(p);
    if (!t) return 0;
    const days = (now - new Date(t.y, t.m - 1, t.d)) / 864e5;
    return days < 300 ? 0 : Math.round(days / 365.25);
  };
  // Fast "tilfældigt" tal, så dagens udvalg er det samme, hver gang listen hentes
  const hash = (s) => {
    let h = 2166136261;
    for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  };
  // Billeder, der ikke passer til feltet, vises hele foran en sløret udgave af sig selv
  const blurred = (img) => {
    const c = document.createElement("canvas");
    c.width = 24;
    c.height = 16;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, 24, 16);
    return c;
  };
  // Beskær højst 30 %
  const fits = (box, img) => {
    const a = box.width / box.height, b = img.naturalWidth / img.naturalHeight;
    return Math.min(a, b) / Math.max(a, b) >= 0.7;
  };

  const ico = (d, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    heart: (s) => ico('<path class="hf" d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>', s),
    play: (s) => ico('<path fill="currentColor" d="M8 5.5v13l10.5-6.5z"/>', s),
    pause: (s) => ico('<path stroke-width="3.4" d="M8.5 6v12M15.5 6v12"/>', s),
    prev: (s) => ico('<path d="M15 5.5 8.5 12l6.5 6.5"/>', s),
    next: (s) => ico('<path d="M9 5.5 15.5 12 9 18.5"/>', s),
    close: (s) => ico('<path d="m6 6 12 12M18 6 6 18"/>', s),
    shuffle: (s) => ico('<path d="M3.5 7h3.2c4.5 0 5.3 10 10 10h3.8M3.5 17h3.2c1.8 0 2.8-1.5 3.7-3.3M14.4 10C15.2 8.4 16.2 7 18 7h2.5M18 4.5 20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>', s),
    gear: (s) => ico('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', s),
    check: (s) => ico('<path stroke-width="2.6" d="m6 12.5 4 4L18 8"/>', s),
    share: (s) => ico('<path d="M12 14.5V3.8M8 7.4l4-3.8 4 3.8M8.5 10.5H6.8a1.8 1.8 0 0 0-1.8 1.8v6.4a1.8 1.8 0 0 0 1.8 1.8h10.4a1.8 1.8 0 0 0 1.8-1.8v-6.4a1.8 1.8 0 0 0-1.8-1.8h-1.7"/>', s),
    back: (s) => ico('<path d="M19 12H5.5M11 6l-6 6 6 6"/>', s),
    search: (s) => ico('<circle cx="11" cy="11" r="6.2"/><path d="m16 16 4 4"/>', s),
    clock: (s) => ico('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', s),
  };

  const CSS = `
  .fsp, .fspf { --gold:#c9b866; --teal:#8fb3ad; font-family:inherit; color:#f4f4f5; }
  .fsp { position:absolute; inset:0; display:flex; flex-direction:column; gap:12px; }
  .fsp button, .fspf button { font:inherit; color:inherit; border:0; background:none; cursor:pointer; padding:0; touch-action:manipulation; }
  .fsp button:focus-visible, .fspf button:focus-visible, .fsp input:focus-visible { outline:2px solid var(--gold); outline-offset:2px; }
  .fsp .glass, .fspf .glass { background:rgba(24,27,27,.5); border:1px solid rgba(255,255,255,.13); -webkit-backdrop-filter:blur(22px) saturate(140%); backdrop-filter:blur(22px) saturate(140%); }
  .fsp .top { display:flex; align-items:center; gap:10px; height:44px; flex:none; }
  .fsp .tabs { display:flex; gap:3px; padding:3px; border-radius:14px; background:#1b2523; border:1px solid #2e3b38; height:44px; }
  .fsp .tabs button { padding:0 15px; border-radius:11px; font-size:14px; font-weight:600; color:#a0a0a6; white-space:nowrap; }
  .fsp .tabs button.on { background:#2b3d39; color:#fff; }
  .fsp .fbt { height:44px; min-width:44px; padding:0 14px; border-radius:14px; background:#1b2523; border:1px solid #2e3b38; display:flex; align-items:center; justify-content:center; gap:8px; font-size:14px; font-weight:600; white-space:nowrap; }
  .fsp .fbt.on { color:var(--gold); border-color:rgba(201,184,102,.5); }
  .fsp .fbt.on .hf { fill:currentColor; }
  .fsp .fbt.gold { background:#a6984f; border-color:#b7ab66; color:#14140f; }
  .fsp .fbt:disabled { opacity:.35; cursor:default; }
  .fsp .title { font-size:18px; font-weight:600; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fsp .find { flex:1; min-width:120px; position:relative; }
  .fsp .find svg { position:absolute; left:13px; top:12px; color:#8e8e93; pointer-events:none; }
  .fsp .find input { width:100%; height:44px; border-radius:14px; border:1px solid #2e3b38; background:#1b2523; color:#fff; font:inherit; font-size:16px; padding:0 12px 0 42px; }
  .fsp .find input::placeholder { color:#8e8e93; }
  .fsp .grid { flex:1; min-height:0; display:grid; gap:12px; }
  .fsp .grid.a { grid-template-columns:repeat(6,minmax(0,1fr)); grid-template-rows:repeat(3,minmax(0,1fr)); }
  .fsp .grid.p { grid-template-columns:repeat(8,minmax(0,1fr)); grid-template-rows:repeat(4,minmax(0,1fr)); gap:8px; }
  .fsp .cell { position:relative; border-radius:16px; overflow:hidden; background:#1b2523; }
  .fsp .p .cell { border-radius:11px; }
  .fsp .cell .open { position:absolute; inset:0; width:100%; text-align:left; }
  .fsp .cell img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 38%; opacity:0; transition:opacity .45s ease; }
  .fsp .cell img.in { opacity:1; }
  .fsp .a .open::after { content:""; position:absolute; inset:35% 0 0; background:linear-gradient(transparent, rgba(0,0,0,.82)); }
  .fsp .cap { position:absolute; left:13px; right:12px; bottom:10px; z-index:1; }
  .fsp .cap b { display:block; font-size:14px; font-weight:600; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fsp .cap small { font-size:12px; color:#d0d0d4; }
  .fsp .mark { position:absolute; top:0; width:48px; height:48px; display:flex; align-items:center; justify-content:center; }
  .fsp .mark i { width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center; background:rgba(12,14,14,.55); border:1px solid rgba(255,255,255,.28); color:#fff; }
  .fsp .mark.pick { left:0; } .fsp .mark.fav { right:0; }
  .fsp .p .mark { width:44px; height:44px; }
  .fsp .p .mark:not(.on) i { background:rgba(12,14,14,.32); border-color:transparent; }
  .fsp .mark.pick:not(.on) svg { opacity:0; }
  .fsp .mark.pick.on i { background:#a6984f; border-color:#d9cd8a; color:#14140f; }
  .fsp .mark.fav.on i { color:var(--gold); } .fsp .mark.fav.on .hf { fill:currentColor; }
  .fsp .cell.sel { box-shadow:0 0 0 2px var(--gold); }
  .fsp .note { grid-column:1/-1; grid-row:1/-1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:8px; color:#a7a7ad; font-size:15px; }
  .fsp .note b { color:#f4f4f5; font-size:20px; font-weight:600; }
  .fsp .foot { height:44px; flex:none; display:flex; align-items:center; }
  .fsp .stat { flex:1; font-size:13px; color:#8e8e93; }
  .fsp .stat.bad { color:#d29aa1; }
  .fsp .pager { display:flex; align-items:center; gap:8px; }
  .fsp .pager span { min-width:120px; text-align:center; font-size:14px; color:#c8c8cc; font-variant-numeric:tabular-nums; }
  .fsp .sheet { position:absolute; right:0; top:56px; width:430px; border-radius:20px; padding:20px; z-index:5; background:rgba(24,27,27,.82); box-shadow:0 24px 60px rgba(0,0,0,.55); }
  .fsp .sheet h3 { margin:0 0 8px; font-size:13px; font-weight:600; color:#a7a7ad; }
  .fsp .sheet .opts { display:grid; grid-template-columns:repeat(var(--n,3),1fr); gap:6px; margin-bottom:16px; }
  .fsp .sheet .opts button { height:44px; border-radius:12px; background:rgba(255,255,255,.07); font-size:13.5px; font-weight:600; }
  .fsp .sheet .opts button.on { background:#2f5049; box-shadow:inset 0 0 0 1px var(--teal); }
  .fsp .sw { width:100%; min-height:44px; display:flex; align-items:center; justify-content:space-between; font-size:15px; text-align:left; }
  .fsp .sw i { width:48px; height:28px; border-radius:14px; background:#3a3a3f; position:relative; transition:background .2s; flex:none; }
  .fsp .sw i::after { content:""; position:absolute; left:3px; top:3px; width:22px; height:22px; border-radius:50%; background:#fff; transition:transform .2s; }
  .fsp .sw.on i { background:#6d8883; } .fsp .sw.on i::after { transform:translateX(20px); }
  .fsp .sheet .sync { display:flex; align-items:center; gap:12px; border-top:1px solid rgba(255,255,255,.1); margin-top:12px; padding-top:14px; font-size:12.5px; color:#a7a7ad; }
  .fsp .sheet .sync span { flex:1; line-height:1.5; }

  .fsm { position:absolute; inset:0; display:flex; gap:8px; font-family:inherit; color:#fff; }
  .fsm .mem { flex:1; min-width:0; position:relative; overflow:hidden; border:0; padding:0; border-radius:16px; background:#1b2523; font:inherit; color:inherit; text-align:left; cursor:pointer; touch-action:manipulation; }
  .fsm .mem:focus-visible { outline:2px solid #c9b866; outline-offset:2px; }
  /* Kun på forsiden: billederne dæmpes og tones mod skærmens grågrønne. I fuld skærm vises de ægte farver. */
  .fsm .pic { position:absolute; inset:0; background:#1b2523; isolation:isolate; }
  .fsm .pic img { filter:saturate(.6) contrast(.94) brightness(.88); }
  .fsm .pic::before { content:""; position:absolute; inset:0; z-index:1; background:#6d8883; mix-blend-mode:color; opacity:.42; }
  .fsm .pic canvas { position:absolute; inset:-6%; width:112%; height:112%; filter:brightness(.5) saturate(1.15); }
  .fsm .pic img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 35%; }
  .fsm .pic canvas + img { object-fit:contain; }
  .fsm .pic::after { content:""; position:absolute; inset:0; z-index:1; background:linear-gradient(transparent 45%, rgba(0,0,0,.8)); }
  .fsm .when { position:absolute; left:13px; right:10px; bottom:10px; z-index:2; text-shadow:0 1px 6px rgba(0,0,0,.7); }
  .fsm .when small { display:block; font-size:12.5px; font-weight:600; color:#e3d58c; }
  .fsm .when b { display:block; font-size:16px; font-weight:600; line-height:1.25; white-space:nowrap; }
  .fsm .none { flex:1; display:flex; align-items:center; justify-content:center; border-radius:16px; background:#1b2523; font-size:14px; color:#a7a7ad; }

  .fspf { position:absolute; inset:0; z-index:50; background:#000; overflow:hidden; user-select:none; -webkit-user-select:none; touch-action:none; --u:clamp(10px,1.25vmin,18px); }
  .fspf .layer { position:absolute; inset:0; opacity:0; overflow:hidden; background:#000; }
  .fspf .layer canvas { position:absolute; inset:-6%; width:112%; height:112%; filter:brightness(.42) saturate(1.15); }
  .fspf .layer .mv { position:absolute; inset:0; will-change:transform; }
  .fspf .layer img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 40%; }
  .fspf .layer.fit .mv { inset:3.5%; }
  .fspf .layer.fit img { object-fit:contain; object-position:50% 50%; filter:drop-shadow(0 18px 50px rgba(0,0,0,.6)); }
  .fspf .shade { position:absolute; inset:0; pointer-events:none; background:linear-gradient(transparent 62%, rgba(0,0,0,.62)); transition:opacity .8s; }
  .fspf .txt { position:absolute; left:calc(3.4*var(--u)); bottom:calc(3*var(--u)); max-width:58%; text-shadow:0 1px 14px rgba(0,0,0,.65); pointer-events:none; transition:opacity .8s, transform .45s cubic-bezier(.2,.7,.2,1); }
  .fspf .txt b { display:block; font-size:calc(2.5*var(--u)); font-weight:500; line-height:1.2; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fspf .txt span { font-size:calc(1.6*var(--u)); color:#e2e2e4; }
  .fspf .txt em { display:block; font-style:normal; font-weight:600; font-size:calc(1.6*var(--u)); color:#e3d58c; margin-bottom:.35em; }
  .fspf .time { position:absolute; right:calc(3.4*var(--u)); bottom:calc(2.6*var(--u)); font-size:calc(5*var(--u)); font-weight:300; line-height:1; text-shadow:0 1px 14px rgba(0,0,0,.65); pointer-events:none; font-variant-numeric:tabular-nums; transition:opacity .8s, transform .45s cubic-bezier(.2,.7,.2,1); }
  .fspf.noinfo:not(.ui) .txt, .fspf.noinfo:not(.ui) .time, .fspf.noinfo:not(.ui) .shade { opacity:0; }
  .fspf .ctl { position:absolute; left:50%; bottom:max(20px, env(safe-area-inset-bottom)); transform:translate(-50%,24px); opacity:0; pointer-events:none; display:flex; align-items:center; gap:4px; padding:8px; border-radius:36px; max-width:calc(100% - 24px); transition:opacity .35s, transform .45s cubic-bezier(.2,.7,.2,1); }
  .fspf .ctl button, .fspf .x { min-width:52px; height:52px; border-radius:26px; display:flex; align-items:center; justify-content:center; gap:7px; }
  .fspf .ctl button:active, .fspf .x:active { background:rgba(255,255,255,.16); }
  .fspf .ctl .pp { width:60px; background:rgba(255,255,255,.16); }
  .fspf .ctl .iv { padding:0 14px; font-size:14px; font-weight:600; white-space:nowrap; font-variant-numeric:tabular-nums; }
  .fspf .ctl .on { color:#e3d58c; } .fspf .ctl .on .hf { fill:currentColor; }
  .fspf .x { position:absolute; right:20px; top:max(20px, env(safe-area-inset-top)); opacity:0; pointer-events:none; transition:opacity .35s; }
  .fspf.ui .ctl { opacity:1; transform:translate(-50%,0); pointer-events:auto; }
  .fspf.ui .x { opacity:1; pointer-events:auto; }
  .fspf.ui .txt, .fspf.ui .time { transform:translateY(-76px); }
  .fspf .ctl .nr { min-width:58px; text-align:center; font-size:15px; font-weight:600; white-space:nowrap; font-variant-numeric:tabular-nums; }
  .fspf .ctl .sh { padding:0 18px; font-size:16px; font-weight:600; background:rgba(255,255,255,.16); }
  .fspf.single .layer.fit .mv { inset:3.5% 3.5% 92px; }
  .fspf.single .layer img { -webkit-touch-callout:default; user-select:auto; -webkit-user-select:auto; }
  .fspf.single.ui .txt, .fspf.single.ui .time { transform:none; }
  .fspf.single .shade { background:linear-gradient(transparent 84%, rgba(0,0,0,.6)); }
  .fspf.single .txt { max-width:34%; }
  .fspf .tip { background:rgba(14,18,17,.82); position:absolute; left:50%; top:max(20px, env(safe-area-inset-top)); transform:translateX(-50%); width:max-content; max-width:min(560px, 74%); padding:13px 20px; border-radius:20px; font-size:16px; line-height:1.4; text-align:center; pointer-events:none; }
  .fspf .msg { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; text-align:center; padding:10%; font-size:calc(2*var(--u)); color:#c8c8cc; }
  @media (max-width:640px) { .fspf .txt { max-width:calc(100% - 7*var(--u)); } .fspf .time { bottom:auto; top:24px; right:auto; left:calc(3.4*var(--u)); } .fspf .ctl { gap:0; } .fspf .ctl button { min-width:46px; } }
  @media (prefers-reduced-motion:reduce) { .fsp *, .fspf * { transition-duration:.01s !important; } }
  `;

  // Billeder hentes med login og vises som blob-adresser, der frigives igen efter tur
  class Blobs {
    constructor(max) {
      this.max = max;
      this.map = new Map();
    }
    get(hass, key, size) {
      const id = `${key}/${size}`;
      let hit = this.map.get(id);
      if (hit) this.map.delete(id);
      else {
        hit = hass.fetchWithAuth(`/api/${API}/image/${id}`).then(async (r) => {
          if (!r.ok) throw new Error(`Billedet kunne ikke hentes (${r.status})`);
          return URL.createObjectURL(await r.blob());
        });
        hit.catch(() => this.map.get(id) === hit && this.map.delete(id));
      }
      this.map.set(id, hit);
      while (this.map.size > this.max) {
        const [old, url] = this.map.entries().next().value;
        this.map.delete(old);
        url.then((u) => URL.revokeObjectURL(u), () => {});
      }
      return hit;
    }
  }

  class FSPhotos {
    // host: familieskærmens element (hass, shadowRoot, _toast, cfg)
    constructor(host) {
      this.host = host;
      this.available = false;
      this.status = null;
      this.view = { tab: "albums", album: null, q: "", page: 0, sort: "new", fav: false };
      this.thumbs = new Blobs(160);
      this.screens = new Blobs(7);
      this.frame = null;
      this._token = 0;
      this._key = (e) => this._onKey(e);
    }
    get hass() {
      return this.host.hass;
    }
    get settings() {
      return this.status.settings;
    }

    async refresh() {
      const old = this.status;
      try {
        this.status = await this.hass.callApi("GET", `${API}/status`);
        this.available = true;
      } catch (e) {
        // 404: integrationen er ikke installeret, så fanen vises slet ikke
        if (e?.status_code === 404) this.available = false;
      }
      return !old || old.revision !== this.status?.revision;
    }
    async save(changes) {
      Object.assign(this.settings, changes);
      try {
        await this.hass.callApi("POST", `${API}/settings`, changes);
      } catch (e) {
        this.host._toast("Valget kunne ikke gemmes");
      }
    }
    async favourite(kind, item) {
      item.fav = !item.fav;
      try {
        await this.hass.callApi("POST", `${API}/favourite`, { kind, id: item.key, on: item.fav });
        if (this.mem) this.mem.id = "";
      } catch (e) {
        item.fav = !item.fav;
        this.host._toast("Favoritten kunne ikke gemmes");
      }
    }
    query(path, params) {
      const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== false));
      return this.hass.callApi("GET", `${API}/${path}?${q}`);
    }
    _style(root) {
      if (root.querySelector("#fsp-css")) return;
      const s = document.createElement("style");
      s.id = "fsp-css";
      s.textContent = CSS;
      root.appendChild(s);
    }

    // ================================================================ bibliotek
    // Kaldes ved hver gentegning af skærmen; biblioteket beholder sin egen DOM imellem
    mount(parent) {
      if (!this.root) this._buildLibrary();
      if (this.root.parentNode === parent) return;
      this._style(this.host.shadowRoot);
      parent.replaceChildren(this.root);
      this._load();
      clearInterval(this._poll);
      this._poll = setInterval(async () => {
        if (!this.root.isConnected) return clearInterval(this._poll);
        if (this.frame) return;
        if (await this.refresh()) this._load();
        else this._foot();
      }, 20000);
    }

    _buildLibrary() {
      this.root = document.createElement("div");
      this.root.className = "fsp";
      this.root.innerHTML = `<div class="top"></div><div class="grid"></div><div class="foot"></div>`;
      this.root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-p]");
        if (this.sheet && !e.target.closest(".sheet") && b?.dataset.p !== "sheet") this._sheet(false);
        if (b) this._act(b.dataset.p, b.dataset.v, b);
      });
      this.root.addEventListener("pointerdown", (e) => {
        if (e.target.tagName !== "INPUT") this.host.shadowRoot.activeElement?.blur?.();
      });
      this.root.addEventListener("input", (e) => {
        clearTimeout(this._typing);
        const q = e.target.value.trim();
        this._typing = setTimeout(() => this._go({ q, page: 0 }, true), 350);
      });
    }

    _go(changes, keepBar) {
      Object.assign(this.view, changes);
      this._load(keepBar);
    }

    // Hvilke billeder den aktuelle visning dækker, også når den afspilles
    _scope() {
      const v = this.view;
      if (v.album) return { source: "albums", album: v.album.key, sort: "album", q: v.q };
      if (v.tab === "fav") return { source: "favourites", q: v.q };
      if (v.tab === "day") return { source: "day", spread: this._spread || 0, q: v.q };
      return { source: "all", q: v.q };
    }

    async _load(keepBar) {
      const token = ++this._token;
      const v = this.view;
      if (!this.status) await this.refresh();
      if (token !== this._token) return;
      if (!keepBar) this._bar();
      const grid = this.root.querySelector(".grid");
      const albums = v.tab === "albums" && !v.album;
      const size = albums ? ALBUMS_PER_PAGE : PHOTOS_PER_PAGE;
      const page = { offset: v.page * size, limit: size };
      let res;
      try {
        if (albums) res = await this.query("albums", { q: v.q, fav: v.fav && 1, chosen: v.chosen && 1, sort: v.sort, ...page });
        else {
          if (v.tab === "day" && !v.page) this._spread = 0;
          res = await this.query("photos", { ...this._scope(), ...page });
          if (v.tab === "day" && !v.album && !res.total && !v.q && token === this._token) {
            this._spread = 3;
            res = await this.query("photos", { ...this._scope(), ...page });
          }
        }
      } catch (e) {
        if (token !== this._token) return;
        grid.innerHTML = `<div class="note"><b>Billederne kunne ikke hentes</b>Home Assistant svarer ikke. Der prøves igen af sig selv.</div>`;
        return;
      }
      if (token !== this._token) return;
      this.total = res.total;
      this.items = res.items;
      this.pages = Math.max(1, Math.ceil(res.total / size));
      if (v.page >= this.pages) return this._go({ page: this.pages - 1 }, keepBar);
      grid.className = `grid ${albums ? "a" : "p"}`;
      grid.innerHTML = res.items.length ? res.items.map((it, i) => (albums ? this._albumCell(it, i) : this._photoCell(it, i))).join("") : this._empty();
      this._foot();
      const play = this.root.querySelector('[data-p="play"]');
      if (play) play.disabled = !albums && !res.total;
      this._fill(grid, token);
    }

    async _fill(grid, token) {
      const imgs = [...grid.querySelectorAll("img[data-k]")];
      const next = async () => {
        for (let img; (img = imgs.shift()) && token === this._token; ) {
          try {
            const url = await this.thumbs.get(this.hass, img.dataset.k, "thumb");
            img.onload = () => img.classList.add("in");
            img.src = url;
          } catch (e) {
            // Feltet forbliver mørkt; billedet prøves igen næste gang siden vises
          }
        }
      };
      await Promise.all(Array.from({ length: 6 }, next));
    }

    _albumCell(a, i) {
      const on = this.settings.albums.includes(a.key);
      return `<div class="cell ${on ? "sel" : ""}"><button class="open" data-p="album" data-v="${i}" aria-label="Åbn ${esc(a.name)}">
        ${a.cover ? `<img data-k="${esc(a.cover)}" alt="">` : ""}<span class="cap"><b>${esc(a.name)}</b><small>${a.ready ? `${num(a.count)} billeder` : "Hentes …"}</small></span></button>
        <button class="mark pick ${on ? "on" : ""}" data-p="pick" data-v="${i}" aria-pressed="${on}" aria-label="Vælg ${esc(a.name)} til fotorammen"><i>${IC.check(18)}</i></button>
        <button class="mark fav ${a.fav ? "on" : ""}" data-p="favA" data-v="${i}" aria-pressed="${a.fav}" aria-label="Favorit"><i>${IC.heart(17)}</i></button></div>`;
    }
    _photoCell(p, i) {
      return `<div class="cell"><button class="open" data-p="photo" data-v="${i}" aria-label="Vis billede ${esc(dateText(p))}"><img data-k="${esc(p.key)}" alt=""></button>
        <button class="mark fav ${p.fav ? "on" : ""}" data-p="favP" data-v="${i}" aria-pressed="${p.fav}" aria-label="Favorit"><i>${IC.heart(15)}</i></button></div>`;
    }
    _empty() {
      const v = this.view, s = this.status || {};
      const t = v.q ? ["Ingen billeder passer til søgningen", "Prøv et andet ord, et årstal eller et albumnavn."]
        : s.albums_ready < s.albums || (!s.albums && s.syncing) ? ["Billederne er på vej", `${num(s.albums_ready)} af ${num(s.albums)} album er hentet.`]
        : v.tab === "day" ? ["Ingen billeder fra dagene omkring i dag", "Kig forbi igen i morgen."]
        : v.tab === "fav" || v.fav ? ["Ingen favoritter endnu", "Tryk på hjertet på et album eller billede."]
        : v.chosen ? ["Ingen album er valgt", "Tryk på cirklen på et album for at vælge det til fotorammen."]
        : ["Her er ingen billeder", s.error || ""];
      return `<div class="note"><b>${t[0]}</b>${esc(t[1])}</div>`;
    }

    _bar() {
      const v = this.view;
      const tab = (k, t) => `<button data-p="tab" data-v="${k}" class="${v.tab === k ? "on" : ""}">${t}</button>`;
      const n = this.settings?.albums.length || 0;
      const albums = v.tab === "albums" && !v.album;
      this.root.querySelector(".top").innerHTML = `
        ${v.album ? `<button class="fbt" data-p="back" aria-label="Tilbage til album">${IC.back(20)}</button><div class="title">${esc(v.album.name)}</div>`
          : `<div class="tabs">${tab("albums", "Album")}${tab("photos", "Billeder")}${tab("fav", "Favoritter")}${tab("day", "På denne dag")}</div>`}
        <div class="find">${IC.search(20)}<input type="search" value="${esc(v.q)}" placeholder="${albums ? "Søg i album" : "Søg i billeder"}" aria-label="Søg" autocomplete="off"></div>
        ${albums ? `<button class="fbt ${v.chosen ? "on" : ""}" data-p="chosen" aria-pressed="${!!v.chosen}">Valgte ${n}</button>
          <button class="fbt ${v.fav ? "on" : ""}" data-p="favOnly" aria-pressed="${v.fav}" aria-label="Kun favoritalbum">${IC.heart(20)}</button>
          <button class="fbt" data-p="sort">${v.sort === "new" ? "Nyeste" : v.sort === "old" ? "Ældste" : "A–Å"}</button>` : ""}
        <button class="fbt gold" data-p="play">${IC.play(18)}${v.chosen && albums ? "Afspil valgte" : "Afspil"}</button>
        <button class="fbt" data-p="sheet" aria-label="Indstillinger">${IC.gear(20)}</button>`;
    }

    _foot() {
      const s = this.status || {}, v = this.view;
      const loading = s.albums_ready < s.albums;
      const text = s.error ? s.error : loading ? `Henter billedlisten: ${num(s.albums_ready)} af ${num(s.albums)} album` : `${num(s.albums)} album · ${num(s.photos)} billeder`;
      const day = v.tab === "day" && !v.album && this.total ? (this._spread ? " · viser dagene omkring i dag" : " · taget på denne dato") : "";
      this.root.querySelector(".foot").innerHTML = `<div class="stat ${s.error ? "bad" : ""}">${esc(text + day)}</div>
        <div class="pager">
          <button class="fbt" data-p="page" data-v="-10" ${v.page ? "" : "disabled"} aria-label="10 sider tilbage">−10</button>
          <button class="fbt" data-p="page" data-v="-1" ${v.page ? "" : "disabled"} aria-label="Forrige side">${IC.prev(20)}</button>
          <span>Side ${num(v.page + 1)} af ${num(this.pages || 1)}</span>
          <button class="fbt" data-p="page" data-v="1" ${v.page + 1 < this.pages ? "" : "disabled"} aria-label="Næste side">${IC.next(20)}</button>
          <button class="fbt" data-p="page" data-v="10" ${v.page + 1 < this.pages ? "" : "disabled"} aria-label="10 sider frem">+10</button>
        </div>`;
    }

    _sheet(open) {
      this.sheet?.remove();
      this.sheet = null;
      if (!open) return;
      const s = this.settings, st = this.status;
      const opt = (k, v, t) => `<button data-p="set" data-k="${k}" data-v="${v}" class="${s[k] === v ? "on" : ""}">${t}</button>`;
      const sw = (k, t) => `<button class="sw ${s[k] ? "on" : ""}" data-p="toggle" data-v="${k}" role="switch" aria-checked="${s[k]}">${t}<i></i></button>`;
      const last = st.last_sync ? new Date(st.last_sync).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }) : null;
      this.sheet = document.createElement("div");
      this.sheet.className = "sheet glass";
      this.sheet.innerHTML = `
        <h3>Fotorammen viser</h3><div class="opts" style="--n:2">${opt("source", "all", "Alle billeder")}${opt("source", "albums", `Valgte album (${s.albums.length})`)}${opt("source", "favourites", "Favoritter")}${opt("source", "day", "På denne dag")}</div>
        <h3>Skift billede hvert</h3><div class="opts">${INTERVALS.map((i) => opt("interval", i, secs(i))).join("")}</div>
        ${sw("shuffle", "Bland rækkefølgen")}${sw("kenburns", "Langsom bevægelse i billedet")}${sw("info", "Vis album, dato og klokkeslæt")}${sw("saver", "Brug fotorammen som pauseskærm")}
        <div class="sync"><span>${st.syncing ? "Synkroniserer med SmugMug nu" : last ? `Synkroniseret kl. ${last}` : "Ikke synkroniseret endnu"}<br>${num(Math.round(st.cache_bytes / 1048576))} af ${num(Math.round(st.cache_max_bytes / 1048576))} MB brugt til billeder</span><button class="fbt" data-p="sync">Synkronisér</button></div>`;
      this.root.appendChild(this.sheet);
    }

    async _act(a, val, el) {
      const v = this.view, item = this.items?.[+val];
      const mark = (on) => {
        el.classList.toggle("on", on);
        el.setAttribute("aria-pressed", on);
      };
      switch (a) {
        case "tab": return this._go({ tab: val, album: null, q: "", page: 0 });
        case "album":
          this._from = { page: v.page, q: v.q };
          return this._go({ album: item, q: "", page: 0 });
        case "back": return this._go({ album: null, ...this._from });
        case "page": return this._go({ page: Math.min(this.pages - 1, Math.max(0, v.page + +val)) }, true);
        case "sort": return this._go({ sort: { new: "old", old: "name", name: "new" }[v.sort], page: 0 });
        case "favOnly": return this._go({ fav: !v.fav, page: 0 });
        case "chosen": return this._go({ chosen: !v.chosen, page: 0 });
        case "photo": return this.play({ ...this._scope(), at: v.page * PHOTOS_PER_PAGE + +val });
        case "play":
          if (v.tab === "albums" && !v.album) return this.play({ source: v.chosen ? "albums" : this.settings.source });
          return this.play(this._scope());
        case "pick": {
          const keys = this.settings.albums.filter((k) => k !== item.key);
          const on = keys.length === this.settings.albums.length;
          mark(on);
          el.closest(".cell").classList.toggle("sel", on);
          await this.save({ albums: on ? [...keys, item.key] : keys });
          return this._bar();
        }
        case "favA":
        case "favP": {
          const saved = this.favourite(a === "favA" ? "album" : "photo", item);
          mark(item.fav);
          await saved;
          return mark(item.fav);
        }
        case "sheet":
          if (this.sheet) return this._sheet(false);
          await this.refresh();
          return this._sheet(true);
        case "set":
          this.save({ [el.dataset.k]: el.dataset.k === "interval" ? +val : val });
          return this._sheet(true);
        case "toggle":
          this.save({ [val]: !this.settings[val] });
          return this._sheet(true);
        case "sync":
          await this.hass.callApi("POST", `${API}/sync`).catch(() => {});
          this.host._toast("Ser efter nye billeder");
      }
    }

    // ================================================================ dagens minder
    // Elementet til forsiden. Det beholdes mellem skærmens gentegninger og holder sig selv opdateret.
    memories() {
      if (!this.mem) {
        const el = document.createElement("div");
        el.className = "fsm";
        el.addEventListener("click", (e) => {
          const key = e.target.closest(".mem")?.dataset.key;
          const item = key && this.mem.picks.find((p) => p.key === key);
          if (item) this.play({ item });
        });
        this.mem = { el, id: "", slot: -1, picks: [], retry: 0, busy: false };
      }
      this._style(this.host.shadowRoot);
      this._updateMemories();
      const m = this.mem;
      m.timer ||= setInterval(() => {
        if (!m.el.isConnected) m.timer = clearInterval(m.timer);
        else if (!this.frame) this._updateMemories();
      }, 5000);
      return m.el;
    }

    async _updateMemories() {
      const m = this.mem, now = Date.now();
      const id = `${new Date(now).toDateString()}/${new Date(now).getHours()}/${this.status?.revision}`; // nye favoritter ses senest efter en time
      const slot = Math.floor(now / MEMORY_TIME);
      if (m.busy || now < m.retry || (m.id === id && m.slot === slot)) return;
      m.busy = true;
      try {
        if (m.id !== id) {
          await this._pickMemories(new Date(now));
          m.id = id;
        }
        await this._showMemories(slot);
        m.slot = slot;
      } catch (e) {
        m.retry = Date.now() + 60000; // de gamle minder bliver stående imens
      } finally {
        m.busy = false;
      }
    }

    // Alle billeder med hjerte i det valgte udsnit (et album med hjerte tæller ikke for hvert billede)
    async _hearts(scope) {
      const list = [];
      for (let offset = 0, total = 1; offset < Math.min(total, 6000); offset += 200) {
        const res = await this.query("photos", { ...scope, offset, limit: 200 });
        total = res.total;
        list.push(...res.items.filter((p) => p.fav));
      }
      return list;
    }

    // Kun billeder med hjerte vises, for telefonernes album rummer også kvitteringer, skærmbilleder og lignende.
    // Først fra selve datoen, så fra dagene omkring og til sidst blandt alle favoritter.
    async _pickMemories(now) {
      let found = [];
      for (const scope of [{ source: "day", spread: 0 }, { source: "day", spread: 3 }, { source: "day", spread: 7 }, { source: "favourites" }]) {
        const list = (await this._hearts(scope))
          .map((p) => ({ ...p, age: age(p, now), luck: hash(p.key + now.toDateString()) }))
          .filter((p) => p.age);
        if (list.length > found.length) found = list;
        if (found.length > 1) break;
      }
      // Ét billede fra hvert år, så endnu et fra hvert år osv., så de to viste er fra hver sin tid
      const years = new Map();
      for (const p of found.sort((a, b) => a.luck - b.luck)) years.set(p.age, [...(years.get(p.age) || []), p]);
      this.mem.picks = [];
      for (let round = 0; this.mem.picks.length < Math.min(found.length, 100); round++) {
        for (const list of years.values()) if (list[round]) this.mem.picks.push(list[round]);
      }
    }

    async _showMemories(slot) {
      const { el, picks } = this.mem;
      if (!picks.length) {
        el.innerHTML = `<div class="none">Sæt hjerte på billeder i Fotos, så vises de her</div>`;
        return;
      }
      const count = Math.min(2, picks.length);
      const ready = [];
      // De to felter skifter på skift, så kun ét billede ændrer sig ad gangen
      const starts = count > 1 ? [2 * Math.floor((slot + 1) / 2), 2 * Math.floor(slot / 2) + 1] : [slot];
      for (const start of starts) {
        // Kan et billede ikke hentes, bruges det næste i rækken
        for (let i = 0; i < Math.min(picks.length, 8); i++) {
          const p = picks[(start + i) % picks.length];
          if (ready.some((r) => r.p === p)) continue;
          const img = new Image();
          try {
            img.src = await this.thumbs.get(this.hass, p.key, count > 1 ? "thumb" : "screen");
            await img.decode();
            ready.push({ p, img });
            break;
          } catch (e) {
            // prøv det næste
          }
        }
      }
      if (!ready.length) throw new Error("Ingen af billederne kunne hentes");
      if (el.querySelectorAll(".mem").length !== ready.length) {
        el.innerHTML = ready.map(() => `<button class="mem" type="button"></button>`).join("");
      }
      [...el.children].forEach((cell, i) => this._setMemory(cell, ready[i], ready.length));
    }

    _setMemory(cell, { p, img }, count) {
      if (cell.dataset.key === p.key) return;
      cell.dataset.key = p.key;
      const ago = yearsAgo(p) || `${p.age} år siden`;
      cell.setAttribute("aria-label", `Vis minde fra ${dateText(p)}`);
      const pic = document.createElement("div");
      pic.className = "pic";
      // Forsidens felt er 411 × 151; to billeder deler bredden
      if (!fits({ width: count > 1 ? 201 : 411, height: 151 }, img)) pic.appendChild(blurred(img));
      pic.appendChild(img);
      pic.insertAdjacentHTML("beforeend", `<span class="when"><small>${ago}</small><b>${esc(dateText(p))}</b></span>`);
      const old = [...cell.children];
      cell.appendChild(pic);
      pic.animate([{ opacity: 0 }, { opacity: 1 }], { duration: old.length ? MEMORY_FADE : 500, easing: "ease-in-out" });
      setTimeout(() => old.forEach((o) => o.remove()), MEMORY_FADE + 100);
    }

    // ================================================================ fotoramme
    // opt: source, album, q, spread, sort + at (nummer på det valgte billede) + saver
    // eller item: et minde, hvorfra der kun kan bladres mellem billederne med hjerte i samme album
    async play(opt = {}) {
      if (this.frame) return;
      if (!this.status) await this.refresh();
      if (!this.available || this.frame) return;
      const { at, saver, item, ...scope } = opt;
      if (!scope.source) scope.source = this.settings.source;
      const el = document.createElement("div");
      el.className = `fspf${item ? " single" : ""}`;
      el.innerHTML = `<div class="stack"></div><div class="shade"></div><div class="txt"></div><div class="time"></div>
        <button class="x glass" data-f="close" aria-label="Luk">${IC.close(24)}</button><div class="ctl glass"></div>`;
      const f = (this.frame = {
        el, scope, saver, single: !!item, fixed: at !== undefined,
        // Er der trykket på et bestemt billede, følges albummets rækkefølge derfra
        shuffle: at === undefined && this.settings.shuffle,
        playing: !item, queue: item ? [item] : [], idx: -1, first: 0, total: 0, layer: null, errors: 0, day: new Date().toDateString(),
      });
      this._style(this.host.shadowRoot);
      this.host.shadowRoot.appendChild(el);
      this._gestures(el);
      window.addEventListener("keydown", this._key);
      f.clock = setInterval(() => this._time(), 5000);
      this._time();
      this._controls();
      if (!saver) this._ui();
      if (item) {
        this._show(0);
        return this._albumHearts(f);
      }
      f.first = Math.max(0, (at || 0) - 20);
      await this._more();
      if (this.frame !== f) return;
      if (!f.queue.length) return this._message();
      this._show(at === undefined ? 0 : at - f.first);
    }

    // Albummets øvrige billeder med hjerte, i den rækkefølge de er taget
    async _albumHearts(f) {
      const item = f.queue[0];
      if (!item.album) return;
      try {
        const rest = (await this._hearts({ source: "favourites" })).filter((p) => p.album === item.album && p.key !== item.key);
        if (this.frame !== f) return;
        f.queue = [item, ...rest].sort((a, b) => (a.taken || "").localeCompare(b.taken || "") || a.key.localeCompare(b.key));
        f.idx = f.queue.indexOf(item);
        this._controls();
      } catch (e) {
        // så vises kun det ene billede
      }
    }

    stop() {
      const f = this.frame;
      if (!f) return;
      this.frame = null;
      clearTimeout(f.timer);
      clearTimeout(f.hide);
      clearInterval(f.clock);
      window.removeEventListener("keydown", this._key);
      this.host.lastTouch = Date.now();
      const out = f.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" });
      out.onfinish = () => f.el.remove();
      setTimeout(() => f.el.remove(), 600);
      if (this.root?.isConnected) this._load(true); // hjerter kan være ændret i rammen
    }

    async _fetch(params) {
      const f = this.frame;
      let res = await this.query("photos", { ...f.scope, ...params });
      if (f.scope.source === "day" && !res.total && !f.scope.spread) {
        f.scope.spread = 3;
        res = await this.query("photos", { ...f.scope, ...params });
      }
      return res;
    }

    // Hent flere billeder til køen. Nye uploads kommer med, fordi listen hentes løbende.
    async _more() {
      const f = this.frame;
      if (f.loading) return f.loading;
      f.loading = (async () => {
        try {
          if (f.shuffle) {
            const res = await this._fetch({ sort: "random", limit: BATCH });
            f.total = res.total;
            const recent = new Set(f.queue.slice(-Math.min(BATCH, Math.floor(res.total / 2))).map((p) => p.key));
            f.queue.push(...res.items.filter((p) => !recent.has(p.key)));
          } else {
            let offset = f.first + f.queue.length;
            if (f.total && offset >= f.total) offset %= f.total;
            const res = await this._fetch({ offset, limit: BATCH });
            f.total = res.total;
            f.queue.push(...res.items);
          }
          f.failed = false;
        } catch (e) {
          f.failed = true;
        }
        if (f.idx > 400) {
          const cut = f.idx - 200;
          f.queue.splice(0, cut);
          f.idx -= cut;
          f.first += cut;
        }
      })().finally(() => (f.loading = null));
      return f.loading;
    }

    async step(dir) {
      const f = this.frame;
      if (!f || f.stepping) return;
      if (f.single) {
        const n = f.queue.length;
        if (n > 1 || f.errors) this._show((f.idx + dir + n) % n);
        return;
      }
      f.stepping = true;
      clearTimeout(f.timer);
      try {
        const today = new Date().toDateString();
        if (f.scope.source === "day" && f.day !== today) {
          // Ny dato: skift til dagens billeder
          Object.assign(f, { day: today, queue: [], idx: -1, first: 0, total: 0 });
          f.scope.spread = 0;
        }
        if (dir < 0 && f.idx === 0 && !f.shuffle && f.first > 0) {
          const n = Math.min(BATCH, f.first);
          const res = await this._fetch({ offset: f.first - n, limit: n }).catch(() => null);
          if (this.frame !== f) return;
          if (res) {
            f.queue.unshift(...res.items);
            f.first -= n;
            f.idx = n;
          }
        }
        if (f.idx + dir >= f.queue.length) await this._more();
        if (this.frame !== f) return;
        if (!f.queue.length) return this._message();
        const to = Math.max(0, Math.min(f.queue.length - 1, f.idx + dir));
        if (to !== f.idx || f.errors) this._show(to);
        else this._schedule();
      } finally {
        f.stepping = false;
      }
    }

    async _show(idx) {
      const f = this.frame;
      const item = f.queue[idx];
      if (!item) return;
      f.idx = idx;
      const token = (f.token = (f.token || 0) + 1);
      const img = new Image();
      try {
        img.src = await this.screens.get(this.hass, item.key, "screen");
        await img.decode();
      } catch (e) {
        if (this.frame !== f || token !== f.token) return;
        // Spring et billede over, der ikke kan hentes. Er forbindelsen væk, ventes der længere.
        f.errors += 1;
        if (f.errors >= 4) this._message("Ingen forbindelse til billederne lige nu. Der prøves igen.");
        f.timer = setTimeout(() => this.step(1), f.errors < 4 ? 400 : 20000);
        return;
      }
      if (this.frame !== f || token !== f.token) return;
      f.errors = 0;
      this._message("");
      this._swap(img, item);
      if (!f.single && f.queue.length - idx < 8) this._more();
      this._schedule();
      const next = f.queue[idx + 1];
      if (next) setTimeout(() => this.frame === f && this.screens.get(this.hass, next.key, "screen").catch(() => {}), 600);
    }

    _swap(img, item) {
      const f = this.frame;
      const fit = f.single || !fits(f.el.getBoundingClientRect(), img);
      const layer = document.createElement("div");
      layer.className = `layer${fit ? " fit" : ""}`;
      if (fit) layer.appendChild(blurred(img));
      const mv = document.createElement("div");
      mv.className = "mv";
      mv.appendChild(img);
      layer.appendChild(mv);
      f.el.querySelector(".stack").appendChild(layer);
      const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
      const old = f.layer;
      f.layer = { layer, move: null };
      if (this.settings.kenburns && !calm && !f.single) {
        // Forskydningen holdes under kanten, som forstørrelsen giver, så der aldrig ses sort
        const r = (n) => (Math.random() * 2 - 1) * n;
        const near = fit ? "translate(0,0) scale(1)" : `translate(${r(1.4)}%,${r(1.4)}%) scale(1.03)`;
        const far = fit ? "translate(0,0) scale(1.05)" : `translate(${r(4)}%,${r(3)}%) scale(1.15)`;
        const zoomIn = Math.random() < 0.6;
        f.layer.move = mv.animate([{ transform: zoomIn ? near : far }, { transform: zoomIn ? far : near }], {
          duration: this.settings.interval * 1000 + FADE * 2, easing: "cubic-bezier(.35,.1,.65,.9)", fill: "forwards",
        });
        if (!f.playing) f.layer.move.pause();
      }
      const fade = layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 300 : old ? FADE : 900, easing: "cubic-bezier(.45,.05,.35,1)", fill: "forwards" });
      const done = () => old?.layer.remove();
      fade.onfinish = done;
      setTimeout(done, FADE + 500);
      const title = item.title || item.album || "";
      const ago = yearsAgo(item);
      const sub = [dateText(item), item.title && item.album !== item.title ? item.album : ""].filter(Boolean).join(" · ");
      f.el.querySelector(".txt").innerHTML = `${ago ? `<em>${ago}</em>` : ""}<b>${esc(title)}</b><span>${esc(sub)}</span>`;
      this._controls();
    }

    _schedule() {
      const f = this.frame;
      clearTimeout(f.timer);
      if (f.single) f.timer = setTimeout(() => this.stop(), SINGLE_TIME);
      else if (f.playing) f.timer = setTimeout(() => this.step(1), this.settings.interval * 1000);
    }
    _message(text) {
      const f = this.frame;
      f.el.querySelector(".msg")?.remove();
      if (text === "") return;
      const m = document.createElement("div");
      m.className = "msg";
      m.textContent = text || (f.failed ? "Ingen forbindelse til billederne lige nu. Der prøves igen." : { albums: "Vælg først nogle album til fotorammen", favourites: "Der er ingen favoritter endnu", day: "Ingen billeder fra dagene omkring i dag" }[f.scope.source] || "Billederne er ikke hentet endnu");
      f.el.appendChild(m);
      if (!text) f.timer = setTimeout(() => this.step(1), 20000);
    }
    _time() {
      const f = this.frame, d = new Date();
      f.el.querySelector(".time").textContent = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
      f.el.classList.toggle("noinfo", !this.settings.info && !f.single);
      const { night_start: a, night_end: b } = this.host.cfg?.screensaver || {};
      const h = d.getHours();
      const night = f.saver && (a > b ? h >= a || h < b : h >= a && h < b);
      f.el.style.filter = night ? "brightness(.35)" : "";
    }
    _controls() {
      const f = this.frame, item = f.queue[f.idx];
      const b = (a, icon, label, cls = "") => `<button data-f="${a}" class="${cls}" aria-label="${label}">${icon}</button>`;
      const fav = b("fav", IC.heart(23), "Favorit", item?.fav ? "on" : "");
      const share = b("share", `${IC.share(22)}Del`, "Del billedet", "sh");
      if (f.single) {
        const n = f.queue.length;
        f.el.querySelector(".ctl").innerHTML = n > 1
          ? b("prev", IC.prev(26), "Forrige favorit") + `<span class="nr">${f.idx + 1} af ${n}</span>` + b("next", IC.next(26), "Næste favorit") + fav + share
          : fav + share;
        return;
      }
      f.el.querySelector(".ctl").innerHTML = b("shuffle", IC.shuffle(22), "Bland", f.shuffle ? "on" : "") + b("prev", IC.prev(26), "Forrige")
        + b("toggle", f.playing ? IC.pause(26) : IC.play(26), f.playing ? "Pause" : "Afspil", "pp") + b("next", IC.next(26), "Næste")
        + fav + b("share", IC.share(23), "Del billedet") + b("interval", `${IC.clock(18)}${secs(this.settings.interval)}`, "Skift interval", "iv");
    }
    _ui() {
      const f = this.frame;
      f.el.classList.add("ui");
      clearTimeout(f.hide);
      if (f.single) return; // knapperne bliver stående ved et minde
      f.hide = setTimeout(() => f.el.classList.remove("ui"), 4500);
    }

    async _control(a) {
      const f = this.frame;
      if (a === "close") return this.stop();
      this._ui();
      if (a === "prev") return this.step(-1);
      if (a === "next") return this.step(1);
      if (a === "share") return this._share();
      if (a === "toggle") {
        f.playing = !f.playing;
        if (f.playing) f.layer?.move?.play();
        else f.layer?.move?.pause();
        this._schedule();
      } else if (a === "interval") {
        this.save({ interval: INTERVALS[(INTERVALS.indexOf(this.settings.interval) + 1) % INTERVALS.length] });
        this._schedule();
      } else if (a === "fav") {
        const item = f.queue[f.idx];
        if (!item) return;
        const saved = this.favourite("photo", item);
        this._controls();
        await saved;
        if (this.frame !== f) return;
      } else if (a === "shuffle") {
        f.shuffle = !f.shuffle;
        if (!f.fixed) this.save({ shuffle: f.shuffle });
        // Behold billedet på skærmen, og byg køen op igen efter det
        await f.loading;
        if (this.frame !== f) return;
        f.queue = f.queue.slice(f.idx, f.idx + 1);
        f.idx = f.queue.length - 1;
        f.first = -f.queue.length;
        await this._more();
        if (this.frame !== f) return;
      }
      this._controls();
    }

    // Selve billedfilen deles; der laves aldrig et link, som andre kan åbne.
    // Browseren har kun en delemenu over https. Over http hentes filen i stedet: Home Assistant-appen
    // og Safari viser så den hentede fil med deres egen Del-knap.
    async _share() {
      const f = this.frame, item = f.queue[f.idx];
      if (!item || f.sharing) return;
      f.sharing = true;
      if (f.single) this._schedule();
      else if (f.playing) await this._control("toggle"); // billedet må ikke skifte imens
      try {
        const blob = await (await fetch(await this.screens.get(this.hass, item.key, "screen"))).blob();
        const name = `billede${item.taken ? `-${item.taken.slice(0, 10)}` : ""}.${{ "image/png": "png", "image/gif": "gif", "image/webp": "webp" }[blob.type] || "jpg"}`;
        const file = new File([blob], name, { type: blob.type || "image/jpeg" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file] });
          return;
        }
        // Adressen er underskrevet af Home Assistant, virker kun på hjemmets netværk og udløber efter et minut
        const { path } = await this.hass.callWS({ type: "auth/sign_path", path: `/api/${API}/image/${item.key}/screen`, expires: 60 });
        const a = document.createElement("a");
        a.href = path;
        a.download = name;
        a.target = "_blank";
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        a.remove();
        this._tip("Billedet hentes. Tryk på Del ved det hentede billede, og vælg Beskeder, Mail eller Messenger.<br>Du kan også holde fingeren på billedet.");
      } catch (e) {
        if (e?.name !== "AbortError") this._tip("Billedet kunne ikke deles lige nu"); // AbortError: brugeren lukkede delemenuen
      } finally {
        f.sharing = false;
      }
    }
    _tip(html) {
      const f = this.frame;
      if (!f) return;
      f.el.querySelector(".tip")?.remove();
      const t = document.createElement("div");
      t.className = "tip glass";
      t.setAttribute("role", "status");
      t.innerHTML = html;
      f.el.appendChild(t);
      setTimeout(() => t.remove(), 15000);
    }

    _gestures(el) {
      let from = null;
      el.addEventListener("pointerdown", (e) => (from = { x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" }));
      // Med mus ville browseren ellers trække i selve billedet i stedet for at bladre
      el.addEventListener("dragstart", (e) => from?.mouse && e.preventDefault());
      el.addEventListener("click", (e) => {
        e.stopPropagation(); // trykket må ikke ramme familieskærmen bagved
        const b = e.target.closest("[data-f]");
        const f = this.frame;
        if (!f) return;
        const dx = from ? e.clientX - from.x : 0;
        if (b) this._control(b.dataset.f);
        else if (Math.abs(dx) > 60) return;
        else if (f.saver) this.stop();
        else if (el.classList.contains("ui")) el.classList.remove("ui");
        else this._ui();
      });
      el.addEventListener("pointerup", (e) => {
        const dx = from ? e.clientX - from.x : 0, dy = from ? e.clientY - from.y : 0;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) this.step(dx < 0 ? 1 : -1);
      });
    }
    _onKey(e) {
      const a = { ArrowLeft: "prev", ArrowRight: "next", " ": "toggle", Escape: "close" }[e.key];
      if (!a || !this.frame) return;
      e.preventDefault();
      this._control(a);
    }
  }

  globalThis.FSPhotos = FSPhotos;
})();
