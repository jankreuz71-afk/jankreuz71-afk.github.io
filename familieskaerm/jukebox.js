/*
 * Familieskærm – Jukebox
 * Samme musik, kø, søgning og radio som Spotify-siden (musik.js), men vist som en jukebox foran en murstensvæg,
 * pladespiller og rum, der tændes og slukkes. Indlæses af loader.js efter musik.js.
 */
(() => {
  const Base = globalThis.FSMusik;
  if (!Base) return;
  const { I, svg, esc } = Base;

  const TABS = [
    ["recent", "Senest", svg('<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', 22)],
    ["radio", "Radio", svg('<rect x="3.5" y="8.5" width="17" height="11" rx="2"/><path d="m7 8.5 9-4.5M13.5 12h4M13.5 15.5h4"/><circle cx="8.5" cy="14" r="2.5"/>', 22)],
    ["playlists", "Playlister", I.note(22)],
    ["mood", "Stemning", svg('<path d="M12 3.5l2.4 5.6 6 .5-4.6 4 1.4 5.9-5.2-3.2-5.2 3.2 1.4-5.9-4.6-4 6-.5z"/>', 22)],
    ["artists", "Kunstnere", svg('<rect x="9" y="3.5" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>', 22)],
    ["liked", "Favoritter", svg('<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>', 22)],
  ];
  const BOX = svg('<rect x="6" y="3" width="12" height="18" rx="2.5"/><circle cx="12" cy="14" r="3.2"/><path d="M12 7h.01" stroke-width="2.6"/>', 20);

  // Kabinet, mursten, knapper og papir er billeder renderet fra vores egen 3D-model (mappen jukebox/)
  const IMG = (n) => new URL(`./jukebox/${n}.webp`, import.meta.url).href;

  // Bobler i siderørene. Faste tal, så de ikke hopper ved gentegning
  const bubbles = (x) => Array.from({ length: 7 }, (_, i) => {
    const s = 4 + ((i * 5) % 6);
    return `<i style="left:${x + (i % 2 ? 6 : -6 - s) + ((i * 3) % 5) - 2}px;width:${s}px;height:${s}px;animation-duration:${6 + ((i * 3) % 5)}s;animation-delay:-${(i * 1.7).toFixed(1)}s"></i>`;
  }).join("");

  // Lister og faner er trykte titelstrimler som i en rigtig jukebox: mørk skrift på creme
  const CSS = `
  .juke { --go:#ffc35a; --ink:#3a130a; --red:#b3241a; color:#fff3dc; height:690px; bottom:auto; }
  .juke .cab { position:absolute; left:-16px; top:-8px; width:1280px; height:704px; background:url("${IMG("kabinet")}") 0 0/100% 100%; }
  .juke .bub { position:absolute; left:0; top:296px; width:1248px; height:276px; overflow:hidden; pointer-events:none; }
  .juke .bub i { position:absolute; bottom:-14px; border-radius:50%; background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.95),rgba(255,244,200,.35) 55%,rgba(150,90,20,.5)); opacity:.8; animation:jkUp linear infinite; }
  @keyframes jkUp { 0% { transform:translateY(0); opacity:0; } 12% { opacity:.75; } 88% { opacity:.65; } 100% { transform:translateY(-290px); opacity:0; } }
  .juke .sign { position:absolute; left:478px; top:57px; width:292px; text-align:center; color:#6d2413; }
  .juke .sign small { font-size:11px; font-weight:700; letter-spacing:3px; text-transform:uppercase; opacity:.85; text-shadow:0 1px 0 rgba(255,240,190,.6); }
  .juke .pan { position:absolute; overflow:hidden; }
  .juke .now { left:132px; top:154px; width:476px; height:220px; padding:0; display:block; border-top-left-radius:40px; }
  .juke .que { left:132px; top:386px; width:476px; height:156px; padding:0 12px; display:flex; flex-direction:column; }
  .juke .lib { left:620px; top:154px; width:496px; height:388px; border-top-right-radius:40px; }

  .juke .disc { position:absolute; left:12px; top:10px; width:200px; height:200px; }
  .juke .vinyl { position:absolute; inset:4px; border-radius:50%; background:conic-gradient(from 0deg, transparent 0 11%, rgba(255,235,200,.05) 12%, transparent 13% 46%, rgba(255,235,200,.045) 47%, transparent 49% 78%, rgba(255,235,200,.05) 79%, transparent 80%); animation:jkSpin 3.6s linear infinite paused; }
  .juke.run .vinyl { animation-play-state:running; }
  .juke .shine { position:absolute; left:91px; top:91px; width:18px; height:18px; border-radius:50%; background:radial-gradient(circle at 38% 30%,#fff6e4,#a58d74 45%,#3b2a20); box-shadow:0 2px 4px rgba(0,0,0,.7); }
  .juke .cover { position:absolute; left:56px; top:56px; width:80px; height:80px; border-radius:50%; border:0; overflow:hidden; background:#8f1510; color:#ffe2a0; }
  .juke .cover::after { content:""; position:absolute; inset:0; border-radius:50%; background:url("${IMG("papir")}") 0 0/360px 160px; mix-blend-mode:multiply; opacity:.75; box-shadow:inset 0 0 12px rgba(30,10,0,.7); }
  .juke .disc.swap .cover { animation:jkSwap .8s ease; }
  @keyframes jkSpin { to { transform:rotate(360deg); } }
  @keyframes jkSwap { 0% { transform:none; opacity:1; } 45%,55% { transform:scale(.7); opacity:0; } 100% { transform:none; opacity:1; } }
  .juke .arm { position:absolute; left:178px; top:-2px; width:44px; height:150px; background:url("${IMG("arm")}") 0 0/100% 100%; filter:drop-shadow(6px 7px 4px rgba(0,0,0,.65)); transform-origin:22px 24px; transform:rotate(3deg); transition:transform .9s ease; }
  .juke.run .arm { transform:rotate(24deg); }
  .juke .info { position:absolute; left:234px; right:16px; top:14px; }
  .juke .info b, .juke .info small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .juke .lbl { color:#d3b48c; }
  .juke.run .now .lbl { color:var(--go); text-shadow:0 0 10px rgba(255,180,70,.6); }
  .juke .info b { font-size:21px; font-weight:700; margin-top:3px; color:#ffefcc; }
  .juke .info small { font-size:14px; color:#e2c9a3; }
  .juke .info .rg { margin-top:7px; }
  .juke .rg::-webkit-slider-runnable-track { background:linear-gradient(90deg,var(--go) var(--p,0%),#5b3320 var(--p,0%)); }
  .juke .rg::-moz-range-track { background:linear-gradient(90deg,var(--go) var(--p,0%),#5b3320 var(--p,0%)); }
  .juke .rg::-webkit-slider-thumb { background:radial-gradient(circle at 36% 30%,#fff3d6,#cdb183 55%,#7a5c3a); box-shadow:0 2px 4px rgba(0,0,0,.7); }
  .juke .muted, .juke .tt small { color:#cdb391; }
  .juke .ctl { position:absolute; left:228px; right:10px; top:140px; height:70px; margin:0; }
  .juke .rb { width:44px; height:44px; background:url("${IMG("knap")}") 0 0/100% 100%; border:0; color:#3a130a; filter:drop-shadow(0 3px 3px rgba(0,0,0,.6)); }
  .juke .rb.on { background:url("${IMG("knap-on")}") 0 0/100% 100%; color:#3a130a; filter:drop-shadow(0 0 9px rgba(255,150,40,.6)); }
  .juke .rb.big { width:64px; height:64px; border-radius:32px; background:url("${IMG("play")}") 0 0/100% 100%; border:0; color:#ffe9c9; filter:drop-shadow(0 0 10px rgba(255,60,20,.45)); }

  .juke .qhead { border:0; margin:0; padding:6px 0; align-items:center; }
  .juke .pb { background:rgba(20,8,4,.6); box-shadow:inset 0 0 9px #000; border-color:rgba(190,140,80,.55); color:#ffefcc; }
  .juke .qhead .pb { height:38px; padding:0 12px; font-size:12.5px; }
  .juke .pb.p { background:url("${IMG("papir")}") 0 0/360px 160px #ffb547; background-blend-mode:multiply; border-color:#8a5a2a; color:var(--ink); }
  .juke .queue { padding-bottom:8px; }
  .juke .q, .juke .r { background:url("${IMG("papir")}") 0 0/360px 160px; color:var(--ink); border-radius:4px; box-shadow:inset 5px 0 0 rgba(150,32,20,.88), inset 0 0 13px rgba(110,60,15,.55), 0 2px 3px rgba(0,0,0,.6); margin-bottom:4px; }
  .juke .q button, .juke .r button { color:var(--ink); }
  .juke .q { height:40px; }
  .juke .q > button:first-child { height:40px; }
  .juke .q i { color:#7d5238; }
  .juke .r > button:first-child { padding-left:11px; }
  .juke .q:nth-child(3n+1), .juke .r:nth-child(3n+1) { background-position:-140px -60px; }
  .juke .q:nth-child(3n+2), .juke .r:nth-child(3n+2) { background-position:-260px -110px; }
  .juke .q small, .juke .r small { color:#7a4a30; }
  .juke .q.cur, .juke .r.cur { background:#ffb547 url("${IMG("papir")}") 0 0/360px 160px; background-blend-mode:multiply; box-shadow:inset 5px 0 0 rgba(150,32,20,.9), inset 0 0 14px rgba(150,70,10,.5), 0 0 12px rgba(255,170,60,.4); }
  .juke .q.cur i, .juke .q.cur b, .juke .r.cur b { color:#8f1510; }

  .juke .bar1 { height:126px; padding:12px 14px 0; }
  .juke .jump { gap:5px; margin:0; overflow:visible; visibility:visible !important; }
  .juke .jump button { flex:1; min-width:0; height:58px; padding:0; border-radius:4px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font-size:11.5px; font-weight:700; color:var(--ink); background:url("${IMG("papir")}") 0 0/360px 160px; box-shadow:inset 0 5px 0 rgba(150,32,20,.88), inset 0 -3px 0 rgba(150,32,20,.8), inset 0 0 14px rgba(110,60,15,.6), 0 2px 4px rgba(0,0,0,.7); }
  .juke .jump button:nth-child(even) { background-position:-190px -80px; }
  .juke .jump button.on { background:#ffb547 url("${IMG("papir")}") 0 0/360px 160px; background-blend-mode:multiply; color:#7d1209; box-shadow:inset 0 5px 0 rgba(150,32,20,.9), inset 0 -3px 0 rgba(150,32,20,.85), inset 0 0 10px rgba(255,235,170,.5), 0 0 16px rgba(255,165,60,.6); }
  .juke .find { margin-top:8px; }
  .juke .find input { background:rgba(0,0,0,.5); border-color:rgba(190,140,80,.5); box-shadow:inset 0 2px 6px #000; color:#fff3dc; }
  .juke .find input:focus { border-color:var(--go); }
  .juke .find input::placeholder { color:#cdb391; }
  .juke .lib > .body { top:126px; padding:0 14px 20px; }
  .juke .sub .body { padding:0 14px 20px; }
  .juke .sub { background:#1a0f0a; }
  .juke .sub .top { padding:0 14px; }
  .juke .sec h3 { padding:10px 0 8px; font-size:16px; color:#ffdf9c; }
  .juke .grid { grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px 12px; }
  .juke .shelf { margin:0 -14px; padding:0 14px; gap:12px; }
  .juke .shelf > .t { width:106px; }
  .juke .t .go { top:59px; }
  .juke .t .go span { background:url("${IMG("play")}") 0 0/100% 100%; box-shadow:0 2px 6px rgba(0,0,0,.7); color:#ffe9c9; }
  .juke .pic { background:#5a2413; color:#e9b65a; }
  .juke .pic:not(.round) { border-radius:6px; }
  .juke .pic.st { background:url("${IMG("papir")}") 0 0/360px 160px; color:var(--ink); }
  .juke .t .pic { position:relative; }
  .juke .t .pic::after { content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none; box-shadow:inset 0 0 12px rgba(40,18,4,.65), inset 0 0 0 1px rgba(20,8,2,.6); }
  .juke .t.cur .pic { box-shadow:0 0 0 3px var(--go), 0 0 14px rgba(255,180,70,.7); }

  .juke .rooms { position:absolute; left:136px; top:554px; width:976px; height:46px; display:flex; gap:6px; }
  .juke .rooms button { font-size:14px; font-weight:700; }
  .juke .room { flex:1; min-width:0; height:46px; padding:0 9px; display:flex; align-items:center; justify-content:center; gap:6px; background:url("${IMG("rum")}") 0 0/100% 100%; color:#35120a; text-shadow:0 1px 0 rgba(255,240,205,.55); }
  .juke .room span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .juke .room svg { flex:none; }
  .juke .room.on { background-image:url("${IMG("rum-on")}"); color:#ffe9c9; text-shadow:0 1px 2px rgba(40,0,0,.8); filter:drop-shadow(0 0 9px rgba(255,70,25,.5)); }
  .juke .room.gone { opacity:.45; }
  .juke .vol { flex:none; width:228px; height:46px; border-radius:7px; display:flex; align-items:center; justify-content:space-between; background:rgba(0,0,0,.45); box-shadow:inset 0 2px 7px #000, inset 0 0 0 1px rgba(190,140,80,.4); font-weight:700; font-size:14px; color:#ffefcc; }
  .juke .vol button { width:48px; height:44px; font-size:24px !important; font-weight:700; }
  .juke .veil { border-radius:0; left:-16px; right:-16px; top:-8px; }
  .juke .menu { background:#2c1009; border-color:#e9b65a; box-shadow:0 0 30px rgba(0,0,0,.6); }
  .juke .menu button.on { background:#ffb547; color:var(--ink); }
  .juke.still * { animation-play-state:paused !important; }
  @media (prefers-reduced-motion:reduce) { .juke * { animation:none !important; } }
  `;

  class FSJukebox extends Base {
    mount(parent) {
      super.mount(parent);
      // Efter musik.js' egne regler, så jukeboxens vinder
      this._style("juke-css", CSS);
    }

    _html() {
      return `<div class="cab"></div><div class="bub">${bubbles(91)}${bubbles(1157)}</div>
        <div class="sign"><small>${esc(this.host.cfg.title)}</small></div>
        <div class="pan now"><div class="disc"><div class="vinyl"><div class="cover"></div></div><div class="shine"></div></div>
          <i class="arm"></i>
          <div class="info"><span class="lbl" data-k="state"></span><b data-k="title"></b><small data-k="artist"></small>
            <input class="rg" type="range" min="0" max="100" value="0" data-r="seek" aria-label="Sted i sangen">
            <div class="between muted" style="font-size:12px"><span data-k="pos"></span><span data-k="dur"></span></div></div>
          <div class="ctl"><button class="rb" data-m="shuffle" aria-label="Bland">${I.shuffle(19)}</button><button class="rb" data-m="cmd" data-v="media_previous_track" aria-label="Forrige">${I.prev(19)}</button>
            <button class="rb big" data-m="cmd" data-v="media_play_pause" data-k="play" aria-label="Afspil eller pause"></button>
            <button class="rb" data-m="cmd" data-v="media_next_track" aria-label="Næste">${I.next(19)}</button><button class="rb" data-m="repeat" aria-label="Gentag">${I.repeat(19)}<b></b></button></div></div>
        <div class="pan que"><div class="qhead"><span><span class="lbl">Kø</span> <span class="muted" data-k="qinfo" style="font-size:12px;margin-left:6px"></span></span>
          <span style="display:flex;gap:6px"><button class="pb" data-m="songradio">${I.radio(15)} Radio</button><button class="pb" data-m="sleep">${I.moon(15)} <span data-k="sleep"></span></button></span></div>
          <div class="queue scr" data-keep></div></div>
        <div class="pan lib">${this._libHtml()}</div>
        <div class="rooms" data-k="spk"></div>
        <div data-k="menu"></div>`;
    }
    _build() {
      super._build();
      this.root.classList.add("juke");
      const jump = this.root.querySelector(".jump");
      jump.innerHTML = TABS.map(([k, l, i]) => `<button data-m="jump" data-v="${k}">${i}<span>${l}</span></button>`).join("");
      jump.after(this.root.querySelector(".find"));
      this.root.querySelector(".find").before(jump);
      this.k.found.style.top = "126px";
    }

    _cover(html) {
      const d = this.root.querySelector(".disc");
      if (this._had) {
        d.classList.remove("swap");
        void d.offsetWidth; // start pladeskiftet forfra
        d.classList.add("swap");
        clearTimeout(this._swapT);
        this._swapT = setTimeout(() => d.classList.remove("swap"), 850);
        setTimeout(() => super._cover(html), 360);
      } else super._cover(html);
      this._had = true;
    }

    // Lydstyrken gælder alle rum, der spiller med
    _group() {
      const h = this.host, p = h.player();
      return (h.a(p, "group_members") || [p]).filter((e) => h.s(e));
    }
    _volume() {
      const v = this._group().map((e) => this.host._vol(e)), lo = Math.min(...v), hi = Math.max(...v);
      this._volText = lo === hi ? `${lo} %` : `${lo}–${hi} %`;
    }
    _speakers() {
      const h = this.host, grp = this._group();
      this.root.classList.toggle("run", h.v(this._id()) === "playing");
      this.root.classList.toggle("still", !!h.saver);
      const html = h._sonosList().map((x) => {
        const on = grp.includes(x.entity), gone = h.v(x.entity) === "unavailable";
        return `<button class="room${on ? " on" : ""}${gone ? " gone" : ""}" data-m="room" data-v="${esc(x.entity)}" aria-pressed="${on}">${on ? svg('<path d="m5.5 12.5 4 4L18.5 8" stroke-width="2.6"/>', 20) : BOX}<span>${esc(x.name)}</span></button>`;
      }).join("") + `<div class="vol"><button data-m="gvol" data-v="-3" aria-label="Lavere">−</button><span>Lydstyrke ${this._volText}</span><button data-m="gvol" data-v="3" aria-label="Højere">+</button></div>`;
      if (this.sig.spk !== html) this.k.spk.innerHTML = this.sig.spk = html;
    }

    _act(d, el) {
      const h = this.host;
      if (d.m === "jump" && this.input.value) super._act({ m: "clear" }); // knapperne virker også midt i en søgning
      if (d.m === "gvol") {
        this._group().forEach((e) => h._setVol(e, Math.max(0, Math.min(100, h._vol(e) + +d.v))));
        return this.update();
      }
      if (d.m === "room") {
        const e = d.v, grp = this._group(), id = this._id();
        if (h.v(e) === "unavailable") return h._toast("Højttaleren er ikke på nettet");
        if (!grp.includes(e)) return void this._try(() => this._svc("media_player", "join", { entity_id: id, group_members: [e] }));
        if (grp.length < 2) return h._toast("Tryk på et andet rum for at tilføje det");
        // Styrer rummet gruppen, fortsætter musikken i de andre rum, så følg med derhen
        if (h.player() === e || id === e) h.ui.speaker = grp.find((x) => x !== e);
        return void this._try(() => this._svc("media_player", "unjoin", { entity_id: e }));
      }
      return super._act(d, el);
    }
  }
  globalThis.FSJukebox = FSJukebox;
})();
