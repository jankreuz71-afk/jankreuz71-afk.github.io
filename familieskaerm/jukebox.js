/*
 * Familieskærm – Jukebox
 * Samme musik, kø, søgning og radio som Spotify-siden (musik.js), men vist som en jukebox med lysrør, krom og mursten,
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

  // ---- kabinettet: mursten, mahogni, lysrør og krom tegnet i ét stillestående billede
  const FRAME = "M91 690 V262 C91 100 190 38 380 38 H868 C1058 38 1157 100 1157 262 V690";
  const tube = `<path d="${FRAME}" stroke="#000" stroke-width="76" opacity=".45"/><path d="${FRAME}" stroke="url(#jkWood)" stroke-width="66"/>
    <path d="${FRAME}" stroke="#120603" stroke-width="50"/><path d="${FRAME}" stroke="url(#jkChrome)" stroke-width="47"/><path d="${FRAME}" stroke="#2a0d05" stroke-width="42"/>
    <path d="${FRAME}" stroke="url(#jkEdge)" stroke-width="39"/><path d="${FRAME}" stroke="url(#jkGlow)" stroke-width="29"/><path d="${FRAME}" stroke="#fffbe6" stroke-width="20" opacity=".45"/>
    <path d="${FRAME}" stroke="#d9621c" stroke-width="9" opacity=".65"/><path d="${FRAME}" stroke="#7d1d0b" stroke-width="5"/>`;
  const band = (x, y, rot = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-29" y="-25" width="58" height="50" rx="4" fill="#1b0905"/><rect x="-24" y="-12" width="48" height="24" fill="url(#jkRed)"/>${[-20, 0, 20].map((o) => `<rect x="-31" y="${o - 5.5}" width="62" height="11" rx="5" fill="url(#jkBand)" stroke="#1d1512"/>`).join("")}</g>`;
  const stops = (l) => l.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");
  // Fire skifter mursten, der gentages. Hver sten har sin egen tone
  const BRICKS = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => {
    const x = c * 66 - (r % 2) * 33, tone = ["#6b2f1d", "#5a2516", "#7a3822", "#4c1f14", "#63291a", "#70331f"][(r * 7 + c * 5) % 6];
    return [x, ...(c === 0 && r % 2 ? [x + 264] : [])].map((X) => `<rect x="${X + 1.5}" y="${r * 24 + 1.5}" width="63" height="21" rx="2" fill="${tone}"/><path d="M${X + 3} ${r * 24 + 3}h60" stroke="#c4774f" stroke-opacity=".28" stroke-width="1.5"/><path d="M${X + 3} ${r * 24 + 21.5}h60" stroke="#000" stroke-opacity=".35" stroke-width="2"/>`).join("");
  }).join("")).join("");
  const star = Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8, r = i % 2 ? 9 : 21; return `${(624 + r * Math.sin(a)).toFixed(1)},${(639 - r * Math.cos(a)).toFixed(1)}`; }).join(" ");
  const CABINET = `<svg class="cab" viewBox="-16 -8 1280 704" width="1280" height="704" fill="none" aria-hidden="true"><defs>
    <pattern id="jkBrick" width="264" height="96" patternUnits="userSpaceOnUse" patternTransform="translate(0 -8)"><rect width="264" height="96" fill="#1c0d08"/>${BRICKS}</pattern>
    <radialGradient id="jkLamp" gradientUnits="userSpaceOnUse" cx="624" cy="330" r="760">${stops([[0, "#ffb45a"], [0.72, "#ff9a3d"], [1, "#000"]]).replace(/\/>/g, ' stop-opacity=".22"/>')}</radialGradient>
    <linearGradient id="jkDim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c0504" stop-opacity=".9"/><stop offset=".12" stop-color="#0c0504" stop-opacity=".25"/><stop offset=".6" stop-color="#0c0504" stop-opacity=".2"/><stop offset="1" stop-color="#0c0504" stop-opacity=".85"/></linearGradient>
    <linearGradient id="jkWood" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="690">${stops([[0, "#6a2a16"], [0.3, "#3d140b"], [0.6, "#54200f"], [1, "#260b06"]])}</linearGradient>
    <linearGradient id="jkEdge" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="690">${stops([[0, "#f08a35"], [0.36, "#ee7d2c"], [0.42, "#b9a648"], [0.75, "#d99a35"], [1, "#e0702a"]])}</linearGradient>
    <linearGradient id="jkGlow" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="690">${stops([[0, "#ffe9b8"], [0.2, "#ffd9a0"], [0.36, "#ffc285"], [0.43, "#dfe6a0"], [0.62, "#f6eaa6"], [0.82, "#ffe19a"], [1, "#ffb765"]])}</linearGradient>
    <linearGradient id="jkChrome" x1="0" y1="0" x2="1" y2="1">${stops([[0, "#f6efe4"], [0.3, "#6d6058"], [0.55, "#fffaf0"], [0.8, "#574a43"], [1, "#d9cfc2"]])}</linearGradient>
    <linearGradient id="jkBand" x1="0" y1="0" x2="0" y2="1">${stops([[0, "#fffdf6"], [0.35, "#b9aea2"], [0.55, "#4b403a"], [0.8, "#d8cec2"], [1, "#6a5d55"]])}</linearGradient>
    <linearGradient id="jkRed" x1="0" y1="0" x2="1" y2="0">${stops([[0, "#6d0b08"], [0.5, "#f0392a"], [1, "#6d0b08"]])}</linearGradient>
    <radialGradient id="jkDome" gradientUnits="userSpaceOnUse" cx="624" cy="150" r="430" gradientTransform="matrix(1 0 0 .3 0 105)">${stops([[0, "#ffd77a"], [0.45, "#b8701f"], [1, "#2a1007"]])}</radialGradient>
    <linearGradient id="jkIn" x1="0" y1="0" x2="0" y2="1">${stops([[0, "#3a170b"], [0.3, "#1d0b06"], [1, "#160804"]])}</linearGradient>
    <pattern id="jkMesh" width="26" height="30" patternUnits="userSpaceOnUse"><path d="M0 0 26 30M26 0 0 30" stroke="#2a1205" stroke-width="5"/><path d="M0 0 26 30M26 0 0 30" stroke="#e9b65a" stroke-width="2.6"/><circle cx="13" cy="15" r="2.6" fill="#ffe7ae"/></pattern>
    <linearGradient id="jkCloth" gradientUnits="userSpaceOnUse" x1="128" y1="0" x2="1120" y2="0">${stops([[0, "#3a1a08"], [0.25, "#9a5a18"], [0.5, "#e09a35"], [0.75, "#9a5a18"], [1, "#3a1a08"]])}</linearGradient></defs>
    <rect x="-16" y="-8" width="1280" height="704" fill="url(#jkBrick)"/><rect x="-16" y="-8" width="1280" height="704" fill="url(#jkLamp)"/><rect x="-16" y="-8" width="1280" height="704" fill="url(#jkDim)"/>
    <path d="${FRAME} Z" fill="url(#jkIn)"/><path d="M126 150 C150 90 240 69 380 69 H868 C1008 69 1098 90 1122 150 Z" fill="url(#jkDome)"/>
    ${[0, 1, 2, 3].map((i) => `<path d="M${200 + i * 34} 150 C${225 + i * 34} ${96 + i * 8} ${320 + i * 20} ${80 + i * 10} 430 ${80 + i * 10} H818 C${928 - i * 20} ${80 + i * 10} ${1023 - i * 34} ${96 + i * 8} ${1048 - i * 34} 150" stroke="#ffe2a0" stroke-opacity="${0.5 - i * 0.08}" stroke-width="2"/>`).join("")}
    ${tube}${band(91, 268)}${band(1157, 268)}${band(91, 598)}${band(1157, 598)}
    <rect x="126" y="609" width="996" height="60" rx="8" fill="url(#jkCloth)"/><rect x="126" y="609" width="996" height="60" rx="8" fill="url(#jkMesh)"/><rect x="127.5" y="610.5" width="993" height="57" rx="7" stroke="url(#jkBand)" stroke-width="3"/>
    <circle cx="624" cy="639" r="30" fill="#1d0b06" stroke="url(#jkBand)" stroke-width="4"/><circle cx="624" cy="639" r="25" fill="#b81f14"/><polygon points="${star}" fill="#ffd978"/><circle cx="624" cy="639" r="5" fill="#b81f14"/>
    <rect x="50" y="674" width="1148" height="26" fill="url(#jkWood)"/><path d="M50 675H1198" stroke="url(#jkBand)" stroke-width="3"/>
    <path d="M556 3 H692 L672 60 H576 Z" fill="#1b0905"/><path d="M566 6 H682 L665 56 H583 Z" fill="url(#jkRed)"/><path d="M572 10H676" stroke="#ffb3a0" stroke-width="3" opacity=".7"/>
    ${[560, 624, 688].map((x, i) => `<path d="M${x} 2 L${[578, 624, 670][i]} 60" stroke="#1d1512" stroke-width="12" stroke-linecap="round"/><path d="M${x} 2 L${[578, 624, 670][i]} 60" stroke="#efe6da" stroke-width="8" stroke-linecap="round"/><path d="M${x} 2 L${[578, 624, 670][i]} 60" stroke="#7d7068" stroke-width="2"/>`).join("")}</svg>`;
  // Skriften på skiltet er Pacifico (SIL Open Font License) som kurver, så den er ens på alle skærme
  const WORD = `<svg viewBox="-4 -96 366 128" width="172" height="60" role="img" aria-label="Jukebox"><path fill="#8f1510" d="M71 -71Q71 -69 70 -63Q69 -56 69 -56Q60 11 32 11Q24 11 19 6Q15 1 15 -6Q15 -18 25 -28Q36 -38 54 -44Q55 -52 56 -57L57 -72Q51 -73 46 -73Q32 -73 26 -70Q19 -67 19 -61Q19 -58 21 -55Q22 -54 22 -53Q22 -51 19 -49Q17 -47 15 -47Q12 -47 10 -50Q7 -55 7 -61Q7 -85 49 -85Q61 -85 71 -82Q77 -81 77 -77Q77 -74 75 -72Q74 -71 71 -71ZM52 -33Q28 -23 28 -7Q28 -4 29 -2Q31 0 34 0Q38 0 43 -7Q48 -15 52 -33ZM79 -14Q79 -22 80 -28Q81 -34 83 -41Q84 -44 86 -45Q88 -47 92 -47Q94 -47 95 -46Q96 -45 96 -44Q96 -43 95 -38Q94 -35 93 -32Q91 -21 91 -18Q91 -16 92 -15Q92 -14 93 -14Q95 -14 97 -17Q99 -20 102 -26Q104 -32 107 -41Q108 -44 109 -45Q111 -47 114 -47Q116 -47 117 -46Q118 -46 118 -44Q118 -42 116 -30Q113 -18 113 -14Q113 -13 114 -12Q114 -10 116 -10Q118 -10 121 -13Q123 -15 128 -21Q129 -22 131 -22Q132 -22 133 -21Q133 -20 133 -18Q133 -14 132 -12Q127 -6 122 -3Q117 0 111 0Q106 0 104 -3Q102 -7 102 -14Q100 -7 97 -3Q93 0 89 0Q85 0 82 -4Q79 -8 79 -14ZM186 -18Q186 -14 184 -12Q180 -6 175 -3Q170 0 164 0Q156 0 152 -4Q147 -8 147 -16Q147 -20 151 -21Q155 -23 157 -25Q159 -27 159 -30Q159 -32 158 -33Q158 -34 156 -34Q154 -34 151 -30Q147 -26 144 -20Q142 -14 140 -8Q139 -3 138 -1Q136 0 133 0Q130 0 128 -2Q127 -4 126 -9Q126 -13 126 -22Q126 -38 129 -55Q132 -71 138 -83Q145 -94 153 -94Q158 -94 161 -90Q164 -86 164 -80Q164 -70 158 -59Q152 -48 138 -34Q138 -28 138 -23Q143 -35 149 -41Q155 -47 161 -47Q166 -47 169 -43Q172 -40 172 -35Q172 -29 169 -25Q166 -20 159 -16Q160 -14 162 -12Q164 -10 167 -10Q170 -10 173 -13Q176 -15 180 -21Q182 -22 183 -22Q184 -22 185 -21Q186 -20 186 -18ZM140 -46Q146 -53 150 -62Q154 -70 154 -78Q154 -81 153 -82Q152 -84 151 -84Q149 -84 147 -79Q145 -74 143 -65Q141 -56 140 -46ZM225 -18Q225 -14 223 -12Q220 -7 213 -3Q206 0 198 0Q188 0 182 -5Q176 -11 176 -21Q176 -28 179 -34Q182 -40 187 -43Q192 -47 199 -47Q205 -47 208 -43Q212 -40 212 -34Q212 -27 207 -22Q202 -17 190 -14Q192 -10 200 -10Q204 -10 210 -13Q216 -16 220 -21Q221 -22 222 -22Q224 -22 224 -21Q225 -20 225 -18ZM188 -22V-22Q194 -23 198 -26Q201 -29 201 -33Q201 -34 200 -36Q199 -37 197 -37Q194 -37 191 -32Q188 -28 188 -22ZM273 -26Q273 -24 272 -22Q272 -21 270 -20Q264 -18 257 -18Q255 -10 249 -5Q244 0 237 0Q227 0 222 -7Q218 -15 218 -30Q218 -42 221 -58Q224 -73 230 -83Q236 -94 245 -94Q250 -94 252 -90Q255 -86 255 -80Q255 -72 252 -64Q249 -55 242 -46Q248 -46 253 -41Q257 -36 258 -28Q262 -29 269 -30Q270 -31 270 -31Q272 -31 272 -29Q273 -28 273 -26ZM231 -40Q238 -52 242 -61Q246 -70 246 -78Q246 -81 245 -82Q244 -84 243 -84Q241 -84 238 -78Q236 -72 234 -62Q232 -52 231 -40ZM246 -20Q243 -22 241 -26Q240 -29 240 -33Q240 -34 240 -37H240Q236 -37 233 -33Q230 -29 230 -22Q230 -16 232 -13Q235 -10 238 -10Q241 -10 243 -13Q245 -15 246 -20ZM318 -26Q318 -21 315 -20Q309 -18 302 -18Q300 -10 294 -5Q289 0 282 0Q276 0 272 -2Q267 -5 265 -10Q263 -15 263 -20Q263 -28 266 -34Q269 -40 274 -43Q279 -47 285 -47Q293 -47 297 -41Q302 -36 303 -28Q308 -29 314 -30Q315 -31 315 -31Q317 -31 317 -29Q318 -28 318 -26ZM291 -20Q288 -22 287 -26Q285 -29 285 -33Q285 -34 285 -36H285Q281 -36 278 -32Q275 -28 275 -21Q275 -16 278 -13Q280 -10 283 -10Q286 -10 288 -13Q290 -15 291 -20ZM371 -18Q371 -14 369 -12Q364 -6 359 -3Q354 0 347 0Q342 0 338 -1Q334 -3 332 -7Q326 0 318 0Q313 0 310 -3Q306 -6 306 -11Q306 -16 309 -19Q311 -22 315 -22Q319 -22 319 -20Q319 -19 319 -17Q318 -14 318 -13Q318 -10 321 -10Q323 -10 325 -12Q326 -15 327 -19Q329 -22 329 -27Q329 -31 328 -33Q327 -36 326 -36Q324 -36 324 -35Q323 -35 323 -33Q322 -32 321 -31Q320 -30 318 -30Q316 -30 314 -31Q313 -33 313 -36Q313 -41 316 -44Q319 -47 324 -47Q328 -47 332 -45Q335 -43 337 -39Q340 -43 344 -45Q347 -47 351 -47Q355 -47 357 -45Q359 -43 359 -39Q359 -35 357 -32Q356 -30 353 -30Q351 -30 350 -31Q349 -32 349 -33Q349 -34 348 -35Q348 -36 347 -36Q346 -36 344 -33Q343 -31 342 -28Q341 -24 341 -20Q341 -15 343 -13Q346 -10 350 -10Q354 -10 357 -13Q360 -15 365 -21Q366 -22 368 -22Q369 -22 370 -21Q371 -20 371 -18Z"/></svg>`;

  // Bobler i siderørene. Faste tal, så de ikke hopper ved gentegning
  const bubbles = (x) => Array.from({ length: 7 }, (_, i) => {
    const s = 4 + ((i * 5) % 6);
    return `<i style="left:${x + (i % 2 ? 6 : -6 - s) + ((i * 3) % 5) - 2}px;width:${s}px;height:${s}px;animation-duration:${6 + ((i * 3) % 5)}s;animation-delay:-${(i * 1.7).toFixed(1)}s"></i>`;
  }).join("");
  const eq = Array.from({ length: 8 }, (_, i) => `<i style="animation-duration:${0.7 + ((i * 5) % 7) / 10}s;animation-delay:-${((i * 3) % 8) / 5}s"></i>`).join("");

  // Lister og faner er trykte titelstrimler som i en rigtig jukebox: mørk skrift på creme
  const CSS = `
  .juke { --go:#ffc35a; --ink:#3a130a; --red:#b3241a; color:#fff3dc; height:690px; bottom:auto; }
  .juke .cab { position:absolute; left:-16px; top:-8px; }
  .juke .bub { position:absolute; left:0; top:296px; width:1248px; height:276px; overflow:hidden; pointer-events:none; }
  .juke .bub i { position:absolute; bottom:-14px; border-radius:50%; background:rgba(255,255,255,.9); box-shadow:0 0 0 1px rgba(190,110,30,.45); animation:jkUp linear infinite; }
  @keyframes jkUp { 0% { transform:translateY(0); opacity:0; } 12% { opacity:.95; } 88% { opacity:.85; } 100% { transform:translateY(-290px); opacity:0; } }
  .juke .sign { position:absolute; left:474px; top:52px; width:300px; height:90px; border-radius:12px; background:radial-gradient(ellipse at 50% 45%, #fff0b8, #f4c455 60%, #c57f22); border:3px solid #2b1009; box-shadow:0 0 0 3px #e9dfd2, 0 0 0 5px #5c4f47, 0 0 34px rgba(255,190,80,.6), inset 0 0 14px rgba(130,60,10,.55); text-align:center; color:var(--ink); }
  .juke .sign small { position:absolute; left:0; right:0; top:7px; font-size:10.5px; font-weight:700; letter-spacing:3px; text-transform:uppercase; }
  .juke .sign svg { position:absolute; left:61px; top:22px; }
  .juke .eq { position:absolute; top:94px; width:120px; height:46px; display:flex; align-items:flex-end; gap:5px; }
  .juke .eq i { flex:1; height:100%; border-radius:2px 2px 0 0; background:linear-gradient(0deg,#8f1510,#ff7a2a 45%,#ffe9a8); box-shadow:0 0 0 1px rgba(40,12,4,.6); transform-origin:50% 100%; transform:scaleY(.14); }
  .juke.run .eq i { animation:jkEq ease-in-out infinite alternate; }
  @keyframes jkEq { 0% { transform:scaleY(.15); } 40% { transform:scaleY(.7); } 70% { transform:scaleY(.35); } 100% { transform:scaleY(1); } }
  .juke .pan { position:absolute; border-radius:12px; background:linear-gradient(180deg,#34140a,#1a0805); border:2px solid #0e0402; box-shadow:0 0 0 2px #a8957f, 0 0 0 3px #3a2b23, inset 0 0 26px rgba(255,150,50,.14); overflow:hidden; }
  .juke .now { left:132px; top:154px; width:476px; height:220px; padding:0; display:block; border-top-left-radius:40px; }
  .juke .que { left:132px; top:386px; width:476px; height:156px; padding:0 12px; display:flex; flex-direction:column; }
  .juke .lib { left:620px; top:154px; width:496px; height:388px; border-top-right-radius:40px; }

  .juke .disc { position:absolute; left:12px; top:8px; width:200px; height:200px; border-radius:50%; background:#120603; box-shadow:0 0 0 3px #cbbba6, 0 0 0 5px #4b3a30, 0 0 26px rgba(255,170,70,.4); }
  .juke .vinyl { position:absolute; inset:4px; border-radius:50%; background:repeating-radial-gradient(circle, #1b1614 0 1.5px, #0a0706 1.5px 3.5px); animation:jkSpin 3.6s linear infinite paused; }
  .juke.run .vinyl { animation-play-state:running; }
  .juke .shine { position:absolute; inset:4px; border-radius:50%; background:conic-gradient(from 20deg, transparent 0 8%, rgba(255,215,150,.26) 13%, transparent 19% 58%, rgba(255,215,150,.18) 63%, transparent 69%); }
  .juke .cover { position:absolute; left:56px; top:56px; width:80px; height:80px; border-radius:50%; border:3px solid #050303; background:#8f1510; color:#ffe2a0; }
  .juke .vinyl::after { content:""; position:absolute; left:91px; top:91px; width:10px; height:10px; border-radius:50%; background:#e6ddd0; box-shadow:0 0 0 2px #17100d; }
  .juke .disc.swap .vinyl { animation:jkSwap .8s ease; }
  @keyframes jkSpin { to { transform:rotate(360deg); } }
  @keyframes jkSwap { 0% { transform:none; opacity:1; } 45% { transform:translateX(-215px) rotate(-120deg); opacity:1; } 46% { transform:translateY(-215px); } 100% { transform:none; } }
  .juke .arm { position:absolute; left:190px; top:15px; width:20px; height:140px; transform-origin:10px 10px; transform:rotate(3deg); transition:transform .9s ease; }
  .juke.run .arm { transform:rotate(26deg); }
  .juke .info { position:absolute; left:234px; right:16px; top:14px; }
  .juke .info b, .juke .info small { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .juke .lbl { color:#d3b48c; }
  .juke.run .now .lbl { color:var(--go); text-shadow:0 0 10px rgba(255,180,70,.6); }
  .juke .info b { font-size:21px; font-weight:700; margin-top:3px; color:#ffefcc; }
  .juke .info small { font-size:14px; color:#e2c9a3; }
  .juke .info .rg { margin-top:7px; }
  .juke .rg::-webkit-slider-runnable-track { background:linear-gradient(90deg,var(--go) var(--p,0%),#5b3320 var(--p,0%)); }
  .juke .rg::-moz-range-track { background:linear-gradient(90deg,var(--go) var(--p,0%),#5b3320 var(--p,0%)); }
  .juke .muted, .juke .tt small { color:#cdb391; }
  .juke .ctl { position:absolute; left:228px; right:10px; top:140px; height:70px; margin:0; }
  .juke .rb { width:44px; height:44px; background:linear-gradient(180deg,#fffaf0,#b7a996 48%,#7f7165 52%,#d9cebf); border:1.5px solid #2b1009; color:#3a130a; box-shadow:0 2px 4px rgba(0,0,0,.5); }
  .juke .rb.on { background:radial-gradient(circle at 50% 35%,#ffe9a8,#ffb547 70%); color:#3a130a; box-shadow:0 0 14px rgba(255,180,70,.8); }
  .juke .rb.big { width:64px; height:64px; border-radius:32px; background:radial-gradient(circle at 50% 32%,#ff6a50,#c1241a 55%,#7a0f0a); border:3px solid #e6dccd; color:#fff3dc; box-shadow:0 0 0 2px #2b1009, 0 0 20px rgba(255,80,40,.55); }

  .juke .qhead { border:0; margin:0; padding:6px 0; align-items:center; }
  .juke .pb { background:linear-gradient(180deg,#5a2413,#35120a); border-color:#a8835a; color:#ffefcc; }
  .juke .qhead .pb { height:38px; padding:0 12px; font-size:12.5px; }
  .juke .pb.p { background:radial-gradient(ellipse at 50% 30%,#ffe9a8,#ffb547); border-color:#ffefcc; color:var(--ink); }
  .juke .queue { padding-bottom:8px; }
  .juke .q, .juke .r { background:linear-gradient(180deg,#fff6db,#f0dcae); color:var(--ink); border-radius:4px; box-shadow:inset 0 0 0 1px #c79a5b, inset 5px 0 0 var(--red); margin-bottom:4px; }
  .juke .q button, .juke .r button { color:var(--ink); }
  .juke .q { height:40px; }
  .juke .q > button:first-child { height:40px; }
  .juke .q i { color:#7d5238; }
  .juke .r > button:first-child { padding-left:11px; }
  .juke .q small, .juke .r small { color:#7a4a30; }
  .juke .q.cur, .juke .r.cur { background:linear-gradient(180deg,#ffdf8c,#ffb547); box-shadow:inset 0 0 0 1.5px #fff0c4, inset 5px 0 0 var(--red); }
  .juke .q.cur i, .juke .q.cur b, .juke .r.cur b { color:#8f1510; }

  .juke .bar1 { height:126px; padding:12px 14px 0; }
  .juke .jump { gap:5px; margin:0; overflow:visible; visibility:visible !important; }
  .juke .jump button { flex:1; min-width:0; height:58px; padding:0; border-radius:4px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; font-size:11.5px; font-weight:700; color:var(--ink); background:linear-gradient(180deg,#fff6db,#efd9a6); box-shadow:inset 0 5px 0 var(--red), inset 0 -3px 0 var(--red), 0 0 0 1px #6b3a1c; }
  .juke .jump button.on { background:radial-gradient(ellipse at 50% 45%,#ffe9a0,#ffae3d); color:#8f1510; box-shadow:inset 0 5px 0 var(--red), inset 0 -3px 0 var(--red), 0 0 0 2px #fff0c4, 0 0 16px rgba(255,180,70,.8); }
  .juke .find { margin-top:8px; }
  .juke .find input { background:#1a0805; border-color:#a8835a; color:#fff3dc; }
  .juke .find input:focus { border-color:var(--go); }
  .juke .find input::placeholder { color:#cdb391; }
  .juke .lib > .body { top:126px; padding:0 14px 20px; }
  .juke .sub .body { padding:0 14px 20px; }
  .juke .sub { background:linear-gradient(180deg,#34140a,#1a0805); }
  .juke .sub .top { padding:0 14px; }
  .juke .sec h3 { padding:10px 0 8px; font-size:16px; color:#ffdf9c; }
  .juke .grid { grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px 12px; }
  .juke .shelf { margin:0 -14px; padding:0 14px; gap:12px; }
  .juke .shelf > .t { width:106px; }
  .juke .t .go { top:59px; }
  .juke .t .go span { background:radial-gradient(circle at 50% 32%,#ff6a50,#c1241a 60%,#7a0f0a); box-shadow:0 0 0 2px #e6dccd; color:#fff3dc; }
  .juke .pic { background:#5a2413; color:#e9b65a; }
  .juke .pic:not(.round) { border-radius:6px; }
  .juke .pic.st { background:linear-gradient(180deg,#fff6db,#efd9a6); color:var(--ink); }
  .juke .t.cur .pic { box-shadow:0 0 0 3px var(--go), 0 0 14px rgba(255,180,70,.7); }

  .juke .rooms { position:absolute; left:130px; top:553px; width:988px; height:48px; display:flex; gap:8px; }
  .juke .rooms button { font-size:14px; font-weight:700; }
  .juke .room { flex:1; min-width:0; height:48px; padding:0 8px; border-radius:7px; display:flex; align-items:center; justify-content:center; gap:6px; background:linear-gradient(180deg,#f3e6cb,#bfa983); color:var(--ink); border:2px solid #2b1009; box-shadow:0 0 0 1.5px #a8957f; }
  .juke .room span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .juke .room svg { flex:none; }
  .juke .room.on { background:radial-gradient(ellipse at 50% 30%,#ff7a5a,#c1241a 60%,#8a130c); color:#fff3dc; box-shadow:0 0 0 1.5px #ffe2a0, 0 0 16px rgba(255,90,40,.65); }
  .juke .room.gone { opacity:.45; }
  .juke .vol { flex:none; width:236px; height:48px; border-radius:24px; display:flex; align-items:center; justify-content:space-between; background:linear-gradient(180deg,#34140a,#1a0805); border:2px solid #e9b65a; box-shadow:0 0 12px rgba(255,180,70,.35); font-weight:700; font-size:14px; color:#ffefcc; }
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
      return `${CABINET}<div class="bub">${bubbles(91)}${bubbles(1157)}</div>
        <div class="eq" style="left:330px">${eq}</div><div class="eq" style="right:330px;transform:scaleX(-1)">${eq}</div>
        <div class="sign"><small>${esc(this.host.cfg.title)}</small>${WORD}</div>
        <div class="pan now"><div class="disc"><div class="vinyl"><div class="cover"></div></div><div class="shine"></div></div>
          <svg class="arm" viewBox="0 0 20 140" aria-hidden="true"><circle cx="10" cy="10" r="9.5" fill="#cfd5df" stroke="#5a6170"/><circle cx="10" cy="10" r="4" fill="#5a6170"/><path d="M10 14V112l-3 12" fill="none" stroke="#dfe4ec" stroke-width="3.5" stroke-linecap="round"/><rect x="1.5" y="119" width="9" height="18" rx="2" fill="#c1241a" transform="rotate(12 6 128)"/></svg>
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
