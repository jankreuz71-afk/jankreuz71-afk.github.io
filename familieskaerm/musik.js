/*
 * Familieskærm – Spotify og radio
 * Én lang side, der kun kræver rulning: afspiller og kø til venstre, hele biblioteket til højre.
 * Bruger integrationen familie_spotify (bibliotek og søgning), Home Assistants radio_browser
 * (radiostationer) og Sonos (kø, sovetimer). Findes noget af det ikke, skjules den del.
 * Indlæses af loader.js og bruges af familieskaerm.js som globalThis.FSMusik.
 */
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const safeUrl = (u) => (typeof u === "string" && /^(https?:\/\/|\/|data:image\/)/.test(u) ? u : null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const mix = (l) => [...l].map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const uniq = (l, key) => { const seen = new Set(); return l.filter((x) => !seen.has(key(x)) && seen.add(key(x))); };

  const type = (it) => /(track|episode|playlist|album|artist|show|radio)$/.exec(it?.media_content_type || "")?.[1] || "";
  const isTrack = (it) => /^(track|episode)$/.test(type(it));
  const uriOf = (it) => {
    if (it?.uri) return it.uri;
    try { return /spotify:\w+:\w+$/.exec(decodeURIComponent(it?.media_content_id || ""))?.[0] || null; } catch (e) { return null; }
  };
  // Sonos afviser (fejl 800) navne med &, < og >, når de ikke er skrevet som XML
  const listName = (it) => ({ title: it.title.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") });
  const mainArtist = (it) => (type(it) === "artist" ? it.title : (it.subtitle || "").split(", ")[0]);

  // Kun fornavnet, så der er plads på knapperne
  const firstName = (n) => (n || "").trim().split(/\s+/)[0];

  const QUEUE_MAX = 100; // så mange løse sange lægges højst i køen ad gangen
  const RADIO_KEY = "fs_radio_brugt";
  const NAME_KEY = "fs_radio_navne";
  const SLEEP_KEY = "fs_sovetimer";
  const WHO_KEY = "fs_musik_person"; // "main", "all" eller den ekstra kontos id
  const PERIOD_KEY = "fs_musik_periode";
  // Spotify oplyser kun rækkefølgen, ikke antal afspilninger, og kun for disse tre perioder
  const PERIODS = [["top_short", "4 uger"], ["top", "Halvt år"], ["top_long", "1 år"]];
  const KINDS = ["recent", "playlists", "artists", "albums", "shows", "liked", "top", "top_short", "top_long"];
  const SECTIONS = [
    ["recent", "Senest spillet"], ["top", "Mest spillede"], ["radio", "Radio"], ["playlists", "Playlister"], ["mood", "Stemning"], ["artists", "Kunstnere"],
    ["albums", "Album"], ["shows", "Podcast"], ["liked", "Likede sange"],
  ];
  const MOODS = [
    ["Jul", "julemusik", "#885359"], ["Hygge", "hygge", "#a6984f"], ["Fest", "fest hits", "#6d8883"], ["Middag", "middagsmusik", "#737b70"],
    ["Morgen", "morgenmusik", "#5f8c98"], ["Dansk", "danske hits", "#885359"], ["80'er", "80er hits", "#6d8883"], ["90'er", "90er hits", "#a6984f"],
    ["Rock", "rock classics", "#737b70"], ["Fokus", "focus instrumental", "#5f8c98"], ["Træning", "workout", "#885359"], ["Jazz", "jazz", "#a6984f"],
    ["Børn", "børnemusik", "#6d8883"], ["Sommer", "sommerhits", "#5f8c98"],
  ];
  const FIRST = ["dr p3", "dr p1", "dr p2", "dr p6", "dr p8", "nova", "the voice", "radio 100", "radio4", "radio 4", "skala", "myrock", "pop fm", "classic fm", "dr nyheder", "dr p4", "dr p5"];

  const svg = (d, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const GRIP = svg('<path d="M5 8.5h14M5 12h14M5 15.5h14"/>', 16);
  const I = {
    play: (s) => svg('<path fill="currentColor" stroke="none" d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.4-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z"/>', s),
    pause: (s) => svg('<path stroke-width="4" d="M8.5 7v10M15.5 7v10"/>', s),
    prev: (s) => svg('<path fill="currentColor" d="M18 6.5v11L9.5 12z"/><path d="M6.5 6v12"/>', s),
    next: (s) => svg('<path fill="currentColor" d="M6 6.5v11l8.5-5.5z"/><path d="M17.5 6v12"/>', s),
    shuffle: (s) => svg('<path d="M3.5 7h3.2c4.5 0 5.3 10 10 10h3.8M3.5 17h3.2c1.8 0 2.8-1.5 3.7-3.3M14.4 10C15.2 8.4 16.2 7 18 7h2.5M18 4.5 20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>', s),
    repeat: (s) => svg('<path d="M4.5 11V9.5A2.5 2.5 0 0 1 7 7h12.5M16.5 4l3 3-3 3M19.5 13v1.5A2.5 2.5 0 0 1 17 17H4.5M7.5 20l-3-3 3-3"/>', s),
    radio: (s) => svg('<circle cx="12" cy="12" r="1.8" fill="currentColor"/><path d="M8.3 15.7a5.2 5.2 0 0 1 0-7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4M5.5 18.5a9.2 9.2 0 0 1 0-13M18.5 5.5a9.2 9.2 0 0 1 0 13"/>', s),
    moon: (s) => svg('<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5 7.5 7.5 0 1 0 19 14.5z"/>', s),
    more: (s) => svg('<path stroke-width="3" d="M5.5 12h.01M12 12h.01M18.5 12h.01"/>', s),
    search: (s) => svg('<circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.5 15.5 4.5 4.5"/>', s),
    close: (s) => svg('<path d="m6 6 12 12M18 6 6 18"/>', s),
    back: (s) => svg('<path d="M15 5.5 8.5 12l6.5 6.5"/>', s),
    one: (s) => svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>', s),
    two: (s) => svg('<circle cx="9" cy="8.5" r="3.6"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0M15.5 5.2a3.6 3.6 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.3"/>', s),
    note: (s) => svg('<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>', s),
    vol: (s) => svg('<path fill="currentColor" d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.5a3.6 3.6 0 0 1 0 5M18 7a7 7 0 0 1 0 10"/>', s),
  };

  const CSS = `
  .mus { position:absolute; inset:0; }
  .mus [hidden] { display:none !important; }
  .mus button { touch-action:manipulation; }
  .mus .scr { overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .mus .scr::-webkit-scrollbar, .mus .shelf::-webkit-scrollbar, .mus .jump::-webkit-scrollbar { display:none; }
  .mus .now { left:0; top:0; width:486px; padding:16px 18px 0; display:flex; flex-direction:column; }
  .mus .lib { left:495px; top:0; width:753px; padding:0; }
  .mus .head { display:flex; gap:14px; align-items:center; flex:none; }
  .mus .cover { width:116px; height:116px; border-radius:14px; flex:none; overflow:hidden; background:var(--card2); display:flex; align-items:center; justify-content:center; color:#5d6966; }
  .mus .cover img, .mus .pic img { width:100%; height:100%; object-fit:cover; display:block; }
  .mus .ctl { display:flex; align-items:center; justify-content:space-between; margin-top:8px; flex:none; }
  .mus .rb { width:46px; height:46px; border-radius:23px; background:var(--card2); border:1px solid #333c3a; display:flex; align-items:center; justify-content:center; color:#dfe6e4; position:relative; flex:none; }
  .mus .rb.on { background:#8fb3ad; border-color:#8fb3ad; color:#10201d; }
  .mus .rb.off { opacity:.35; }
  .mus .rb.big { width:60px; height:60px; border-radius:30px; background:#8fb3ad; border-color:#8fb3ad; color:#fff; }
  .mus .rb b { position:absolute; right:7px; top:4px; font-size:10.5px; }
  .mus .rg { -webkit-appearance:none; appearance:none; display:block; width:100%; height:26px; margin:0; background:none; cursor:pointer; touch-action:none; outline:none; }
  .mus .rg::-webkit-slider-runnable-track { height:5px; border-radius:3px; background:linear-gradient(90deg,#8fb3ad var(--p,0%),#36423f var(--p,0%)); }
  .mus .rg::-webkit-slider-thumb { -webkit-appearance:none; width:18px; height:18px; margin-top:-6.5px; border-radius:50%; background:#f4f4f5; }
  .mus .rg::-moz-range-track { height:5px; border-radius:3px; background:linear-gradient(90deg,#8fb3ad var(--p,0%),#36423f var(--p,0%)); }
  .mus .rg::-moz-range-thumb { width:18px; height:18px; border:0; border-radius:50%; background:#f4f4f5; }
  .mus .rg:disabled { opacity:.4; }
  .mus .rg:disabled::-webkit-slider-thumb { opacity:0; }
  .mus .qhead { display:flex; justify-content:space-between; margin-top:10px; padding:9px 0 6px; border-top:1px solid var(--line); flex:none; }
  .mus .queue { flex:1; min-height:0; margin:0 -8px; padding:0 0 10px; }
  .mus .q { display:flex; align-items:center; height:44px; border-radius:10px; }
  .mus .q.cur { background:rgba(143,179,173,.16); }
  .mus .q > button:first-child { flex:1; min-width:0; height:44px; text-align:left; display:flex; align-items:center; gap:10px; padding-left:8px; }
  .mus .q i { width:24px; text-align:right; font-style:normal; font-size:12px; color:#8e9a97; flex:none; }
  .mus .q.cur i, .mus .q.cur b { color:#a9d0c9; }
  .mus .x { width:44px; height:44px; display:flex; align-items:center; justify-content:center; color:#93a09d; flex:none; }
  .mus .grip { width:38px; height:100%; display:flex; align-items:center; justify-content:center; color:#93a09d; flex:none; touch-action:none; cursor:grab; }
  .mus .queue.moving .q { transition:transform .15s; }
  .mus .queue.moving .q.drag { transition:none; position:relative; z-index:2; box-shadow:0 6px 18px rgba(0,0,0,.6); background-color:#33453f; }
  .mus .tt { min-width:0; flex:1; }
  .mus .tt b, .mus .tt small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .mus .tt b { font-size:13.5px; font-weight:600; }
  .mus .tt small { font-size:11.5px; color:var(--muted); }
  .mus { --who:0px; }
  .mus.has-who { --who:58px; }
  .mus .who { position:absolute; left:18px; right:18px; top:12px; height:50px; padding:3px; border-radius:25px; background:rgba(0,0,0,.35); border:1px solid #3a4a46; display:flex; gap:3px; z-index:2; }
  .mus .who button { flex:1 1 0; min-width:0; border-radius:22px; display:flex; align-items:center; justify-content:center; gap:9px; font-size:17px; font-weight:700; color:#a9b3b0; }
  .mus .who button.on { background:#8fb3ad; color:#10201d; }
  .mus .bar1 { position:absolute; left:0; right:0; top:var(--who); height:104px; padding:12px 18px 0; z-index:2; }
  .mus .find { position:relative; display:block; margin:0; }
  .mus .find > svg { position:absolute; left:14px; top:12px; color:#93a09d; pointer-events:none; }
  .mus .find input { width:100%; height:42px; border-radius:21px; border:1px solid #333c3a; background:var(--card2); color:#fff; font:inherit; font-size:16px; padding:0 46px 0 42px; outline:none; }
  .mus .find input:focus { border-color:#8fb3ad; }
  .mus .find input::-webkit-search-cancel-button { display:none; }
  .mus .find .x { position:absolute; right:0; top:-1px; }
  .mus .jump { display:flex; gap:4px; margin-top:8px; overflow-x:auto; }
  .mus .jump button { height:36px; padding:0 9px; border-radius:18px; font-size:12.5px; font-weight:600; color:#a9b3b0; white-space:nowrap; flex:none; }
  .mus .jump button.on { background:#2b3d39; color:#fff; }
  .mus .body { position:absolute; left:0; right:0; top:calc(104px + var(--who)); bottom:0; padding:0 18px 24px; }
  .mus .sec h3 { margin:0; padding:14px 0 9px; font-size:17px; font-weight:700; display:flex; align-items:baseline; gap:8px; }
  .mus .sec h3 small { font-size:12px; font-weight:500; color:var(--muted); }
  .mus .grid { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:14px 12px; }
  .mus .shelf { display:flex; gap:12px; overflow-x:auto; overscroll-behavior-x:contain; margin:0 -18px; padding:0 18px; scrollbar-width:none; }
  .mus .shelf > .t { width:109px; flex:none; }
  .mus .t { position:relative; min-width:0; }
  .mus .t > button:first-child { display:block; width:100%; text-align:left; }
  .mus .pic { display:flex; align-items:center; justify-content:center; width:100%; aspect-ratio:1; border-radius:11px; overflow:hidden; background:#22302d; color:#6f827d; }
  .mus .pic.round { border-radius:50%; }
  .mus .pic.st { background:#e9ebe6; color:#45605a; font-size:15px; font-weight:700; text-align:center; padding:6px; }
  .mus .pic.st img { object-fit:contain; }
  .mus .t .tt { margin-top:5px; }
  .mus .t .go { position:absolute; right:3px; top:62px; width:44px; height:44px; display:flex; align-items:center; justify-content:center; }
  .mus .t .go span { width:34px; height:34px; border-radius:50%; background:#8fb3ad; color:#fff; display:flex; align-items:center; justify-content:center; box-shadow:0 2px 8px rgba(0,0,0,.35); }
  .mus .t.cur .pic { box-shadow:0 0 0 2.5px #c9b866; }
  .mus .m { flex:none; height:62px; min-width:112px; padding:0 16px; border-radius:12px; font-size:15px; font-weight:700; text-align:left; color:#fff; }
  .mus .rows { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 14px; }
  .mus .r { display:flex; align-items:center; min-width:0; height:50px; content-visibility:auto; contain-intrinsic-size:auto 50px; }
  .mus .r > button:first-child { flex:1; min-width:0; height:50px; display:flex; align-items:center; gap:10px; text-align:left; }
  .mus .r .pic { width:40px; height:40px; border-radius:7px; flex:none; }
  .mus .r.cur b { color:#a9d0c9; }
  .mus .rank { display:grid; grid-template-rows:repeat(4,auto); grid-auto-flow:column; grid-auto-columns:344px; gap:0 16px; }
  .mus .rank .r > button:first-child i { width:25px; flex:none; text-align:right; font-style:normal; font-size:15px; font-weight:700; color:#c9b866; }
  .mus .opt { display:flex; align-items:center; gap:8px; margin-bottom:8px; }
  .mus .per { display:flex; margin-left:auto; border-radius:20px; background:rgba(0,0,0,.3); }
  .mus .per button { height:40px; padding:0 14px; border-radius:20px; font-size:13px; font-weight:600; color:#a9b3b0; white-space:nowrap; }
  .mus .per button.on { background:#2b3d39; color:#fff; }
  .mus .sub { position:absolute; inset:0; z-index:3; background:var(--cardbg); border-radius:16px; }
  .mus .sub .top { display:flex; align-items:center; gap:8px; height:66px; padding:0 18px; }
  .mus .sub .top .tt b { font-size:17px; font-weight:700; }
  .mus .sub .body { top:66px; }
  .mus .pb { height:42px; padding:0 15px; border-radius:21px; display:flex; align-items:center; gap:7px; font-size:13.5px; font-weight:600; background:var(--card2); border:1px solid #333c3a; flex:none; }
  .mus .pb.p { background:#8fb3ad; border-color:#8fb3ad; color:#fff; }
  .mus .msg { padding:18px 0; font-size:14px; color:var(--muted); }
  .mus .veil { position:absolute; inset:0; z-index:8; background:rgba(0,0,0,.5); border-radius:16px; }
  .mus .menu { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); width:360px; max-height:100%; padding:16px; border-radius:18px; background:#1f2b28; border:1px solid #3a4a46; box-shadow:0 20px 60px rgba(0,0,0,.55); }
  .mus .menu h4 { margin:0 0 10px; font-size:15px; font-weight:700; }
  .mus .menu button { display:flex; align-items:center; gap:10px; width:100%; height:48px; padding:0 14px; margin-top:6px; border-radius:12px; background:rgba(255,255,255,.06); font-size:14.5px; font-weight:600; text-align:left; }
  .mus .menu .g { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; }
  .mus .menu .g button { justify-content:center; padding:0; margin:0; }
  .mus .menu button.on { background:#8fb3ad; color:#10201d; }
  `;

  class FSMusik {
    constructor(host) {
      this.host = host;
      this.lists = {};
      this.sig = {};
      this.subs = [];
      this.stations = null;
      this.queue = [];
    }
    get rowH() { return 44; }
    get hass() { return this.host.hass; }
    get full() { return !!this.host._fsSpotify; }

    // ================================================================ opbygning
    // Kaldes ved hver gentegning af skærmen. Siden beholder sin egen DOM, så rulningen aldrig springer
    mount(parent) {
      if (!this.root) this._build();
      if (this.root.parentNode !== parent) {
        this._style("mus-css", CSS);
        parent.replaceChildren(this.root);
        this.root.querySelectorAll("[data-keep]").forEach((el) => { el.scrollTop = el._top || 0; });
        clearInterval(this._tick);
        this._tick = setInterval(() => (this.root.isConnected ? this._progress() : clearInterval(this._tick)), 1000);
        this._loadStations();
        for (const k of ["playlists", "artists", "albums", "shows"]) this.sig["s" + k] = null;
      }
      this.update();
    }

    _style(id, css) {
      const sr = this.host.shadowRoot;
      if (sr.querySelector(`#${id}`)) return;
      const s = document.createElement("style");
      s.id = id;
      s.textContent = css;
      sr.appendChild(s);
    }

    // Jukeboxen (jukebox.js) arver alt herfra og har kun sit eget udseende: _html, _cover, _volume og _speakers
    _html() {
      return `<div class="card now">
          <div class="head"><div class="cover"></div><div class="tt" style="align-self:stretch;display:flex;flex-direction:column">
            <span class="lbl" data-k="state"></span><b data-k="title" style="font-size:19px;font-weight:700;margin-top:5px"></b><small data-k="artist" style="font-size:13.5px"></small>
            <span style="display:flex;gap:6px;margin-top:auto"><button class="pb" data-m="songradio" style="height:38px;padding:0 13px">${I.radio(16)} Radio</button><button class="pb" data-m="sleep" style="height:38px;padding:0 13px">${I.moon(16)} <span data-k="sleep"></span></button></span></div></div>
          <input class="rg" type="range" min="0" max="100" value="0" data-r="seek" aria-label="Sted i sangen" style="margin-top:8px;flex:none">
          <div class="between muted" style="font-size:12px;flex:none"><span data-k="pos"></span><span data-k="dur"></span></div>
          <div class="ctl"><button class="rb" data-m="shuffle" aria-label="Bland">${I.shuffle(19)}</button><button class="rb" data-m="cmd" data-v="media_previous_track" aria-label="Forrige">${I.prev(19)}</button>
            <button class="rb big" data-m="cmd" data-v="media_play_pause" data-k="play" aria-label="Afspil eller pause"></button>
            <button class="rb" data-m="cmd" data-v="media_next_track" aria-label="Næste">${I.next(19)}</button><button class="rb" data-m="repeat" aria-label="Gentag">${I.repeat(19)}<b></b></button></div>
          <div class="row" style="gap:10px;margin-top:8px;flex:none"><span class="muted" style="height:18px">${I.vol(18)}</span><input class="rg" type="range" min="0" max="100" data-r="vol" aria-label="Lydstyrke"><span class="muted" data-k="vol" style="font-size:12px;width:36px;text-align:right"></span></div>
          <div class="qhead"><span class="lbl">Kø</span><span class="muted" data-k="qinfo" style="font-size:12px"></span></div>
          <div class="queue scr" data-keep></div></div>
        <div class="card lib">${this._libHtml()}</div>
        <div data-k="spk"></div>
        <div data-k="menu"></div>`;
    }
    _libHtml() {
      return `
          <div class="who" data-k="who" role="group" aria-label="Hvis musik" hidden></div>
          <div class="bar1"><form class="find">${I.search(18)}<input type="search" placeholder="Søg efter sange, kunstnere, playlister, podcasts og radio" enterkeyhint="search" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Søg"><button type="button" class="x" data-m="clear" aria-label="Ryd søgning" hidden>${I.close(18)}</button></form>
            <div class="jump">${SECTIONS.map(([k, l]) => `<button data-m="jump" data-v="${k}">${l}</button>`).join("")}</div></div>
          <div class="body scr" data-keep data-k="body">${SECTIONS.map(([k]) => `<section class="sec" data-s="${k}" hidden></section>`).join("")}<div class="msg" data-k="wait">Henter fra Spotify …</div></div>
          <div class="body scr" data-k="found" style="top:calc(62px + var(--who))" hidden></div>
          <div class="sub" data-k="sub" hidden></div>`;
    }

    _build() {
      const el = (this.root = document.createElement("div"));
      el.className = "mus";
      el.innerHTML = this._html();
      this.k = Object.fromEntries([...el.querySelectorAll("[data-k]")].map((x) => [x.dataset.k, x]));
      this.input = el.querySelector(".find input");
      this.qEl = el.querySelector(".queue");

      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-m]");
        if (b) this._act(b.dataset, b);
        else if (e.target.classList.contains("veil")) this._menu(null);
      });
      // Et felt med fokus stopper gentegning af skærmen, så slip det, når der trykkes et andet sted
      el.addEventListener("pointerdown", (e) => { if (e.target.tagName !== "INPUT") this.host.shadowRoot.activeElement?.blur?.(); });
      el.addEventListener("scroll", (e) => {
        const t = e.target;
        if (t.dataset?.keep !== undefined) t._top = t.scrollTop;
        if (t === this.k.body) this._spy();
      }, true);
      this.qEl.addEventListener("pointerdown", (e) => this._dragStart(e));
      for (const n of ["pointerdown", "wheel"]) this.qEl.addEventListener(n, () => { this._qTouched = Date.now(); }, { passive: true });
      el.addEventListener("error", (e) => {
        if (e.target.tagName !== "IMG") return;
        const p = e.target.parentNode;
        if (p?.dataset?.name) p.textContent = p.dataset.name;
        else e.target.remove();
      }, true);
      el.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); e.stopPropagation(); this.input.blur(); this._search(this.input.value); });
      this.input.addEventListener("input", () => {
        clearTimeout(this._typing);
        this._typing = setTimeout(() => this._search(this.input.value), 450);
      });
      el.addEventListener("input", (e) => {
        const r = e.target.dataset?.r;
        if (!r) return;
        this._drag = r;
        e.target.style.setProperty("--p", `${(e.target.value / e.target.max) * 100}%`);
        if (r === "vol") this.k.vol.textContent = `${e.target.value}%`;
        else this.k.pos.textContent = time(+e.target.value);
      });
      el.addEventListener("change", (e) => {
        const r = e.target.dataset?.r;
        if (!r) return;
        this._drag = null;
        e.target.blur();
        if (r === "vol") this.host._setVol(this.host.player(), +e.target.value);
        else {
          this._seeked = { v: +e.target.value, t: Date.now() };
          this._try(() => this._svc("media_player", "media_seek", { entity_id: this._id(), seek_position: +e.target.value }));
        }
      });
    }

    // ================================================================ afspiller
    // Kø, bland og afspilning hører til den højttaler, der styrer gruppen
    _id() {
      const p = this.host.player();
      return this.host.a(p, "group_members")?.[0] || p;
    }
    _isSonos(id = this._id()) { return this.host._sonosList().some((x) => x.entity === id); }
    _attr() { return this.host.s(this._id())?.attributes || {}; }
    _isRadio(a = this._attr()) { return this._isSonos() && /^(x-rincon-mp3radio|x-sonosapi-(stream|radio|hls)|aac:|hls|https?:)/.test(a.media_content_id || ""); }
    // Radio og tv har ingen kø, og højttaleren afviser i stilhed at blande dem
    _canShuffle() {
      const a = this._attr();
      return this._isSonos() ? a.queue_position != null && !this._isRadio(a) : !!((a.supported_features || 0) & 32768);
    }
    _isConn(id = this._id()) { return id === "connect.computer"; } // computeren, der styres gennem Spotify Connect
    async _svc(domain, service, data) { if (this._isConn(data?.entity_id)) return this.host._connCall(service, data); return this.hass.callService(domain, service, data); }
    async _try(fn) {
      try { return await fn(); } catch (e) { this.host._toast(e?.message || "Det lykkedes ikke"); }
    }
    async _getQueue(id) {
      const r = await this.hass.callWS({ type: "call_service", domain: "sonos", service: "get_queue", service_data: {}, target: { entity_id: id }, return_response: true });
      return r?.response?.[id] || [];
    }

    update() {
      this.host._connPoll();
      const h = this.host, id = this._id(), a = this._attr(), st = h.v(id), playing = st === "playing";
      const put = (k, v) => { if (this.k[k].textContent !== v) this.k[k].textContent = v; };
      const can = this._canShuffle(), radio = this._isRadio(a), sta = radio ? this._station(id, a) : null;
      const name = h._speakerList().find((x) => x.entity === id)?.name;
      put("state", `${playing ? "Spiller" : "Pause"}${name ? ` · ${name}` : ""}`);
      put("title", sta?.title || a.media_title || a.media_channel || (a.source === "TV" ? "TV" : "Intet afspilles"));
      put("artist", radio ? [a.media_title, (a.media_artist || "").replace(/^[\s/]+/, "")].filter(Boolean).join(" · ") || "Direkte radio" : a.media_artist || (a.media_channel !== a.media_title && a.media_channel) || (a.media_title ? "" : "Vælg noget til højre"));
      const pic = safeUrl(a.entity_picture) || safeUrl(sta?.thumbnail) || "";
      if (this.sig.pic !== pic) {
        this.sig.pic = pic;
        this._cover(pic ? `<img src="${esc(pic)}" alt="">` : I.note(44));
      }
      if (this.sig.play !== playing) { this.sig.play = playing; this.k.play.innerHTML = playing ? I.pause(24) : I.play(24); }
      const want = (k, v) => (this._want?.[k] && Date.now() - this._want[k].t < 4000 ? this._want[k].v : v);
      const sh = this.root.querySelector('[data-m="shuffle"]'), on = can && !!want("shuffle", a.shuffle);
      sh.classList.toggle("on", on);
      sh.classList.toggle("off", !can);
      sh.setAttribute("aria-pressed", on);
      const rep = this.root.querySelector('[data-m="repeat"]'), rv = can ? want("repeat", a.repeat) || "off" : "off";
      rep.classList.toggle("on", rv !== "off");
      rep.classList.toggle("off", !can);
      rep.lastElementChild.textContent = rv === "one" ? "1" : "";
      this.root.querySelector('[data-m="songradio"]').hidden = !this.full || !a.media_artist || radio;
      this._sleepText();
      this._volume();
      this._progress();

      this._speakers();

      const track = [id, a.media_title, a.media_content_id].join("|");
      if (this.sig.track !== track) { this.sig.track = track; this._marks(); }
      const q = this._isSonos(id) ? [id, a.queue_size, a.media_playlist, a.media_content_id, a.shuffle].join("|") : id;
      if (this.sig.q !== q) {
        this.sig.q = q;
        clearTimeout(this._qt);
        this._qt = setTimeout(() => this._loadQueue(id), 700);
      }
      const qs = [a.queue_position, a.media_title, on, radio, this.queue.length].join("|");
      if (this.sig.qs !== qs) { this.sig.qs = qs; this._drawQueue(); }
      this._library();
    }

    _cover(html) { this.root.querySelector(".cover").innerHTML = html; }
    _volume() {
      if (this._drag !== "vol") {
        const v = this.host._vol(this.host.player()), r = this.root.querySelector('[data-r="vol"]');
        r.value = v;
        r.style.setProperty("--p", `${v}%`);
        this.k.vol.textContent = `${v}%`;
      }
    }
    _speakers() {
      const h = this.host;
      // Højttalerne i bunden er skærmens egne; de tegnes kun om, når noget er ændret
      const spk = h._sonosList(), H = spk.length ? 531 : 648;
      this.root.querySelectorAll(".now,.lib").forEach((c) => { c.style.height = `${H}px`; });
      const bar = spk.length ? h._sonosBar(h.player(), spk) : "";
      if (this.sig.spk !== bar) {
        this.sig.spk = bar;
        const x = this.k.spk.firstElementChild?.scrollLeft;
        this.k.spk.innerHTML = bar;
        if (x) this.k.spk.firstElementChild.scrollLeft = x;
      }
    }

    _progress() {
      const a = this._attr(), dur = a.media_duration || 0, r = this.root.querySelector('[data-r="seek"]');
      if (this._drag === "seek") return;
      let pos = a.media_position || 0;
      const at = new Date(a.media_position_updated_at || 0).getTime();
      if (this._seeked && this._seeked.t > at && Date.now() - this._seeked.t < 5000) pos = this._seeked.v;
      else if (this.host.v(this._id()) === "playing" && at) pos += (Date.now() - at) / 1000;
      pos = Math.max(0, Math.min(pos, dur));
      r.disabled = !dur;
      r.max = dur || 100;
      r.value = pos;
      r.style.setProperty("--p", `${dur ? (pos / dur) * 100 : 0}%`);
      this.k.pos.textContent = dur ? time(pos) : "";
      this.k.dur.textContent = dur ? time(dur) : a.media_title && this._isSonos() ? "Direkte" : "";
    }

    // Nummeret, der spiller. Efter en ændring regner vi det selv ud, til Sonos har meldt det nye
    _cur(a) {
      const c = this._curNow;
      return c && c.was === a.queue_position && c.track === a.media_content_id && Date.now() - c.t < 6000 ? c.v : a.queue_position - 1;
    }
    // Flyt (to = ny plads) eller fjern (to = null) en sang. Vises straks og sendes én ad gangen,
    // så numrene altid passer med køen i højttaleren, også når der trykkes hurtigt
    _qEdit(id, from, to, send) {
      if (!this.queue[from]) return;
      const a = this._attr();
      let v = this._cur(a);
      const [x] = this.queue.splice(from, 1);
      if (to != null) this.queue.splice(to, 0, x);
      if (from === v && to != null) v = to;
      else v += (to != null && to <= v - (from < v) ? 1 : 0) - (from < v ? 1 : 0);
      this._curNow = { v, was: a.queue_position, track: a.media_content_id, t: Date.now() };
      this._qTouched = Date.now();
      this._drawQueue();
      this._qWait = (this._qWait || 0) + 1;
      this._qOps = (this._qOps || Promise.resolve()).then(async () => {
        if (this._qFail) return; // en tidligere ændring slog fejl, så numrene passer ikke længere
        try { await send(); } catch (e) { this._qFail = true; this.host._toast(e?.message || "Køen kunne ikke ændres"); }
      }).then(() => {
        if (--this._qWait) return;
        if (this._qFail) this._curNow = null;
        this._qFail = false;
        this._loadQueue(id);
      });
    }
    // Flytning kræver familie_spotify 1.1 i Home Assistant. Uden den vises håndtagene ikke
    async _probeMove(id) {
      if (this.canMove != null || !this.full) return;
      this.canMove = false;
      try { await this.hass.callWS({ type: "familie_spotify/queue_move", entity_id: id, from: 0, to: 0 }); this.canMove = true; } catch (e) { if (e?.code !== "unknown_command") this.canMove = null; }
      if (this.canMove) this._drawQueue();
    }
    _dragStart(e) {
      const grip = e.target.closest(".grip");
      if (!grip || this._qDrag || e.button > 0) return;
      e.preventDefault();
      const q = this.qEl, row = grip.parentNode, rows = [...q.children], from = rows.indexOf(row), H = this.rowH, id = this._id();
      const zoom = q.getBoundingClientRect().height / q.offsetHeight || 1, y0 = e.clientY, top0 = q.scrollTop;
      let y = y0, to = from;
      this._qDrag = true;
      q.classList.add("moving");
      row.classList.add("drag");
      const place = () => {
        const d = Math.max(-from * H, Math.min((rows.length - 1 - from) * H, (y - y0) / zoom + q.scrollTop - top0));
        to = from + Math.round(d / H);
        row.style.transform = `translateY(${d}px)`;
        rows.forEach((r, i) => { if (r !== row) r.style.transform = i > from && i <= to ? `translateY(${-H}px)` : i < from && i >= to ? `translateY(${H}px)` : ""; });
      };
      // Holdes sangen ved kanten, ruller køen med
      const roll = setInterval(() => {
        const b = q.getBoundingClientRect(), up = b.top + H * zoom - y, down = y - (b.bottom - H * zoom);
        if (up > 0 || down > 0) { q.scrollTop += (up > 0 ? -1 : 1) * Math.min(14, 3 + Math.max(up, down) / 4); place(); }
      }, 16);
      const move = (ev) => { if (ev.pointerId === e.pointerId) { y = ev.clientY; place(); } };
      const end = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        clearInterval(roll);
        ["pointermove", "pointerup", "pointercancel"].forEach((n) => window.removeEventListener(n, n === "pointermove" ? move : end, true));
        this._qDrag = false;
        this._qTouched = Date.now();
        q.classList.remove("moving");
        if (ev.type === "pointerup" && to !== from && id === this._id()) this._qEdit(id, from, to, () => this.hass.callWS({ type: "familie_spotify/queue_move", entity_id: id, from, to }));
        else this._drawQueue();
      };
      window.addEventListener("pointermove", move, true);
      window.addEventListener("pointerup", end, true);
      window.addEventListener("pointercancel", end, true);
    }

    async _loadQueue(id) {
      this._probeMove(id);
      const run = (this._qRun = (this._qRun || 0) + 1);
      let q = [];
      if (this._isSonos(id)) try { q = await this._getQueue(id); } catch (e) { q = this.queue; }
      if (run !== this._qRun || this._qWait || this._qDrag) return; // hentes igen, når ændringen er sendt
      this.queue = q;
      this._drawQueue();
    }
    _drawQueue() {
      if (this._qDrag) return; // tegnes, når sangen er sluppet
      const a = this._attr(), can = this._canShuffle(), on = can && a.shuffle, n = this.queue.length;
      const cur = can ? this._cur(a) : -1;
      this.k.qinfo.textContent = !can ? (n ? "Radio eller tv spiller uden kø" : "") : n ? `${a.queue_position} af ${n}${on ? " · blandet" : ""}` : "";
      this.qEl.innerHTML = n
        ? this.queue.map((x, i) => `<div class="q${i === cur ? " cur" : ""}"><button data-m="qplay" data-v="${i}"><i>${i === cur ? "♪" : i + 1}</i><span class="tt"><b>${esc(x.media_title || "Ukendt")}</b><small>${esc(x.media_artist || "")}</small></span></button>${this.canMove && n > 1 ? `<button class="grip" aria-label="Flyt ${esc(x.media_title)}">${GRIP}</button>` : ""}<button class="x" data-m="qdel" data-v="${i}" aria-label="Fjern ${esc(x.media_title)} fra køen">${I.close(15)}</button></div>`).join("")
        : `<div class="msg" style="padding:6px 8px">${this._isConn() ? "Køen kan ses i Spotify på computeren." : "Køen er tom. Tryk på en sang til højre."}</div>`;
      // Følg sangen, men ikke mens nogen selv ruller i køen
      if (Date.now() - (this._qTouched || 0) > 15000) {
        this.qEl.scrollTop = Math.max(0, (cur - 1) * this.rowH);
        this.qEl._top = this.qEl.scrollTop;
      }
    }

    // ================================================================ bibliotek
    _library() {
      const b = this._browse(), who = this._who(), per = this._period(b);
      this._drawWho();
      const draw = (k, items, html) => {
        // Rækkefølgen følger senest brugt, men flyttes først, næste gang siden åbnes – ikke under fingeren
        const sig = `${who}|${k === "top" ? per : ""}|` + items.map((x) => uriOf(x) || x.media_content_id || x.title)[k === "top" ? "slice" : "sort"]().join();
        if (this.sig["s" + k] === sig) return;
        this.sig["s" + k] = sig;
        const s = this.root.querySelector(`[data-s="${k}"]`);
        s.hidden = !items.length;
        { const j = this.root.querySelector(`.jump [data-v="${k}"]`); if (j) j.hidden = !items.length; }
        const x = this._drawnFor === who && s.querySelector(".shelf")?.scrollLeft;
        this.lists[k] = { items };
        s.innerHTML = items.length ? html() : "";
        if (x) s.querySelector(".shelf").scrollLeft = x;
        this._marks();
      };
      const head = (k, n) => `<h3>${SECTIONS.find((x) => x[0] === k)[1]}${n ? ` <small>${n}</small>` : ""}</h3>`;
      for (const k of ["recent", "artists", "albums", "shows"]) draw(k, b[k] || [], () => head(k) + this._shelf(k));
      draw("top", b[per] || [], () => head("top") + this._ranking(b, per));
      draw("radio", this.stations || [], () => head("radio", `${this.stations.length} stationer`) + this._shelf("radio"));
      draw("playlists", b.playlists || [], () => head("playlists", b.playlists.length) + `<div class="grid">${b.playlists.map((it, i) => this._tile(it, "playlists", i)).join("")}</div>`);
      draw("mood", this.full ? MOODS.map((m) => ({ title: m[0] })) : [], () => head("mood") + `<div class="shelf">${MOODS.map(([t, q, c]) => `<button class="m" style="background:${c}" data-m="mood" data-v="${esc(q)}" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div>`);
      draw("liked", b.liked || [], () => head("liked", b.liked.length) + `<div style="display:flex;gap:8px;margin-bottom:8px">${this._playBtns("liked")}</div>` + this._rows("liked"));
      this._drawnFor = who;
      const mine = KINDS.some((k) => b[k]?.length);
      this.k.wait.hidden = who === "main" ? !!(b.playlists || this.stations?.length) : mine;
      if (who !== "main") this.k.wait.textContent = this.host.data.browse.accounts ? "Kunne ikke hente musikken fra Spotify. Skærmen prøver igen om lidt." : "Henter fra Spotify …";
      if (!this.k.wait.hidden && !this.full && !this.host._browseVia) this.k.wait.textContent = "Kan ikke hente biblioteket. Tilføj Sonos-højttalere, eller log ind på Spotify i Home Assistant.";
      this.root.querySelector(".find").style.visibility = this.full ? "" : "hidden";
      this._spy();
    }
    // ---- hvis musik: hovedkontoen, en af de andre konti eller alle sammen
    _pref(key, v) {
      const m = (this.host._musPref ||= {});
      if (v !== undefined) {
        m[key] = v;
        try { localStorage.setItem(key, v); } catch (e) {}
      } else if (!(key in m)) {
        try { m[key] = localStorage.getItem(key); } catch (e) { m[key] = null; }
      }
      return m[key];
    }
    _who() {
      const w = this._pref(WHO_KEY) || "main", accs = this.host.data.browse?.accounts;
      if (w === "main" || !accs) return w; // ikke hentet endnu: vent på den valgte i stedet for at vise en andens
      return accs.length && (w === "all" || accs.some((x) => x.id === w)) ? w : "main";
    }
    _browse() {
      const b = this.host.data.browse || {}, who = this._who();
      if (who === "main") return b;
      if (!b.accounts) return {};
      if (who !== "all") return b.accounts.find((x) => x.id === who);
      const all = [b, ...b.accounts];
      if (this._mixOf?.some((x, i) => x !== all[i]) === false && this._mixSig === this._sigOf(all)) return this._mixed;
      this._mixOf = all;
      this._mixSig = this._sigOf(all);
      return (this._mixed = Object.fromEntries(KINDS.map((k) => [k, (/^top/.test(k) ? this._mergeRank : this._mergeTurns)(all.map((x) => x[k] || []))])));
    }
    _sigOf(all) { return all.map((x) => KINDS.map((k) => `${x[k]?.length || 0}${uriOf(x[k]?.[0])}`)).join(); }
    // Skiftevis én fra hver, så begges nyeste står forrest. Det, begge har, kommer kun med én gang
    _mergeTurns(ls) {
      const out = [];
      for (let i = 0; i < Math.max(...ls.map((l) => l.length)); i++) for (const l of ls) if (l[i]) out.push(l[i]);
      return uniq(out, (x) => uriOf(x) || x.media_content_id);
    }
    // Nr. 1 giver 50 point, nr. 50 giver 1. Pointene lægges sammen, så sange, flere hører, rykker op
    _mergeRank(ls) {
      const m = new Map();
      for (const l of ls) l.forEach((x, i) => {
        const o = m.get(uriOf(x)) || { x, p: 0 };
        o.p += Math.max(1, 50 - i);
        m.set(uriOf(x), o);
      });
      return [...m.values()].sort((a, b) => b.p - a.p).map((o) => o.x);
    }
    _drawWho() {
      const accs = this.host.data.browse?.accounts || [], who = this._who();
      const btn = (v, icon, name) => `<button data-m="who" data-v="${esc(v)}" class="${v === who ? "on" : ""}" aria-pressed="${v === who}">${icon}<span class="ellipsis">${esc(name)}</span></button>`;
      const html = accs.length ? btn("main", I.one(20), firstName(accs[0].main) || "Vores") + accs.map((x) => btn(x.id, I.one(20), firstName(x.name) || "Spotify")).join("") + btn("all", I.two(22), "Fælles") : "";
      if (this.sig.who === html) return;
      this.sig.who = html;
      this.k.who.innerHTML = html;
      this.k.who.hidden = !html;
      this.root.classList.toggle("has-who", !!html);
    }

    // ---- mest spillede som rangliste
    _period(b) {
      const p = this._pref(PERIOD_KEY);
      return PERIODS.some(([k]) => k === p) && b[p]?.length ? p : "top";
    }
    _ranking(b, per) {
      const has = PERIODS.filter(([k]) => b[k]?.length);
      return `<div class="opt">${this._playBtns("top")}${has.length > 1 ? `<span class="per" role="group" aria-label="Periode">${has.map(([k, t]) => `<button data-m="period" data-v="${k}" class="${k === per ? "on" : ""}" aria-pressed="${k === per}">${t}</button>`).join("")}</span>` : ""}</div>
        <div class="shelf rank">${this.lists.top.items.map((it, i) => this._row(it, "top", i, i + 1)).join("")}</div>`;
    }
    _playBtns(list) {
      return `<button class="pb p" data-m="all" data-l="${list}" data-v="0">${I.play(15)} Afspil</button><button class="pb" data-m="all" data-l="${list}" data-v="1">${I.shuffle(16)} Bland</button>`;
    }
    _shelf(k) { return `<div class="shelf">${this.lists[k].items.map((it, i) => this._tile(it, k, i)).join("")}</div>`; }
    _rows(k) { return `<div class="rows">${this.lists[k].items.map((it, i) => this._row(it, k, i)).join("")}</div>`; }
    _pic(it, cls = "") {
      const u = safeUrl(it.thumbnail), st = type(it) === "radio";
      return `<span class="pic ${cls}${st ? " st" : ""}"${st ? ` data-name="${esc(it.title)}"` : ""}>${u ? `<img loading="lazy" decoding="async" src="${esc(u)}" alt="">` : st ? esc(it.title) : I.note(20)}</span>`;
    }
    // Lister åbnes ved tryk på billedet og spiller ved tryk på ▶. Sange og stationer spiller med det samme
    _tile(it, l, i) {
      const direct = isTrack(it) || type(it) === "radio", at = `data-l="${l}" data-v="${i}"`;
      return `<div class="t" data-u="${esc(uriOf(it) || it.media_content_id)}" data-n="${esc(it.title)}"><button data-m="${direct ? "play" : "open"}" ${at}>${this._pic(it, type(it) === "artist" ? "round" : "")}<span class="tt"><b>${esc(it.title)}</b>${it.subtitle ? `<small>${esc(it.subtitle)}</small>` : ""}</span></button>${direct ? "" : `<button class="go" data-m="play" ${at} aria-label="Afspil ${esc(it.title)}"><span>${I.play(15)}</span></button>`}</div>`;
    }
    _row(it, l, i, no) {
      const at = `data-l="${l}" data-v="${i}"`;
      return `<div class="r" data-n="${esc(it.title)}"><button data-m="play" ${at}>${no ? `<i>${no}</i>` : ""}${this._pic(it)}<span class="tt"><b>${esc(it.title)}</b><small>${esc(it.subtitle || "")}</small></span></button><button class="x" data-m="more" ${at} aria-label="Mere om ${esc(it.title)}">${I.more(18)}</button></div>`;
    }
    // Fremhæv det, der spiller
    _marks() {
      const a = this._attr(), t = a.media_title;
      this.root.querySelectorAll(".r").forEach((r) => r.classList.toggle("cur", !!t && r.dataset.n === t));
      this.root.querySelectorAll(".t").forEach((r) => r.classList.toggle("cur", !!a.media_playlist && r.dataset.n === a.media_playlist));
    }
    _spy() {
      const y = this.k.body.scrollTop, end = y + this.k.body.clientHeight >= this.k.body.scrollHeight - 4;
      const vis = [...this.k.body.querySelectorAll(".sec")].filter((s) => !s.hidden);
      const cur = (y > 0 && end ? vis.at(-1) : vis.filter((s) => s.offsetTop <= y + 40).at(-1))?.dataset.s;
      if (this.sig.spy === cur) return;
      this.sig.spy = cur;
      this.root.querySelectorAll(".jump button").forEach((b) => {
        const on = b.dataset.v === cur;
        b.classList.toggle("on", on);
        if (on) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 200;
      });
    }

    // ================================================================ radiostationer
    async _loadStations() {
      if (this.stations || this._stBusy) return;
      this._stBusy = true;
      try {
        const cc = this.hass.config?.country || "DK";
        const r = await this.hass.callWS({ type: "media_source/browse_media", media_content_id: `media-source://radio_browser/country/${cc}` });
        const key = (t) => t.toLowerCase().replace(/\(.*?\)/g, "").replace(/danmarks radio/, "dr").replace(/[^a-z0-9æøå]+/g, " ").trim();
        const used = this._radioUsed();
        const rank = (s) => {
          const u = used.indexOf(s.media_content_id), f = FIRST.findIndex((x) => key(s.title).startsWith(x));
          return u >= 0 ? u - 1000 : f >= 0 ? f : 999;
        };
        // Samme station findes ofte flere gange: behold helst den med mp3 (sikrest på Sonos) og logo
        const good = (s) => (used.includes(s.media_content_id) ? 4 : 0) + (/mpeg/.test(s.media_content_type) ? 2 : 0) + (s.thumbnail ? 1 : 0) + (/^danmarks radio/i.test(s.title) ? -4 : 0);
        this.stations = uniq((r.children || []).map((s) => ({ ...s, title: s.title.trim() })).sort((x, y) => good(y) - good(x)), (s) => key(s.title))
          .sort((x, y) => rank(x) - rank(y) || x.title.localeCompare(y.title, "da"))
          .map((s) => ({ title: s.title.replace(/\s*\((AAC|MP3)\)/i, ""), thumbnail: s.thumbnail, media_content_id: s.media_content_id, media_content_type: "radio", mime: s.media_content_type }));
      } catch (e) {
        console.warn("Familieskærm: radio", e);
      }
      this._stBusy = false;
      if (this.root.isConnected) this._library();
    }
    _radioUsed() {
      try { return JSON.parse(localStorage.getItem(RADIO_KEY) || "[]"); } catch (e) { return []; }
    }
    // Højttaleren kender ikke stationens navn, så husk det ud fra streamens adresse
    _station(id, a) {
      try { this._names ||= JSON.parse(localStorage.getItem(NAME_KEY) || "{}"); } catch (e) { this._names = {}; }
      const p = this._newSt, u = (a.media_content_id || "").split("?")[0];
      // Adressen kan skifte et par gange, mens stationen starter
      if (p && p.id === id && p.old !== u && Date.now() - p.t < 20000 && this._names[u]?.title !== p.title) {
        this._names[u] = { title: p.title, thumbnail: p.thumbnail };
        try { localStorage.setItem(NAME_KEY, JSON.stringify(this._names)); } catch (e) {}
      }
      return this._names[u];
    }
    async _playStation(it) {
      if (this._isConn()) throw new Error("Radiostationer kan kun spilles i rummene. Vælg et rum først");
      await this.host._readySpeaker();
      this.run = (this.run || 0) + 1;
      this._newSt = { id: this._id(), t: Date.now(), old: (this._attr().media_content_id || "").split("?")[0], title: it.title, thumbnail: it.thumbnail };
      await this._svc("media_player", "play_media", { entity_id: this._id(), media_content_id: it.media_content_id, media_content_type: it.mime || "music" });
      try { localStorage.setItem(RADIO_KEY, JSON.stringify([it.media_content_id, ...this._radioUsed().filter((x) => x !== it.media_content_id)].slice(0, 12))); } catch (e) {}
    }

    // ================================================================ afspilning
    _media(it, extra) { return { entity_id: this._id(), media_content_id: it.media_content_id, media_content_type: it.media_content_type, ...extra }; }
    _shuffleTo(on, id = this._id()) {
      (this._want ||= {}).shuffle = { v: on, t: Date.now() };
      return this._svc("media_player", "shuffle_set", { entity_id: id, shuffle: on });
    }

    async _play(l, i) {
      const { items, ctx } = this.lists[l], it = items[i], k = type(it);
      if (k === "radio") return this._playStation(it);
      if (k === "artist") {
        const s = await this._artistSongs(it.title);
        if (!s.length) return this.host._toast("Fandt ingen sange med kunstneren");
        this.host._used(uriOf(it));
        return this._playTracks(s, 0);
      }
      if (it.account && k === "playlist") return this._playShared(it, this._canShuffle() ? !!this._attr().shuffle : undefined);
      if (!isTrack(it)) return this._playContext(it, { shuffle: this._canShuffle() ? !!this._attr().shuffle : undefined });
      // En sang i en liste: hele listen lægges i køen, og der startes ved sangen
      if (ctx && (this._isSonos() || this._isConn())) {
        const run = this.run || 0;
        try {
          if (await this._playContext(ctx, { from: it, near: i })) return;
        } catch (e) {
          if (!ctx.account) throw e;
          if (this.run !== run + 1) return; // der er valgt noget andet imens
        }
      }
      return this._playTracks(items, i);
    }

    // Playlister fra en anden konto end den, Sonos er logget ind på, kan være private. Afviser højttaleren
    // listen, hentes sangene med ejerens login og lægges i køen én for én
    async _playShared(it, shuffle) {
      try {
        return await this._playContext(it, { shuffle });
      } catch (e) {
        const items = await this.host._sp("open", { uri: uriOf(it), account: it.account }).catch(() => []);
        if (!items.some(isTrack)) throw e;
        return this._playTracks(items, 0, shuffle);
      }
    }

    // Playliste, album eller podcast. shuffle: true/false sætter bland, undefined lader den være
    async _playContext(it, { shuffle, from, near = 0 } = {}) {
      await this.host._readySpeaker();
      const id = this._id(), run = (this.run = (this.run || 0) + 1);
      this.host._used(uriOf(it));
      if (this._isConn(id)) {
        await this.host._connPlay({ context: uriOf(it), offset: from ? uriOf(from) : undefined, shuffle });
        return true;
      }
      if (!this._isSonos(id) || (!shuffle && !from)) {
        await this._svc("media_player", "play_media", this._media(it, this._isSonos(id) ? { extra: listName(it) } : {}));
        if (shuffle != null && run === this.run) await this._shuffleTo(shuffle, id);
        return true;
      }
      // Læg listen i køen med bland slået fra, så pladserne passer. Bland slås først til, når den spiller:
      // højttaleren afviser det, så længe den står på radio eller tv
      const on = shuffle ?? (this._canShuffle() && !!this._attr().shuffle);
      if (this.host.a(id, "shuffle")) await this._svc("media_player", "shuffle_set", { entity_id: id, shuffle: false });
      (this._want ||= {}).shuffle = { v: on, t: Date.now() };
      await this._svc("media_player", "clear_playlist", { entity_id: id });
      await this._svc("media_player", "play_media", this._media(it, { entity_id: id, enqueue: "add", extra: listName(it) }));
      const q = await this._getQueue(id);
      if (run !== this.run) return true;
      let at = 0;
      if (from) {
        const sid = uriOf(from)?.split(":")[2];
        const hits = q.map((x, n) => [n, x]).filter(([, x]) => (sid && String(x.media_content_id).includes(sid)) || x.media_title === from.title).map((x) => x[0]);
        if (!hits.length) return false;
        at = hits.sort((x, y) => Math.abs(x - near) - Math.abs(y - near))[0];
      } else at = Math.floor(Math.random() * Math.max(1, q.length));
      await this._svc("sonos", "play_queue", { entity_id: id, queue_position: at });
      if (on) await this._shuffleTo(true, id);
      return true;
    }

    // Løse sange: den første spiller straks, resten lægges i køen bagefter
    async _playTracks(items, i, shuffle) {
      await this.host._readySpeaker();
      const id = this._id(), run = (this.run = (this.run || 0) + 1);
      const list = shuffle ? mix(items.filter(isTrack)) : items.slice(i).filter(isTrack);
      if (!list.length) return;
      if (this._isConn(id)) return void (await this.host._connPlay({ uris: list.slice(0, QUEUE_MAX).map(uriOf), shuffle }));
      await this._svc("media_player", "play_media", this._media(list[0]));
      if (shuffle != null) await this._shuffleTo(shuffle, id);
      if (!this._isSonos(id)) return;
      for (const x of list.slice(1, QUEUE_MAX)) {
        if (run !== this.run) return; // der er valgt noget andet imens
        await this._svc("media_player", "play_media", { ...this._media(x), entity_id: id, enqueue: "add" });
      }
    }
    async _enqueue(it, enqueue) {
      await this.host._readySpeaker();
      const empty = !this.queue.length;
      await this._svc("media_player", "play_media", this._media(it, { enqueue: empty ? "replace" : enqueue }));
      this.host._toast(empty ? `Spiller ${it.title}` : enqueue === "next" ? `${it.title} spiller som den næste` : `${it.title} er lagt i køen`);
    }

    // ================================================================ kunstner og radio ud fra en sang
    async _artistSongs(name) {
      const r = await this.host._sp("search", { q: `artist:"${name}"` });
      const n = name.toLowerCase();
      return (r.track || []).filter((t) => (t.subtitle || "").toLowerCase().split(", ").includes(n));
    }
    // Spotify deler ikke sin egen "radio" med andre apps. Her blandes kunstnerens sange med det,
    // andre har sat sammen med kunstneren i deres playlister. Det, der går igen, kommer forrest.
    async _radioMix(name, seed) {
      const ask = (q) => this.host._sp("search", { q });
      const [mine, a, b] = await Promise.all([this._artistSongs(name), ask(name), ask(seed ? `${seed.title} ${name}` : `${name} mix`)]);
      const low = name.toLowerCase(), has = (t) => (t.subtitle || "").toLowerCase().split(", ").includes(low);
      const own = uniq([...(b.track || []).filter(has), ...mine], uriOf);
      const lists = uniq([...(b.playlist || []), ...(a.playlist || [])], uriOf).slice(0, 10);
      const opened = await Promise.all(lists.map((p) => this.host._sp("open", { uri: uriOf(p) }).catch(() => [])));
      // Lister med selve sangen passer bedst, dernæst lister med kunstneren. Resten bruges kun, hvis der ellers er for lidt
      const worth = (l) => (seed && l.some((t) => t.title === seed.title && has(t)) ? 4 : l.some(has) ? 2 : 0);
      const good = opened.map((l) => [worth(l), l]).filter(([w]) => w);
      const score = new Map();
      for (const [w, l] of good.length ? good : opened.map((x) => [1, x])) {
        for (const t of uniq(l.filter(isTrack), uriOf)) {
          const o = score.get(uriOf(t)) || { t, n: 0 };
          o.n += w;
          score.set(uriOf(t), o);
        }
      }
      const per = {}, others = [];
      for (const { t } of [...score.values()].sort((x, y) => y.n + Math.random() - x.n - Math.random())) {
        const ar = mainArtist(t);
        if (has(t) || (per[ar] = (per[ar] || 0) + 1) > 3) continue;
        others.push(t);
        if (others.length >= 38) break;
      }
      const same = (t) => (seed ? t.title === seed.title || (uriOf(seed) && uriOf(t) === uriOf(seed)) : false);
      const all = mix([...own.slice(0, 10), ...others]).filter((t) => !same(t));
      const first = seed && (uriOf(seed) ? seed : own.find(same));
      return uniq(first ? [first, ...all] : all, (t) => `${t.title}|${mainArtist(t)}`.toLowerCase()).slice(0, 50);
    }
    async _radio(name, seed) {
      const sub = this._push({ title: `${name}-radio`, note: "Finder sange, der passer sammen …" });
      try {
        sub.items = await this._radioMix(name, seed);
      } catch (e) {
        sub.failed = e?.message || "Spotify svarede ikke";
      }
      this._drawSub();
      if (sub.items?.length && this.subs.includes(sub)) await this._playTracks(sub.items, 0, false);
    }

    // ================================================================ åbnede lister
    _push(sub) {
      this.k.sub.querySelector(".body") && this.subs.at(-1) && (this.subs.at(-1).top = this.k.sub.querySelector(".body").scrollTop);
      this.subs.push(sub);
      this._menu(null);
      this._drawSub();
      return sub;
    }
    async _open(it) {
      const uri = uriOf(it), artist = type(it) === "artist";
      const sub = this._push({ title: it.title, sub: it.subtitle, src: artist ? null : it, artist: artist ? it.title : null });
      try {
        if (artist && this.full) {
          const [songs, albums] = await Promise.all([this._artistSongs(it.title).catch(() => []), this.host._sp("open", { uri }).catch(() => [])]);
          sub.items = songs;
          sub.albums = albums;
        } else {
          sub.items = this.full && uri
            ? await this.host._sp("open", { uri, ...(it.account ? { account: it.account } : {}) })
            : (await this.hass.callWS({ type: "media_player/browse_media", entity_id: this.host._browseVia, media_content_id: it.media_content_id, media_content_type: it.media_content_type })).children || [];
        }
      } catch (e) {
        sub.failed = e?.code === "spotify" && e.message ? e.message : "Kunne ikke hentes fra Spotify";
      }
      this._drawSub();
    }
    async _mood(title, q) {
      const sub = this._push({ title });
      try {
        const r = await Promise.all([this.host._sp("search", { q }), this.host._sp("search", { q: `${q} playlist` })]);
        sub.items = uniq(r.flatMap((x) => x.playlist || []), uriOf);
      } catch (e) {
        sub.failed = e?.message || "Spotify svarede ikke";
      }
      this._drawSub();
    }
    _drawSub() {
      const s = this.subs.at(-1), el = this.k.sub;
      el.hidden = !s;
      if (!s) return void (el.innerHTML = "");
      const items = s.items || [], rows = items.length > 0 && items.every(isTrack);
      this.lists.sub = { items, ctx: s.src };
      this.lists.subalb = { items: s.albums || [] };
      const btns = s.src || rows ? this._playBtns("sub") : "";
      const body = s.failed || !s.items
        ? `<div class="msg">${esc(s.failed || s.note || "Henter fra Spotify …")}</div>`
        : (items.length ? (s.artist ? "<section class='sec'><h3>Populære</h3>" : "<section>") + (rows ? this._rows("sub") : `<div class="grid">${items.map((it, i) => this._tile(it, "sub", i)).join("")}</div>`) + "</section>" : s.albums?.length ? "" : `<div class="msg">Ingen fundet</div>`) +
          (s.albums?.length ? `<section class="sec"><h3>Udgivelser</h3><div class="grid">${s.albums.map((it, i) => this._tile(it, "subalb", i)).join("")}</div></section>` : "");
      el.innerHTML = `<div class="top"><button class="rb" data-m="back" aria-label="Tilbage">${I.back(20)}</button><span class="tt"><b>${esc(s.title)}</b><small>${esc([s.sub, rows && `${items.length} numre`].filter(Boolean).join(" · "))}</small></span>${s.artist && this.full ? `<button class="pb" data-m="artistradio">${I.radio(16)} Radio</button>` : ""}${btns}</div><div class="body scr">${body}</div>`;
      if (s.top) el.querySelector(".body").scrollTop = s.top;
      this._marks();
    }

    // ================================================================ søgning
    async _search(text) {
      clearTimeout(this._typing);
      text = text.trim();
      this.root.querySelector('[data-m="clear"]').hidden = !text;
      if (text === (this.q || "")) return;
      this.q = text;
      this.subs = [];
      this._drawSub();
      const el = this.k.found;
      el.hidden = !text;
      this.k.body.style.visibility = text ? "hidden" : ""; // ikke skjult helt, så rulningen huskes
      this.root.querySelector(".jump").style.visibility = text ? "hidden" : "";
      if (!text) return;
      el.scrollTop = 0;
      if (!el.innerHTML || el.querySelector(".msg")) el.innerHTML = `<div class="msg">Søger …</div>`;
      let r;
      try {
        r = await this.host._sp("search", { q: text });
      } catch (e) {
        if (this.q === text) el.innerHTML = `<div class="msg">${esc(e?.message || "Spotify svarede ikke")}</div>`;
        return;
      }
      if (this.q !== text) return;
      const low = text.toLowerCase();
      const parts = [
        ["track", "Sange", r.track], ["artist", "Kunstnere", r.artist], ["playlist", "Playlister", r.playlist], ["album", "Album", r.album],
        ["show", "Podcast", r.show], ["station", "Radiostationer", (this.stations || []).filter((s) => s.title.toLowerCase().includes(low))],
      ];
      if (parts[5][2].length) parts.unshift(parts.pop()); // et stationsnavn er næsten altid det, der søges efter
      el.innerHTML = parts.filter((p) => p[2]?.length).map(([k, t, items]) => {
        this.lists["f" + k] = { items };
        return `<section class="sec"><h3>${t}</h3>${k === "track" ? this._rows("f" + k) : this._shelf("f" + k)}</section>`;
      }).join("") || `<div class="msg">Ingen fundet</div>`;
      this._marks();
    }

    // ================================================================ menuer
    _menu(html) { this.k.menu.innerHTML = html ? `<div class="veil"><div class="menu">${html}</div></div>` : ""; }
    _more(l, i) {
      const it = (this._sel = this.lists[l].items[i]), track = type(it) === "track";
      this._menu(`<h4 class="ellipsis">${esc(it.title)}</h4>${this._isSonos() ? `<button data-m="enq" data-v="next">${I.next(18)} Afspil som den næste</button><button data-m="enq" data-v="add">${I.note(18)} Læg bagest i køen</button>` : ""}${track && this.full ? `<button data-m="selradio">${I.radio(18)} Radio ud fra sangen</button><button data-m="selartist">${I.search(18)} Mere med ${esc(mainArtist(it))}</button>` : ""}<button data-m="closemenu">${I.close(18)} Luk</button>`);
    }
    _sleepEnd() {
      try {
        const s = JSON.parse(localStorage.getItem(SLEEP_KEY) || "null");
        return s && s.id === this._id() && s.end > Date.now() ? s.end : null;
      } catch (e) { return null; }
    }
    _sleepText() {
      const b = this.root.querySelector('[data-m="sleep"]'), end = this._sleepEnd();
      b.hidden = !this._isSonos();
      const t = end ? `${Math.ceil((end - Date.now()) / 60000)} min` : "Sovetimer";
      if (this.k.sleep.textContent !== t) this.k.sleep.textContent = t;
      b.style.color = end ? "#c9b866" : "";
    }
    _fade() {
      const dev = this.hass.entities?.[this._id()]?.device_id;
      return dev && Object.values(this.hass.entities).find((e) => e.device_id === dev && e.translation_key === "cross_fade")?.entity_id;
    }
    _sleepMenu() {
      const f = this._fade();
      this._menu(`<h4>Sluk musikken om</h4><div class="g">${[15, 30, 45, 60, 90, 120].map((m) => `<button data-m="setsleep" data-v="${m}">${m} min</button>`).join("")}</div>${this._sleepEnd() ? `<button data-m="setsleep" data-v="0">${I.close(18)} Slå sovetimer fra</button>` : ""}${f ? `<button data-m="fade" data-v="${esc(f)}" class="${this.host.v(f) === "on" ? "on" : ""}">${I.shuffle(18)} Glidende overgang: ${this.host.v(f) === "on" ? "til" : "fra"}</button>` : ""}<button data-m="closemenu">${I.close(18)} Luk</button>`);
    }

    // ================================================================ tryk
    _act({ m, v, l, t }, el) {
      const id = this._id();
      const go = (fn) => this._try(async () => { await fn(); });
      switch (m) {
        case "cmd": return void go(() => this._svc("media_player", v, { entity_id: id }));
        case "shuffle": {
          if (!this._canShuffle()) return this.host._toast("Radio og tv kan ikke blandes");
          const on = !el.classList.contains("on");
          go(() => this._shuffleTo(on)).then(() => this.update());
          return this.update();
        }
        case "repeat": {
          if (!this._canShuffle()) return this.host._toast("Radio og tv kan ikke gentages");
          const o = ["off", "all", "one"], cur = this._want?.repeat && Date.now() - this._want.repeat.t < 4000 ? this._want.repeat.v : this._attr().repeat || "off";
          const nx = o[(o.indexOf(cur) + 1) % 3];
          (this._want ||= {}).repeat = { v: nx, t: Date.now() };
          go(() => this._svc("media_player", "repeat_set", { entity_id: id, repeat: nx }));
          return this.update();
        }
        case "who": {
          this._pref(WHO_KEY, v);
          this.subs = [];
          this._drawSub();
          this.input.value = "";
          this._search("");
          this._library();
          return void (this.k.body.scrollTop = this.k.body._top = 0);
        }
        case "period":
          this._pref(PERIOD_KEY, v);
          this._library();
          return void (this.root.querySelector('[data-s="top"] .shelf').scrollLeft = 0);
        case "play": return void go(() => this._play(l, +v));
        case "open": return void this._open(this.lists[l].items[+v]);
        case "all": {
          const { items, ctx } = this.lists[l];
          return void go(() => (ctx?.account && type(ctx) === "playlist" ? this._playShared(ctx, v === "1") : ctx ? this._playContext(ctx, { shuffle: v === "1" }) : this._playTracks(items, 0, v === "1")));
        }
        case "qplay": return void go(async () => { await this.host._readySpeaker(); await this._svc("sonos", "play_queue", { entity_id: this._id(), queue_position: +v }); });
        case "qdel":
          return this._qEdit(id, +v, null, () => this._svc("sonos", "remove_from_queue", { entity_id: id, queue_position: +v }));
        case "jump": {
          const s = this.root.querySelector(`[data-s="${v}"]`);
          return void this.k.body.scrollTo({ top: s.offsetTop, behavior: "smooth" });
        }
        case "clear": this.input.value = ""; return void this._search("");
        case "back": this.subs.pop(); return this._drawSub();
        case "mood": return void this._mood(t, v);
        case "more": return this._more(l, +v);
        case "closemenu": return this._menu(null);
        case "enq": this._menu(null); return void go(() => this._enqueue(this._sel, v)).then(() => this._loadQueue(id));
        case "selradio": return void go(() => this._radio(mainArtist(this._sel), this._sel));
        case "selartist": {
          const n = mainArtist(this._sel);
          this._menu(null);
          return void go(async () => {
            const r = await this.host._sp("search", { q: n });
            const ar = (r.artist || []).find((x) => x.title.toLowerCase() === n.toLowerCase()) || r.artist?.[0];
            if (ar) await this._open(ar);
          });
        }
        case "songradio": {
          const a = this._attr();
          if (!a.media_artist) return;
          return void go(() => this._radio(a.media_artist.split(/, | & /)[0], { title: a.media_title }));
        }
        case "artistradio": return void go(() => this._radio(this.subs.at(-1).artist));
        case "sleep": return this._sleepMenu();
        case "setsleep":
          this._menu(null);
          return void go(async () => {
            if (+v) await this._svc("sonos", "set_sleep_timer", { entity_id: id, sleep_time: +v * 60 });
            else await this._svc("sonos", "clear_sleep_timer", { entity_id: id });
            localStorage.setItem(SLEEP_KEY, JSON.stringify(+v ? { id, end: Date.now() + +v * 60000 } : null));
            this._sleepText();
          });
        case "fade": this._menu(null); return void go(() => this._svc("switch", "toggle", { entity_id: v }));
      }
    }
  }
  FSMusik.I = I;
  FSMusik.svg = svg;
  FSMusik.esc = esc;
  globalThis.FSMusik = FSMusik;
})();

// Jukeboxen bygger videre på FSMusik. Den hentes herfra og ikke i loader.js, for browseren kan gemme en ældre loader.js.
// Kan den ikke hentes, vises kun Spotify
await import(new URL(`./jukebox.js?t=${Date.now()}`, import.meta.url).href).catch((e) => console.warn("Familieskærm: jukebox.js", e));
// Fanen Fester hentes herfra af samme grund. Kan den ikke hentes, skjules fanen
await import(new URL(`./fester.js?t=${Date.now()}`, import.meta.url).href).catch((e) => console.warn("Familieskærm: fester.js", e));
// Skrivehjælp hentes også herfra. Kan den ikke hentes, skjules fanen
await import(new URL(`./skrivehjaelp.js?t=${Date.now()}`, import.meta.url).href).catch((e) => console.warn("Familieskærm: skrivehjaelp.js", e));
