/*
 * Familieskærm – stillingen på tv
 * Åbnes med /familie#tv på den computer, der er sat til tv'et, eller med knappen »Vis på tv« under Stilling.
 * iPad'en, der spilles på, sender stillingen gennem Home Assistant (data på brugeren, så begge skærme skal være
 * logget ind som den samme). Ord og opgaver sendes aldrig med, så tv'et kan ikke afsløre dem.
 */
export const TVKEY = "familie_fester_tv";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const GAME = { ord: "Forbudte ord", mim: "Mim" };
const SIGN = { g: "✓", y: "»", r: "✕" };
const WORDS = { ord: ["Gættet", "Sprunget over", "Forkert"], mim: ["Gættet", "Givet op", "Tiden gik"] };
const COL = ["#885359", "#5d7671"], DOT = ["#c98088", "#8fb3ad"];

const CSS = `
  :host { all:initial; position:fixed; inset:0; z-index:100000; background:linear-gradient(#0d1618,#24383a); overflow:hidden; font-family:Poppins,Inter,"Segoe UI",system-ui,sans-serif; color:#f4f2e8; }
  * { box-sizing:border-box; margin:0; }
  .s { position:absolute; left:0; top:0; width:1920px; height:1080px; transform-origin:0 0; padding:44px 72px; display:flex; flex-direction:column; gap:32px; }
  .top { display:flex; align-items:center; justify-content:space-between; font-size:34px; font-weight:600; height:52px; flex:none; }
  .top span { color:#dedcc3; font-weight:400; }
  .main { display:grid; grid-template-columns:1fr 520px 1fr; gap:36px; flex:1; min-height:0; }
  .main.rest { grid-template-columns:480px 480px 1fr; }
  .main.solo { grid-template-columns:1fr 520px 1fr; } .main.solo.rest { grid-template-columns:1fr; }
  .team { border-radius:36px; padding:30px; text-align:center; display:flex; flex-direction:column; justify-content:center; position:relative; min-width:0; }
  .team h2 { font-size:46px; font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .team b { font-size:270px; line-height:1.05; font-weight:700; font-variant-numeric:tabular-nums; }
  .team b.w { font-size:200px; line-height:1.4; }
  .team p { font-size:34px; }
  .team.on { box-shadow:0 0 0 8px #dcc76a; }
  .team .tag { position:absolute; top:-24px; left:50%; transform:translateX(-50%); background:#dcc76a; color:#14191a; font-size:30px; font-weight:600; border-radius:30px; padding:4px 30px; white-space:nowrap; }
  .mid { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; min-height:0; }
  .mid svg { height:440px; flex:none; }
  .time { font-size:120px; font-weight:700; line-height:1; font-variant-numeric:tabular-nums; color:#efe3a6; white-space:nowrap; }
  .time.txt { font-size:46px; font-weight:600; padding:24px 0; }
  .time.low { color:#ff8f85; }
  .list { background:#1b282a; border-radius:36px; padding:14px 34px; display:grid; align-content:center; column-gap:56px; min-width:0; }
  .list.two { grid-template-columns:1fr 1fr; }
  .row { display:flex; align-items:center; gap:20px; font-size:34px; line-height:1.3; padding:5px 12px; border-bottom:2px solid #ffffff1c; min-width:0; }
  .row i { flex:none; width:26px; height:26px; border-radius:50%; }
  .row span { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .row b { font-size:36px; font-weight:700; }
  .turn { background:#1b282a; border-radius:30px; padding:26px 40px; display:flex; align-items:center; gap:44px; flex:none; min-height:160px; }
  .n { font-size:48px; font-weight:600; line-height:1.15; white-space:nowrap; } .n small { display:block; font-size:28px; font-weight:400; color:#dedcc3; }
  .dots { display:flex; gap:16px; flex:1; min-width:0; }
  .d { width:72px; height:72px; flex:none; border-radius:18px; display:grid; place-items:center; font-size:44px; line-height:1; font-weight:700; color:#10191a; }
  .g { background:#63c07c; } .y { background:#efc94c; } .r { background:#e0584f; color:#fff; } .e { border:3px dashed #ffffff40; }
  .new { animation:pop .5s cubic-bezier(.3,1.8,.5,1); } @keyframes pop { from { transform:scale(0); } }
  .k { font-size:30px; text-align:right; white-space:nowrap; } .k b { display:block; font-size:40px; color:#efe3a6; }
  .leg { display:flex; gap:44px; font-size:28px; color:#dedcc3; justify-content:center; height:42px; flex:none; }
  .leg i { display:inline-block; width:26px; height:26px; border-radius:7px; vertical-align:-3px; margin-right:12px; }
  .next { background:#a6984f; color:#14191a; border-radius:30px; padding:18px 44px; font-size:42px; font-weight:600; display:flex; justify-content:space-between; gap:40px; flex:none; white-space:nowrap; }
  .wait { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:26px; font-size:36px; } .wait h2 { font-size:80px; font-weight:700; }
  .fx { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
  .tools { position:absolute; right:24px; top:24px; display:flex; gap:12px; opacity:0; transition:opacity .3s; }
  .tools.on { opacity:1; }
  .tools button { font:600 18px Poppins,sans-serif; color:#f4f2e8; background:#2c3f3f; border:0; border-radius:14px; padding:14px 22px; cursor:pointer; }
`;

// f = hvor meget sand der er tilbage foroven, 0–1
const glass = `<svg viewBox="0 0 360 520"><defs><linearGradient id="gl"><stop stop-color="#abd6df" stop-opacity=".38"/><stop offset=".5" stop-color="#abd6df" stop-opacity=".1"/><stop offset="1" stop-color="#abd6df" stop-opacity=".3"/></linearGradient><linearGradient id="wd" x2="0" y2="1"><stop stop-color="#cdbb68"/><stop offset="1" stop-color="#8b7d3c"/></linearGradient><linearGradient id="sa"><stop stop-color="#f3dc85"/><stop offset="1" stop-color="#d3ae45"/></linearGradient>
  <clipPath id="c"><path d="M70,50H290C290,160 200,215 187,258V262C200,305 290,360 290,470H70C70,360 160,305 173,262V258C160,215 70,160 70,50Z"/></clipPath></defs>
  <g clip-path="url(#c)"><rect width="360" height="520" fill="url(#gl)"/><path data-op fill="url(#sa)"/><rect data-fald x="176" y="250" width="8" height="220" fill="#e8cc6c"/><path data-ned fill="url(#sa)"/></g>
  <path d="M70,50H290C290,160 200,215 187,258V262C200,305 290,360 290,470H70C70,360 160,305 173,262V258C160,215 70,160 70,50Z" fill="none" stroke="#dff0f4" stroke-opacity=".75" stroke-width="5"/><path d="M95,80C98,140 130,175 150,205" stroke="#fff" stroke-opacity=".55" stroke-width="9" fill="none" stroke-linecap="round"/>
  <rect x="40" y="18" width="280" height="34" rx="14" fill="url(#wd)"/><rect x="40" y="468" width="280" height="34" rx="14" fill="url(#wd)"/></svg>`;

export class FestTV {
  // hass kan skifte undervejs, så den hentes hver gang. Fx = Festeffekter
  constructor(hass, Fx, effects) {
    Object.assign(this, { hass, Fx, effects, s: null, skew: 0, skews: [] });
    this.el = document.createElement("div");
    this.root = this.el.attachShadow({ mode: "open" });
    this.root.innerHTML = `<style>${CSS}</style><div class="s"></div><div class="tools"><button data-t="fuld">Fuld skærm</button><button data-t="luk">Luk</button></div>`;
    this.stage = this.root.querySelector(".s");
    this.tools = this.root.querySelector(".tools");
    this.root.addEventListener("click", (e) => {
      const t = e.target.closest?.("[data-t]")?.dataset.t;
      if (t === "luk") return this.close();
      if (t === "fuld") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
    });
    // Knapperne vises kun, når musen flyttes, så de ikke står på tv'et
    const show = () => { this.tools.classList.add("on"); this.el.style.cursor = ""; clearTimeout(this._hide); this._hide = setTimeout(() => { this.tools.classList.remove("on"); this.el.style.cursor = "none"; }, 3000); };
    this.el.addEventListener("pointermove", show);
    this.el.addEventListener("pointerdown", show);
    this._fit = () => {
      const w = innerWidth, h = innerHeight, z = Math.min(w / 1920, h / 1080);
      this.stage.style.transform = `translate(${(w - 1920 * z) / 2}px,${(h - 1080 * z) / 2}px) scale(${z})`;
    };
    addEventListener("resize", this._fit);
    document.body.appendChild(this.el);
    this._fit();
    show();
    this._draw();
    this._ur = setInterval(() => this._clock(), 200);
    this._listen();
  }
  async _listen() {
    try {
      const u = await this.hass().connection.subscribeMessage((m) => this._got(m?.value), { type: "frontend/subscribe_user_data", key: TVKEY });
      this.gone ? u() : (this._un = u);
    } catch (e) {
      console.warn("Familieskærm: tv", e);
      if (!this.gone) this._again = setTimeout(() => this._listen(), 5000);
    }
  }
  close() {
    this.gone = true;
    clearInterval(this._ur);
    clearTimeout(this._again);
    clearTimeout(this._hide);
    removeEventListener("resize", this._fit);
    this.fx?.stop();
    this._un?.();
    if (document.fullscreenElement) document.exitFullscreen();
    this.el.remove();
    this.onclose?.();
  }
  _got(s) {
    if (!s || typeof s !== "object" || !Array.isArray(s.crew)) return;
    const old = this.s;
    if (old?.at === s.at) return;
    // De to ure kan gå forskelligt. Den mindste af de seneste forskelle er tættest på den rigtige
    if (this._live) { this.skews = [...this.skews.slice(-4), Date.now() - s.at]; this.skew = Math.min(...this.skews); }
    const live = this._live;
    this._live = true;
    this.s = s;
    this.isNew = live && (s.dots || "").length > (old?.dots || "").length && s.k === old?.k;
    this._draw();
    if (this.isNew && s.party && s.dots.endsWith("g")) this._fest(s.k === "mim" ? this.effects[Math.floor(Math.random() * this.effects.length)] : "drys");
    this.isNew = false;
  }
  _fest(name) { (this.fx ||= new this.Fx(this.root)).play(name); }
  _left() {
    const s = this.s;
    return s.ph === "igang" ? Math.max(0, s.end + this.skew - Date.now()) : s.left || 0;
  }
  // Et spil, der er forladt midt i en tur, bliver ikke stående
  _phase() {
    const s = this.s;
    return !s ? "" : s.ph === "igang" && Date.now() - (s.end + this.skew) > 15000 ? "" : s.ph || "";
  }
  _clock() {
    const s = this.s;
    if (!s) return;
    if (this._drawn !== this._phase()) return this._draw();
    const t = this.root.querySelector("[data-tid]"), q = (n) => this.root.querySelector(`[data-${n}]`);
    if (!t) return;
    const ms = this._left(), f = Math.min(1, ms / (s.total || 1)), h = 170 * f, l = 130 * (1 - f), run = s.ph === "igang" && ms > 0;
    if (s.ph === "igang") {
      const n = Math.ceil(ms / 1000);
      t.textContent = n ? mmss(n) : "Tid!";
      t.classList.toggle("low", n <= 10);
    }
    q("op").setAttribute("d", f ? `M0,${255 - h}Q180,${277 - h} 360,${255 - h}V258H0Z` : "");
    q("ned").setAttribute("d", l > 0.5 ? `M60,470V${470 - l * 0.45}Q180,${470 - l * 1.5} 300,${470 - l * 0.45}V470Z` : "");
    q("fald").style.display = run ? "" : "none";
  }
  _draw() {
    const s = this.s, ph = (this._drawn = this._phase());
    if (!s) {
      const u = this.hass()?.user?.name;
      this.stage.innerHTML = `<div class="wait"><h2>Venter på iPad'en</h2><p>Åbn Mim eller Forbudte ord på iPad'en, så kommer stillingen her.</p>${u ? `<p>Denne skærm er logget ind som ${esc(u)}. iPad'en skal bruge den samme bruger.</p>` : ""}</div>`;
      return;
    }
    const T = s.teams, play = ["klar", "igang", "pause"].includes(ph), on = play && s.who;
    const wide = (n) => (String(n).length > 2 ? "w" : "");
    const team = (i) => {
      const a = T[i].sum, b = T[1 - i].sum;
      return `<div class="team ${on && s.team === i ? "on" : ""}" style="background:${COL[i]}">${on && s.team === i ? `<div class="tag">Har turen</div>` : ""}<h2>${esc(T[i].name)}</h2><b class="${wide(a)}">${esc(String(a).replace("-", "−"))}</b><p>${a > b ? `Fører med ${a - b}` : a === b ? "Står lige" : `${b - a} point efter`}</p></div>`;
    };
    const list = (max) => { const l = s.crew.slice(0, max), two = !max && l.length > 8; return `<div class="list ${two ? "two" : ""}" ${two ? `style="grid-auto-flow:column;grid-template-rows:repeat(${Math.ceil(l.length / 2)},auto)"` : ""}>${l.map((c) => `<div class="row">${T ? `<i style="background:${DOT[c.t]}"></i>` : ""}<span>${esc(c.n)}</span><b>${esc(String(c.s).replace("-", "−"))}</b></div>`).join("")}</div>`; };
    const dots = (str, slots) => { const l = [...str].slice(-slots); return `<div class="dots">${l.map((c, i) => `<div class="d ${c} ${this.isNew && i === l.length - 1 ? "new" : ""}">${SIGN[c] || ""}</div>`).join("")}${play ? `<div class="d e"></div>`.repeat(Math.max(0, Math.min(3, slots - l.length))) : ""}</div>`; };
    const me = s.crew.find((c) => c.n === s.who), mid = () => `<div class="mid">${glass}<div class="time ${ph === "igang" ? "" : "txt"}" data-tid>${ph === "pause" ? (s.k === "mim" ? "Konsekvens" : "Uret holder pause") : ph === "igang" ? "" : "Gør klar"}</div></div>`;
    const ok = (s.last?.dots.match(/g/g) || []).length;
    const legend = `<div class="leg">${["g", "y", "r"].map((c, i) => `<span><i class="${c}"></i>${WORDS[s.k]?.[i]}</span>`).join("")}</div>`;
    if (play) {
      const main = T ? `${team(0)}${mid()}${team(1)}` : `<div class="team on" style="background:#5d7671"><div class="tag">Har turen</div><h2>${esc(s.who || "Næste spiller")}</h2><b class="${wide(me?.s ?? "")}">${esc(me ? me.s : "")}</b><p>point</p></div>${mid()}${list(7)}`;
      const line = ph === "pause" ? `<div class="n"><small>${esc(s.what)} rammer</small>${esc(s.hit)}</div>` : `<div class="n"><small>${s.k === "mim" ? "Mimer" : "Forklarer"}</small>${esc(s.who || "Næste spiller")}</div>`;
      this.stage.innerHTML = `<div class="top"><div>${GAME[s.k] || ""}</div><span></span></div><div class="main ${T ? "" : "solo"}">${main}</div>
        <div class="turn">${line}${dots(s.dots || "", 12)}${s.run ? `<div class="k">${s.run > 0 ? "Gættet" : "Ikke gættet"} i træk<b>${Math.abs(s.run)} af 3</b></div>` : ""}</div>${legend}`;
    } else {
      const last = s.last && `<div class="turn"><div class="n"><small>Sidste tur</small>${esc(s.last.who)}${s.last.k === "ord" ? `, ${ok} ${ok === 1 ? "rigtigt" : "rigtige"}` : ""}</div>${dots(s.last.dots, 15)}</div>`;
      this.stage.innerHTML = `<div class="top"><div>Stillingen</div><span></span></div><div class="main rest ${T ? "" : "solo"}">${T ? team(0) + team(1) : ""}${list()}</div>${last || ""}
        ${ph === "næste" && s.who ? `<div class="next"><span>Næste: ${esc(s.who)}${T ? ` fra ${esc(T[s.team].name.toLowerCase())}` : ""}</span><span>${GAME[s.k] || ""}</span></div>` : ""}`;
    }
    this._clock();
  }
}
