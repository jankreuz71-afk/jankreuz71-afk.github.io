/*
 * Fælles for siderne Serier, Opskrifter og DNS: egen DOM, udseende og lager i Home Assistant.
 * Siderne har deres egen DOM, så det, man skriver, bliver stående, når skærmen tegnes om.
 * Data gemmes på den bruger i Home Assistant, som skærmen er logget ind med (frontend/set_user_data).
 */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const P = {
  soeg: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500 21 21", plus: "M12 5v14M5 12h14", minus: "M5 12h14", luk: "M6 6l12 12M18 6 6 18", hak: "M5 12.500l4.500 4.500L19 7.500", ur: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.500 2",
  hjerte: "M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.900a4.600 4.600 0 0 1 8.500 2.400c0 6.200-8.500 11.200-8.500 11.200z", kurv: "M3 4h2.500l2.300 11h10l2.200-8H6.500M9 20h.01M17 20h.01", pen: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", tv: "M4 8h16v11H4zM8 3l4 4.500L16 3", liste: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  stjerne: "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z", kal: "M5 5.500h14v14H5zM5 10h14M9 3v4M15 3v4", bogm: "M7 4h10v16l-5-4-5 4z", skjold: "M12 3l7.500 3v5.500c0 4.500-3 8-7.500 9.500-4.500-1.500-7.500-5-7.500-9.500V6z", slet: "M5 7h14M9 7V4.500h6V7M7 7l1 13h8l1-13", folk: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.500 19a5.500 5.500 0 0 1 11 0M16 11a2.500 2.500 0 1 0-1-4.800M16.500 14a5 5 0 0 1 4 5", foto: "M4 7.500h3.500L9 5h6l1.500 2.500H20V19H4zM12 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", gryde: "M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM3 10h18M9 6.500V4M12 6.500V3M15 6.500V4"
};
export const ico = (n, s = 20, fill) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const CSS = `
  .sd { position:absolute; inset:0; font-size:15px; }
  .sd .kort { position:absolute; background:var(--cardbg); border:1px solid var(--line); border-radius:16px; overflow:hidden; }
  .sd .rul { position:absolute; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; } .sd .rul::-webkit-scrollbar { display:none; }
  .sd h2 { margin:0; font-size:22px; font-weight:600; letter-spacing:-.3px; } .sd h3 { margin:0; font-size:16px; font-weight:600; }
  .sd button { display:inline-flex; align-items:center; justify-content:center; gap:8px; }
  .sd .kn { height:44px; padding:0 16px; border-radius:22px; border:1px solid var(--line); background:rgba(20,17,14,.55); font-weight:600; font-size:14px; white-space:nowrap; }
  .sd .kn svg { color:var(--accent); } .sd .kn.on { border-color:var(--accent); color:var(--accent); }
  .sd .kn.hoved { background:var(--accent); border-color:var(--accent); color:#1c140b; } .sd .kn.hoved svg { color:#1c140b; }
  .sd .kn:disabled { opacity:.45; }
  .sd .rund { width:44px; height:44px; border-radius:50%; border:1px solid var(--line); background:rgba(20,17,14,.55); flex:none; }
  .sd input:not([type=checkbox]):not([type=file]), .sd textarea, .sd select { width:100%; box-sizing:border-box; border-radius:12px; border:1px solid var(--line); background:rgba(12,10,9,.6); color:#fff; padding:0 14px; height:44px; font:inherit; font-size:16px; outline:none; }
  .sd textarea { padding:10px 14px; resize:none; line-height:1.45; }
  .sd input:focus, .sd textarea:focus { border-color:var(--accent); }
  .sd .felt { position:relative; } .sd .felt > svg { position:absolute; left:14px; top:12px; color:var(--accent); } .sd .felt > input { padding-left:44px !important; border-radius:22px !important; }
  .sd .chip { font-size:12px; font-weight:600; padding:3px 9px; border-radius:10px; background:rgba(12,10,9,.72); }
  .sd .side { width:100%; height:46px; padding:0 14px; border-radius:12px; justify-content:flex-start !important; font-weight:500; font-size:15px; }
  .sd .side svg { color:var(--accent); } .sd .side em { margin-left:auto; font-style:normal; font-size:13px; color:var(--muted); }
  .sd .side.on { background:var(--accent); color:#1c140b; font-weight:600; } .sd .side.on svg, .sd .side.on em { color:#1c140b; }
  .sd .tom { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; text-align:center; color:var(--muted); line-height:1.5; }
  .sd .tom b { font-size:20px; color:#f4f4f5; }
`;

export class Side {
  constructor(host, T, css) {
    this.host = host; this.T = T;
    this.el = document.createElement("div");
    this.el.className = "sd";
    this.css = document.createElement("style");
    this.css.textContent = CSS + css;
    this.el.addEventListener("click", (e) => { const b = e.target.closest?.("[data-g]"); if (b && !b.disabled) this.tryk(b.dataset.g, b.dataset.v, b); });
  }
  mount(main) {
    if (this.el.parentNode === main) return void this.nyt?.();
    main.replaceChildren(this.css, this.el);
    this.aaben?.();
  }
  ws(type, x) { return this.host.hass.callWS({ type, ...x }); }
  async hent(key) { return (await this.ws("frontend/get_user_data", { key }))?.value; }
  async gem(key, value) {
    try { await this.ws("frontend/set_user_data", { key, value }); return true; }
    catch (e) { this.host._toast("Det blev ikke gemt. Prøv igen."); return false; }
  }
  // Skift indhold, men behold rulningen
  html(sel, html) {
    const n = this.el.querySelector(sel), y = [...n.querySelectorAll(".rul")].map((r) => r.scrollTop), top = n.scrollTop;
    n.innerHTML = html;
    n.scrollTop = top;
    n.querySelectorAll(".rul").forEach((r, i) => { r.scrollTop = y[i] || 0; });
  }
}
