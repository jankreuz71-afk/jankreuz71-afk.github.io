/*
 * Familieskærm – Robotter på kort
 * Live-kort over robotstøvsugeren og plæneklipperen på fanen Apparater. Data kommer fra
 * integrationen familie_robotter i Home Assistant; uden den vises støvsugerens seneste kortbillede.
 * En Dreame-støvsuger klarer sig uden: dens egen integration tegner kortet som et kamerabillede.
 * Indlæses af loader.js og bruges af familieskaerm.js som globalThis.FSRobotter.
 */
(() => {
  const NS = "http://www.w3.org/2000/svg";
  // Mål i kortets egen enhed: støvsugeren 5 cm pr. enhed, klipperen meter
  const SLAGS = {
    vacuum: { api: "stoevsuger", krop: 3.4, spor: 0.9, luft: 4, mindst: 60, tekst: "Kortet kommer, når støvsugeren har kørt" },
    mower: { api: "klipper", krop: 0.32, spor: 0.09, bred: 0.22, luft: 1, mindst: 8, tekst: "Kortet tegner sig, når klipperen kører" },
  };
  const HVERT = 3000;
  const STILLE = 30000;
  const el = (navn, attr = {}, ...børn) => {
    const e = document.createElementNS(NS, navn);
    for (const [k, v] of Object.entries(attr)) e.setAttribute(k, v);
    e.append(...børn);
    return e;
  };
  const f = (n) => +n.toFixed(2);
  const streg = (dele) => dele.map((d) => "M" + d.map((p) => `${f(p[0])} ${f(p[1])}`).join("L")).join("");
  const nøgle = (slags) => `fs_robotkort_${slags}`;

  // Dreames kortbillede, omsat til samme form som familie_robotter leverer. Robot, dock og rute er
  // tegnet i billedet. Rummene får en knap midt i rummet; calibration_points siger, hvor det er
  const fraKamera = async (state) => {
    const a = state?.attributes || {};
    if (!/^\//.test(a.entity_picture || "")) throw new Error("Intet kortbillede");
    const billede = `${a.entity_picture}${a.entity_picture.includes("?") ? "&" : "?"}t=${Date.now()}`;
    const foto = new Image();
    await new Promise((ok, nej) => { foto.onload = ok; foto.onerror = () => nej(new Error("Kortbilledet kunne ikke hentes")); foto.src = billede; });
    const [p, q, r] = (a.calibration_points || []).map((k) => [+k.vacuum.x, +k.vacuum.y, +k.map.x, +k.map.y]);
    const det = r ? (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]) : 0;
    let til = null, enhed = Math.max(foto.naturalWidth, foto.naturalHeight) / 240;
    if (det) {
      const led = (i) => [((q[i] - p[i]) * (r[1] - p[1]) - (r[i] - p[i]) * (q[1] - p[1])) / det, ((r[i] - p[i]) * (q[0] - p[0]) - (q[i] - p[i]) * (r[0] - p[0])) / det];
      const X = led(2), Y = led(3);
      enhed = Math.sqrt(Math.abs(X[0] * Y[1] - X[1] * Y[0])) * 50 || enhed; // robottens mål er i mm, kortets enhed er 5 cm
      til = (x, y) => [f((p[2] + X[0] * (x - p[0]) + X[1] * (y - p[1])) / enhed), f((p[3] + Y[0] * (x - p[0]) + Y[1] * (y - p[1])) / enhed)];
    }
    const navne = {}, rum = [];
    for (const [id, o] of Object.entries(a.rooms || {})) {
      const nr = +(o.id ?? o.room_id ?? id), midt = til && til((+o.x0 + +o.x1) / 2, (+o.y0 + +o.y1) / 2);
      if (!nr || !midt || midt.some(isNaN)) continue;
      if (o.name) navne[nr] = String(o.name);
      rum.push({ id: nr, midt, knap: true });
    }
    return { v: billede, rumV: JSON.stringify(rum), billede, ramme: [0, 0, foto.naturalWidth / enhed, foto.naturalHeight / enhed], rum, navne, rute: [], robot: null, dock: null };
  };

  // Henter kun, mens et kort er synligt. Det lille og det store kort deler samme data.
  class Kilde {
    constructor(slags, ejer) {
      Object.assign(this, { slags, ejer, kort: new Set(), data: null, mangler: false, fejl: 0 });
    }
    vågn() {
      if (!this.ur) this.ur = setTimeout(() => this.hent(), 0);
    }
    async hent() {
      const synlige = () => [...this.kort].some((k) => k.el.isConnected);
      if (synlige() && !document.hidden) {
        try {
          const kamera = this.ejer.kamera?.(this.slags);
          const v = this.data?.v ? `?v=${this.data.v}` : "";
          const ny = kamera ? await fraKamera(kamera.state) : await this.ejer.hass.callApi("GET", `familie_robotter/${SLAGS[this.slags].api}${v}`);
          if (!ny.billede && ny.v && ny.v === this.data?.v) Object.assign(ny, { billede: this.data.billede, rum: this.data.rum });
          const før = this.data?.rum?.length;
          Object.assign(this, { data: ny, mangler: false, fejl: 0 });
          if (før !== ny.rum?.length) this.ejer.nyt?.();
        } catch (e) {
          this.fejl++;
          if (e?.status_code === 404) this.mangler = true;
        }
        for (const k of this.kort) k.vis();
      }
      this.ur = null;
      if (!synlige()) return; // vågn() starter igen, når kortet vises
      this.ur = setTimeout(() => this.hent(), this.mangler ? 300000 : this.ejer.kører(this.slags) && this.fejl < 5 ? HVERT : STILLE);
    }
  }

  class Kort {
    constructor(kilde, stor) {
      this.kilde = kilde;
      this.stor = stor;
      this.s = SLAGS[kilde.slags];
      this.r = this.s.krop * (stor ? 1.2 : 1.8); // ikonerne tegnes større end virkeligheden, så de kan ses
      this.el = document.createElement("div");
      this.el.style.cssText = "position:relative;width:100%;height:100%;border-radius:12px;overflow:hidden;background:#141a1b";
      this.lag = { felter: el("path", { fill: "#46604f" }), billede: el("image"), bane: this.linje(this.s.bred ? "rgba(141,181,150,.38)" : "none", this.s.bred || 0), rute: this.linje("rgba(171,214,223,.8)", this.s.spor), hale: this.linje("rgba(171,214,223,.8)", this.s.spor) };
      this.dock = this.ikonDock();
      this.robot = this.ikonRobot();
      this.rum = el("g");
      this.navne = el("g", { "pointer-events": "none" });
      this.drej = el("g", {}, this.lag.felter, this.lag.billede, this.rum, this.lag.bane, this.lag.rute, this.lag.hale, this.dock, this.robot, this.navne);
      for (const e of [this.lag.bane, this.lag.rute, this.lag.hale, this.dock, this.robot]) e.setAttribute("pointer-events", "none");
      this.svg = el("svg", { width: "100%", height: "100%", preserveAspectRatio: "xMidYMid meet" }, this.drej);
      this.svg.style.display = "block";
      this.foto = document.createElement("img");
      this.foto.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:saturate(.35) brightness(.85);display:none";
      this.note = document.createElement("div");
      this.note.style.cssText = "position:absolute;left:10px;right:10px;bottom:8px;font-size:12px;color:#b9c4c1;text-align:center;pointer-events:none;text-shadow:0 1px 3px #000";
      this.el.append(this.svg, this.foto, this.note);
      kilde.kort.add(this);
      this.vis();
    }
    linje(farve, bredde) {
      return el("path", { fill: "none", stroke: farve, "stroke-width": bredde, "stroke-linecap": "round", "stroke-linejoin": "round" });
    }
    ikonDock() {
      const r = this.r;
      return el("g", { visibility: "hidden" }, el("circle", { r: r * 1.05, fill: "#a6984f" }), el("path", { d: "M.15-.62-.42.12H-.02L-.15.62.42-.12H.02Z", fill: "#fff", transform: `scale(${r})` }));
    }
    ikonRobot() {
      const r = this.r;
      const puls = el("circle", { r: r * 1.2, fill: "#8fb3ad", opacity: 0 });
      this.puls = puls;
      this.krop = this.kilde.slags === "vacuum"
        ? el("g", {}, el("circle", { r, fill: "#f3f6f5", stroke: "#22302e", "stroke-width": r * 0.12 }), el("circle", { cx: r * 0.3, r: r * 0.3, fill: "#6d8883" }), el("path", { d: `M${r * 0.72} ${-r * 0.3}Q${r * 0.9} 0 ${r * 0.72} ${r * 0.3}`, fill: "none", stroke: "#22302e", "stroke-width": r * 0.12, "stroke-linecap": "round" }))
        : el("g", {}, el("rect", { x: -r * 1.1, y: -r * 0.75, width: r * 2.2, height: r * 1.5, rx: r * 0.5, fill: "#f3f6f5", stroke: "#22302e", "stroke-width": r * 0.12 }), el("path", { d: `M${r * 0.35} ${-r * 0.42}L${r * 0.85} 0 ${r * 0.35} ${r * 0.42}Z`, fill: "#a6984f" }));
      return el("g", { visibility: "hidden" }, puls, this.krop);
    }

    vis() {
      const d = this.kilde.data, kører = this.kilde.ejer.kører(this.kilde.slags);
      const tomt = !d || !(d.robot || d.billede || d.felter?.length);
      const url = tomt && this.kilde.mangler ? this.kilde.ejer.billede(this.kilde.slags) : null;
      this.foto.style.display = url ? "" : "none";
      if (url && this.foto.getAttribute("src") !== url) this.foto.src = url;
      this.svg.style.display = tomt ? "none" : "block";
      this.note.textContent = url ? "Seneste kortbillede – opdateres ikke live endnu" : !tomt ? "" : this.kilde.mangler ? "Live-kortet er ikke slået til i Home Assistant endnu" : this.kilde.fejl ? "Kortet kan ikke hentes lige nu" : d ? this.s.tekst : "Henter kortet …";
      this.note.style.bottom = tomt && !url ? "calc(50% - 8px)" : "8px";
      if (tomt) return;

      const { felter, billede } = this.lag;
      if (d.billede && this.v !== d.v) {
        this.v = d.v;
        const [x, y, width, height] = d.ramme;
        for (const [k, v] of Object.entries({ x, y, width, height, href: d.billede, preserveAspectRatio: "none" })) billede.setAttribute(k, v);
      }
      if (d.felter && this.antal !== d.felter.length) {
        this.antal = d.felter.length;
        const s = d.felt;
        felter.setAttribute("d", d.felter.map(([x, y]) => `M${f(x * s)} ${f(y * s)}h${s}v${s}h${-s}z`).join(""));
      }
      this.visRum(d);
      const dock = d.dock;
      this.dock.setAttribute("visibility", dock ? "visible" : "hidden");
      if (dock) this.dock.setAttribute("transform", `translate(${dock[0]} ${dock[1]})`);
      this.ram(d);
      this.flyt(d, kører);
      if (this.pulserer !== kører) {
        this.pulserer = kører;
        this.pulsen?.cancel();
        this.pulsen = kører ? this.puls.animate([{ transform: "scale(.8)", opacity: 0.55 }, { transform: "scale(2.2)", opacity: 0 }], { duration: 2200, iterations: Infinity, easing: "ease-out" }) : null;
      }
    }

    // Rummene kan vælges på det store kort. Valgte rum er guld, også på det lille
    visRum(d) {
      const valgt = this.kilde.ejer.valgt, kvart = this.kvart();
      const nu = JSON.stringify([d.rumV || d.v, d.navne, [...valgt], kvart]);
      if (!d.rum || nu === this.rumNu) return;
      this.rumNu = nu;
      this.rum.replaceChildren(...d.rum.map((r) => {
        const på = valgt.has(r.id);
        const e = r.knap ? this.knap(r, på, kvart) : el("path", { d: r.sti, fill: på ? "#a6984f" : "transparent", "fill-opacity": på ? 0.85 : 1 });
        if (this.stor) { e.dataset.a = "robotroom"; e.dataset.v = r.id; e.style.cursor = "pointer"; }
        return e;
      }));
      this.navne.replaceChildren(...(this.stor ? d.rum : []).map((r) => {
        const t = el("text", { transform: `translate(${r.midt[0]} ${r.midt[1]}) rotate(${-kvart * 90})`, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 6.5, "font-weight": 600, fill: "#fff", stroke: "#141a1b", "stroke-width": 1.4, "stroke-linejoin": "round", "paint-order": "stroke" });
        t.textContent = `${valgt.has(r.id) ? "✓ " : ""}${d.navne?.[r.id] || `Rum ${r.id}`}`;
        return t;
      }));
    }

    knap(r, på, kvart) {
      const b = this.stor ? Math.max(20, (this.kilde.data.navne[r.id] || `Rum ${r.id}`).length * 4 + 12) : 12, h = this.stor ? 17 : 12;
      return el("rect", { x: -b / 2, y: -h / 2, width: b, height: h, rx: h / 2, transform: `translate(${r.midt[0]} ${r.midt[1]}) rotate(${-kvart * 90})`, fill: på ? "#a6984f" : "#22302e", "fill-opacity": på ? 0.95 : this.stor ? 0.78 : 0 });
    }

    // Zoom ind på det, der er på kortet, og drej det, som brugeren har valgt
    ram(d) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const med = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
      if (d.ramme) { const [x, y, w, h] = d.ramme; med(x, y); med(x + w, y + h); }
      for (const [x, y] of d.felter || []) { med(x * d.felt, y * d.felt); med((x + 1) * d.felt, (y + 1) * d.felt); }
      if (!d.ramme) for (const del of d.rute) for (const p of del) med(p[0], p[1]);
      for (const p of [d.robot, d.dock]) if (p) med(p[0], p[1]);
      const kvart = this.kvart(), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let w = Math.max(this.s.mindst, x1 - x0) + this.s.luft * 2, h = Math.max(this.s.mindst / 2, y1 - y0) + this.s.luft * 2;
      if (kvart % 2) [w, h] = [h, w];
      this.drej.setAttribute("transform", `rotate(${kvart * 90} ${f(cx)} ${f(cy)})`);
      this.svg.setAttribute("viewBox", [cx - w / 2, cy - h / 2, w, h].map(f).join(" "));
    }
    kvart() {
      try { return +localStorage.getItem(nøgle(this.kilde.slags)) || 0; } catch (e) { return 0; }
    }

    // Robotten kører glidende hen ad den nye del af ruten i stedet for at hoppe
    flyt(d, kører) {
      const robot = d.robot;
      this.robot.setAttribute("visibility", robot ? "visible" : "hidden");
      const dele = [...d.rute], sidste = dele[dele.length - 1] || [];
      if (robot && sidste.length && kører) dele[dele.length - 1] = [...sidste, robot];
      const mål = robot && `${robot.join()}|${sidste.length}|${dele.length}`;
      if (mål === this.mål) return;
      const før = this.sidste;
      this.mål = mål;
      this.sidste = { del: dele.length, n: sidste.length, p: sidste[sidste.length - 1] };
      cancelAnimationFrame(this.ramme);
      const { rute, hale, bane } = this.lag, slut = dele[dele.length - 1] || [];
      const sæt = (fast, ny) => { rute.setAttribute("d", streg(fast.filter((x) => x.length > 1))); bane.setAttribute("d", streg(fast.filter((x) => x.length > 1))); hale.setAttribute("d", ny.length > 1 ? streg([ny]) : ""); };
      const stil = (x, y, v) => this.robot.setAttribute("transform", `translate(${f(x)} ${f(y)}) rotate(${f(v)})`);
      const ens = før?.p && slut[før.n - 1] && før.p[0] === slut[før.n - 1][0] && før.p[1] === slut[før.n - 1][1];
      const vinkel = robot ? this.retning(robot, slut) : 0;
      const ny = ens && før.del === dele.length && robot && kører ? [this.her || før.p, ...slut.slice(før.n)] : null;
      if (!ny || ny.length < 2 || ny.length > 200 || document.hidden) {
        sæt(dele, []);
        hale.removeAttribute("stroke-dasharray");
        if (robot) { stil(robot[0], robot[1], vinkel); this.her = [robot[0], robot[1]]; this.v0 = vinkel; }
        return;
      }
      sæt([...dele.slice(0, -1), [...slut.slice(0, før.n), ny[0]]], ny);
      const L = hale.getTotalLength(), t0 = performance.now();
      if (!L) { hale.setAttribute("d", ""); stil(robot[0], robot[1], vinkel); return; }
      hale.setAttribute("stroke-dasharray", `${L} ${L}`);
      const trin = (t) => {
        const k = Math.min(1, (t - t0) / HVERT), p = hale.getPointAtLength(L * k), q = hale.getPointAtLength(Math.min(L, L * k + this.s.krop * 0.5));
        const mod = k < 0.97 && Math.hypot(q.x - p.x, q.y - p.y) > 1e-3 ? (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI : vinkel;
        this.v0 = (this.v0 ?? mod) + (((mod - (this.v0 ?? mod) + 540) % 360) - 180) * 0.15;
        hale.setAttribute("stroke-dashoffset", f(L * (1 - k)));
        stil(p.x, p.y, this.v0);
        this.her = [p.x, p.y];
        if (k < 1 && this.el.isConnected) this.ramme = requestAnimationFrame(trin);
      };
      this.ramme = requestAnimationFrame(trin);
    }
    // Støvsugeren melder grader, klipperen radianer, begge mod uret
    retning(robot, spor) {
      if (robot[2] != null) return this.kilde.slags === "vacuum" ? -robot[2] : (-robot[2] * 180) / Math.PI;
      const b = spor[spor.length - 1], a = spor[spor.length - 2];
      return a && b ? (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI : 0;
    }
  }

  class Robotter {
    // ejer: { hass, kører(slags), billede(slags), nyt() }
    constructor(ejer) {
      this.kilder = {};
      this.kort = {};
      this.ejer = ejer;
      ejer.valgt = new Set();
    }
    // Rum, støvsugeren kender på det kort, den bruger nu: [{ id, navn, valgt }]
    rum() {
      const d = this.data("vacuum");
      return (d?.rum || []).map((r) => ({ id: r.id, navn: d.navne?.[r.id] || `Rum ${r.id}`, valgt: this.ejer.valgt.has(r.id) }));
    }
    vælg(id) {
      const v = this.ejer.valgt;
      if (id == null) v.clear();
      else if (!v.delete(id)) v.add(id);
      for (const k of this.kilder.vacuum?.kort || []) k.vis();
    }
    // Samme element genbruges, så bevægelsen fortsætter, når skærmen tegnes om
    element(slags, stor) {
      const id = slags + (stor ? "+" : "");
      const kilde = (this.kilder[slags] ||= new Kilde(slags, this.ejer));
      const kort = (this.kort[id] ||= new Kort(kilde, stor));
      queueMicrotask(() => { kort.vis(); kilde.vågn(); });
      return kort.el;
    }
    data(slags) {
      return this.kilder[slags]?.data || null;
    }
    drej(slags) {
      try { localStorage.setItem(nøgle(slags), ((+localStorage.getItem(nøgle(slags)) || 0) + 1) % 4); } catch (e) {}
      for (const k of this.kilder[slags]?.kort || []) k.vis();
    }
    stop() {
      for (const k of Object.values(this.kilder)) { clearTimeout(k.ur); k.ur = null; }
    }
  }
  globalThis.FSRobotter = Robotter;
})();
