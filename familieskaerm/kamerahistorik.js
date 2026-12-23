/*
 * Familieskærm – Kamerahistorik
 * Siden Historik under Kameraer: alle optagelser fra UniFi Protect og Arlo pr. dag, opdelt i
 * personer, dyr, køretøjer og anden bevægelse, og afspilning på skærmen.
 * Optagelserne hentes direkte fra Home Assistant og gemmes ikke her.
 * Indlæses af loader.js og bruges af familieskaerm.js som globalThis.FSKameraHistorik.
 */
(() => {
  const TYPER = [
    ["alle", "Alle", "#dedcc3"],
    ["person", "Personer", "#abd6df"],
    ["dyr", "Dyr", "#c9b866"],
    ["bil", "Køretøjer", "#8fb3ad"],
    ["andet", "Anden bevægelse", "#a7a7ad"],
    ["lyd", "Lyd", "#c98f96"],
  ];
  const ENKELT = { person: "Person", dyr: "Dyr", bil: "Køretøj", andet: "Bevægelse", lyd: "Lyd" };
  const FARVE = Object.fromEntries(TYPER.map(([k, , c]) => [k, c]));
  const DAGE = 45; // så langt tilbage kan man bladre
  const SIDE = 60; // rækker ad gangen
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const to = (n) => String(n).padStart(2, "0");
  const dag = (n) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n); };
  const siden = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? "Lige nu" : m < 60 ? `${m} min siden` : m < 2880 ? `${Math.floor(m / 60)} t siden` : `${Math.floor(m / 1440)} dage siden`; };
  const vent = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const dagNavn = (n) => { const d = dag(n); return n === 0 ? "I dag" : n === 1 ? "I går" : ["Søn", "Man", "Tirs", "Ons", "Tors", "Fre", "Lør"][d.getDay()] + `dag ${d.getDate()}/${d.getMonth() + 1}`; };
  const varighed = (s) => (s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ""}` : `${s} s`);

  // "12/22/26 03:48:20 1m 20s Object Detection - Animal, Person" → tidspunkt, længde og typer
  function læsProtect(titel, dato) {
    const m = titel.match(/(\d{1,2}):(\d\d):(\d\d)\s*(AM|PM)?\s+((?:\d+[hms]\s*)+)(.*)$/i);
    if (!m) return null;
    const time = m[4] ? (+m[1] % 12) + (/pm/i.test(m[4]) ? 12 : 0) : +m[1];
    const sek = [...m[5].matchAll(/(\d+)([hms])/g)].reduce((a, [, n, e]) => a + n * { h: 3600, m: 60, s: 1 }[e], 0);
    const [slags, navne = ""] = m[6].split(" - ");
    let typer = ["andet"];
    if (/^audio/i.test(slags)) typer = ["lyd"];
    else if (/^object/i.test(slags))
      typer = [...new Set(navne.split(",").map((n) => (/person|face/i.test(n) ? "person" : /animal/i.test(n) ? "dyr" : /package/i.test(n) ? "andet" : "bil")))];
    return { tid: new Date(dato.getFullYear(), dato.getMonth(), dato.getDate(), time, +m[2], +m[3]).getTime(), sek, typer };
  }
  // Protect gemmer ofte samme hændelse to gange: som bevægelse og som genkendt person, dyr eller køretøj.
  // De slås sammen til én med den genkendte type, og den længste optagelse beholdes
  function saml(poster) {
    const kendte = poster.filter((p) => !["andet", "lyd"].includes(p.typer[0])).map((p) => ({ ...p, fra: p.tid, til: p.tid + p.sek * 1000 }));
    const rest = poster.filter((p) => ["andet", "lyd"].includes(p.typer[0])).filter((p) => {
      if (p.typer[0] === "lyd") return true;
      const k = kendte.find((x) => x.kamera === p.kamera && x.fra < p.tid + p.sek * 1000 && x.til > p.tid);
      if (k && p.sek > k.sek) Object.assign(k, { id: p.id, tid: p.tid, sek: p.sek });
      return !k;
    });
    return [...new Map([...kendte, ...rest].map((p) => [p.id, p])).values()];
  }
  const arloType = (o) => (/person/i.test(o || "") ? "person" : /animal/i.test(o || "") ? "dyr" : /vehicle/i.test(o || "") ? "bil" : "andet");

  // ---- Find det øjeblik i en optagelse, hvor Protects lille billede er taget.
  // Protect oplyser ikke tidspunktet, men billedet er et kvadratisk udsnit af optagelsen og kan derfor genkendes i den
  const FØR = 5; // så mange sekunder før billedet starter afspilningen
  const FB = 384; // bredde på de små gråtonebilleder, der sammenlignes
  const lærred = document.createElement("canvas");
  function gråt(kilde, b, h) {
    lærred.width = b; lærred.height = h;
    const g = lærred.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(kilde, 0, 0, b, h);
    const d = g.getImageData(0, 0, b, h).data, ud = new Uint8Array(b * h);
    for (let i = 0; i < ud.length; i++) ud[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    return ud;
  }
  // Ligheden (-1 til 1) mellem mønstret m (n×n) og feltet i billedet f ved x,y. Hvert spring'te punkt måles
  function lighed(m, n, f, fb, x, y, spring) {
    let a = 0, aa = 0, b = 0, bb = 0, ab = 0, k = 0;
    for (let j = 0; j < n; j += spring)
      for (let i = 0; i < n; i += spring) {
        const u = m[j * n + i], v = f[(y + j) * fb + x + i];
        a += u; aa += u * u; b += v; bb += v * v; ab += u * v; k++;
      }
    const q = Math.sqrt((aa - (a * a) / k) * (bb - (b * b) / k));
    return q > 1 ? (ab - (a * b) / k) / q : 0;
  }
  // Spiller optagelsen hurtigt igennem uden for synet og gemmer små gråtonebilleder
  async function skim(url, stop) {
    const v = document.createElement("video");
    if (!v.requestVideoFrameCallback) return null;
    Object.assign(v, { muted: true, playsInline: true, preload: "auto", src: url });
    v.setAttribute("playsinline", "");
    v.style.cssText = "position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none";
    document.body.append(v);
    try {
      return await new Promise((ok) => {
        const ud = [];
        let h = 0, sidst = Date.now();
        const slut = (x) => { clearInterval(ur); ok(x); };
        const ur = setInterval(() => { if (stop() || Date.now() - sidst > 6000) slut(null); }, 300);
        const billede = (_, m) => {
          sidst = Date.now();
          h ||= Math.round((FB * v.videoHeight) / v.videoWidth);
          if (!ud.length || m.mediaTime - ud[ud.length - 1].t > 0.18) ud.push({ t: m.mediaTime, f: gråt(v, FB, h) });
          v.requestVideoFrameCallback(billede);
        };
        v.requestVideoFrameCallback(billede);
        v.onended = () => slut(ud.length ? { h, ud } : null);
        v.onerror = () => slut(null);
        v.playbackRate = v.defaultPlaybackRate = 8;
        v.play().catch(() => slut(null));
      });
    } finally { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); }
  }
  // → sekunder inde i optagelsen, eller null når billedet ikke kan genkendes
  async function findBillede(url, mini, felt, stop) {
    const s = await skim(url, stop);
    if (!s) return null;
    const { h, ud } = s, mønstre = new Map();
    const mønster = (n) => mønstre.get(n) || (mønstre.set(n, gråt(mini, n, n)), mønstre.get(n));
    // 1) Groft, i en tredjedels størrelse og cirka ét billede i sekundet: hvor i billedet er udsnittet, og hvor stort er det?
    const hb = FB / 3, hh = Math.floor(h / 3);
    let bedst = { l: 0 }, næste = 0;
    for (const b of ud) {
      if (b.t < næste) continue;
      næste = b.t + 0.9;
      const f = new Float32Array(hb * hh);
      for (let y = 0; y < hh; y++) for (let x = 0; x < hb; x++) { const i = y * 3 * FB + x * 3; let sum = 0; for (let k = 0; k < 9; k++) sum += b.f[i + (k % 3) + Math.floor(k / 3) * FB]; f[y * hb + x] = sum / 9; }
      for (let n = 14; n <= hh; n = Math.max(n + 1, Math.round(n * 1.1))) {
        const m = mønster(n), trin = n > 28 ? 2 : 1, spring = n > 40 ? 3 : n > 20 ? 2 : 1;
        for (let y = 0; y <= hh - n; y += trin) for (let x = 0; x <= hb - n; x += trin) { const l = lighed(m, n, f, hb, x, y, spring); if (l > bedst.l) bedst = { l, x, y, n, b }; }
      }
      await vent(0);
      if (stop()) return null;
      if (bedst.l > 0.95) break;
    }
    if (bedst.l < 0.5) return null;
    // 2) Fint: ret udsnittet til i fuld størrelse
    let fin = { l: 0 };
    for (let n = bedst.n * 3 - 12; n <= bedst.n * 3 + 12; n += 2)
      for (let y = bedst.y * 3 - 8; y <= bedst.y * 3 + 8; y += 2)
        for (let x = bedst.x * 3 - 8; x <= bedst.x * 3 + 8; x += 2) {
          if (n < 20 || x < 0 || y < 0 || x + n > FB || y + n > h) continue;
          const l = lighed(mønster(n), n, bedst.b.f, FB, x, y, n > 90 ? 5 : 3);
          if (l > fin.l) fin = { l, x, y, n };
        }
    if (!fin.l) return null;
    // 3) Kameraet står stille, så udsnittet ligger samme sted hele vejen. Baggrunden ligner altid, så der sammenlignes
    // kun dér, hvor Protect har set personen eller dyret (felt, i brøkdele af udsnittet), med lidt luft omkring
    const { x, y, n } = fin, m = mønster(n), [fx, fy, fw, fh] = felt || [0, 0, 1, 1];
    const x0 = Math.max(0, Math.floor((fx - fw * 0.2) * n)), x1 = Math.min(n, Math.ceil((fx + fw * 1.2) * n));
    const y0 = Math.max(0, Math.floor((fy - fh * 0.2) * n)), y1 = Math.min(n, Math.ceil((fy + fh * 1.2) * n));
    let top = { l: 0 };
    for (const b of ud) {
      let a = 0, aa = 0, c = 0, cc = 0, ac = 0, k = 0;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const u = m[j * n + i], v = b.f[(y + j) * FB + x + i]; a += u; aa += u * u; c += v; cc += v * v; ac += u * v; k++; }
      const q = Math.sqrt((aa - (a * a) / k) * (cc - (c * c) / k)), l = q > 1 ? (ac - (a * c) / k) / q : 0;
      if (l > top.l) top = { l, t: b.t };
    }
    return top.l > 0.75 ? Math.round(top.t * 10) / 10 : null;
  }

  const CSS = `
  .kh { position:absolute; inset:0 0 auto 0; height:648px; }
  .kh .card { padding:14px 18px; }
  .kh .f { display:flex; gap:7px; align-items:center; }
  .kh .c { height:34px; padding:0 13px; border-radius:10px; font-size:13.5px; font-weight:600; background:#1a2120; border:1px solid #2e3b38; color:#b9b9bf; white-space:nowrap; }
  .kh .c.on { background:#2b3d39; border-color:#6d8883; color:#fff; }
  .kh .c i { font-style:normal; font-weight:500; opacity:.65; margin-left:5px; }
  .kh .c .p { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:7px; }
  .kh .c:disabled { opacity:.35; }
  .kh .liste { position:absolute; left:10px; right:6px; top:10px; bottom:10px; overflow-y:auto; -webkit-overflow-scrolling:touch; }
  .kh .r { display:flex; width:100%; gap:13px; align-items:center; padding:7px 8px; border-radius:12px; text-align:left; }
  .kh .r.on { background:#2b3d39; }
  .kh .m { flex:none; width:112px; height:63px; border-radius:9px; background:#111; overflow:hidden; }
  .kh .m img { width:100%; height:100%; object-fit:contain; display:block; }
  .kh .r b { font-size:16px; } .kh .r small { display:block; font-size:13px; color:#a7a7ad; margin-top:3px; }
  .kh .t { margin-left:auto; font-size:12.5px; font-weight:600; text-align:right; }
  .kh .tom { padding:30px 14px; color:#a7a7ad; font-size:14.5px; line-height:1.5; text-align:center; }
  .kh .skærm { position:absolute; left:18px; right:18px; top:56px; bottom:18px; border-radius:12px; background:#0b0d0d; overflow:hidden; display:flex; align-items:center; justify-content:center; }
  .khs { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); grid-auto-rows:max-content; align-content:start; gap:6px; height:582px; overflow-y:auto; -webkit-overflow-scrolling:touch; scrollbar-width:none; border-radius:10px; }
  .khs::-webkit-scrollbar { display:none; }
  .khs button { height:92px; position:relative; border-radius:10px; overflow:hidden; background:#111; }
  .khs .m { display:block; height:100%; }
  .khs img { width:100%; height:100%; object-fit:contain; display:block; }
  .khs .n { position:absolute; left:0; right:0; bottom:0; padding:12px 6px 4px; font-size:8.5px; line-height:1.3; font-weight:500; text-align:left; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; background:linear-gradient(transparent,rgba(0,0,0,.85)); }
  .khs .n b { display:block; font-size:9.5px; font-weight:600; }
  .khs .n i { display:inline-block; width:5px; height:5px; border-radius:50%; margin-right:3px; vertical-align:1px; }
  .khs .dag { grid-column:1/-1; align-self:end; padding:0 2px 4px; font-size:13px; font-weight:600; color:#d6d6da; }
  .khs .dag i { font-style:normal; font-weight:400; color:#a7a7ad; margin-left:6px; }
  .khv { display:flex; align-items:center; gap:4px; height:26px; margin-bottom:6px; }
  .khv button { height:26px; padding:0 8px; border-radius:9px; font-size:12px; color:#a7a7ad; border:1px solid transparent; white-space:nowrap; }
  .khv button.on { background:#2b3d39; border-color:#6d8883; color:#fff; }
  .khv button i { display:inline-block; width:7px; height:7px; border-radius:50%; margin-right:5px; }
  .khs .tom { grid-column:1/-1; padding:20px 0; color:#a7a7ad; font-size:13.5px; }
  .kh video { width:100%; height:100%; object-fit:contain; display:block; }`;

  class Historik {
    constructor(host) {
      Object.assign(this, { host, dage: 0, type: "alle", kamera: "", vis: SIDE, valgt: null, poster: [], fejl: [], henter: false, tur: 0, hentet: 0, lyd: false });
      this.signeret = new Map();
      this.tider = new Map(); // id → sekunder inde i optagelsen, hvor det lille billede er taget (null = ukendt)
      try { this.tider = new Map(JSON.parse(localStorage.getItem("fs_kamera_tider2") || "[]")); } catch (e) { /* starter forfra */ }
    }
    ws(besked) { return this.host._hass.callWS(besked); }

    // Kaldes ved hver gentegning af skærmen. Siden beholder sin egen DOM, så videoen ikke starter forfra
    mount(parent, kameraer) {
      this.kameraer = kameraer;
      if (!this.root) this.byg();
      if (this.root.parentNode !== parent) {
        parent.replaceChildren(this.root);
        this.hent();
        if (this.venter) this.afspil(this.venter);
        this.venter = null;
      } else if (this.dage === 0 && !this.henter && Date.now() - this.hentet > 60000) this.hent(true);
    }
    // Åbn siden på et bestemt kamera, eventuelt med en bestemt optagelse (id fra de små billeder)
    vælg(kamera, id) {
      const p = id && this.kendte?.get(id);
      const dage = p ? Math.max(0, Math.min(DAGE, Math.round((dag(0) - new Date(p.tid).setHours(0, 0, 0, 0)) / 864e5))) : 0;
      Object.assign(this, { kamera: p?.kamera || kamera || "", type: "alle", dage, vis: SIDE, valgt: null, venter: p || null });
      if (this.root) this.afspil(null);
    }

    byg() {
      this.root = document.createElement("div");
      this.root.className = "kh";
      this.root.innerHTML = `<style>${CSS}</style>
        <div class="card" style="left:0;top:0;width:1248px;height:104px"><div class="f typer"></div><div class="f kameraer" style="margin-top:8px"></div></div>
        <div class="card" style="left:0;top:112px;width:470px;height:536px"><div class="liste"></div></div>
        <div class="card" style="left:478px;top:112px;width:770px;height:536px"><div class="between titel" style="height:30px"></div><div class="skærm"></div></div>`;
      this.root.addEventListener("click", (e) => {
        const b = e.target.closest("[data-k]");
        if (!b) return;
        const { k, v } = b.dataset;
        if (k === "type") { this.type = v; this.vis = SIDE; if (v === "lyd" && !this.lyd) return this.hent(); }
        else if (k === "kamera") { this.kamera = v; this.vis = SIDE; }
        else if (k === "dag") { this.dage = Math.max(0, Math.min(DAGE, this.dage + +v)); this.vis = SIDE; return this.hent(); }
        else if (k === "flere") this.vis += SIDE;
        else if (k === "spil") return this.afspil(this.poster.find((p) => p.id === v));
        this.tegn(k !== "flere");
      });
      this.øje = new IntersectionObserver((r) => r.forEach((x) => { if (x.isIntersecting) { this.øje.unobserve(x.target); this.miniature(x.target); } }), { root: this.root.querySelector(".liste"), rootMargin: "200px" });
      this.afspil(null);
    }

    async hent(stille) {
      const tur = ++this.tur, dage = this.dage, dato = dag(dage), lyd = this.type === "lyd";
      this.henter = true;
      if (!stille) { this.poster = []; this.fejl = []; this.lyd = false; this.tegn(true); }
      const fejl = [];
      const dele = await Promise.all([
        this.protect(dato, lyd || this.lyd).catch((e) => (console.warn("Familieskærm: Protect-historik", e), fejl.push("Protect"), [])),
        ...this.kameraer.filter((c) => c.source === "Arlo").map((c) => this.arlo(c, dato).catch((e) => (console.warn("Familieskærm: Arlo-historik", e), fejl.push(c.name), []))),
      ]);
      if (tur !== this.tur) return; // en nyere hentning er i gang
      if (stille && fejl.length) { this.henter = false; this.hentet = Date.now(); return; } // behold det, der allerede vises
      Object.assign(this, { poster: dele.flat().sort((a, b) => b.tid - a.tid), fejl, henter: false, hentet: Date.now(), lyd: lyd || this.lyd });
      this.tegn();
    }

    async protect(dato, lyd) {
      const mine = this.kameraer.filter((c) => c.source !== "Arlo");
      if (!mine.length) return [];
      const rod = (await this.ws({ type: "media_source/browse_media", media_content_id: "media-source://unifiprotect" })).children || [];
      const H = this.host._hass;
      const dele = await Promise.all(
        mine.flatMap((c) => {
          const enhed = H.devices?.[H.entities?.[c.entity]?.device_id];
          const mappe = rod.find((m) => [enhed?.name, enhed?.name_by_user, c.name].includes(m.title));
          if (!mappe) return [];
          return ["motion", "smart", ...(lyd ? ["audio"] : [])].map(async (slags) => {
            const r = await this.ws({ type: "media_source/browse_media", media_content_id: `${mappe.media_content_id}:${slags}:range:${dato.getFullYear()}:${dato.getMonth() + 1}:${dato.getDate()}` });
            return (r.children || []).map((x) => {
              const l = læsProtect(x.title, dato);
              return l && { ...l, id: x.media_content_id, kamera: c.entity, navn: c.name, mini: x.thumbnail, sign: true };
            });
          });
        })
      );
      return saml(dele.flat().filter(Boolean));
    }

    async arlo(c, dato) {
      const fra = dato.getTime(), til = new Date(dato.getFullYear(), dato.getMonth(), dato.getDate() + 1).getTime();
      // Hele biblioteket kommer i ét svar, så det genbruges i et minut, når flere dage hentes
      this.bibliotek ||= new Map();
      let b = this.bibliotek.get(c.entity);
      if (!b || Date.now() - b.fra > 60000) {
        b = { fra: Date.now(), svar: this.ws({ type: "aarlo_library", entity_id: c.entity, at_most: 5000 }) };
        this.bibliotek.set(c.entity, b);
        b.svar.catch(() => this.bibliotek.delete(c.entity));
      }
      const r = await b.svar;
      return (r.videos || [])
        .filter((v) => v.created_at >= fra && v.created_at < til)
        .map((v) => ({ id: `${c.entity}:${v.created_at}`, tid: v.created_at, sek: Math.round(v.duration || 0), typer: [arloType(v.object)], kamera: c.entity, navn: c.name, mini: v.thumbnail, url: v.url }));
    }

    // Videoklip på siden Kameraer: øverst et udvalg fra det seneste døgn og derunder alle klip, dag for dag.
    // Ældre dage hentes, når der rulles ned. Elementet genbruges, så billederne ikke blinker
    billeder(parent, kameraer) {
      this.kameraer = kameraer;
      if (!this.små) {
        Object.assign(this, { små: [], kendte: new Map(), dagene: new Map(), slags: "", småTop: 0 });
        this.småEl = document.createElement("div");
        this.småEl.innerHTML = `<style>${CSS}</style><div class="khv"></div><div class="khs"><div class="tom">Henter klip …</div></div>`;
        this.boks = this.småEl.querySelector(".khs");
        this.boks.addEventListener("scroll", () => { if (this.boks.isConnected) this.småTop = this.boks.scrollTop; }, { passive: true });
        this.småEl.querySelector(".khv").addEventListener("click", (e) => {
          const b = e.target.closest("[data-slags]");
          if (!b) return;
          this.slags = this.slags === b.dataset.slags ? "" : b.dataset.slags;
          this.tegnSmå();
        });
        // Billeder hentes, når de nærmer sig, og slippes igen, når de er langt væk, så hukommelsen ikke fyldes
        this.nær = new IntersectionObserver((r) => r.forEach(({ target: m, isIntersecting: ja }) => {
          if (!this.boks.isConnected) return;
          m.nær = ja;
          clearTimeout(m.om);
          if (ja) {
            // Rulles der hurtigt forbi, hentes billedet slet ikke. Ellers venter de synlige bag i en lang kø
            if (!m.firstChild) m.om = setTimeout(() => this.miniature(m, this.kendte), 150);
          } else {
            if (m.henter) m.henter.src = "";
            m.henter = null;
            m.replaceChildren();
          }
        }), { root: this.boks, rootMargin: "300px" });
        this.bund = new IntersectionObserver((r) => { if (r.some((x) => x.isIntersecting)) this.næsteDag(); }, { root: this.boks, rootMargin: "700px" });
      }
      if (this.småEl.parentNode !== parent) {
        const top = this.småTop;
        parent.replaceChildren(this.småEl);
        if (top) { this.boks.scrollTop = top; this.boks._fsTop = this.boks.scrollTop; }
      }
      // Har ingen rørt skærmen i 5 minutter, vises de nyeste klip igen
      if (this.småTop && Date.now() - (this.host.lastTouch || 0) > 3e5) { this.boks.scrollTop = this.småTop = 0; }
      const minut = Math.floor(Date.now() / 60000);
      if (minut !== this.minut) {
        this.minut = minut;
        this.boks.querySelectorAll("[data-t]").forEach((b) => { const t = siden(+b.dataset.t); if (b.textContent !== t) b.textContent = t; });
      }
      if (this.nyt && this.småTop < 40) this.tegnSmå(); // nye klip venter, til man er tilbage ved toppen
      if (!this.småHenter && Date.now() - (this.småTid || 0) > 120000) this.hentSmå();
      else if (this.små.length) this.forbered();
    }
    // Alle klip fra dagen for n dage siden. Afsluttede dage hentes kun én gang
    async hentDag(n, frisk) {
      const nøgle = dag(n).getTime(), gemt = this.dagene.get(nøgle);
      if (gemt && !frisk) return gemt;
      let fejl = false;
      const nej = (e) => (console.warn("Familieskærm: videoklip", e), (fejl = true), []);
      const dele = await Promise.all([this.protect(dag(n)).catch(nej), ...this.kameraer.filter((c) => c.source === "Arlo").map((c) => this.arlo(c, dag(n)).catch(nej))]);
      const klip = dele.flat().filter((p) => p.mini && p.typer[0] !== "lyd").sort((a, b) => b.tid - a.tid);
      klip.forEach((p) => { p.lille = true; this.kendte.set(p.id, p); });
      if (fejl) klip.fejl = true;
      if (!fejl || !gemt) this.dagene.set(nøgle, klip);
      if (fejl && !frisk) this.dagene.delete(nøgle);
      return this.dagene.get(nøgle) || klip;
    }
    async hentSmå() {
      this.småHenter = true;
      const [idag, igår] = await Promise.all([this.hentDag(0, true), this.hentDag(1, true)]);
      Object.assign(this, { småHenter: false, småTid: Date.now() });
      const alle = [...idag, ...igår].filter((p) => p.tid > Date.now() - 864e5);
      if (!alle.length && (idag.fejl || igår.fejl) && this.små.length) return; // behold de klip, der allerede vises
      // Udvalget: samme kamera og type inden for 10 minutter vises kun én gang
      const tynd = (liste, ms) => liste.reduce((ud, p) => (ud.some((q) => q.kamera === p.kamera && q.typer[0] === p.typer[0] && q.tid - p.tid < ms) ? ud : [...ud, p]), []);
      const kendte = tynd(alle.filter((p) => p.typer[0] !== "andet"), 6e5).slice(0, 24);
      // Er der få personer og dyr, fyldes felterne op med anden bevægelse
      const andet = kendte.length < 24 ? tynd(alle.filter((p) => p.typer[0] === "andet"), 18e5).slice(0, 24 - kendte.length) : [];
      this.små = [...kendte, ...andet].sort((a, b) => b.tid - a.tid);
      const nu = [...this.små, ...idag].map((p) => p.id).join();
      if (nu !== this.vist) {
        this.vist = nu;
        if (this.småTop < 40) this.tegnSmå(); else this.nyt = true;
      }
      this.forbered();
    }
    felter(klip) {
      return klip.map((p) => {
        const t = new Date(p.tid);
        return `<button data-a="camlog" data-v="${esc(p.kamera)}" data-p="${esc(p.id)}" aria-label="${esc(`${ENKELT[p.typer[0]]}, ${p.navn}`)}"><span class="m" data-m="${esc(p.id)}"></span><span class="n"><b data-t="${p.tid}">${siden(p.tid)}</b>${p.typer.map((x) => `<i style="background:${FARVE[x]}"></i>`).join("")}${to(t.getHours())}.${to(t.getMinutes())} ${esc(p.navn)}</span></button>`;
      }).join("");
    }
    tilføj(html) {
      this.bund.disconnect();
      this.boks.querySelector(".bund")?.remove();
      const t = document.createElement("template");
      t.innerHTML = html;
      t.content.querySelectorAll(".m").forEach((m) => this.nær.observe(m));
      this.boks.append(t.content);
    }
    // Bunden af listen: når den nærmer sig, hentes næste dag
    sætBund() {
      this.tilføj(`<div class="tom bund">Henter flere klip …</div>`);
      this.bund.observe(this.boks.querySelector(".bund"));
    }
    tegnSmå() {
      this.nyt = false;
      this.liste = (this.liste || 0) + 1;
      Object.assign(this, { næste: 0, tomme: 0, henterDag: false });
      this.småEl.querySelector(".khv").innerHTML = `<span class="lbl" style="margin-right:auto">Videoklip</span>` +
        [["person", "Person"], ["dyr", "Dyr"], ["bil", "Køretøj"], ["andet", "Andet"]].map(([k, t]) => `<button data-slags="${k}" class="${k === this.slags ? "on" : ""}" aria-pressed="${k === this.slags}"><i style="background:${FARVE[k]}"></i>${t}</button>`).join("");
      this.nær.disconnect();
      this.boks.replaceChildren();
      this.boks.scrollTop = this.småTop = 0;
      if (!this.slags) this.tilføj(this.felter(this.små));
      this.sætBund();
    }
    async næsteDag() {
      if (this.henterDag) return;
      this.henterDag = true;
      const liste = this.liste, n = this.næste;
      const alle = await this.hentDag(n);
      if (liste !== this.liste) return; // listen er tegnet om imens
      this.henterDag = false;
      if (alle.fejl && !alle.length) return this.tilføj(`<div class="tom bund">Klippene kunne ikke hentes. Prøv igen om lidt</div>`);
      this.næste = n + 1;
      this.tomme = alle.length ? 0 : this.tomme + 1;
      const klip = this.slags ? alle.filter((p) => p.typer.includes(this.slags)) : alle;
      if (klip.length) this.tilføj(`<div class="dag" style="padding-top:${this.boks.childElementCount > 1 ? 12 : 0}px">${this.slags ? "" : "Alle klip · "}${this.slags ? dagNavn(n) : dagNavn(n).toLowerCase()}<i>${klip.length}</i></div>${this.felter(klip)}`);
      // Fem dage i træk uden klip betyder, at der ikke er gemt mere
      if (this.tomme >= 5 || this.næste > DAGE) return this.tilføj(`<div class="tom bund" style="text-align:center">Der er ikke gemt ældre klip</div>`);
      this.sætBund();
    }
    // Finder øjeblikket på forhånd for de billeder, der er fremme på skærmen, så et tryk virker med det samme
    async forbered() {
      if (this.forbereder) return;
      this.forbereder = true;
      const fri = () => this.småEl.isConnected && !document.hidden;
      for (const p of this.små.slice(0, 24)) {
        if (!p.sign || this.tider.has(p.id)) continue;
        await vent(1500);
        if (!fri()) break;
        let url;
        try { url = await this.klip(p); await this.øjeblik(p, url, () => !fri()); } catch (e) { /* prøves igen næste gang */ }
        if (url) URL.revokeObjectURL(url);
      }
      this.forbereder = false;
    }
    async øjeblik(p, url, stop) {
      if (this.tider.has(p.id)) return this.tider.get(p.id);
      const svar = await fetch((await this.ws({ type: "auth/sign_path", path: p.mini.split("?")[0], expires: 600 })).path);
      if (!svar.ok) throw new Error(`Protect svarede ${svar.status}`);
      const fil = await svar.blob(), mini = new Image(), lok = URL.createObjectURL(fil);
      let t;
      try {
        mini.src = lok;
        await mini.decode();
        // Protect skriver i selve billedfilen, hvor i billedet personen eller dyret er
        const f = (await fil.slice(0, 4096).text()).match(/"bbox":(\{[^}]*\})/), o = f && JSON.parse(f[1]);
        const felt = o && [o.x / mini.naturalWidth, o.y / mini.naturalHeight, o.width / mini.naturalWidth, o.height / mini.naturalHeight];
        t = await findBillede(url, mini, felt?.every((z) => z >= 0) ? felt : null, stop);
      } finally { URL.revokeObjectURL(lok); }
      if (stop()) return null;
      this.tider.set(p.id, t);
      if (this.tider.size > 150) this.tider.delete(this.tider.keys().next().value);
      try { localStorage.setItem("fs_kamera_tider2", JSON.stringify([...this.tider])); } catch (e) { /* huskes kun, til siden genindlæses */ }
      return t;
    }
    // Henter Protect-optagelsen, så der kan springes i den. Fra de små billeder tages lidt med før hændelsen
    async klip(p) {
      let vej = (await this.ws({ type: "media_source/resolve_media", media_content_id: p.id })).url;
      const dele = vej.split("?")[0].split("/"), n = dele.length;
      if (p.lille && dele[n - 5] === "video") {
        const iso = (t) => encodeURIComponent(new Date(t).toISOString().replace(/\.\d+Z$/, "+00:00"));
        const fra = (p.fra ?? p.tid) - (FØR + 1) * 1000;
        dele[n - 2] = iso(fra);
        dele[n - 1] = iso(Math.min(fra + 180000, Math.max(p.til || 0, p.tid + p.sek * 1000) + 1000));
        vej = (await this.ws({ type: "auth/sign_path", path: dele.join("/"), expires: 600 })).path;
      } else if (p.sek > 180) return vej; // lange optagelser afspilles direkte
      const svar = await fetch(vej);
      if (!svar.ok) throw new Error(`Protect svarede ${svar.status}`);
      return URL.createObjectURL(await svar.blob());
    }

    async miniature(m, kendte) {
      const p = kendte ? kendte.get(m.dataset.m) : this.poster.find((x) => x.id === m.dataset.m);
      if (!p?.mini) return;
      try {
        let src = p.mini;
        if (p.sign) {
          const gemt = this.signeret.get(p.id);
          if (gemt && Date.now() - gemt.fra < 3e6) src = gemt.src; // signaturen gælder i en time
          else this.signeret.set(p.id, { src: (src = (await this.ws({ type: "auth/sign_path", path: p.mini, expires: 3600 })).path), fra: Date.now() });
        }
        if (kendte && !m.nær) return; // rullet væk imens
        const i = new Image();
        if (kendte) m.henter = i;
        i.onload = () => { if (!kendte || m.nær) m.replaceChildren(i); };
        i.onerror = () => { if (i.getAttribute("src")) this.signeret.delete(p.id); }; // tom src = afbrudt med vilje
        i.src = src;
      } catch (e) { /* uden miniature vises feltet bare mørkt */ }
    }

    async afspil(p) {
      this.valgt = p?.id || null;
      const nr = (this.spil = (this.spil || 0) + 1);
      const skærm = this.root.querySelector(".skærm"), titel = this.root.querySelector(".titel");
      this.root.querySelectorAll(".r").forEach((r) => r.classList.toggle("on", r.dataset.v === this.valgt));
      skærm.querySelector("video")?.pause();
      if (!p) {
        titel.innerHTML = `<span class="lbl">Afspilning</span>`;
        skærm.innerHTML = `<div class="tom">Tryk på en optagelse til venstre for at se den her</div>`;
        return;
      }
      const t = new Date(p.tid);
      titel.innerHTML = `<b style="font-size:16px">${esc(p.navn)} · kl. ${to(t.getHours())}.${to(t.getMinutes())}</b><span class="muted" style="font-size:13.5px">${p.typer.map((x) => ENKELT[x]).join(" og ")} · ${varighed(p.sek)}</span>`;
      skærm.innerHTML = `<div class="tom">Henter optagelsen …</div>`;
      const fejl = () => { if (nr === this.spil) skærm.innerHTML = `<div class="tom">Optagelsen kunne ikke hentes. Den kan være slettet.</div>`; };
      try {
        const url = p.url || (await this.klip(p));
        const smid = () => url.startsWith("blob:") && URL.revokeObjectURL(url);
        if (nr !== this.spil) return smid();
        let start = 0;
        if (p.lille && p.sign) {
          if (!this.tider.has(p.id)) skærm.innerHTML = `<div class="tom">Finder øjeblikket på billedet …</div>`;
          start = Math.max(0, ((await this.øjeblik(p, url, () => nr !== this.spil).catch(() => null)) || 0) - FØR);
          if (nr !== this.spil) return smid();
        }
        const v = document.createElement("video");
        Object.assign(v, { controls: true, playsInline: true, autoplay: true, muted: true, src: url });
        v.setAttribute("playsinline", "");
        if (start) v.addEventListener("loadedmetadata", () => { v.currentTime = start; }, { once: true });
        this.smid?.();
        this.smid = smid;
        // Arlos nyeste kamera optager i et format (HEVC), som nogle computere kun afspiller lyden af
        v.addEventListener("playing", () => { if (!v.videoWidth && nr === this.spil) titel.lastElementChild.textContent = "Kun lyd her: browseren kan ikke vise dette videoformat. Prøv på iPad'en"; }, { once: true });
        v.addEventListener("error", fejl);
        v.addEventListener("timeupdate", () => { if (v.isConnected) this.host.lastTouch = Date.now(); }); // pauseskærmen venter, mens der afspilles
        skærm.replaceChildren(v);
      } catch (e) { fejl(); }
    }

    tegn(top) {
      const navn = dagNavn(this.dage);
      const her = this.poster.filter((p) => !this.kamera || p.kamera === this.kamera);
      const passer = (p, t) => (t === "alle" ? !p.typer.includes("lyd") : p.typer.includes(t));
      const antal = (t) => (this.henter && !this.poster.length) || (t === "lyd" && !this.lyd) ? "" : `<i>${her.filter((p) => passer(p, t)).length}</i>`;
      this.root.querySelector(".typer").innerHTML =
        TYPER.map(([k, t, c]) => `<button class="c ${k === this.type ? "on" : ""}" data-k="type" data-v="${k}"><span class="p" style="background:${c}"></span>${t}${antal(k)}</button>`).join("") +
        `<span style="flex:1"></span><button class="c" data-k="dag" data-v="1" aria-label="Dagen før" ${this.dage >= DAGE ? "disabled" : ""}>‹</button><b style="min-width:104px;text-align:center;font-size:15px">${navn}</b><button class="c" data-k="dag" data-v="-1" aria-label="Dagen efter" ${this.dage ? "" : "disabled"}>›</button>`;
      this.root.querySelector(".kameraer").innerHTML = [{ entity: "", name: "Alle kameraer" }, ...this.kameraer]
        .map((c) => `<button class="c ${c.entity === this.kamera ? "on" : ""}" data-k="kamera" data-v="${esc(c.entity)}">${esc(c.name)}</button>`).join("");
      const alle = her.filter((p) => passer(p, this.type)), liste = this.root.querySelector(".liste"), y = liste.scrollTop;
      const mangler = this.fejl.length ? `<div class="tom" style="padding:8px 14px;color:#c98f96">Kunne ikke hente fra ${esc(this.fejl.join(" og "))}</div>` : "";
      liste.innerHTML =
        mangler +
        (alle.length
          ? alle.slice(0, this.vis).map((p) => {
              const t = new Date(p.tid);
              return `<button class="r ${p.id === this.valgt ? "on" : ""}" data-k="spil" data-v="${esc(p.id)}"><span class="m" data-m="${esc(p.id)}"></span><span><b>${to(t.getHours())}.${to(t.getMinutes())}</b><small>${esc(p.navn)}</small></span><span class="t">${p.typer.map((x) => `<span style="color:${FARVE[x]}">${ENKELT[x]}</span>`).join("<br>")}<small style="font-weight:400">${varighed(p.sek)}</small></span></button>`;
            }).join("") + (alle.length > this.vis ? `<button class="c" data-k="flere" style="display:block;margin:10px auto">Vis flere (${alle.length - this.vis})</button>` : "")
          : `<div class="tom">${this.henter ? "Henter optagelser …" : "Ingen optagelser denne dag med det valgte filter"}</div>`);
      liste.scrollTop = top ? 0 : y;
      this.øje.disconnect();
      liste.querySelectorAll(".m").forEach((m) => this.øje.observe(m));
    }
  }
  globalThis.FSKameraHistorik = Historik;
})();
