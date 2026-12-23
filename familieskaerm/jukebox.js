/*
 * Familieskærm – Jukebox
 * Samme musik, kø, søgning og radio som Spotify-siden (musik.js), men vist som en jukebox med neonrør,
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

  // ---- kabinettet: rør, krom og træ tegnet i ét stillestående billede
  const ARCH = "M31 236 C31 92 150 31 330 31 H918 C1098 31 1217 92 1217 236";
  const FOOT = "M31 560 C31 632 70 653 140 653 H1108 C1178 653 1217 632 1217 560";
  const tube = (d, g) =>
    `<path d="${d}" stroke="url(#${g})" stroke-width="58" opacity=".13"/><path d="${d}" stroke="url(#${g})" stroke-width="48" opacity=".2"/>
     <path d="${d}" stroke="#1a0f0a" stroke-width="40"/><path d="${d}" stroke="url(#jkChrome)" stroke-width="37"/><path d="${d}" stroke="#140d12" stroke-width="31"/>
     <path d="${d}" stroke="url(#${g})" stroke-width="27"/><path d="${d}" stroke="#fff" stroke-width="13" opacity=".28"/><path d="${d}" stroke="#fff" stroke-width="5" opacity=".75"/>`;
  const band = (x, y, rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot})">${[-15, 0, 15].map((o) => `<rect x="-25" y="${o - 6}" width="50" height="12" rx="5" fill="url(#jkBand)" stroke="#2b2320" stroke-width="1"/>`).join("")}</g>`;
  const stops = (l) => l.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
  const CABINET = `<svg class="cab" viewBox="0 0 1248 684" width="1248" height="684" fill="none" aria-hidden="true"><defs>
    <linearGradient id="jkTop" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="1228" y2="0">${stops([[0, "#35c6ff"], [0.09, "#4a7dff"], [0.2, "#ff4fd0"], [0.36, "#8d4bff"], [0.5, "#2b5cff"], [0.64, "#8d4bff"], [0.8, "#ff4fd0"], [0.91, "#4a7dff"], [1, "#35c6ff"]])}</linearGradient>
    <linearGradient id="jkSide" gradientUnits="userSpaceOnUse" x1="0" y1="236" x2="0" y2="560">${stops([[0, "#ffb52e"], [0.3, "#ff8a1f"], [0.52, "#ff3f8e"], [0.72, "#ff8a1f"], [1, "#ffc23d"]])}</linearGradient>
    <linearGradient id="jkFoot" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="1228" y2="0">${stops([[0, "#38b6ff"], [0.1, "#ff4fd0"], [0.3, "#ff9a2e"], [0.5, "#38b6ff"], [0.7, "#ff9a2e"], [0.9, "#ff4fd0"], [1, "#38b6ff"]])}</linearGradient>
    <linearGradient id="jkChrome" x1="0" y1="0" x2="1" y2="1">${stops([[0, "#f3e3d0"], [0.3, "#8f6a4a"], [0.55, "#f7e9d8"], [0.8, "#6e4c36"], [1, "#e8cfb4"]])}</linearGradient>
    <linearGradient id="jkBand" x1="0" y1="0" x2="1" y2="0">${stops([[0, "#6b5a50"], [0.25, "#fff6ea"], [0.5, "#a08a7a"], [0.75, "#fffaf2"], [1, "#5b4a42"]])}</linearGradient>
    <linearGradient id="jkIn" x1="0" y1="0" x2="0" y2="1">${stops([[0, "#1c0f1e"], [0.4, "#0b0d1a"], [1, "#160c12"]])}</linearGradient></defs>
    <path d="M31 236 C31 92 150 31 330 31 H918 C1098 31 1217 92 1217 236 V560 C1217 632 1178 653 1108 653 H140 C70 653 31 632 31 560 Z" fill="url(#jkIn)"/>
    ${tube(ARCH, "jkTop")}${tube(FOOT, "jkFoot")}${tube("M31 236 V560", "jkSide")}${tube("M1217 236 V560", "jkSide")}
    ${band(31, 236)}${band(1217, 236)}${band(31, 556)}${band(1217, 556)}${band(300, 32, 90)}${band(948, 32, 90)}</svg>`;

  // Bobler i siderørene. Faste tal, så de ikke hopper ved gentegning
  const bubbles = (x) => Array.from({ length: 7 }, (_, i) => {
    const s = 5 + ((i * 5) % 7);
    return `<i style="left:${x - s / 2 + (((i * 7) % 11) - 5)}px;width:${s}px;height:${s}px;animation-duration:${6 + ((i * 3) % 5)}s;animation-delay:-${(i * 1.7).toFixed(1)}s"></i>`;
  }).join("");
  const eq = Array.from({ length: 8 }, (_, i) => `<i style="animation-duration:${0.7 + ((i * 5) % 7) / 10}s;animation-delay:-${((i * 3) % 8) / 5}s"></i>`).join("");
  const valve = `<span class="valve"><i></i></span>`;

  const CSS = `
  .juke { --ice:#5fe3ff; --go:#4dff9a; color:#f5f7ff; height:684px; bottom:auto; }
  .juke .wall { position:absolute; left:-16px; right:-16px; top:-8px; height:704px; background:
    radial-gradient(420px 300px at 6% 12%, rgba(255,130,50,.32), transparent 70%), radial-gradient(420px 300px at 94% 12%, rgba(255,130,50,.32), transparent 70%),
    linear-gradient(180deg, rgba(14,14,15,1) 0, rgba(14,14,15,0) 9%, rgba(14,14,15,0) 92%, rgba(14,14,15,1) 100%),
    repeating-linear-gradient(90deg, #2c1710 0 44px, #150a07 44px 54px); }
  .juke .cab { position:absolute; left:0; top:0; }
  .juke .bub { position:absolute; left:0; top:250px; width:1248px; height:296px; overflow:hidden; pointer-events:none; }
  .juke .bub i { position:absolute; bottom:-14px; border-radius:50%; background:rgba(255,255,255,.75); animation:jkUp linear infinite; }
  @keyframes jkUp { 0% { transform:translateY(0); opacity:0; } 12% { opacity:.9; } 88% { opacity:.8; } 100% { transform:translateY(-310px); opacity:0; } }
  .juke .sign { position:absolute; left:434px; top:16px; width:380px; height:114px; border-radius:58px; background:radial-gradient(circle at 50% 45%, #24101a, #08060c 75%); border:3px solid #c98f5c; box-shadow:0 0 0 3px #2a1710, 0 0 0 5px #8d6242, 0 0 34px rgba(255,80,60,.4), inset 0 0 26px rgba(255,70,60,.28); text-align:center; }
  .juke .sign small { position:absolute; left:0; right:0; top:11px; font-size:13px; font-weight:700; letter-spacing:3px; text-transform:uppercase; }
  .juke .sign b { position:absolute; left:0; right:0; top:20px; font:400 58px/72px "Snell Roundhand","Pacifico","Brush Script MT",cursive; color:#ffd9d2; text-shadow:0 0 4px #ff5a45, 0 0 12px #ff2e1f, 0 0 28px #ff2e1f; }
  .juke .eq { position:absolute; top:72px; width:92px; height:50px; display:flex; align-items:flex-end; gap:4px; }
  .juke .eq i { flex:1; height:100%; border-radius:2px; background:repeating-linear-gradient(0deg, transparent 0 1.5px, rgba(0,0,0,0) 1.5px 6px), linear-gradient(0deg,#5a7dff,#c65bff 55%,#ff5fb8); transform-origin:50% 100%; transform:scaleY(.14); }
  .juke.run .eq i { animation:jkEq ease-in-out infinite alternate; }
  @keyframes jkEq { 0% { transform:scaleY(.15); } 40% { transform:scaleY(.7); } 70% { transform:scaleY(.35); } 100% { transform:scaleY(1); } }
  .juke .pan { position:absolute; border-radius:18px; background:linear-gradient(180deg,#101a30,#080c18); border:1.5px solid #35507c; box-shadow:0 0 14px rgba(70,150,255,.22), inset 0 0 22px rgba(40,90,190,.18); overflow:hidden; }
  .juke .now { left:72px; top:142px; width:502px; height:226px; padding:0; display:block; }
  .juke .que { left:72px; top:378px; width:502px; height:166px; padding:0 14px; display:flex; flex-direction:column; }
  .juke .lib { left:584px; top:142px; width:592px; height:402px; }

  .juke .disc { position:absolute; left:14px; top:13px; width:200px; height:200px; border-radius:50%; box-shadow:0 0 0 2px var(--ice), 0 0 22px rgba(95,227,255,.55); }
  .juke .vinyl { position:absolute; inset:4px; border-radius:50%; background:repeating-radial-gradient(circle, #15161b 0 1.5px, #0a0a0d 1.5px 3.5px); animation:jkSpin 3.6s linear infinite paused; }
  .juke.run .vinyl { animation-play-state:running; }
  .juke .shine { position:absolute; inset:4px; border-radius:50%; background:conic-gradient(from 20deg, transparent 0 8%, rgba(255,255,255,.2) 13%, transparent 19% 58%, rgba(255,255,255,.15) 63%, transparent 69%); }
  .juke .cover { position:absolute; left:56px; top:56px; width:80px; height:80px; border-radius:50%; border:3px solid #050506; background:#7d2733; color:#ffd9d2; }
  .juke .vinyl::after { content:""; position:absolute; left:91px; top:91px; width:10px; height:10px; border-radius:50%; background:#d9dde4; box-shadow:0 0 0 2px #17181c; }
  .juke .disc.swap .vinyl { animation:jkSwap .8s ease; }
  @keyframes jkSpin { to { transform:rotate(360deg); } }
  @keyframes jkSwap { 0% { transform:none; opacity:1; } 45% { transform:translateX(-215px) rotate(-120deg); opacity:1; } 46% { transform:translateY(-215px); } 100% { transform:none; } }
  .juke .arm { position:absolute; left:192px; top:20px; width:20px; height:140px; transform-origin:10px 10px; transform:rotate(3deg); transition:transform .9s ease; }
  .juke.run .arm { transform:rotate(26deg); }
  .juke .info { position:absolute; left:236px; right:18px; top:16px; }
  .juke .info b, .juke .info small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .juke .lbl { color:#8fa8d8; }
  .juke.run .now .lbl { color:var(--go); text-shadow:0 0 10px rgba(77,255,154,.6); }
  .juke .info b { font-size:22px; font-weight:700; margin-top:3px; text-shadow:0 0 12px rgba(140,190,255,.5); }
  .juke .info small { font-size:14px; color:#c3d0ee; }
  .juke .info .rg { margin-top:9px; }
  .juke .rg::-webkit-slider-runnable-track { background:linear-gradient(90deg,var(--go) var(--p,0%),#2a3a5c var(--p,0%)); }
  .juke .rg::-moz-range-track { background:linear-gradient(90deg,var(--go) var(--p,0%),#2a3a5c var(--p,0%)); }
  .juke .muted, .juke .tt small { color:#a5b4d6; }
  .juke .ctl { position:absolute; left:230px; right:12px; top:144px; height:70px; margin:0; }
  .juke .rb { background:linear-gradient(180deg,#1b2947,#0c1326); border:1.5px solid #46649a; color:#eaf2ff; }
  .juke .rb.on { background:#12683d; border-color:var(--go); color:#eafff2; box-shadow:0 0 14px rgba(77,255,154,.55); }
  .juke .rb.big { width:68px; height:68px; border-radius:34px; background:radial-gradient(circle,#17614f,#08201c 72%); border:2.5px solid var(--ice); color:#eafffb; box-shadow:0 0 20px rgba(95,227,255,.6), inset 0 0 14px rgba(95,227,255,.4); }

  .juke .qhead { border:0; margin:0; padding:6px 0 4px; align-items:center; }
  .juke .qhead .pb { height:38px; padding:0 12px; font-size:12.5px; }
  .juke .pb { background:linear-gradient(180deg,#1b2947,#0c1326); border-color:#46649a; }
  .juke .pb.p { background:#12683d; border-color:var(--go); box-shadow:0 0 12px rgba(77,255,154,.4); }
  .juke .q.cur { background:#17305a; box-shadow:inset 0 0 0 1.5px var(--go); }
  .juke .q.cur i, .juke .q.cur b, .juke .r.cur b { color:var(--go); }
  .juke .queue { margin:0 -6px; padding-bottom:6px; }

  .juke .bar1 { height:132px; padding:12px 14px 0; }
  .juke .jump { gap:7px; margin:0; overflow:visible; }
  .juke .jump button { flex:1; height:62px; padding:0; border-radius:13px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; font-size:11.5px; color:#dfe8ff; background:linear-gradient(180deg,#1a2746,#0b1122); border:1.5px solid #3d5688; }
  .juke .jump button.on { background:linear-gradient(180deg,#1f9a58,#0d4a2b); border-color:var(--go); color:#fff; box-shadow:0 0 16px rgba(77,255,154,.5); }
  .juke .jump { visibility:visible !important; }
  .juke .find { margin-top:8px; }
  .juke .find input { background:#0b1430; border-color:#4a78c4; box-shadow:0 0 12px rgba(80,150,255,.3); }
  .juke .find input:focus { border-color:var(--ice); }
  .juke .find input::placeholder { color:#a5b4d6; }
  .juke .lib > .body { top:132px; padding:0 14px 20px; }
  .juke .sub .body { padding:0 14px 20px; }
  .juke .sub { background:linear-gradient(180deg,#101a30,#080c18); }
  .juke .sub .top { padding:0 14px; }
  .juke .sec h3 { padding:10px 0 8px; font-size:16px; }
  .juke .grid { grid-template-columns:repeat(5,minmax(0,1fr)); gap:12px 11px; }
  .juke .shelf { margin:0 -14px; padding:0 14px; gap:11px; }
  .juke .shelf > .t { width:103px; }
  .juke .t .go { top:56px; }
  .juke .t .go span { background:#12683d; box-shadow:0 0 0 1.5px var(--go), 0 0 12px rgba(77,255,154,.5); }
  .juke .pic { background:#18233f; color:#7f95c9; }
  .juke .pic:not(.round) { border-radius:9px; }
  .juke .pic.st { background:#eef1f7; color:#1a2746; }
  .juke .t.cur .pic { box-shadow:0 0 0 2.5px var(--go), 0 0 14px rgba(77,255,154,.6); }

  .juke .rooms { position:absolute; left:72px; top:554px; width:1104px; height:50px; display:flex; gap:9px; }
  .juke .rooms button { font-size:14px; font-weight:600; }
  .juke .room { flex:1; min-width:0; height:50px; padding:0 10px; border-radius:15px; display:flex; align-items:center; justify-content:center; gap:7px; position:relative; background:linear-gradient(180deg,#1a2746,#0b1122); border:1.5px solid #3d5688; }
  .juke .room span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .juke .room svg { flex:none; }
  .juke .room.on { background:linear-gradient(180deg,#167a45,#0a3a22); border-color:var(--go); box-shadow:0 0 16px rgba(77,255,154,.5); }
  .juke .room.gone { opacity:.4; }
  .juke .vol { flex:none; width:262px; height:50px; border-radius:25px; display:flex; align-items:center; justify-content:space-between; background:#0a2530; border:2px solid var(--ice); box-shadow:0 0 16px rgba(95,227,255,.45); font-weight:700; font-size:14.5px; }
  .juke .vol button { width:52px; height:46px; font-size:24px !important; font-weight:700; }
  .juke .grill { position:absolute; left:120px; right:120px; top:610px; height:22px; display:flex; gap:14px; align-items:stretch; pointer-events:none; }
  .juke .mesh { flex:1; border-radius:11px; border:1.5px solid #a9743f; background:radial-gradient(circle at 50% 50%, #3a2205 0 1.4px, transparent 1.9px) 0 0/6px 6px, radial-gradient(60% 180% at 50% 50%, #ffc14a, #a35c14 60%, #4a2508); }
  .juke .valve { width:26px; border-radius:11px 11px 4px 4px; border:1px solid rgba(255,214,150,.55); background:rgba(255,170,70,.12); display:flex; align-items:center; justify-content:center; }
  .juke .valve i { width:9px; height:13px; border-radius:4px; background:#ffd27a; box-shadow:0 0 10px 3px rgba(255,150,40,.75); opacity:.45; }
  .juke.run .valve i { opacity:1; }
  .juke .veil { border-radius:0; left:-16px; right:-16px; top:-8px; }
  .juke .menu { background:#111b33; border-color:var(--ice); box-shadow:0 0 30px rgba(95,227,255,.35); }
  .juke .menu button.on { background:#12683d; color:#fff; }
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
      return `<div class="wall"></div>${CABINET}<div class="bub">${bubbles(31)}${bubbles(1217)}</div>
        <div class="eq" style="left:322px">${eq}</div><div class="eq" style="right:322px;transform:scaleX(-1)">${eq}</div>
        <div class="sign"><small>${esc(this.host.cfg.title)}</small><b>Jukebox</b></div>
        <div class="pan now"><div class="disc"><div class="vinyl"><div class="cover"></div></div><div class="shine"></div></div>
          <svg class="arm" viewBox="0 0 20 140" aria-hidden="true"><circle cx="10" cy="10" r="9.5" fill="#cfd5df" stroke="#5a6170"/><circle cx="10" cy="10" r="4" fill="#5a6170"/><path d="M10 14V112l-3 12" fill="none" stroke="#dfe4ec" stroke-width="3.5" stroke-linecap="round"/><rect x="1.5" y="119" width="9" height="18" rx="2" fill="#e08a4a" transform="rotate(12 6 128)"/></svg>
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
        <div class="grill"><span class="mesh"></span>${valve.repeat(3)}<span class="mesh"></span></div>
        <div data-k="menu"></div>`;
    }
    _build() {
      super._build();
      this.root.classList.add("juke");
      const jump = this.root.querySelector(".jump");
      jump.innerHTML = TABS.map(([k, l, i]) => `<button data-m="jump" data-v="${k}">${i}<span>${l}</span></button>`).join("");
      jump.after(this.root.querySelector(".find"));
      this.root.querySelector(".find").before(jump);
      this.k.found.style.top = "132px";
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
