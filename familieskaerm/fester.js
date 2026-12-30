/*
 * Familieskærm – Fester
 * Selskabslege (indhold i festlege.js, animationer i festeffekter.js, stillingen på tv i festtv.js) og på undersiden Planen:
 * Jul, nytår, fødselsdage og årets andre fester: nedtælling, aftenens plan med madtider, lys og musik,
 * sange med tekst, pakkeleg og nedtælling til midnat. Hentes af musik.js og bruges af familieskaerm.js
 * som globalThis.FSFester. Planerne gemmes på Home Assistant-brugeren, så de er ens på alle skærme.
 */
const hent = (f) => import(new URL(`./${f}?t=${Date.now()}`, import.meta.url).href);
const [{ SIG, HOW, MISSION, MIM, ORD, HVEM, STRAF, HAEVN, HIND, SKAAL }, { EFFEKTER, Festeffekter }, { FestTV, TVKEY }] = await Promise.all([hent("festlege.js"), hent("festeffekter.js"), hent("festtv.js")]);
(() => {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const mmss = (s) => `${Math.floor(s / 60)}:${pad(s % 60)}`;
  const DAYS = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
  const day0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const dayDiff = (a, b) => Math.round((day0(b) - day0(a)) / 86400000);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const mins = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
  const clock = (m) => { const x = ((m % 1440) + 1440) % 1440; return `${pad(Math.floor(x / 60))}.${pad(x % 60)}`; };
  const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} t${m % 60 ? ` ${m % 60} min` : ""}`);
  const shuffle = (l) => [...l].map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const KEY = "familie_fester";
  const TEAMS = [["Rødt hold", "#885359"], ["Grønt hold", "#5d7671"]];
  const HELP = "fs_fest_hjaelpeord";
  const FXKEY = "fs_fest_effekter";
  const TWKEY = "fs_fest_twist";
  const STREAK = 3; // så mange i træk udløser konsekvensen i Forbudte ord
  // Det, der sker, hver gang en spiller er færdig. Vælges ved spillets start og gælder alle runder
  const TWIST = { hjul: "Lykkehjul", straf: "Straffekort", haevn: "Hævn", hind: "Forhindring", skaal: "Skål" };
  const TWTXT = { hjul: "Hjulet bestemmer, hvad der sker", straf: "En sjov opgave med det samme", haevn: "15 sekunder til at stjæle eller redde 1 point", hind: "Næste tur bliver sværere", skaal: "Små tåre af det, I har i glasset", "": "Bare videre til næste spiller" };
  const WHEEL = [["Straf", "#885359"], ["Stjæl 1 point", "#a6984f"], ["Skål", "#4f6d77"], ["Hævn", "#6d8883"], ["Dans", "#885359"], ["Fri", "#5d7671"], ["Mist 1 point", "#8a7a34"], ["Forhindring", "#4f6d77"]];
  // Point pr. leg. Kun disse tre lege tæller med i stillingen
  const POINT = { mission: 3, mim: 2, ord: 1 };
  const WIPE = { mission: "missioner", mim: "mim", ord: "forbudte ord", alt: "alle point" }; // det, der kan nulstilles
  const TIME = "fs_fest_tid"; // sekunder pr. tur i Mim og Forbudte ord, valgt når spillet starter
  const EVENING = "fs_fest_aften"; // point, hemmelige missioner og sidste hold, kun på denne skærm
  const NIGHT = 5; // festen varer til kl. 5 næste morgen

  const easter = (y) => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
  };
  const advent = (y) => { const x = new Date(y, 11, 24); return addDays(x, -((x.getDay() + 7) % 7) - 21); }; // 4. søndag i advent er den 24. eller før

  // rel = minutter i forhold til maden, at = fast klokkeslæt. Tiderne er forslag og rettes på skærmen
  const p = (n, rel) => (typeof rel === "string" ? { n, at: rel } : { n, rel });
  const DINNER = [p("Dæk bord", -90), p("Vi spiser", 0)];
  const BASE = {
    jul: { name: "Juleaften", icon: "🎄", c: "#885359", bg: "#4a2a2f,#1d2a25 70%", music: "julemusik", light: [28, 70, 40], dinner: "18:00",
      plan: [p("Anden i ovnen", -200), p("Dæk bord", -90), p("Kartofler koges", -60), p("Brunede kartofler", -35), p("Anden ud, skal hvile", -25), p("Rødkål varmes, sovsen laves", -20), p("Vi spiser", 0), p("Ris à la mande og mandelgave", 75), p("Dans om træet", 120), p("Gaver", 140), p("Kaffe og konfekt", 210)] },
    nytaar: { name: "Nytårsaften", icon: "🎆", c: "#a6984f", bg: "#37331d,#141b22 70%", music: "nytårsfest hits", light: [45, 60, 55], dinner: "18:45",
      plan: [p("Bordet dækkes, champagne på køl", -120), p("Kongens nytårstale", "18:00"), p("Vi spiser", 0), p("Dessert", 120), p("90-års fødselsdagen (ca.)", "23:40"), p("Champagne og kransekage frem", "23:45"), p("Hop ind i det nye år", "00:00")] },
    fdag: { name: "Fødselsdag", icon: "🎂", c: "#6d8883", bg: "#2f4a48,#1b2422 70%", music: "fødselsdag fest", light: [325, 45, 70], dinner: "18:30",
      plan: [p("Flag, morgensang og gaver", "07:00"), p("Lagkage", "15:00"), ...DINNER] },
    fast: { name: "Fastelavn", icon: "🎭", c: "#a6984f", bg: "#413a1e,#1b2422 70%", music: "børnefest", light: [48, 70, 80], dinner: "18:00", plan: [p("Fastelavnsboller", "10:00"), p("Slå katten af tønden", "14:00"), ...DINNER] },
    paaske: { name: "Påske", icon: "🐣", c: "#c9b866", bg: "#3f4a2c,#1b2422 70%", music: "påske hygge", light: [55, 45, 75], dinner: "13:00", plan: [p("Gem påskeæg i haven", -180), p("Dæk bord", -60), p("Påskefrokost", 0), p("Påskeæggejagt", 150)] },
    hans: { name: "Sankt Hans", icon: "🔥", c: "#a6984f", bg: "#4a3420,#1a2630 70%", music: "danske sommerhits", light: [22, 85, 50], dinner: "18:30", plan: [p("Grillen tændes", -45), p("Vi spiser", 0), p("Båltale og midsommersang", "21:30")] },
    hallo: { name: "Halloween", icon: "🎃", c: "#a6984f", bg: "#4a3018,#17171d 70%", music: "halloween party", light: [24, 100, 35], dinner: "18:00", plan: [p("Græskarlygter tændes", "16:30"), p("Slik klar ved døren", "17:00"), p("Vi spiser", 0)] },
    morten: { name: "Mortensaften", icon: "🦆", c: "#885359", bg: "#43302a,#1b2422 70%", music: "middagsmusik", light: [30, 60, 45], dinner: "18:30", plan: [p("Anden i ovnen", -200), p("Kartofler koges", -60), p("Anden ud, skal hvile", -25), p("Vi spiser", 0)] },
    advent: { name: "1. søndag i advent", icon: "🕯️", c: "#6d8883", bg: "#33413a,#1b2422 70%", music: "julehygge", light: [28, 65, 35], dinner: "18:00", plan: [p("Tænd det første lys", "15:00"), p("Gløgg og æbleskiver", "15:15"), ...DINNER] },
  };
  const datesOf = (y) => {
    const E = easter(y);
    return [["fast", addDays(E, -49)], ["paaske", E], ["hans", new Date(y, 5, 23)], ["hallo", new Date(y, 9, 31)], ["morten", new Date(y, 10, 10)], ["advent", advent(y)], ["jul", new Date(y, 11, 24)], ["nytaar", new Date(y, 11, 31)]];
  };

  // Kun gamle sange, hvor ophavsretten er udløbet
  const SONGS = [
    { t: "Højt fra træets grønne top", by: "Peter Faber, 1848", v: [
      "Højt fra træets grønne top\nstråler juleglansen,\nspillemand, spil lystigt op,\nnu begynder dansen.\nLæg nu smukt din hånd i min,\nikke rør' ved den rosin!\nFørst skal træet vises,\nsiden skal det spises.",
      "Se, børnlil, nu går det godt,\nI forstår at trave,\nlad den lille Sine blot\nfå sin julegave.\nLøs kun selv det røde bånd!\nHvor du ryster på din hånd!\nNår du strammer garnet,\nkvæler du jo barnet.",
      "Peter har den gren så kær,\nhvorpå trommen hænger,\nhver gang han den kommer nær,\nvil han ikke længer.\nHvad du ønsker, skal du få,\nnår jeg blot kan stole på,\nat du ej vil tromme,\nfør min sang er omme.",
      "Anna hun har ingen ro,\nfør hun får sin pakke:\nfire alen merino\ntil en vinterfrakke.\nBarn, du bli'r mig alt for dyr,\nmen da du så propert syr,\nsparer vi det atter,\nikke sandt, min datter?",
      "Denne fane, ny og god,\ngiver jeg til Henrik,\ndu er stærk, og du har mod,\ndu skal være fænrik.\nHvor han svinger fanen kækt!\nBørn, I skylder ham respekt;\nvid, det er en ære\nDannebrog at bære.",
      "Træets allerbedste zir\nskal min William have,\npå det blanke guldpapir\nmå du gerne gnave.\nVær forsigtig og giv agt,\nindenfor er noget lagt,\nsom du ej må kramme,\ndet er til din amme.",
      "O, hvor den er blød og rar,\nsikken dejlig hue!\nDen skal sikre bedstefar\nimod frost og snue.\nLotte hun kan være stolt,\ntænk jer, hun har garnet holdt!\nDet kan Hanne ikke,\nhun kan bare strikke!",
      "Børn, nu er jeg blevet træt,\nog I får ej mere,\nmoder er i køkkenet,\nnu skal hun traktere.\nDerfor får hun denne pung,\nløft engang, hvor den er tung!\nJulen varer længe,\nkoster mange penge."] },
    { t: "Nu er det jul igen", by: "Traditionel", v: ["Nu er det jul igen,\nog nu er det jul igen,\nog julen varer lige til påske.\nNej, det er ikke sandt,\nnej, det er ikke sandt,\nfor ind imellem kommer fasten!"] },
    { t: "Dejlig er jorden", by: "B.S. Ingemann, 1850", v: [
      "Dejlig er jorden,\nprægtig er Guds himmel,\nskøn er sjælenes pilgrimsgang!\nGennem de favre\nriger på jorden\ngår vi til Paradis med sang.",
      "Tider skal komme,\ntider skal henrulle,\nslægt skal følge slægters gang;\naldrig forstummer\ntonen fra Himlen\ni sjælens glade pilgrimssang.",
      "Englene sang den\nførst for markens hyrder;\nskønt fra sjæl til sjæl det lød:\nFred over jorden!\nMenneske, fryd dig!\nOs er en evig Frelser fød!"] },
    { t: "Glade jul", by: "B.S. Ingemann, 1850", v: [
      "Glade jul, dejlige jul,\nengle daler ned i skjul!\nHid de flyver med paradisgrønt,\nhvor de ser, hvad for Gud er kønt,\nlønlig iblandt os de går.",
      "Julefryd, evige fryd,\nhellig sang med himmelsk lyd!\nDet er englene, hyrderne så,\ndengang Herren i krybben lå,\nevig er englenes sang.",
      "Fred på jord, fryd på jord,\nJesusbarnet blandt os bor!\nEngle sjunger om barnet så smukt,\nhan har Himmerigs dør oplukt,\nsalig er englenes sang.",
      "Salig fred, himmelsk fred,\ntoner julenat herned!\nEngle bringer til store og små\nbud om ham, som i krybben lå;\nfryd dig, hver sjæl, han har frelst!"] },
    { t: "Et barn er født i Betlehem", by: "N.F.S. Grundtvig, 1820", v: [
      "Et barn er født i Betlehem,\nthi glæde sig Jerusalem!\nHalleluja, halleluja!\n\nEn fattig jomfru sad i løn\nog fødte Himlens kongesøn.\nHalleluja, halleluja!",
      "Han lagdes i et krybberum,\nGuds engle sang med fryd derom:\nHalleluja, halleluja!\n\nOg Østens vise ofred der\nguld, røgelse og myrra skær.\nHalleluja, halleluja!",
      "Forvunden er nu al vor nød,\nos er i dag en frelser fød.\nHalleluja, halleluja!\n\nGuds kære børn vi blev på ny,\nskal holde jul i Himmel-by.\nHalleluja, halleluja!",
      "På stjernetæpper lyseblå\nskal glade vi til kirke gå.\nHalleluja, halleluja!\n\nGuds engle der os lære brat\nat synge, som de sang i nat:\nHalleluja, halleluja!",
      "Da vorde engle vi som de,\nGuds milde ansigt skal vi se.\nHalleluja, halleluja!\n\nHam være pris til evig tid\nfor frelser bold og broder blid!\nHalleluja, halleluja!"] },
    { t: "Vær velkommen, Herrens år", by: "N.F.S. Grundtvig, 1849", ny: true, v: ["Vær velkommen, Herrens år,\nog velkommen herhid!\nSandheds Gud! lad dit hellige ord\noplive, oplyse det høje Nord!\nVelkommen, nytår, og velkommen her!",
      "Vær velkommen, Herrens år,\nog velkommen herhid!\nNådens Gud, lad dit solskin i vår\nos skænke på marken et gyldent år!\nVelkommen, nytår, og velkommen her!",
      "Vær velkommen, Herrens år,\nog velkommen herhid!\nFredens Gud! den livsalige fred\ndu skænke vort land til at blomstres ved!\nVelkommen, nytår, og velkommen her!",
      "Vær velkommen, Herrens år,\nog velkommen herhid!\nFader Gud! os til glæde og gavn\nnytåret henskride i Jesu navn!\nVelkommen, nytår, og velkommen her!"] },
  ];

  const svg = (d, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    pen: svg('<path d="M4.500 19.500l1-4.200L16 4.800a1.800 1.800 0 0 1 2.600 0l.6.6a1.800 1.800 0 0 1 0 2.600L8.700 18.500z"/><path d="m14.200 6.600 3.200 3.200"/>', 20),
    add: svg('<path d="M12 5v14M5 12h14"/>', 20),
    team: svg('<circle cx="8.500" cy="8" r="3.300"/><path d="M2.500 19.500c0-3.600 2.600-5.800 6-5.800s6 2.200 6 5.800"/><path d="M15.500 4.900a3.300 3.300 0 0 1 0 6.200M17.500 14c2.500.7 4 2.700 4 5.500"/>', 22),
    cup: svg('<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500H4c0 3 1.200 5 3.800 5.300M16.500 5.500H20c0 3-1.200 5-3.800 5.300M12 14v3.500M8.500 20h7M9.500 20c0-1.600 1-2.500 2.500-2.500s2.500.9 2.500 2.500"/>', 22),
    cam: svg('<path d="M4 8h3l1.500-2.500h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'),
    close: svg('<path d="m6 6 12 12M18 6 6 18"/>', 24),
    bulb: svg('<path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.6 10.8c.6.5.9 1.2.9 2h5.4c0-.8.3-1.5.9-2A6 6 0 0 0 12 3.5z"/>'),
    note: svg('<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>'),
    gift: svg('<path d="M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C9 7.500 7.500 6 8.200 4.600 9.200 2.800 12 5 12 7.500zM12 7.500c3 0 4.500-1.500 3.800-2.900C14.800 2.800 12 5 12 7.500z"/>', 26),
    clock: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', 26),
    song: svg('<path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17" r="2.500"/><circle cx="16.500" cy="15" r="2.500"/>', 26),
    prev: svg('<path d="M15 5.500 8.500 12l6.500 6.500"/>', 26),
    next: svg('<path d="m9 5.500 6.500 6.500L9 18.500"/>', 26),
    star: (on) => svg(`<path ${on ? 'fill="currentColor"' : ""} d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>`, 18),
  };
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  const die = (n) => `<svg viewBox="0 0 100 100" width="250" height="250"><rect x="4" y="4" width="92" height="92" rx="20" fill="#f3efdd"/>${PIPS[n].map((k) => `<circle cx="${26 + ((k - 1) % 3) * 24}" cy="${26 + Math.floor((k - 1) / 3) * 24}" r="8.500" fill="#885359"/>`).join("")}</svg>`;

  // Fotos til legene og de tre store fester (kilder i README). Mangler et foto, ses farven bag det
  const PHOTO = (n) => new URL(`./fester/${n}.webp?v=2`, import.meta.url).href;
  const PARTY = { jul: "50% 40%", nytaar: "50% 52%", fdag: "50% 42%" };
  const partyPhoto = (x) => { const k = x.bd ? "fdag" : x.id; return PARTY[k] ? `<img class="ph" src="${PHOTO(k)}" style="object-position:${PARTY[k]}" alt="">` : ""; };

  const CSS = `
  .fst .ph { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; pointer-events:none; }
  .fst .crew, .fst .hero { overflow:hidden; }
  .fst .crew > :not(.ph), .fst .hero > :not(.ph) { z-index:1; }
  .fst .hero > .lbl, .fst .hero > h2, .fst .hero > .when { position:relative; }
  .fst .crew > .lbl { position:relative; color:#e6e8e3; }
  .fst .crew .ph + .sh { position:absolute; inset:0; z-index:0; background:linear-gradient(90deg,rgba(13,15,14,.9),rgba(13,15,14,.72) 60%,rgba(13,15,14,.12)); }
  .fst .hero .ph + .sh { position:absolute; inset:0; z-index:0; background:linear-gradient(180deg,rgba(13,15,14,.82),rgba(13,15,14,.2) 45%,rgba(13,15,14,.72)); }
  .fst { position:absolute; inset:0; }
  .fst [hidden] { display:none !important; }
  .fst button { touch-action:manipulation; }
  .fst .scr { overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .fst .scr::-webkit-scrollbar { display:none; }
  .fst .hero { left:0; top:0; width:411px; height:368px; padding:20px 22px; }
  .fst .hero .art { position:absolute; right:14px; bottom:10px; font-size:140px; line-height:1; opacity:.95; pointer-events:none; }
  .fst .hero h2 { margin:6px 0 0; font-size:27px; line-height:1.15; font-weight:700; }
  .fst .hero .when { font-size:15px; color:#d6d6db; margin-top:4px; }
  .fst .hero .num { position:absolute; left:22px; bottom:20px; }
  .fst .hero .num b { display:block; font-size:78px; line-height:1; font-weight:700; letter-spacing:-3px; font-variant-numeric:tabular-nums; }
  .fst .hero .num b.txt { font-size:46px; letter-spacing:-1px; }
  .fst .hero .num span { font-size:16px; color:#dedcc3; font-weight:600; }
  .fst .list { left:0; top:377px; width:411px; height:271px; padding:16px 0 0; }
  .fst .list .scr { position:absolute; left:0; right:0; top:44px; bottom:0; padding:0 10px 12px; }
  .fst .pr { display:flex; align-items:center; height:46px; border-radius:11px; }
  .fst .pr.on { background:rgba(143,179,173,.18); }
  .fst .pr > button:first-child { flex:1; min-width:0; height:46px; display:flex; align-items:center; gap:11px; text-align:left; padding-left:9px; }
  .fst .pr i { font-style:normal; font-size:21px; width:28px; text-align:center; flex:none; }
  .fst .pr b { flex:1; min-width:0; font-size:14.5px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .fst .pr small { font-size:12.5px; color:var(--muted); flex:none; padding-right:8px; }
  .fst .pr .st { width:44px; height:46px; display:flex; align-items:center; justify-content:center; color:#75827f; flex:none; }
  .fst .pr .st.on { color:#c9b866; }
  .fst .plan { left:419px; top:0; width:410px; height:648px; padding:18px 0 0; }
  .fst .plan .hd { display:flex; justify-content:space-between; align-items:center; padding:0 18px; }
  .fst .meal { margin:12px 18px 0; height:58px; border-radius:13px; background:#1f2a28; border:1px solid #3b524d; display:flex; align-items:center; padding:0 6px 0 15px; gap:6px; }
  .fst .meal span { flex:1; font-size:14px; font-weight:600; }
  .fst .meal b { font-size:23px; font-variant-numeric:tabular-nums; width:70px; text-align:center; }
  .fst .meal button { width:46px; height:46px; border-radius:11px; background:var(--card2); font-size:22px; font-weight:600; }
  .fst .plan .scr { position:absolute; left:0; right:0; top:172px; bottom:66px; padding:0 12px; }
  .fst .nxt { height:36px; margin:9px 18px 0; font-size:14px; font-weight:600; color:#efe3a6; display:flex; align-items:center; }
  .fst .pi { width:100%; min-height:44px; display:flex; align-items:center; gap:13px; text-align:left; padding:5px 10px; border-radius:11px; }
  .fst .pi time { width:50px; font-size:15px; font-weight:700; font-variant-numeric:tabular-nums; color:#abd6df; flex:none; }
  .fst .pi span { flex:1; font-size:15px; font-weight:500; line-height:1.25; }
  .fst .pi small { font-size:12px; color:var(--muted); flex:none; }
  .fst .pi.done { opacity:.45; }
  .fst .pi.cur { background:rgba(201,184,102,.2); }
  .fst .pi.cur time { color:#efe3a6; }
  .fst .pi.eat { border-top:1px solid #3b524d; border-bottom:1px solid #3b524d; border-radius:0; }
  .fst .add { position:absolute; left:18px; right:18px; bottom:14px; }
  .fst .mood { left:837px; top:0; width:411px; height:220px; }
  .fst .mood .two { display:flex; gap:10px; margin-top:14px; }
  .fst .mood .two button { flex:1; height:92px; border-radius:14px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:7px; font-size:15px; font-weight:700; color:#fff; }
  .fst .mood p { margin:12px 0 0; font-size:12.5px; line-height:1.4; color:var(--muted); }
  .fst .acts { left:837px; top:229px; width:411px; height:419px; padding:18px; }
  .fst .act { width:100%; height:104px; margin-top:12px; border-radius:15px; display:flex; align-items:center; gap:16px; padding:0 18px; text-align:left; color:#fff; }
  .fst .act { position:relative; overflow:hidden; }
  .fst .act .ph { object-position:50% 35%; }
  .fst .act::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg,rgba(13,15,14,.88) 30%,rgba(13,15,14,.25)); }
  .fst .act i, .fst .act span { position:relative; z-index:1; }
  .fst .act i { width:54px; height:54px; border-radius:50%; background:rgba(255,255,255,.14); display:flex; align-items:center; justify-content:center; flex:none; }
  .fst .act b { display:block; font-size:18px; }
  .fst .act small { display:block; font-size:13px; color:#e4e7e2; margin-top:2px; }
  .fst.leg .pl, .fst:not(.leg) .lg { display:none; }
  .fst .crew { left:0; top:0; width:1248px; height:176px; padding:18px 22px; }
  .fst .crew h2 { position:absolute; left:22px; top:47px; margin:0; height:36px; display:flex; align-items:center; gap:12px; font-size:25px; line-height:1; font-weight:700; }
  .fst .crew .art { position:absolute; right:18px; top:34px; font-size:92px; line-height:1.15; }
  .fst .crew .row2 { display:flex; align-items:center; gap:4px; position:relative; color:#a9b3b0; }
  .fst .crew .row2 > svg { position:absolute; left:14px; pointer-events:none; }
  .fst .crew .ns { position:absolute; left:22px; right:142px; top:96px; max-height:72px; display:flex; flex-wrap:wrap; gap:8px 12px; margin-top:10px; }
  .fst .crew .ns.tight { margin-top:0; }
  .fst .crew .tools { position:absolute; right:142px; top:16px; display:flex; align-items:center; gap:4px; padding:4px; border-radius:20px; background:rgba(18,27,25,.95); border:1px solid #42524e; }
  .fst .crew .ph ~ .tools { right:16px; }
  .fst .crew .tools > .sm { position:relative; margin-left:9px; }
  .fst .crew .tools > .sm::before { content:""; position:absolute; left:-7px; top:10px; bottom:10px; width:1px; background:#42524e; }
  .fst .crew .n { height:46px; padding:0 6px 0 15px; border-radius:23px; background:rgba(10,14,13,.72); display:flex; align-items:center; gap:7px; font-size:15px; font-weight:600; white-space:nowrap; flex:none; }
  .fst .crew .tight .n { height:32px; padding-left:12px; font-size:13.5px; gap:2px; }
  .fst .crew .tight .n em { margin-left:5px; }
  .fst .crew .tight .n button { width:32px; height:32px; }
  .fst .crew .n em { font-style:normal; color:#efe3a6; font-weight:700; }
  .fst .crew .n button { width:38px; height:44px; color:#a9b3b0; font-size:19px; }
  .fst .crew input { width:190px; flex:none; height:46px; border-radius:16px; border:1px solid transparent; background:#0d1312; color:#fff; font:inherit; font-size:16px; padding:0 14px 0 42px; outline:none; }
  .fst .crew input:focus { border-color:#8fb3ad; }
  .fst .crew input::placeholder { color:#c3cbc8; }
  .fst .crew .sm { height:46px; padding:0 15px 0 12px; border-radius:16px; display:flex; align-items:center; gap:8px; font-size:14px; font-weight:600; color:#f4f4f5; white-space:nowrap; flex:none; }
  .fst .crew .sm svg { color:#a9ccc5; }
  .fst .crew .row2 .sm { background:#4c6964; }
  .fst .crew .row2 .sm svg { color:#fff; }
  .fst .ts { display:inline-block; padding:5px 16px; border-radius:18px; font-size:17px; font-weight:600; color:#fff; margin-right:9px; }
  .fst .crew h2 .ts { margin:0; height:36px; padding:0 16px; display:flex; align-items:center; }
  .fst .ts b { font-size:19px; margin-left:5px; }
  .fst .mid .ts { margin:0 0 -12px; }
  .fst .tm { display:flex; gap:20px; width:900px; }
  .fst .tm > div { flex:1; border:2px solid; border-radius:18px; overflow:hidden; background:rgba(10,14,13,.35); }
  .fst .tm > div > b { display:block; padding:12px; font-size:20px; }
  .fst .tm .scr { height:300px; padding:12px; display:flex; flex-wrap:wrap; gap:9px; align-content:flex-start; }
  .fst .tm button { height:54px; padding:0 20px; border-radius:27px; background:#2b3d39; font-size:18px; font-weight:600; }
  .fst .tm small { font-size:15px; color:var(--muted); padding:12px; }
  .fst .games { position:absolute; left:0; right:0; top:185px; bottom:0; display:grid; grid-template-columns:repeat(4,1fr); grid-template-rows:1fr 1fr; gap:9px; }
  .fst .gm { position:relative; overflow:hidden; border-radius:16px; border:1px solid rgba(255,255,255,.12); padding:18px; text-align:left; color:#fff; display:flex; flex-direction:column; justify-content:flex-end; }
  .fst .gw { position:relative; min-height:0; }
  .fst .gw .gm { width:100%; height:100%; }
  .fst .cam { position:absolute; z-index:2; left:2px; top:2px; width:44px; height:44px; border-radius:50%; background:radial-gradient(circle,rgba(10,14,13,.5) 15px,transparent 16px); color:#e6e8e3; display:flex; align-items:center; justify-content:center; }
  .fst .cam svg { width:18px; height:18px; }
  .fst .pg { width:1100px; max-height:430px; display:grid; grid-template-columns:repeat(6,1fr); gap:9px; }
  .fst .pg button { height:130px; border-radius:12px; overflow:hidden; background:#22302d; }
  .fst .pg img { width:100%; height:100%; object-fit:cover; object-position:50% 30%; display:block; }
  .fst label.bigb { cursor:pointer; }
  .fst .pv { display:flex; align-items:center; justify-content:center; gap:28px; }
  .fst .pv [data-fokus] { max-width:640px; max-height:440px; border-radius:14px; cursor:crosshair; }
  .fst .pv .gm { width:306px; height:227px; flex:none; }
  .fst .gm::after { content:""; position:absolute; inset:0; background:linear-gradient(180deg,rgba(10,12,11,0) 42%,rgba(10,12,11,.78) 70%,rgba(10,12,11,.94)); }
  .fst .gm b, .fst .gm small { position:relative; z-index:1; }
  .fst .gm b { font-size:21px; line-height:1.2; }
  .fst .gm small { font-size:14px; line-height:1.4; color:#eceee9; margin-top:4px; }
  .fst .gm em { position:absolute; z-index:1; right:12px; top:12px; padding:5px 12px; border-radius:14px; background:rgba(10,14,13,.72); color:#efe3a6; font-style:normal; font-size:13px; font-weight:600; }
  .fst .tt { display:flex; gap:20px; width:900px; }
  .fst .tt > div { flex:1; display:flex; align-items:center; gap:14px; height:84px; padding:0 26px; border-radius:18px; border:2px solid transparent; font-size:22px; font-weight:600; }
  .fst .tt > .best { border-color:#efe3a6; }
  .fst .tt b { order:3; margin-left:auto; font-size:50px; line-height:1; font-variant-numeric:tabular-nums; }
  .fst .tt small { font-size:15px; font-weight:500; color:#eef0ec; }
  .fst .st { width:900px; max-height:376px; border-radius:18px; background:rgba(10,14,13,.62); }
  .fst .st.tall { max-height:470px; }
  .fst .st table { width:100%; border-collapse:collapse; font-size:17px; font-variant-numeric:tabular-nums; }
  .fst .st th { position:sticky; top:0; z-index:1; height:48px; background:#1c2624; color:#cfd6d2; font-size:13.5px; line-height:1.25; font-weight:600; }
  .fst .st th small { display:block; font-size:12px; font-weight:500; color:#a9b3b0; }
  .fst .st td { height:46px; border-top:1px solid rgba(255,255,255,.08); }
  .fst .st th:nth-child(2), .fst .st td:nth-child(2) { text-align:left; font-weight:600; }
  .fst .st td:first-child { width:56px; color:#a9b3b0; }
  .fst .st td i { display:inline-block; width:12px; height:12px; border-radius:50%; margin-right:11px; }
  .fst .st td b { font-size:21px; }
  .fst .st .best td { background:rgba(166,152,79,.2); }
  .fst .st .best b { color:#efe3a6; }
  .fst .st td:last-child { width:118px; white-space:nowrap; }
  .fst .st td button { width:46px; height:40px; margin:0 3px; border-radius:11px; background:#2b3d39; font-size:20px; font-weight:600; }
  .fst .mid .who { color:#fff; font-size:44px; font-weight:700; margin:0; }
  .fst .reel { width:980px; border-radius:20px; padding:16px 30px 22px; background:#f3efdd; color:#2a2f2c; }
  .fst .reel span { display:block; font-size:13px; letter-spacing:2.2px; font-weight:700; text-transform:uppercase; color:#737b70; }
  .fst .reel b { display:flex; align-items:center; justify-content:center; font-size:36px; line-height:1.25; min-height:92px; }
  .fst .reel.h { background:#885359; color:#fff; }
  .fst .reel.h span { color:#f1d9db; }
  .fst .reel.spin b { opacity:.55; filter:blur(1.5px); }
  .fst .word { font-size:64px; font-weight:700; line-height:1.15; max-width:1050px; }
  .fst .word.long { font-size:48px; line-height:1.25; }
  .fst .no { display:flex; gap:12px; }
  .fst .no span { padding:12px 24px; border-radius:14px; background:#885359; font-size:26px; font-weight:700; }
  .fst .time { font-size:40px; font-weight:700; font-variant-numeric:tabular-nums; color:#efe3a6; }
  .fst .btns { display:flex; gap:14px; }
  .fst .ms { width:1000px; max-height:470px; text-align:left; }
  .fst .ms button { width:100%; min-height:62px; padding:9px 18px; margin-bottom:7px; border-radius:13px; background:#22302d; display:flex; align-items:center; gap:16px; text-align:left; font-size:17px; }
  .fst .ms button b { width:150px; flex:none; }
  .fst .ms button span { flex:1; }
  .fst .ms button.on { background:#5d7671; }
  .fst .full { position:absolute; left:-16px; right:-16px; top:-80px; bottom:-48px; z-index:20; background:radial-gradient(circle at 50% 30%,#2c3d39,#141615 75%); overflow:hidden; }
  .fst .full.foto::before { content:""; position:absolute; inset:-30px; background:linear-gradient(rgba(12,15,14,.74),rgba(12,15,14,.74)),var(--foto) center 30%/cover; filter:blur(7px); }
  .fst .full.bang::before { display:none; }
  .fst .full > .x { position:absolute; right:18px; top:16px; width:56px; height:56px; border-radius:50%; background:rgba(255,255,255,.1); display:flex; align-items:center; justify-content:center; z-index:3; }
  .fst .fx { position:absolute; left:-16px; top:-80px; width:calc(100% + 32px); height:calc(100% + 128px); z-index:25; pointer-events:none; }
  .fst .set { display:flex; align-items:center; gap:18px; }
  .fst .fxb { height:80px; padding:0 24px; border-radius:18px; background:rgba(10,14,13,.62); border:2px solid transparent; text-align:left; font-size:17px; font-weight:600; }
  .fst .fxb small { display:block; font-size:14px; font-weight:500; color:#a9b3b0; margin-top:3px; }
  .fst .mid h3 { margin:8px 0 -4px; font-size:22px; font-weight:700; color:#efe3a6; }
  .fst .twp { display:flex; gap:14px; }
  .fst .mid:has(.twp) { gap:16px; }
  .fst .twp button { width:184px; height:126px; padding:0 16px; border-radius:18px; background:rgba(10,14,13,.66); border:2px solid rgba(255,255,255,.12); text-align:left; }
  .fst .twp button.ex { height:46px; margin-top:8px; padding:0; border-radius:13px; border-color:transparent; background:#2b3d39; text-align:center; font-size:15px; font-weight:600; color:#e6e8e3; }
  .fst .demo { position:absolute; left:50%; top:20px; transform:translateX(-50%); display:flex; align-items:center; gap:10px; padding:8px 10px 8px 22px; border-radius:18px; background:rgba(10,14,13,.72); white-space:nowrap; }
  .fst .demo b { margin-right:12px; font-size:17px; color:#efe3a6; }
  .fst .demo button { height:48px; padding:0 18px; border-radius:13px; background:#2b3d39; border:2px solid transparent; font-size:15px; font-weight:600; }
  .fst .demo .on { border-color:#c9b866; color:#efe3a6; }
  .fst .twp b { display:block; font-size:20px; }
  .fst .twp small { display:block; margin-top:7px; font-size:14.5px; line-height:1.4; font-weight:500; color:#c3ccc8; }
  .fst .twp .on { border-color:#efcd86; background:#a6984f; color:#14191a; }
  .fst .twp .on small { color:#24261c; }
  .fst .len.tw { gap:10px; }
  .fst .len.tw button { width:auto; padding:0 18px; font-size:16px; border:2px solid transparent; }
  .fst .len.tw button.on { border-color:#c9b866; color:#efe3a6; }
  .fst .hind { padding:14px 26px; border-radius:16px; background:#a6984f; color:#14191a; font-size:22px; font-weight:600; max-width:900px; }
  .fst .hind b { margin-right:14px; font-weight:800; }
  .fst .spinrow { display:flex; align-items:center; gap:64px; }
  .fst .spinrow > div:last-child { width:460px; display:flex; flex-direction:column; align-items:center; gap:22px; }
  .fst .wheel { position:relative; width:500px; height:500px; filter:drop-shadow(0 14px 30px rgba(0,0,0,.5)); }
  .fst .wheel svg { width:100%; height:100%; display:block; }
  .fst .wheel text { fill:#fff; font-size:18px; font-weight:700; }
  .fst .wheel i { position:absolute; left:50%; top:-12px; margin-left:-19px; border:19px solid transparent; border-top:36px solid #efcd86; border-bottom:0; }
  .fst .fxb.on { border-color:#c9b866; color:#efe3a6; }
  .fst .full canvas { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
  .fst .songs { position:absolute; left:24px; top:24px; bottom:24px; width:300px; }
  .fst .songs button { width:100%; min-height:58px; padding:8px 14px; border-radius:12px; text-align:left; font-size:16px; font-weight:600; margin-top:6px; color:#d6d6db; }
  .fst .songs button.on { background:#885359; color:#fff; }
  .fst .verse { position:absolute; left:350px; right:24px; top:0; bottom:0; }
  .fst .verse h2 { margin:28px 70px 0 0; font-size:26px; }
  .fst .verse h2 small { display:block; font-size:14px; font-weight:500; color:var(--muted); margin-top:3px; }
  .fst .verse pre { position:absolute; left:0; right:0; top:104px; bottom:96px; margin:0; display:flex; align-items:center; font:600 35px/1.42 Poppins,Inter,"Segoe UI",system-ui,sans-serif; color:#f7f3e2; white-space:pre-wrap; }
  .fst .verse .nav { position:absolute; left:0; right:0; bottom:22px; display:flex; align-items:center; gap:12px; }
  .fst .nav button, .fst .bigb { height:62px; padding:0 26px; border-radius:15px; background:#2b3d39; font-size:17px; font-weight:700; display:flex; align-items:center; justify-content:center; gap:8px; }
  .fst .nav button:disabled { opacity:.3; }
  .fst .mid { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:22px; padding:0 60px; z-index:2; }
  .fst .mid h2 { margin:0; font-size:40px; }
  .fst .mid p { margin:0; font-size:18px; line-height:1.5; color:#d6dcd9; max-width:760px; }
  .fst .len { display:flex; align-items:center; gap:14px; height:80px; padding:0 12px 0 24px; border-radius:18px; background:rgba(10,14,13,.62); }
  .fst .len span { text-align:left; font-size:17px; font-weight:600; margin-right:14px; }
  .fst .len small { display:block; font-size:14px; font-weight:500; color:#a9b3b0; margin-top:3px; }
  .fst .len b { width:84px; font-size:30px; font-variant-numeric:tabular-nums; color:#efe3a6; }
  .fst .len button { width:56px; height:56px; border-radius:14px; background:#2b3d39; font-size:26px; font-weight:600; }
  .fst .len button:disabled { opacity:.35; }
  .fst .mid .ch { display:flex; gap:10px; }
  .fst .mid .ch button { height:62px; min-width:130px; border-radius:15px; background:#22302d; font-size:17px; font-weight:600; border:2px solid transparent; }
  .fst .mid .ch button.on { border-color:#c9b866; color:#efe3a6; }
  .fst .bigb.go { background:#885359; }
  .fst .bigb.sure { background:#a6984f; color:#14191a; }
  .fst .dice { width:250px; height:250px; }
  .fst .dice.roll { animation:fsRoll .7s ease-out; }
  @keyframes fsRoll { 0% { transform:rotate(-200deg) scale(.6); } 70% { transform:rotate(14deg) scale(1.06); } 100% { transform:none; } }
  .fst .full.bang { animation:fsBang .5s step-end 8; }
  @keyframes fsBang { 0% { background:#885359; } 50% { background:#a6984f; } }
  .fst .cd { font-size:190px; font-weight:700; line-height:1; letter-spacing:-6px; font-variant-numeric:tabular-nums; }
  .fst .cd.last { font-size:380px; color:#efe3a6; }
  .fst .box { position:absolute; left:50%; top:46%; transform:translate(-50%,-50%); width:520px; padding:24px; border-radius:18px; background:#1f2a28; border:1px solid #3b524d; }
  .fst .full.dim { background:rgba(8,12,11,.8); }
  .fst .box label { display:block; font-size:13px; font-weight:600; color:var(--muted); margin-top:16px; }
  .fst .box input { width:100%; height:50px; margin-top:6px; padding:0 14px; border-radius:12px; border:1px solid #3b524d; background:#141b1a; color:#fff; font:inherit; font-size:17px; color-scheme:dark; }
  .fst .box .ch { display:flex; gap:8px; margin-top:16px; }
  .fst .box .ch button { flex:1; height:48px; border-radius:12px; background:#26332f; font-size:14.5px; font-weight:600; }
  .fst .box .ch button.on { background:#6d8883; }
  .fst .box .ft { display:flex; gap:10px; margin-top:22px; }
  .fst .box .ft button { flex:1; height:50px; border-radius:12px; background:#26332f; font-size:15px; font-weight:700; }
  .fst .box .ft .save { background:#6d8883; }
  .fst .box .ft .del { background:#885359; }
  `;

  class FSFester {
    constructor(host) {
      this.host = host;
      this.st = { plans: {}, stars: [], crew: [], teams: null };
      try { this.st = { ...this.st, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch (e) {}
      this.bdays = [];
      this.sel = null;
      this.open = null; // sang | leg | ned | ret
      this.song = { i: 0, v: 0 };
      this.game = { span: 10 };
      this.decks = {};
      this.urls = {}; // nøgle → blob-adresse på egne fotos, null = hentes, false = findes ikke
      this.secs = { mim: 120, ord: 120 };
      try { Object.assign(this.secs, JSON.parse(localStorage.getItem(TIME) || "{}")); } catch (e) {}
      this.extra = {}; // spil → [rødt, grønt]: point, som holdene har vundet eller mistet i et twist
      this.points = {}; // navn → { mission, mim, ord, ret }, hvor ret er rettelser med + og −
      this.missions = null;
      this.twist = "hjul";
      this.hinds = []; // forhindringer, der venter på en tur: { k, team | who, q, less }
      try { const t = localStorage.getItem(TWKEY); if (t === "" || TWIST[t]) this.twist = t; } catch (e) {}
      this.party = false; // særlig festlige effekter i Mim og Forbudte ord
      try { this.party = localStorage.getItem(FXKEY) === "til"; } catch (e) {}
      this.help = true; // Forbudte ord: vis de fire hjælpeord
      try { this.help = localStorage.getItem(HELP) !== "fra"; } catch (e) {}
      try { ({ points: this.points = {}, missions: this.missions = null, side: this.side, extra: this.extra = {} } = JSON.parse(localStorage.getItem(EVENING) || "{}")); } catch (e) {}
      for (const [n, v] of Object.entries(this.points)) if (typeof v === "number") this.points[n] = { ret: v };
    }
    get hass() { return this.host.hass; }

    // Kaldes ved hver gentegning af skærmen. Siden beholder sin egen DOM, så intet hopper undervejs
    mount(parent, leg) {
      if (!this.root) this._build();
      if (this.root.parentNode !== parent) {
        const sr = this.host.shadowRoot;
        if (!sr.querySelector("#fst-css")) sr.appendChild(Object.assign(document.createElement("style"), { id: "fst-css", textContent: CSS }));
        parent.replaceChildren(this.root);
        this.sig = {};
        clearInterval(this._ur);
        this._ur = setInterval(() => (this.root.isConnected ? this._tick() : this._stop()), 250);
        this._load();
        document.fonts?.ready.then(() => this._fitNames()); // skriften fylder mere, når den er hentet
        if (this.open === "ned") this._fire();
      }
      if (this.leg !== leg) { this.leg = leg; this.root.classList.toggle("leg", leg); }
      this.update();
    }
    _stop() { this.fx?.stop(); clearInterval(this._ur); cancelAnimationFrame(this._raf); this._raf = 0; }

    _build() {
      const el = (this.root = document.createElement("div"));
      el.className = "fst";
      el.innerHTML = `<div class="card crew lg" data-k="crew"></div><div class="games lg" data-k="games"></div>
        <div class="card hero pl" data-k="hero"></div>
        <div class="card list pl"><div style="padding:0 18px"><span class="lbl">Årets fester</span></div><div class="scr" data-k="list"></div></div>
        <div class="card plan pl"><div data-k="head"></div><div class="scr" data-k="plan"></div><button class="btn add" data-g="ny">＋ Tilføj til planen</button></div>
        <div class="card mood pl" data-k="mood"></div><div class="card acts pl" data-k="acts"></div>
        <div class="full" data-k="full" hidden></div>`;
      this.k = Object.fromEntries([...el.querySelectorAll("[data-k]")].map((x) => [x.dataset.k, x]));
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-g]");
        if (b) this._act(b.dataset.g, b.dataset.v);
      });
      el.addEventListener("submit", (e) => { e.preventDefault(); if (e.target.matches(".row2")) this._join(e.target.elements.navn); else this._saveItem(); });
      el.addEventListener("change", (e) => { if (e.target.matches("[data-fil]")) this._pickFile(e.target.files[0]); });
      // Er et foto slettet i Home Assistant, vises standardfotoet igen
      el.addEventListener("error", (e) => {
        const u = e.target.matches?.("img.ph") && e.target.getAttribute("src");
        if (u?.startsWith("/api/image/") && this.urls[u] !== false) { this.urls[u] = false; this.update(); }
      }, true);
    }

    // ================================================================ data
    async _load() {
      if (Date.now() - (this._loaded || 0) < 6 * 3600000) return;
      this._loaded = Date.now();
      await Promise.all([this._loadState(), this._loadBdays()]);
      this.update();
    }
    async _loadState() {
      try {
        const r = await this.hass.callWS({ type: "frontend/get_user_data", key: KEY });
        if (r?.value && !this._dirty) { this.st = { plans: {}, stars: [], crew: [], teams: null, ...r.value }; this._local(); }
      } catch (e) { console.warn("Familieskærm: fester", e); }
    }
    _local() { try { localStorage.setItem(KEY, JSON.stringify(this.st)); } catch (e) {} }
    async _save() {
      this._dirty = true;
      this._local();
      this.update();
      try {
        await this.hass.callWS({ type: "frontend/set_user_data", key: KEY, value: this.st });
        this._dirty = false;
      } catch (e) { this.host._toast("Gemt på denne skærm, men ikke i Home Assistant"); }
    }
    // Fødselsdage ligger som årlige aftaler med titlen "Navn (f. 1980)" i kalenderens fødselsdagskolonne
    async _loadBdays() {
      const C = this.host.cfg.calendar, out = [], mem = this.host._members();
      const names = (C.plan_columns || []).filter((c) => c?.birthdays).flatMap((c) => c.from || [c.name]);
      const from = addDays(new Date(), -1), to = addDays(from, 367);
      for (const cal of new Set(mem.filter((m) => names.includes(m.name)).map((m) => m.calendar))) {
        try {
          const evs = await this.hass.callApi("GET", `calendars/${cal}?start=${encodeURIComponent(from.toISOString())}&end=${encodeURIComponent(to.toISOString())}`);
          for (const e of evs || []) {
            const m = /^(.*?)\s*\((f\.|født|gift)\s*(\d{4})\)\s*$/i.exec(e.summary || "");
            if (e.start?.date) out.push({ who: m ? m[1] : e.summary, wed: /gift/i.test(m?.[2] || ""), y: m ? +m[3] : null, d: new Date(e.start.date + "T00:00:00") });
          }
        } catch (e) { this._loaded = 0; console.warn("Familieskærm: fødselsdage", e); }
      }
      for (const b of C.birthdays || []) {
        const d = new Date(b.date), now = day0(new Date());
        if (isNaN(d)) continue;
        let n = new Date(now.getFullYear(), d.getMonth(), d.getDate());
        if (n < now) n = new Date(now.getFullYear() + 1, d.getMonth(), d.getDate());
        out.push({ who: b.name, y: d.getFullYear(), d: n });
      }
      this.bdays = out;
    }

    // Kommende år: faste fester og fødselsdage efter dato
    _parties(now = new Date()) {
      const today = day0(new Date(now.getTime() - NIGHT * 3600000)), end = addDays(today, 366), y = today.getFullYear();
      const l = [...datesOf(y), ...datesOf(y + 1)].map(([id, d]) => ({ id, d, ...BASE[id], big: true }));
      for (const b of this.bdays) {
        const age = b.y ? b.d.getFullYear() - b.y : null, id = "fd:" + b.who;
        l.push({ ...BASE.fdag, id, d: b.d, who: b.who, bd: true, big: this.st.stars.includes(id), icon: b.wed ? "💍" : "🎂",
          name: b.wed ? `${b.who}: bryllupsdag` : b.who, sub: age ? (b.wed ? `${age} års bryllupsdag` : `Fylder ${age} år`) : b.wed ? "" : "Har fødselsdag" });
      }
      return l.filter((x) => x.d >= today && x.d < end).sort((a, b) => a.d - b.d || !!a.bd - !!b.bd);
    }
    _cur(l = this._parties()) { return l.find((x) => x.id === this.sel) || l.find((x) => x.big) || l[0]; }
    _plan(x) {
      const s = this.st.plans[x.id];
      const items = (s?.items || x.plan).map((i, n) => ({ ...i, n0: n }));
      const dinner = s?.dinner || x.dinner, dm = mins(dinner);
      // Klokkeslæt før kl. 5 hører til natten efter festen
      items.forEach((i) => { i.m = i.at ? mins(i.at) + (mins(i.at) < NIGHT * 60 ? 1440 : 0) : dm + i.rel; });
      return { dinner, items: items.sort((a, b) => a.m - b.m) };
    }
    _edit(x, fn) {
      const cur = this.st.plans[x.id] || { dinner: x.dinner, items: x.plan };
      const s = { dinner: cur.dinner, items: cur.items.map((i) => ({ ...i })) };
      fn(s);
      this.st = { ...this.st, plans: { ...this.st.plans, [x.id]: s } };
      this._save();
    }

    // ================================================================ visning
    _put(k, html) {
      if (this.sig[k] === html) return false;
      this.sig[k] = html;
      this.k[k].innerHTML = html;
      return true;
    }
    update() {
      if (!this.root) return;
      const now = new Date(), l = this._parties(now), x = this._cur(l);
      if (!x) return;
      if (this.leg) return this._games(x);
      this._hero(x, now);
      this._put("list", l.map((q) => {
        const n = dayDiff(now, q.d);
        return `<div class="pr ${q.id === x.id ? "on" : ""}"><button data-g="vælg" data-v="${esc(q.id)}"><i>${q.icon}</i><b>${esc(q.name)}</b><small>${q.d.getDate()}. ${MONTHS[q.d.getMonth()].slice(0, 3)} · ${n <= 0 ? "i dag" : n === 1 ? "i morgen" : `${n} dage`}</small></button>${q.bd ? `<button class="st ${q.big ? "on" : ""}" data-g="stjerne" data-v="${esc(q.id)}" aria-label="Tæl ned til denne fødselsdag">${I.star(q.big)}</button>` : `<span class="st"></span>`}</div>`;
      }).join(""));
      this._planView(x, now);
      const spk = this.host._sonosList().find((s) => s.entity === this.host.player())?.name;
      this._put("mood", `<span class="lbl">Stemning</span><div class="two"><button data-g="lys" style="background:${x.c}">${I.bulb}Lys</button><button data-g="musik" style="background:#6d8883">${I.note}Musik</button></div>
        <p>Lys farver de lamper, der er tændt nu. Musik spiller en playliste til festen${spk ? ` på ${esc(spk)}` : ""}.</p>`);
      const act = (g, c, i, t, s) => `<button class="act" data-g="${g}" style="background:${c}">${this._img(g)}<i>${i}</i><span><b>${t}</b><small>${s}</small></span></button>`;
      const ny = new Date(now.getTime() - NIGHT * 3600000).getFullYear() + 1;
      const acts = [act("sang", "#885359", I.song, "Dans om træet", "Sange med stor tekst"), act("leg", "#5d7671", I.gift, "Pakkelegen", "Terning, udfordringer og skjult tid"), act("ned", "#867a3e", I.clock, "Nytårsnedtælling", `Til ${ny} med fyrværkeri`)];
      if (x.id === "nytaar") acts.unshift(acts.pop());
      this._put("acts", `<span class="lbl">Leg og tradition</span>${acts.join("")}`);
    }
    // ================================================================ selskabslege
    _games(x) {
      const crew = this.st.crew, [c1, c2] = x.bg.split(",");
      const T = this._teams();
      if (this._put("crew", `${partyPhoto(x)}<i class="sh"></i><span class="lbl">Selskabslege til ${esc(x.bd ? "fødselsdagen" : x.name.toLowerCase())}</span><h2>${T ? TEAMS.map(([t, c], i) => `<span class="ts" style="background:${c}">${t} <b>${this._teamSum(i)}</b></span>`).join("") : "Hvem er med?"}</h2>
        <div class="tools"><form class="row2">${I.pen}<input name="navn" placeholder="Skriv et navn" maxlength="16" autocomplete="off" enterkeyhint="done"><button class="sm">${I.add}Tilføj</button></form>${crew.length > 1 ? `<button type="button" class="sm" data-g="hold">${I.team}${T ? "Ret hold" : "Lav hold"}</button>` : ""}${crew.length ? `<button type="button" class="sm" data-g="stilling">${I.cup}Stilling</button>` : ""}</div>
        <div class="ns scr">${crew.map((n) => `<span class="n"${T ? ` style="background:${TEAMS[this._team(n)][1]}"` : ""}>${esc(n)}${this._sum(n) ? ` <em>${this._sum(n)}</em>` : ""}<button type="button" data-g="ud" data-v="${esc(n)}" aria-label="Fjern ${esc(n)}">×</button></span>`).join("")}</div>${partyPhoto(x) ? "" : `<div class="art">${x.icon}</div>`}`)) this.k.crew.style.background = `linear-gradient(100deg,${c1},${c2})`;
      this._fitNames();
      const own = this.host._photos?.available;
      const card = (g, c, t, s) => `<div class="gw">${own ? `<button class="cam" data-g="foto" data-v="${g}" aria-label="Skift foto på ${t}">${I.cam}</button>` : ""}<button class="gm" data-g="${g}" style="background:${c}">${this._img(g, true)}${POINT[g] ? `<em>${POINT[g]} point</em>` : ""}<b>${t}</b><small>${s}</small></button></div>`;
      this._put("games", [
        card("mission", "#5d7671", "Hemmelige missioner", this.missions ? "Missionerne er i gang. Tryk for at afsløre dem" : "Alle får en opgave, der skal klares i smug"),
        card("mim", "#867a3e", "Mim", "Vis det uden ord, før tiden er gået"),
        card("ord", "#4f6d77", "Forbudte ord", "Forklar ordet, med eller uden hjælpeord"),
        card("sig", "#885359", "Sig det sådan", "Tilfældig sætning, tilfældig måde at sige den på"),
        card("hvem", "#6b7367", "Hvem af os?", "Alle peger på samme tid"),
        card("leg", "#74494e", "Pakkelegen", "Terning, udfordringer og skjult tid"),
        card("sang", "#4d6660", "Dans om træet", "Sange med stor tekst"),
        card("ned", "#736a35", "Nytårsnedtælling", "Med fyrværkeri ved midnat"),
      ].join(""));
    }
    // ---------------------------------------------------------------- egne fotos på kortene
    // Kun billedets nøgle og udsnit gemmes. Selve billedet hentes med login gennem Fotos og forlader aldrig Home Assistant
    _photo(g) {
      const o = this.st.photos?.[g], url = o && (o.url && this.urls[o.url] !== false ? o.url : this.urls[o.key || o.url]);
      if (!o || url === false) return { src: PHOTO(g) };
      if (url === undefined && this.host._photos?.available) {
        this.urls[o.key] = null; // hentes
        this._fetch(o.key).then((u) => { this.urls[o.key] = u; this.update(); }, () => { this.urls[o.key] = false; this.update(); });
      }
      return { src: url || "", pos: `${o.x}% ${o.y}%` };
    }
    _img(g, crop) {
      const { src, pos } = this._photo(g);
      return src ? `<img class="ph" src="${src}"${pos ? ` style="${crop ? this._crop(this.st.photos[g]) : `object-position:${pos}`}"` : ""} alt="">` : "";
    }
    // Lægger det valgte punkt lidt over kortets midte, så teksten ikke dækker et ansigt. Kortet er 306 × 227
    _crop({ x, y, z = 1, a = 1.5 }) {
      const c = 306 / 227, w = Math.max(1, a / c) * z, h = Math.max(1, c / a) * z;
      const at = (f, mid, size) => Math.min(0, Math.max(1 - size, mid - (f / 100) * size));
      return `inset:auto;width:${w * 100}%;height:${h * 100}%;left:${at(x, 0.5, w) * 100}%;top:${at(y, 0.36, h) * 100}%`;
    }
    async _fetch(key) {
      const r = await this.hass.fetchWithAuth(`/api/familie_smugmug/image/${encodeURIComponent(key)}/screen`);
      if (!r.ok) throw new Error(r.status);
      return URL.createObjectURL(await r.blob());
    }
    async _pickOpen(g) {
      const k = (this.pick = { g, top: 0 });
      this._full("foto");
      try { k.list = (await this.host._photos._hearts({ source: "favourites" })).sort((a, b) => (b.taken || "").localeCompare(a.taken || "")); } catch (e) { k.err = true; }
      if (this.pick === k && this.open === "foto") this._draw();
    }
    // Billeder fra computer eller iPad lægges i Home Assistants eget billedarkiv
    async _upload(blob) {
      const img = await createImageBitmap(blob), f = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * f);
      c.height = Math.round(img.height * f);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const body = new FormData();
      body.append("file", new File([await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.88))], "legekort.jpg", { type: "image/jpeg" }));
      const r = await this.hass.fetchWithAuth("/api/image/upload", { method: "POST", body });
      if (!r.ok) throw new Error(r.status);
      return { url: `/api/image/serve/${(await r.json()).id}/original`, a: +(c.width / c.height).toFixed(3) };
    }
    // Et billede bruges på det åbne kort. En fotopakke (.json) er { leg: "data:image/…" } og fordeler sig selv
    async _pickFile(file) {
      const k = this.pick;
      if (!file || k.busy) return;
      k.busy = true;
      this._draw();
      try {
        if (/\.json$/i.test(file.name)) {
          const pack = Object.entries(JSON.parse(await file.text())).filter(([g, v]) => [...this.k.games.querySelectorAll(".gm")].some((b) => b.dataset.g === g) && /^data:image\//.test(v));
          if (!pack.length) throw new Error("tom pakke");
          const photos = { ...this.st.photos };
          for (const [g, v] of pack) photos[g] = { ...(await this._upload(await (await fetch(v)).blob())), x: 50, y: 36, z: 1 };
          this.st = { ...this.st, photos };
          this._save();
          this.host._toast(`${pack.length} kort har fået nyt foto`);
          if (this.pick === k && this.open === "foto") this._close();
        } else Object.assign(k, { key: null, x: 50, y: 36, z: 1 }, await this._upload(file));
      } catch (e) {
        console.warn("Familieskærm: foto", e);
        this.host._toast("Filen kunne ikke bruges");
      }
      k.busy = false;
      if (this.pick === k && this.open === "foto") this._draw();
    }
    async _pickOne(key) {
      const k = this.pick, o = this.st.photos?.[k.g];
      k.top = this.k.full.querySelector(".pg")?.scrollTop || 0;
      Object.assign(k, { key, url: null, x: 50, y: 36, z: 1 }, o?.key === key ? o : {});
      this._draw();
      if (!this.urls[key]) {
        try { this.urls[key] = await this._fetch(key); } catch (e) { k.key = null; this.host._toast("Billedet kunne ikke hentes"); }
        if (this.pick === k && this.open === "foto") this._draw();
      }
    }
    _pickSave(own) {
      const k = this.pick, photos = { ...this.st.photos };
      if (own) photos[k.g] = { ...(k.url ? { url: k.url } : { key: k.key }), x: k.x, y: k.y, z: k.z, a: k.a };
      else delete photos[k.g];
      this.st = { ...this.st, photos };
      this._save();
      this._close();
    }
    _pickHtml() {
      const k = this.pick, t = this.k.games.querySelector(`.gm[data-g="${k.g}"] b`)?.textContent || "", std = this.st.photos?.[k.g] ? `<button class="bigb" data-g="fotostd">Brug standardfotoet</button>` : "";
      const file = `<label class="bigb">Hent fra enheden<input type="file" data-fil accept="image/*,.json" hidden></label>`;
      if (k.busy) return `<h2>Foto til ${esc(t)}</h2><p>Gemmer i Home Assistant …</p>`;
      if (k.key || k.url) {
        const u = k.url || this.urls[k.key];
        return `<h2>Foto til ${esc(t)}</h2><p>${u ? "Tryk på det, der skal ses på kortet, fx et ansigt." : "Henter billedet …"}</p>
          ${u ? `<div class="pv"><img data-fokus src="${u}" alt=""><div class="gm"><img class="ph" src="${u}" alt=""><b>${esc(t)}</b><small>Sådan ser kortet ud</small></div></div>` : ""}
          <div class="btns">${u ? `<button class="bigb go" data-g="fotook">Brug fotoet</button>` : ""}${u ? `<button class="bigb" data-g="zoom" data-v="-1">Zoom ud</button><button class="bigb" data-g="zoom" data-v="1">Zoom ind</button>` : ""}<button class="bigb" data-g="fotolist">Vælg et andet</button></div>`;
      }
      if (!k.list) return `<h2>Foto til ${esc(t)}</h2><p>${k.err ? "Billederne kunne ikke hentes. Prøv igen om lidt." : "Henter jeres billeder med hjerte …"}</p><div class="btns">${file}${std}</div>`;
      if (!k.list.length) return `<h2>Foto til ${esc(t)}</h2><p>Der er ingen billeder med hjerte endnu. Sæt hjerte på billeder i fanen Fotos, så kan I vælge dem her.</p><div class="btns">${file}${std}</div>`;
      return `<h2>Foto til ${esc(t)}</h2><p>Vælg blandt jeres ${k.list.length} billeder med hjerte. De nyeste står først.</p><div class="pg scr">${k.list.map((p) => `<button data-g="fotovalg" data-v="${esc(p.key)}" aria-label="Vælg billedet"></button>`).join("")}</div><div class="btns">${file}${std}</div>`;
    }
    _pickCrop() { const i = this.k.full.querySelector(".pv .ph"); if (i) i.style.cssText = this._crop(this.pick); }
    // Miniaturer hentes først, når de er ved at komme til syne
    _pickWatch() {
      const pg = this.k.full.querySelector(".pg"), fo = this.k.full.querySelector("[data-fokus]");
      this._io?.disconnect();
      if (fo) {
        fo.addEventListener("click", (e) => {
          const b = fo.getBoundingClientRect(), k = this.pick;
          k.x = Math.round(((e.clientX - b.left) / b.width) * 100);
          k.y = Math.round(((e.clientY - b.top) / b.height) * 100);
          if (k.z === 1) k.z = 1.4;
          this._pickCrop();
        });
        fo.decode().then(() => { this.pick.a = +(fo.naturalWidth / fo.naturalHeight).toFixed(3); this._pickCrop(); }, () => {});
      }
      if (!pg) return;
      pg.scrollTop = this.pick.top;
      this._io = new IntersectionObserver((l) => l.forEach(async ({ isIntersecting, target: b }) => {
        if (!isIntersecting) return;
        this._io.unobserve(b);
        try { const i = new Image(); i.src = await this.host._photos.thumbs.get(this.hass, b.dataset.v, "thumb"); await i.decode(); b.replaceChildren(i); } catch (e) { b.remove(); }
      }), { root: pg, rootMargin: "300px" });
      pg.querySelectorAll("button").forEach((b) => this._io.observe(b));
    }
    // Kan navnene ikke stå på én linje, bliver de lavere og går over to
    _fitNames() {
      const ns = this.k.crew.querySelector(".ns");
      ns?.classList.remove("tight");
      ns?.classList.toggle("tight", ns.scrollHeight > 50);
    }
    _join(inp) {
      const n = inp.value.trim();
      inp.value = "";
      if (!n) return;
      if (this.st.crew.some((q) => q.toLowerCase() === n.toLowerCase())) return this.host._toast(`${n} er allerede med`);
      this.st = { ...this.st, crew: [...this.st.crew, n] };
      // Kommer nogen til undervejs, går de på det mindste hold
      if (this.st.teams) { const t = this.st.teams, i = t[0].length <= t[1].length ? 0 : 1; this.st.teams = t.map((l, k) => (k === i ? [...l, n] : l)); }
      this._save();
      this.k.crew.querySelector("input")?.focus();
    }
    _evening() { try { localStorage.setItem(EVENING, JSON.stringify({ points: this.points, missions: this.missions, side: this.side, extra: this.extra })); } catch (e) {} }
    _point(n, k, v = POINT[k]) {
      if (!n) return;
      const p = (this.points[n] ||= {});
      p[k] = (p[k] || 0) + v;
      this._evening();
    }
    _sum(n) { return Object.values(this.points[n] || {}).reduce((a, b) => a + b, 0); }
    // Mim og Forbudte ord skifter mellem holdene, så dér har de lige mange ture. Missioner får man én af pr. person,
    // så det mindste holds missionspoint ganges op, som om det var lige så stort som det andet
    _bonus(i) {
      const t = this.st.teams, own = t[i].length, other = t[1 - i].length;
      if (!own || own >= other) return 0;
      const m = t[i].reduce((a, n) => a + (this.points[n]?.mission || 0), 0);
      return Math.round((m * (other - own)) / own);
    }
    _twistSum(i) { return Object.values(this.extra).reduce((a, l) => a + l[i], 0); }
    _twistPoint(k, i, v) { (this.extra[k] ||= [0, 0])[i] += v; this._evening(); }
    // Et holds point er summen af dets spilleres plus udligningen og twist
    _teamSum(i) { return this.st.teams[i].reduce((a, n) => a + this._sum(n), this._bonus(i) + this._twistSum(i)); }
    _standHtml() {
      const c = this.st.crew, T = this._teams();
      if (!c.length) return `<h2>Stilling</h2><p>Skriv først navnene på dem, der er med.</p><button class="bigb go" data-g="luk">Tilbage</button>`;
      const l = c.map((n) => ({ n, s: this._sum(n), p: this.points[n] || {} })).sort((a, b) => b.s - a.s), top = l[0].s;
      const t = T && [0, 1].map((i) => this._teamSum(i)), fix = l.some((q) => q.p.ret);
      const cell = (v) => `<td>${v || "–"}</td>`;
      return `<h2>Stilling</h2>
        ${T ? `<div class="tt">${TEAMS.map(([n, c], i) => `<div style="background:${c}" class="${t[i] > t[1 - i] ? "best" : ""}"><span>${n}</span><b>${t[i]}</b><small>${t[i] > t[1 - i] ? "Fører" : t[i] === t[1 - i] ? "Står lige" : `${t[1 - i] - t[i]} point efter`}${this._bonus(i) || this._twistSum(i) ? `<br>Heraf ${[this._bonus(i) && `${this._bonus(i)} i udligning`, this._twistSum(i) && `${String(this._twistSum(i)).replace("-", "−")} fra twist`].filter(Boolean).join(" og ")}` : ""}</small></div>`).join("")}</div>` : ""}
        <div class="st scr ${T ? "" : "tall"}"><table><thead><tr><th></th><th>Person</th><th>Missioner<small>${POINT.mission} point</small></th><th>Mim<small>${POINT.mim} point</small></th><th>Forbudte ord<small>${POINT.ord} point</small></th>${fix ? "<th>Rettet</th>" : ""}<th>I alt</th><th></th></tr></thead><tbody>${l.map((q) => `<tr class="${top > 0 && q.s === top ? "best" : ""}"><td>${1 + l.filter((o) => o.s > q.s).length}</td><td>${T ? `<i style="background:${TEAMS[this._team(q.n)][1]}"></i>` : ""}${esc(q.n)}</td>${cell(q.p.mission)}${cell(q.p.mim)}${cell(q.p.ord)}${fix ? cell(q.p.ret > 0 ? `+${q.p.ret}` : q.p.ret) : ""}<td><b>${q.s}</b></td><td><button data-g="minus" data-v="${esc(q.n)}" aria-label="Træk et point fra ${esc(q.n)}">−</button><button data-g="plus" data-v="${esc(q.n)}" aria-label="Giv ${esc(q.n)} et point">+</button></td></tr>`).join("")}</tbody></table></div>
        <div class="btns"><button class="bigb go" data-g="luk">Spil videre</button><button class="bigb" data-g="tv">Vis på tv</button>${Object.keys(WIPE).map((k) => this._wipeBtn(k)).join("")}</div>`;
    }
    // Point kan ikke hentes tilbage, så der skal trykkes to gange på den samme knap
    _wipeBtn(k) { return `<button class="bigb ${this.sure === k ? "sure" : ""}" data-g="nulstil" data-v="${k}">${this.sure === k ? "Tryk igen for at slette" : `Nulstil ${WIPE[k]}`}</button>`; }
    _wipe(k) {
      if (this.sure !== k) this.sure = k;
      else {
        this.sure = "";
        if (k === "alt") { this.points = {}; this.extra = {}; this.missions?.l.forEach((m) => (m.ok = false)); }
        else {
          // Ét spil begynder forfra med en nyblandet bunke. De andre spils point og rettelser bliver stående
          for (const p of Object.values(this.points)) delete p[k];
          delete this.extra[k];
          this.hinds = this.hinds.filter((h) => h.k !== k);
          for (const d of Object.keys(this.decks)) if (d.startsWith(`${k}|`)) delete this.decks[d];
          if (k === "mission") { this.missions = null; this.reveal = this.peek = false; }
          if (this.open === "spil") this._new(k);
        }
        this._evening();
        this.host._toast(k === "alt" ? "Alle point er slettet" : `${cap(WIPE[k])} er nulstillet`);
      }
      this._draw();
    }
    // Hold bruges kun, når der er mindst én på hvert
    _teams() { const t = this.st.teams; return t && t[0].length && t[1].length ? t : null; }
    _team(n) { return this.st.teams?.[1].includes(n) ? 1 : 0; }
    _teamTag(n) { return n && this._teams() ? `<span class="ts" style="background:${TEAMS[this._team(n)][1]}">${TEAMS[this._team(n)][0]}</span>` : ""; }
    _teamAct(v, who) {
      const c = this.st.crew, t = this.st.teams;
      if (v === "bland") {
        this.hinds = [];
        const l = shuffle(c), h = Math.random() < 0.5 ? Math.ceil(l.length / 2) : Math.floor(l.length / 2);
        this.st = { ...this.st, teams: [l.slice(0, h), l.slice(h)] };
      } else if (v === "uden") {
        this.st = { ...this.st, teams: null };
        this._save();
        return this._close();
      } else this.st = { ...this.st, teams: this._team(who) ? [[...t[0], who], t[1].filter((n) => n !== who)] : [t[0].filter((n) => n !== who), [...t[1], who]] };
      this._save();
      this._draw();
    }
    _teamHtml() {
      return `<h2>To hold</h2><p>Bland navnene tilfældigt, eller tryk på et navn for at flytte det til det andet hold.${this.st.teams[0].length === this.st.teams[1].length ? "" : "<br>Holdene er ikke lige store. Det mindste hold får ekstra point for sine missioner, så det går lige op."}</p>
        <div class="tm">${TEAMS.map(([t, c], i) => `<div style="border-color:${c}"><b style="background:${c}">${t}</b><div class="scr">${this.st.teams[i].map((n) => `<button data-g="flyt" data-v="${esc(n)}">${i ? "‹ " : ""}${esc(n)}${i ? "" : " ›"}</button>`).join("") || `<small>Ingen endnu</small>`}</div></div>`).join("")}</div>
        <div class="btns"><button class="bigb" data-g="holdvalg" data-v="bland">Bland hold</button><button class="bigb go" data-g="luk">Brug holdene</button><button class="bigb" data-g="holdvalg" data-v="uden">Spil uden hold</button></div>`;
    }
    // Trækker uden gentagelser, til bunken er tom. Festens egne kort blandes med dem, der altid er med
    _draw1(name, src) {
      const x = this._cur(), id = x.bd ? "fdag" : x.id, key = `${name}|${id}`;
      if (!this.decks[key]?.length) this.decks[key] = shuffle([...src.alle, ...(src[id] || [])]);
      return this.decks[key].pop();
    }
    // Alle kommer til i tilfældig rækkefølge, før nogen får tur igen
    _turn() {
      const c = this.st.crew;
      if (!c.length) return "";
      const T = this._teams();
      if (T) {
        // Holdene skiftes, og på hvert hold kommer alle til, før nogen får tur igen
        const i = (this.side = this.side === 0 ? 1 : 0), o = (this.orders ||= [[], []]);
        o[i] = o[i].filter((n) => T[i].includes(n));
        if (!o[i].length) o[i] = shuffle(T[i]);
        this._evening();
        return (this.who = o[i].pop());
      }
      this.order = (this.order || []).filter((n) => c.includes(n));
      if (!this.order.length) { this.order = shuffle(c); if (c.length > 1 && this.order[this.order.length - 1] === this.who) this.order.reverse(); }
      return (this.who = this.order.pop());
    }
    _whoTxt(t, n = this.play.who) { return `${this._teamTag(n)}<p class="who">${esc(n ? `${n}${t}` : "Næste spiller")}</p>`; }
    _new(k) {
      // En tur, der ikke er begyndt, går ikke tabt, når spillet lukkes. Ellers fik det andet hold en tur mere
      const p = this.play?.back || this.play, T = this._teams(), keep = p && !p.step && this.st.crew.includes(p.who) && (!T || this._team(p.who) === this.side);
      this.play = { k, step: 0, who: k === "hvem" ? "" : keep ? p.who : this._turn(), score: 0 };
      if (k === "hvem") this.play.q = this._draw1("hvem", HVEM);
    }
    _playAct(v) {
      const g = this.play;
      if (v === "næste") { const s = g.secret; this._new(g.k); this.play.secret = s; this.play.on = true; }
      else if (v === "-30" || v === "+30") this._setSecs(+v);
      else if (v === "til" || v === "fra") { this.help = v === "til"; try { localStorage.setItem(HELP, v); } catch (e) {} }
      else if (v.startsWith("tw-")) { this.twist = v.slice(3); try { localStorage.setItem(TWKEY, this.twist); } catch (e) {} }
      else if (v === "go") g.on = true;
      else if (v.startsWith("eks-")) this._demo(v.slice(4));
      else if (v === "demo1" || v === "demo0") this._demo(g.first || g.tw.t, v === "demo1");
      else if (v === "tilbage") { this.fx?.stop(); this.play = g.back; }
      else if (v === "twist") this._twistGo(this.twist);
      else if (v.startsWith("tw!")) this._twistGo(v.slice(3));
      else if (v === "lyn") { g.tw.on = true; this._sound(); g.end = Date.now() + 15000; }
      else if (v === "klaret" || v === "ikke") {
        g.tw.done = true;
        g.tw.ok = v === "klaret";
        if (g.tw.ok !== !!g.tw.hit.own) this._steal(g); // modstanderne stjæler, når de klarer den. Eget hold redder sit point
      }
      else if (v === "fest") {
        this.party = !this.party;
        try { localStorage.setItem(FXKEY, this.party ? "til" : "fra"); } catch (e) {}
        if (this.party) this._cheer(); else this.fx?.stop();
      }
      else if (v === "hemmelig") g.secret = !g.secret;
      else if (v === "træk") { Object.assign(g, { step: 1, a: this._draw1("sig", SIG), b: this._draw1("how", HOW) }); if (!g.secret) this._spin(); }
      else if (v === "vis") {
        this.fx?.stop(); // kortet skal kunne læses
        g.hind = this._hindNow();
        if (g.hind) this.hinds = this.hinds.filter((h) => h !== g.hind);
        g.step = 1;
        if (g.k === "mim") g.q = this._draw1("mim", MIM);
        if (g.k === "ord") { g.q = this._draw1("ord", ORD); this._time(); }
      }
      else if (v === "skjul") g.step = 2;
      else if (v === "svar") { g.step = 3; if (g.k === "mim") this._mimEnd("y"); }
      else if (v === "klar") { g.step = 2; this._time(); }
      else if (v === "gættet" && g.k === "mim") { g.step = 3; g.won = true; this._mimEnd("g"); this._point(g.who, "mim"); if (this.party) this._cheer(); }
      else if (v === "gættet") { g.score++; g.dots = (g.dots || "") + "g"; if (this.party) this._cheer("drys"); this._point(g.who, "ord"); g.q = this._draw1("ord", ORD); this._streak(true); }
      else if (v === "spring" || v === "forkert") { g.dots = (g.dots || "") + (v === "spring" ? "y" : "r"); g.q = this._draw1("ord", ORD); this._streak(false); }
      else if (v === "fortsæt") { this.fx?.stop(); g.tw = null; g.step = 1; g.end = Date.now() + g.rest; }
      this._draw();
    }
    // Skifter mellem effekterne, så den samme ikke kommer to gange i træk
    _cheer(name) {
      this.fx ||= new Festeffekter(this.root);
      if (!name) {
        if (!this.fxs?.length) { this.fxs = shuffle(EFFEKTER); if (this.fxs[EFFEKTER.length - 1] === this.fxl) this.fxs.reverse(); }
        name = this.fxl = this.fxs.pop();
      }
      this.fx.play(name);
      this._fanfare(name === "drys" ? [1319, 1760] : [523, 659, 784, 1047, 784, 1047]);
    }
    _fanfare(l) {
      this._sound();
      if (!this.ac) return;
      l.forEach((f, i) => {
        const t = this.ac.currentTime + i * 0.13, end = t + (i === l.length - 1 ? 0.6 : 0.16), o = this.ac.createOscillator(), v = this.ac.createGain();
        o.type = "triangle";
        o.frequency.value = f;
        v.gain.setValueAtTime(0.0001, t);
        v.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
        v.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(v).connect(this.ac.destination);
        o.start(t);
        o.stop(end + 0.02);
      });
    }
    _time() { this._sound(); this.play.end = Date.now() + Math.max(15, this.secs[this.play.k] - (this.play.hind?.less || 0)) * 1000; }
    // Mim giver ét felt pr. tur: gættet (g), givet op (y) eller tiden gik (r)
    _mimEnd(c) { this.mims = ((this.mims || "") + c).slice(-12); this._lastTurn("mim", c); }
    _lastTurn(k, dots) { this.last = { k, who: this.play.who, dots }; }
    // Sender stillingen til tv'et. Ordet, opgaven og konsekvensens tekst må aldrig komme med her
    _tv() {
      const g = this.play || { k: "" }, T = this._teams(), on = this.open === "spil" && !g.demo && POINT[g.k] && (g.step || g.on);
      // Skærmen til tv'et har ingen point selv og må ikke sende en tom stilling, når nogen kigger på den
      if (g.demo || !this.st.crew.length || (!this.play && this.open !== "mission")) return;
      const ph = !on ? "" : !g.step ? "næste" : g.step === "twist" ? "pause" : g.k === "mim" ? ["", "klar", "igang", ""][g.step] : g.step === 1 ? "igang" : "";
      const total = Math.max(15, (this.secs[g.k] || 0) - (g.hind?.less || 0)) * 1000, w = ph === "pause" ? g.tw : null;
      const s = {
        k: POINT[g.k] ? g.k : "", ph, who: g.who || "", team: T && g.who ? this._team(g.who) : null, party: this.party,
        teams: T && TEAMS.map(([name], i) => ({ name, sum: this._teamSum(i) })),
        crew: this.st.crew.map((n) => ({ n, s: this._sum(n), t: this._team(n) })).sort((a, b) => b.s - a.s),
        end: ph === "igang" ? g.end : 0, total, left: ph === "klar" ? total : ph === "pause" && g.k === "ord" ? g.rest : 0,
        dots: g.k === "mim" ? this.mims || "" : g.dots || "", run: ph === "igang" && this.twist ? g.run || 0 : 0,
        hit: w ? w.hit.name : "", what: w ? TWIST[this.twist] || "" : "", last: this.last || null,
      };
      const sig = JSON.stringify(s);
      if (sig === this._tvSig) return;
      this._tvSig = sig;
      this.hass.callWS({ type: "frontend/set_user_data", key: TVKEY, value: { ...s, at: Date.now() } }).catch(() => { this._tvSig = ""; });
    }
    // ---- twist, når en spiller er færdig i Mim, og ved tre i træk i Forbudte ord
    // g.run tæller gættede i træk opad og forkerte eller sprunget over i træk nedad. Ved tre holder uret pause, mens konsekvensen vises
    _streak(ok) {
      const g = this.play;
      if (!this.twist) return;
      g.run = ok ? Math.max(0, g.run || 0) + 1 : Math.min(0, g.run || 0) - 1;
      if (Math.abs(g.run) < STREAK) return;
      g.run = 0;
      g.won = ok;
      g.rest = Math.max(0, g.end - Date.now());
      if (ok) this._fanfare([784, 1047, 1319]); else this._alarm(2);
      this._twistGo(this.twist);
    }
    // Blev der gættet, rammer det modstanderne. Ellers rammer det spillerens eget hold. Uden hold er det de andre eller spilleren selv
    _hit() {
      const g = this.play, T = this._teams(), won = !!g.won;
      const name = (i) => ({ name: TEAMS[i][0], low: TEAMS[i][0].toLowerCase(), col: TEAMS[i][1], team: i });
      if (T && g.who) { const own = this._team(g.who), i = won ? 1 - own : own; return { ...name(i), own: !won, oth: name(1 - i) }; }
      const me = { name: g.who || "Spilleren", low: g.who || "spilleren", col: "#885359", solo: true }, all = { name: "De andre", low: "de andre", col: "#5d7671" };
      return won ? { ...all, oth: me } : { ...me, own: true, oth: all };
    }
    _hindNow() {
      const g = this.play, T = this._teams();
      return this.hinds.find((h) => h.k === g.k && (h.team != null ? T && h.team === this._team(g.who) : !T && (!h.who || h.who === g.who))) || null;
    }
    // Point går altid fra det hold, der havde turen og blev straffet, eller fra det hold, der gættede, når modstanderne slår igen.
    // Uden hold mister spilleren et point
    _steal(g) {
      if (g.demo) return;
      const h = g.tw.hit;
      if (h.team == null) return this._point(g.who, "ret", -1);
      this._twistPoint(g.k, h.team, h.own ? -1 : 1);
      this._twistPoint(g.k, h.oth.team, h.own ? 1 : -1);
    }
    _lose(g) {
      if (g.demo) return;
      const h = g.tw.hit;
      if (h.team != null) this._twistPoint(g.k, h.team, -1);
      else if (h.solo) this._point(g.who, "ret", -1);
      else this.st.crew.filter((n) => n !== g.who).forEach((n) => this._point(n, "ret", -1));
    }
    _twistGo(t) {
      const g = this.play, hit = g.tw?.hit || this._hit(), T = hit.team != null;
      this.fx?.stop();
      g.step = "twist";
      const w = (g.tw = { t, hit });
      // Et eksempel bruger ikke af bunken
      const draw = (n, l) => (g.demo ? l.alle[Math.floor(Math.random() * l.alle.length)] : this._draw1(n, l));
      // Uden hold bruges kun de kort, der giver mening for én person eller for resten af bordet
      const fit = (l, no) => ({ alle: l.filter((q) => !no.test(q)) });
      if (t === "straf") w.q = hit.solo ? draw("straf-en", { alle: STRAF.en }) : T ? draw("straf", { alle: STRAF.alle }) : draw("straf-alle", fit(STRAF.alle, /holdet|modstander|anfører/i));
      if (t === "skaal") w.q = hit.solo ? draw("skaal-en", { alle: SKAAL.en }) : T ? draw("skaal", { alle: SKAAL.alle }) : draw("skaal-alle", fit(SKAAL.alle, /holdet|modstander|hold,/i));
      if (t === "haevn") w.q = hit.solo ? draw("haevn-en", fit(HAEVN.alle, /holdet|modstander|jer |kor|skiftes|alle sammen/i)) : T ? draw("haevn", HAEVN) : draw("haevn-alle", fit(HAEVN.alle, /holdet|modstander/i));
      if (t === "hind") {
        // Hver fjerde gang er forhindringen mindre tid
        const less = Math.random() < 0.25;
        w.q = less ? "Der er 30 sekunder mindre på uret." : draw(`hind-${g.k}`, HIND[g.k]);
        if (!T) w.q = w.q.replace("til dit hold", "til de andre").replace("Dit hold", "De andre").replace("en modstander", "en anden");
        const h = { k: g.k, team: hit.team, who: hit.solo && g.who ? g.who : null, q: w.q, less: less ? 30 : 0 };
        // Den nyeste forhindring afløser en, der allerede venter på de samme
        if (!g.demo) this.hinds = [...this.hinds.filter((o) => o.k !== h.k || o.team !== h.team || o.who !== h.who), h];
      }
      if (t === "hjul") {
        w.n = Math.floor(Math.random() * WHEEL.length);
        w.rot = 360 * 6 - (w.n + 0.5) * (360 / WHEEL.length) + (Math.random() - 0.5) * 30;
        w.end = Date.now() + 4200;
        this._sound();
        setTimeout(() => {
          if (this.play !== g || g.tw !== w || this.open !== "spil") return;
          w.done = true;
          if (w.n === 1) this._steal(g);
          if (w.n === 6) this._lose(g);
          this._fanfare([784, 1047]);
          this._draw();
        }, 4300);
        requestAnimationFrame(() => requestAnimationFrame(() => { const e = this.k.full.querySelector(".wheel svg"); if (e && !w.done) { e.style.transition = "transform 4.1s cubic-bezier(.12,.72,.12,1)"; e.style.transform = `rotate(${w.rot}deg)`; } }));
      }
    }
    // Viser en konsekvens fra startskærmen uden at røre point, tur, bunker eller ventende forhindringer
    _demo(t, won = true) {
      const back = this.play.back || this.play;
      this.play = { k: back.k, who: back.who, won, demo: true, back };
      this.play.first = t;
      this._twistGo(t);
    }
    // Det første, man ser, når spillet åbnes. Valgene gælder alle runder
    _setupHtml(g, b, btns) {
      const chip = (v, t, on) => `<button data-g="spil" data-v="${v}" class="${on ? "on" : ""}">${t}</button>`;
      return `<h2>${g.k === "mim" ? "Mim" : "Forbudte ord"}</h2><p>Vælg, hvordan I vil spille. Det gælder alle runder.</p>
        ${this._secsHtml()}
        ${g.k === "ord" ? `<div class="len tw"><span>Hjælpeord på kortet<small>${this.help ? "Svært: Fire ekstra ord er også forbudte" : "Let: Kun ordet selv er forbudt"}</small></span>${chip("til", "Til", this.help)}${chip("fra", "Fra", !this.help)}</div>` : ""}
        <h3>${g.k === "ord" ? "Hvad skal der ske ved tre i træk?" : "Hvad skal der ske, hver gang en spiller er færdig?"}</h3>
        <p style="max-width:none">${g.k === "ord" ? `Tre gættede ord i træk rammer ${this._teams() ? "modstanderholdet" : "de andre"}. Tre gange »Forkert« eller »Spring over« i træk rammer ${this._teams() ? "spillerens eget hold" : "spilleren selv"}.` : this._teams() ? "Bliver det gættet, rammer det modstanderholdet. Ellers rammer det spillerens eget hold." : "Bliver det gættet, rammer det de andre. Ellers rammer det spilleren selv."}</p>
        <div class="twp">${[...Object.entries(TWIST), ["", "Ingenting"]].map(([v, t]) => `<div>${chip(`tw-${v}`, `<b>${t}</b><small>${!v && g.k === "ord" ? "Turen fortsætter uden afbrydelser" : TWTXT[v]}</small>`, this.twist === v)}${v ? `<button class="ex" data-g="spil" data-v="eks-${v}" aria-label="Se eksempel på ${t}">Se eksempel</button>` : ""}</div>`).join("")}</div>
        ${btns(b("go", "Start spillet", 1), this._wipeBtn(g.k))}`;
    }
    _wheelHtml(w) {
      const n = WHEEL.length, a = 360 / n, r = 190, pt = (d, q = r) => `${(Math.sin((d * Math.PI) / 180) * q).toFixed(1)},${(-Math.cos((d * Math.PI) / 180) * q).toFixed(1)}`;
      return `<div class="wheel"><svg viewBox="-200 -200 400 400" style="transform:rotate(${w.done ? w.rot : 0}deg)"><circle r="198" fill="#dedcc3"/>${WHEEL.map(([t, c], i) => `<path d="M0,0L${pt(i * a)}A${r},${r} 0 0 1 ${pt((i + 1) * a)}Z" fill="${c}" stroke="#dedcc3" stroke-width="3"/><text transform="rotate(${(i + 0.5) * a - 90}) translate(112 0)" text-anchor="middle" dominant-baseline="central">${t}</text>`).join("")}<circle r="30" fill="#dedcc3"/><circle r="19" fill="#a6984f"/></svg><i></i></div>`;
    }
    _twistHtml(g, b, btns) {
      const w = g.tw, h = w.hit, o = h.oth, tag = `<span class="ts" style="background:${h.col}">${esc(h.name)}</span>`, next = g.demo ? b("tilbage", "Tilbage til valgene", 1) : g.k === "ord" ? b("fortsæt", `Fortsæt turen · ${mmss(Math.ceil(g.rest / 1000))}`, 1) : b("næste", "Næste spiller", 1);
      const big = (t) => `<div class="word long">${esc(t)}</div>`, I = h.solo ? "Du" : "I", i = h.solo ? "du" : "I", jer = h.solo ? "dig" : "jer";
      const steal = h.team == null ? `${h.own ? h.name : o.name} mister 1 point` : h.own ? `${o.name} stjæler 1 point fra ${h.low}` : `${h.name} stjæler 1 point fra ${o.low}`;
      const when = h.team != null ? "i jeres næste tur" : h.solo && g.who ? "i din næste tur" : "for den næste spiller";
      if (w.t === "straf") return `${tag}<p>${I} trækker et straffekort</p>${big(w.q)}${btns(next, b("tw!straf", "Træk et andet"))}`;
      if (w.t === "skaal") return `${tag}<p>Skål! Sodavand og vand tæller også</p>${big(w.q)}${btns(next, b("tw!skaal", "Træk et andet"))}`;
      if (w.t === "hind") return `${tag}<p>Det gælder ${when}</p>${big(w.q)}${btns(next, b("tw!hind", "Træk en anden"))}`;
      if (w.t === "haevn") {
        if (w.done) return `${tag}<h2>${!w.ok ? "Det gik ikke" : h.own ? "Reddet på stregen" : "Hævnen er sød"}</h2><p>${w.ok !== !!h.own ? esc(steal) : "Der flyttes ingen point"}.</p>${btns(next)}`;
        if (!w.on) return `${tag}<h2>15 sekunder til ${h.own ? `at redde ${jer}` : "hævn"}</h2><p>Der kommer en lynopgave. Klarer ${i} den${h.own ? " ikke" : ""}, sker der dette: ${esc(steal)}.</p>${btns(b("lyn", "Vis opgaven, og start tiden", 1))}`;
        return `${tag}${w.late ? `<div class="time">Tiden er gået</div>` : `<div class="time" data-tid></div>`}${big(w.q)}${btns(b("klaret", "Klaret!", 1), b("ikke", "Ikke klaret"))}`;
      }
      const [t, x, go] = [
        ["Straf", `${I} skal trække et straffekort.`, b("tw!straf", "Træk straffekort", 1)],
        ["Stjæl 1 point", `${steal}.`],
        ["Skål", `Rejs ${jer}, og udbring en skål for ${o.low}.`],
        ["Hævn", h.own ? `${I} har 15 sekunder til at redde ${h.solo ? "dit" : "jeres"} point.` : `${I} får 15 sekunder til en lynopgave.`, b("tw!haevn", h.own ? `Red ${jer}` : "Tag hævn", 1)],
        ["Dans", `${h.name} danser, til ${o.solo || h.solo ? o.low : "de andre"} klapper.`],
        ["Fri", `${I} slipper denne gang.`],
        ["Mist 1 point", h.team == null && !h.solo ? "Det koster jer 1 point hver." : `Det koster ${jer} 1 point.`],
        ["Forhindring", `Der kommer en forhindring ${when}.`, b("tw!hind", "Se forhindringen", 1)],
      ][w.n];
      return `<div class="spinrow">${this._wheelHtml(w)}<div>${tag}${w.done ? `<h2>${t}</h2><p>${esc(x)}</p>${btns(go || next)}` : `<h2>Hjulet drejer …</h2><p>Hvad venter der ${esc(h.low)}?</p>`}</div></div>`;
    }
    // Tiden vælges, når spillet åbnes, og gælder alle runder, til spillet lukkes
    _setSecs(d) {
      const k = this.play.k;
      this.secs[k] = Math.min(300, Math.max(30, this.secs[k] + d));
      try { localStorage.setItem(TIME, JSON.stringify(this.secs)); } catch (e) {}
    }
    _secsHtml() {
      const { k } = this.play, s = this.secs[k], b = (d, t, l) => `<button data-g="spil" data-v="${d}" aria-label="${l}" ${s + +d < 30 || s + +d > 300 ? "disabled" : ""}>${t}</button>`;
      return `<div class="set"><div class="len"><span>Tid pr. tur<small>Trin på 30 sekunder</small></span>${b("-30", "−", "30 sekunder mindre")}<b>${mmss(s)}</b>${b("+30", "+", "30 sekunder mere")}</div><button class="fxb ${this.party ? "on" : ""}" data-g="spil" data-v="fest" aria-pressed="${this.party}">Særlig festlige effekter<small>${this.party ? "Slået til" : "Slået fra. Tryk for at prøve"}</small></button></div>`;
    }
    _spin() {
      this.play.spin = Date.now() + 1300;
      const go = () => {
        const g = this.play, r = this.k.full.querySelectorAll(".reel");
        if (this.open !== "spil" || g.k !== "sig" || !r.length) return;
        const on = Date.now() < g.spin, any = (s) => s.alle[Math.floor(Math.random() * s.alle.length)];
        r.forEach((e, i) => { e.classList.toggle("spin", on); e.querySelector("b").textContent = on ? any(i ? HOW : SIG) : i ? g.b : `»${g.a}«`; });
        if (on) setTimeout(go, 90);
      };
      setTimeout(go, 0);
    }
    _playHtml() {
      const g = this.play, b = (v, t, go) => `<button class="bigb ${go ? "go" : ""}" data-g="spil" data-v="${v}">${t}</button>`, btns = (...l) => `<div class="btns">${l.join("")}</div>`;
      const st = g.who ? `<button class="bigb" data-g="stilling">Stilling</button>` : "";
      if (g.step === "twist") {
        const html = this._twistHtml(g, b, btns), c = (v, t, on) => `<button data-g="spil" data-v="${v}" class="${on ? "on" : ""}">${t}</button>`;
        const ord = g.k === "ord";
        if (g.demo) return `<div class="demo"><b>Eksempel: ${TWIST[g.first]}</b>${c("demo1", ord ? "Tre gættet i træk" : "Når det bliver gættet", g.won)}${c("demo0", ord ? "Tre ikke gættet i træk" : "Når det ikke bliver gættet", !g.won)}${c("tilbage", "Luk eksemplet")}</div>${html}`;
        return ord ? `<div class="demo"><b>${g.won ? "Tre gættet i træk!" : "Tre ikke gættet i træk"}</b><span>Uret holder pause</span></div>${html}` : html;
      }
      if (!g.step && !g.on && this.secs[g.k]) return this._setupHtml(g, b, btns);
      const next = this.twist && g.k === "mim" && g.step ? [b("twist", `${TWIST[this.twist]} til ${esc(this._hit().low)}`, 1), b("næste", "Spring over")] : [b("næste", "Næste", 1)];
      const h = g.step ? g.hind : this._hindNow(), hind = h ? `<div class="hind"><b>Forhindring</b>${esc(h.q)}</div>` : "";
      const info = `<p>Tid: ${mmss(this.secs[g.k] || 0)}${this.twist ? ` · ${g.k === "ord" ? "Tre i træk" : "Bagefter"}: ${TWIST[this.twist]}` : ""}</p>`;
      const reels = (both = true) => `<div class="reel"><span>Sig</span><b>»${esc(g.a)}«</b></div>${both ? `<div class="reel h"><span>Sådan</span><b>${esc(g.b)}</b></div>` : ""}`;
      if (g.k === "sig") {
        if (!g.step) return `${this._whoTxt(" har turen")}<p>${g.secret ? "Kun den, der har turen, må se kortet. De andre gætter måden bagefter." : "Træk en sætning og en måde at sige den på. De andre bedømmer præstationen."}</p>${btns(b("træk", g.secret ? "Vis mit kort" : "Træk", 1), b("hemmelig", g.secret ? "Spil åbent" : "Lad de andre gætte"))}`;
        if (g.step === 1) return g.secret ? `<p>Kun ${esc(g.who || "den, der har turen,")} må kigge</p>${reels()}${btns(b("skjul", "Skjul kortet", 1))}` : `${this._whoTxt("")}${reels()}${btns(b("næste", "Næste", 1))}`;
        if (g.step === 2) return `${this._whoTxt(", så er det nu")}<p>Sig sætningen. Hvordan bliver den sagt? Alle gætter.</p>${btns(b("svar", "Vis svaret", 1))}`;
        return `${this._whoTxt("")}${reels()}${btns(b("næste", "Næste", 1))}`;
      }
      if (g.k === "mim") {
        if (!g.step) return `${this._whoTxt(" skal mime")}<p>Kun den, der mimer, må se ordet. Ingen lyde og ingen ord.${this._teams() ? " Kun jeres eget hold gætter." : ""}</p>${hind}${info}${btns(b("vis", "Vis mig ordet", 1), this._wipeBtn("mim"))}`;
        if (g.step === 1) return `<p>Husk det, og vend dig mod de andre</p><div class="word ${g.q.length > 50 ? "long" : ""}">${esc(g.q)}</div>${btns(b("klar", "Skjul og start tiden", 1))}`;
        if (g.step === 2) return `${this._whoTxt(" mimer")}<div class="time" data-tid></div>${hind}${btns(b("gættet", "Gættet!", 1), b("svar", "Giv op"))}`;
        return `<p>${g.won ? `Gættet!${g.who ? ` ${POINT.mim} point til ${esc(g.who)}${this._teams() ? ` og ${TEAMS[this._team(g.who)][0].toLowerCase()}` : ""}.` : ""}` : "Det var"}</p><div class="word ${g.q.length > 50 ? "long" : ""}">${esc(g.q)}</div>${btns(...next, st, this._wipeBtn("mim"))}`;
      }
      if (g.k === "ord") {
        if (!g.step) return `${this._whoTxt(" skal forklare")}<p>Hold skærmen, så kun du kan se den. Forklar så mange ord, du kan, før tiden er gået, uden at sige ordet selv${this.help ? " eller de fire forbudte ord" : ""}. Siger du et forbudt ord, trykkes der på »Forkert«.${this._teams() ? " Kun dit eget hold gætter." : ""}</p>${hind}${info}${btns(b("vis", "Start", 1), this._wipeBtn("ord"))}`;
        if (g.step === 1) return `<div class="time" data-tid></div><div class="word">${esc(g.q[0])}</div>${this.help ? `<div class="no">${g.q.slice(1).map((w) => `<span>${esc(w)}</span>`).join("")}</div>` : ""}${hind}${this.twist ? `<p>${g.run < 0 ? "Ikke gættet" : "Gættet"} i træk: ${Math.abs(g.run || 0)} af ${STREAK}</p>` : ""}${btns(b("gættet", "Gættet!", 1), b("forkert", "Forkert"), b("spring", "Spring over"))}`;
        return `${this._whoTxt("")}<div class="word">${g.score} ${g.score === 1 ? "rigtigt" : "rigtige"}</div>${g.who && g.score ? `<p>${g.score * POINT.ord} point til ${esc(g.who)}${this._teams() ? ` og ${TEAMS[this._team(g.who)][0].toLowerCase()}` : ""}.</p>` : ""}${btns(...next, st, this._wipeBtn("ord"))}`;
      }
      return `<p>Læs højt, tæl til tre, og peg på samme tid</p><div class="word">${esc(g.q)}</div>${btns(b("næste", "Næste", 1))}`;
    }
    _missionAct(v) {
      if (v === "del") { this.missions = { at: 0, l: shuffle(this.st.crew).map((n) => ({ n, q: this._draw1("mission", MISSION) })) }; this.peek = false; }
      else if (v === "kig") this.peek = true;
      else if (v === "igen") {
        // Ny mission til samme person, aldrig en, som en anden allerede har fået
        const l = this.missions.l, m = l[this.missions.at];
        let q;
        do q = this._draw1("mission", MISSION); while (l.some((o) => o.q === q));
        m.q = q;
      }
      else if (v === "videre") { this.peek = false; this.missions.at++; }
      else if (v === "afslør") this.reveal = true;
      else if (v === "slut") { this.missions = null; this.reveal = false; this._evening(); return this._full("stilling"); }
      else { const m = this.missions.l[+v]; m.ok = !m.ok; this._point(m.n, "mission", m.ok ? POINT.mission : -POINT.mission); }
      this._evening();
      this._draw();
    }
    _missionHtml() {
      const M = this.missions, b = (v, t, go) => `<button class="bigb ${go ? "go" : ""}" data-g="opgave" data-v="${v}">${t}</button>`;
      if (!M) return this.st.crew.length < 2 ? `<h2>Hemmelige missioner</h2><p>Skriv først navnene på dem, der er med. I skal være mindst to.</p><button class="bigb go" data-g="luk">Tilbage</button>`
        : `<h2>Hemmelige missioner</h2><p>Send skærmen rundt. Hver person får en mission, som ingen andre må kende. Den skal klares i løbet af aftenen, uden at nogen opdager det.</p>${b("del", `Del ${this.st.crew.length} missioner ud`, 1)}`;
      const m = M.l[M.at];
      if (m) return this.peek ? `<p>${esc(m.n)}, din mission er</p><div class="word" style="font-size:44px">${esc(m.q)}</div><div class="btns">${b("videre", "Forstået, skjul den", 1)}${b("igen", "Prøv igen")}</div>` : `<p>Giv skærmen til</p><p class="who">${esc(m.n)}</p><div class="btns">${b("kig", `Jeg er ${esc(m.n)}`, 1)}${this._wipeBtn("mission")}</div>`;
      if (!this.reveal) return `<h2>Missionerne er i gang</h2><p>Afslør dem sidst på aftenen, og se, hvem der klarede det.</p><div class="btns">${b("afslør", "Afslør missionerne", 1)}<button class="bigb" data-g="luk">Ikke endnu</button>${this._wipeBtn("mission")}</div>`;
      return `<h2>Hvem klarede det?</h2><div class="ms scr">${M.l.map((q, i) => `<button class="${q.ok ? "on" : ""}" data-g="opgave" data-v="${i}"><b>${esc(q.n)}</b><span>${esc(q.q)}</span>${q.ok ? `✓ ${POINT.mission} point` : "Tryk, hvis klaret"}</button>`).join("")}</div><div class="btns">${b("slut", "Se stillingen", 1)}${this._wipeBtn("mission")}</div>`;
    }

    _hero(x, now) {
      const n = dayDiff(now, x.d), el = this.k.hero;
      const [c1, c2] = x.bg.split(",");
      const num = n > 1 ? `<b>${n}</b><span>dage til</span>` : n === 1 ? `<b class="txt">I morgen</b>` : `<b class="txt">${n < 0 ? "God nat" : "I dag"}</b>`;
      if (this._put("hero", `${partyPhoto(x)}<i class="sh"></i><span class="lbl">${n <= 0 ? "Vi fejrer" : "Vi glæder os til"}</span><h2>${esc(x.name)}</h2><div class="when">${x.sub ? esc(x.sub) + " · " : ""}${cap(DAYS[x.d.getDay()])} ${x.d.getDate()}. ${MONTHS[x.d.getMonth()]}</div><div class="num">${num}</div>${partyPhoto(x) ? "" : `<div class="art">${x.icon}</div>`}`)) {
        el.style.background = `linear-gradient(160deg,${c1},${c2})`;
      }
    }
    _planView(x, now) {
      const pl = this._plan(x), today = dayDiff(new Date(now.getTime() - NIGHT * 3600000), x.d) === 0;
      const m = Math.floor((now - x.d) / 60000), i = today ? pl.items.filter((q) => q.m <= m).length - 1 : -1;
      const nx = today && pl.items[i + 1];
      this._put("head", `<div class="hd"><span class="lbl">${today ? "Dagens plan" : "Planen"}</span><span class="muted" style="font-size:12.5px">Tryk på en linje for at rette</span></div>
        <div class="meal"><span>Vi spiser kl.</span><button data-g="mad" data-v="-15" aria-label="Et kvarter før">−</button><b>${clock(mins(pl.dinner))}</b><button data-g="mad" data-v="15" aria-label="Et kvarter senere">+</button></div>
        <div class="nxt">${nx ? `Om ${dur(nx.m - m)}: ${esc(nx.n)}` : today ? "Alt på planen er nået" : `Madlavningen flytter med, når I ændrer spisetiden`}</div>`);
      const changed = this._put("plan", pl.items.map((q, n) => `<button class="pi ${n < i ? "done" : n === i ? "cur" : ""} ${q.rel === 0 ? "eat" : ""}" data-g="ret" data-v="${q.n0}"><time>${clock(q.m)}</time><span>${esc(q.n)}</span><small>${q.rel < 0 ? `${dur(-q.rel)} før` : ""}</small></button>`).join(""));
      if (changed && this._at !== `${x.id}|${i}`) {
        this._at = `${x.id}|${i}`;
        const c = this.k.plan.children[Math.max(0, i)];
        this.k.plan.scrollTop = c ? Math.max(0, c.offsetTop - this.k.plan.offsetTop - 50) : 0;
      }
    }

    // ================================================================ handlinger
    _try(fn) { return fn().catch((e) => this.host._toast(e?.message || "Det lykkedes ikke")); }
    _act(g, v) {
      if (g !== "nulstil") this.sure = "";
      const x = this._cur();
      if (g === "vælg") { this.sel = v; this.update(); }
      else if (g === "stjerne") { const s = this.st.stars; this.st = { ...this.st, stars: s.includes(v) ? s.filter((q) => q !== v) : [...s, v] }; this._save(); }
      else if (g === "mad") this._edit(x, (s) => { const m = (mins(s.dinner) + +v + 1440) % 1440; s.dinner = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; });
      else if (g === "ret" || g === "ny") this._editor(x, g === "ny" ? null : +v);
      else if (g === "slags") { this.draft.kind = v; this._keep(); this._editorDraw(); }
      else if (g === "slet") { const { id, n } = this.draft; this._edit({ ...x, id }, (s) => s.items.splice(n, 1)); this._close(); }
      else if (g === "lys") this._light(x);
      else if (g === "musik") this._try(() => this._musik(x));
      else if (g === "sang") { this.song = { i: x.id === "nytaar" ? SONGS.findIndex((s) => s.ny) : 0, v: 0 }; this._full("sang"); }
      else if (g === "sangvalg") { this.song = { i: +v, v: 0 }; this._draw(); }
      else if (g === "vers") { this.song.v += +v; this._draw(); }
      else if (g === "leg") { if (!this.game.end) this.game = { span: this.game.span }; this._full("leg"); }
      else if (g === "tid") { this.game.span = +v; this._draw(); }
      else if (g === "start") {
        // Slutter et tilfældigt sted i den sidste halvdel af den valgte tid
        this.game = { span: this.game.span, end: Date.now() + this.game.span * 60000 * (0.5 + Math.random() * 0.5), n: 6 };
        this._sound();
        this._draw();
      }
      else if (g === "kast") this._roll();
      else if (g === "slut") { this.game = { span: this.game.span }; this.k.full.classList.remove("bang"); this._draw(); }
      else if (g === "ned") { this._full("ned"); this._fire(); }
      else if (g === "ud") { this.st = { ...this.st, crew: this.st.crew.filter((n) => n !== v), teams: this.st.teams?.map((l) => l.filter((n) => n !== v)) || null }; this._save(); }
      else if (g === "hold") { if (!this._teams()) this._teamAct("bland"); this._full("hold"); }
      else if (g === "holdvalg") this._teamAct(v);
      else if (g === "flyt") this._teamAct("", v);
      else if (g === "foto") this._pickOpen(v);
      else if (g === "fotovalg") this._pickOne(v);
      else if (g === "fotolist") { this.pick.key = this.pick.url = null; this._draw(); }
      else if (g === "zoom") { const k = this.pick; k.z = Math.min(4, Math.max(1, +(k.z + v * 0.3).toFixed(1))); this._pickCrop(); }
      else if (g === "fotook") this._pickSave(true);
      else if (g === "fotostd") this._pickSave(false);
      else if (g === "stilling") this._full("stilling");
      else if (g === "tv") showTv(() => this.hass);
      else if (g === "plus" || g === "minus") { this._point(v, "ret", g === "plus" ? 1 : -1); this._draw(); }
      else if (g === "nulstil") this._wipe(v);
      else if (["sig", "mim", "ord", "hvem"].includes(g)) { this._new(g); this._full("spil"); }
      else if (g === "spil") this._playAct(v);
      else if (g === "mission") { this.reveal = this.peek = false; this._full("mission"); }
      else if (g === "opgave") this._missionAct(v);
      else if (g === "luk") this._close();
    }
    _light(x) {
      const h = this.host, on = h._lightIds().filter((id) => h.v(id) === "on" && !h._isApLed(id));
      if (!on.length) return h._toast("Tænd først de lamper, der skal være med");
      const [hue, sat, pct] = x.light;
      const col = on.filter((id) => h._lightCaps(id).color), rest = on.filter((id) => !col.includes(id));
      if (col.length) h._lightSet(col, { h: hue, s: sat });
      if (rest.some((id) => h._lightCaps(id).white)) h._lightSet(rest, { k: 2200 });
      h._lightSet(on, { b: pct });
      h._toast(`${x.bd ? "Fødselsdagslys" : `Lys til ${x.name}`} på ${on.length} ${on.length === 1 ? "lampe" : "lamper"}`);
    }
    async _musik(x) {
      if (!globalThis.FSMusik) return this.host._toast("Musikken er ikke klar endnu");
      const m = (this.host._music ||= new globalThis.FSMusik(this.host));
      const r = await this.host._sp("search", { q: x.music });
      const it = (r.playlist || []).find((q) => q?.media_content_id);
      if (!it) return this.host._toast("Fandt ingen playliste til festen");
      this.host._toast(`Spiller ${it.title}`);
      await m._playContext(it, { shuffle: true });
    }

    // ---------------------------------------------------------------- ret planen
    _editor(x, n) {
      const s = this.st.plans[x.id] || { dinner: x.dinner, items: x.plan }, it = n == null ? null : s.items[n];
      const rel = it && it.at == null ? it.rel : -30;
      this.draft = { id: x.id, n, name: it?.n || "", kind: it && it.at == null ? (rel > 0 ? "efter" : "før") : "kl", at: it?.at || s.dinner, min: Math.abs(rel) };
      this._full("ret");
    }
    _keep() {
      const f = this.k.full.querySelector("form");
      if (!f) return;
      this.draft.name = f.elements.navn.value;
      if (f.elements.at) this.draft.at = f.elements.at.value;
      if (f.elements.min) this.draft.min = f.elements.min.value;
    }
    _editorDraw() {
      const d = this.draft, b = (k, t) => `<button type="button" data-g="slags" data-v="${k}" class="${d.kind === k ? "on" : ""}">${t}</button>`;
      this.k.full.innerHTML = `<form class="box"><b style="font-size:20px">${d.n == null ? "Tilføj til planen" : "Ret planen"}</b>
        <label>Hvad skal der ske?<input name="navn" value="${esc(d.name)}" maxlength="60" autocomplete="off" required></label>
        <div class="ch">${b("før", "Før maden")}${b("efter", "Efter maden")}${b("kl", "Klokkeslæt")}</div>
        ${d.kind === "kl" ? `<label>Klokken<input name="at" type="time" value="${esc(d.at)}" required></label>` : `<label>Minutter ${d.kind} maden<input name="min" type="number" inputmode="numeric" min="0" max="900" value="${esc(d.min)}" required></label>`}
        <div class="ft">${d.n == null ? "" : `<button type="button" class="del" data-g="slet">Slet</button>`}<button type="button" data-g="luk">Fortryd</button><button class="save">Gem</button></div></form>`;
    }
    _saveItem() {
      this._keep();
      const d = this.draft, n = d.name.trim();
      if (!n) return;
      const min = Math.max(0, Math.min(900, Math.round(+d.min) || 0));
      const it = d.kind === "kl" ? { n, at: d.at } : { n, rel: d.kind === "før" ? -min || 0 : min };
      const x = this._parties().find((q) => q.id === d.id);
      if (x) this._edit(x, (s) => (d.n == null ? s.items.push(it) : (s.items[d.n] = it)));
      this._close();
    }

    // ---------------------------------------------------------------- fuld skærm
    _full(k) {
      this.open = k;
      const el = this.k.full, n = k === "spil" ? this.play.k : ["mission", "leg", "sang", "ned"].includes(k) ? k : k === "stilling" ? "ned" : "";
      el.hidden = false;
      el.className = "full" + (k === "ret" ? " dim" : "") + (n ? " foto" : "");
      el.style.setProperty("--foto", n ? `url("${this._photo(n).src || PHOTO(n)}")` : "none");
      this._draw();
    }
    _close() {
      this.fx?.stop();
      this.open = null;
      cancelAnimationFrame(this._raf);
      this._raf = 0;
      this.k.full.hidden = true;
      this.k.full.innerHTML = "";
      this.update();
      this._tv();
    }
    _draw() {
      this._tv();
      const el = this.k.full, x = `<button class="x" data-g="luk" aria-label="Luk">${I.close}</button>`;
      if (this.open === "ret") return this._editorDraw();
      if (["spil", "mission", "hold", "stilling", "foto"].includes(this.open)) {
        el.innerHTML = `${x}<div class="mid">${this.open === "spil" ? this._playHtml() : this.open === "hold" ? this._teamHtml() : this.open === "stilling" ? this._standHtml() : this.open === "foto" ? this._pickHtml() : this._missionHtml()}</div>`;
        if (this.open === "foto") this._pickWatch();
        this._clock();
      } else if (this.open === "sang") {
        const { i, v } = this.song, s = SONGS[i];
        el.innerHTML = `${x}<div class="songs"><span class="lbl">Sange</span>${SONGS.map((q, n) => `<button data-g="sangvalg" data-v="${n}" class="${n === i ? "on" : ""}">${q.t}</button>`).join("")}</div>
          <div class="verse"><h2>${s.t}<small>${s.by}</small></h2><pre>${esc(s.v[v])}</pre><div class="nav"><button data-g="vers" data-v="-1" ${v ? "" : "disabled"}>${I.prev} Forrige</button><button data-g="vers" data-v="1" ${v < s.v.length - 1 ? "" : "disabled"}>Næste vers ${I.next}</button><span class="muted" style="margin-left:auto;font-size:16px">Vers ${v + 1} af ${s.v.length}</span></div></div>`;
      } else if (this.open === "leg") {
        const g = this.game;
        if (g.over) el.innerHTML = `${x}<div class="mid"><h2 style="font-size:72px">Tiden er gået!</h2><p>Behold de pakker, du har.</p><button class="bigb go" data-g="slut">Spil igen</button></div>`;
        else if (g.end) el.innerHTML = `${x}<div class="mid"><button class="dice" data-g="kast" aria-label="Kast terningen">${die(g.n)}</button><h2 data-svar>${"Tryk på terningen"}</h2><p>En sekser giver en pakke, og en etter giver en udfordring. Når bordet er tomt, tager I fra hinanden. Ingen ved, hvornår tiden er gået.</p><button class="bigb" data-g="slut">Stop spillet</button></div>`;
        else el.innerHTML = `${x}<div class="mid"><h2>Pakkelegen</h2><p>Læg pakkerne på bordet, og vælg, hvor længe spillet højst må vare. Skærmen stopper det på et hemmeligt tidspunkt.</p><div class="ch">${[5, 10, 15, 20].map((m) => `<button data-g="tid" data-v="${m}" class="${g.span === m ? "on" : ""}">${m} min</button>`).join("")}</div><button class="bigb go" data-g="start" style="min-width:300px">Start</button></div>`;
      } else if (this.open === "ned") {
        el.innerHTML = `<canvas></canvas>${x}<div class="mid"><h2 data-n1></h2><div class="cd" data-n2></div><p data-n3></p></div>`;
        this._ny();
      }
    }
    _tick() {
      if (this.open) this.host.lastTouch = Date.now(); // pauseskærmen må ikke lægge sig over sangen eller spillet
      const g = this.game;
      if (g.end && !g.over && Date.now() >= g.end) {
        g.over = true;
        this._full("leg");
        this.k.full.classList.add("bang");
        this._alarm();
      }
      if (this.open === "ned") this._ny();
      if (this.open === "spil") this._clock();
    }
    _clock() {
      const g = this.play, e = this.k.full.querySelector("[data-tid]");
      if (!e) return;
      const s = Math.ceil((g.end - Date.now()) / 1000);
      if (s > 0) return void (e.textContent = mmss(s));
      if (g.step === "twist") { g.tw.late = true; this._alarm(4); return this._draw(); }
      g.step = g.k === "mim" ? 3 : 2;
      if (g.k === "mim") this._mimEnd("r"); else this._lastTurn("ord", g.dots || "");
      this._alarm(4);
      if (this.party && g.score) {
        // Mange rigtige giver dobbelt fest
        this._cheer();
        if (g.score >= 5) this._cheer();
      }
      this._draw();
    }

    // ---------------------------------------------------------------- pakkeleg
    _sound() { try { this.ac ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); this.ac.resume(); } catch (e) {} }
    _alarm(n = 10) {
      if (!this.ac) return;
      for (let i = 0; i < n; i++) {
        const t = this.ac.currentTime + i * 0.35, o = this.ac.createOscillator(), v = this.ac.createGain();
        o.frequency.value = i % 2 ? 660 : 880;
        v.gain.setValueAtTime(0.0001, t);
        v.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
        v.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
        o.connect(v).connect(this.ac.destination);
        o.start(t);
        o.stop(t + 0.34);
      }
    }
    _roll() {
      const d = this.k.full.querySelector(".dice"), t = this.k.full.querySelector("[data-svar]");
      if (!d || d.classList.contains("roll")) return;
      const n = (this.game.n = 1 + Math.floor(Math.random() * 6));
      this._sound(); // iPad'en kan have sat lyden på pause siden start
      t.textContent = "…";
      d.classList.add("roll");
      setTimeout(() => { d.innerHTML = die(n); }, 250);
      setTimeout(() => { d.classList.remove("roll"); t.textContent = n === 6 ? "Seks! Tag en pakke 🎁" : n === 1 ? `Et! Sig »${this._draw1("sig", SIG)}« ${this._draw1("how", HOW)}` : `${n}. Giv terningen videre`; }, 720);
    }

    // ---------------------------------------------------------------- nytår
    _ny() {
      const now = new Date(), jan1 = new Date(now.getFullYear(), 0, 1), fest = now - jan1 < NIGHT * 3600000;
      const to = fest ? jan1 : new Date(now.getFullYear() + 1, 0, 1), s = Math.ceil((to - now) / 1000);
      this.show = fest ? 1 : s <= 3600 ? 0.12 : 0;
      const q = (k) => this.k.full.querySelector(`[data-n${k}]`), put = (e, v) => { if (e && e.textContent !== v) e.textContent = v; };
      const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
      put(q(1), fest ? "Godt nytår" : s <= 10 ? "" : `Så længe er der til ${to.getFullYear()}`);
      put(q(2), fest ? String(to.getFullYear()) : s <= 10 ? String(s) : `${pad(h)}:${pad(m)}:${pad(s % 60)}`);
      put(q(3), fest ? "Skål, og tak for det gamle" : d ? `og ${d} ${d === 1 ? "dag" : "dage"}` : s > 10 && s <= 900 ? "Find champagnen frem, og kravl op på stolen" : "");
      q(2)?.classList.toggle("last", !fest && s <= 10);
    }
    _fire() {
      cancelAnimationFrame(this._raf);
      const cv = this.k.full.querySelector("canvas");
      if (!cv) return;
      const W = (cv.width = 1280), H = (cv.height = 776), c = cv.getContext("2d"), COL = ["#efcd86", "#abd6df", "#b9737b", "#8fb3ad", "#dedcc3"];
      let parts = [], last = performance.now(), wait = 0;
      const step = (t) => {
        if (!cv.isConnected) return void (this._raf = 0);
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        wait -= dt;
        if (this.show && wait <= 0 && parts.length < 700) {
          wait = (0.35 + Math.random() * 0.6) / this.show;
          const x = 120 + Math.random() * (W - 240), y = 80 + Math.random() * 300, col = COL[Math.floor(Math.random() * COL.length)];
          for (let i = 0; i < 70; i++) {
            const a = Math.random() * 6.283, v = 60 + Math.random() * 210;
            parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, k: 0.45 + Math.random() * 0.4, col });
          }
        }
        c.clearRect(0, 0, W, H);
        parts = parts.filter((o) => (o.l -= dt * o.k) > 0);
        for (const o of parts) {
          o.vx *= 1 - dt * 1.1;
          o.vy = o.vy * (1 - dt * 1.1) + 70 * dt;
          c.globalAlpha = o.l;
          c.strokeStyle = o.col;
          c.lineWidth = 5;
          c.lineCap = "round";
          c.beginPath();
          c.moveTo(o.x, o.y);
          c.lineTo((o.x += o.vx * dt), (o.y += o.vy * dt) + 1.5);
          c.stroke();
        }
        this._raf = requestAnimationFrame(step);
      };
      this._raf = requestAnimationFrame(step);
    }
  }
  globalThis.FSFester = FSFester;

  // Stillingen på tv ligger oven på det hele. /familie#tv åbner den direkte
  let tv = null;
  const haHass = () => document.querySelector("home-assistant")?.hass;
  const showTv = (hass = haHass) => {
    if (tv) return;
    tv = new FestTV(hass, Festeffekter, EFFEKTER);
    tv.onclose = () => { tv = null; if (location.hash === "#tv") history.replaceState(null, "", "#fest"); };
  };
  const byHash = () => {
    if (location.hash !== "#tv") return;
    if (haHass()?.connection) showTv(); else setTimeout(byHash, 300);
  };
  addEventListener("hashchange", byHash);
  byHash();
})();
