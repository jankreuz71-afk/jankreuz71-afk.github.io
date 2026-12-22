// Koblingen til Home Assistant. KUN LÆSNING: her kigges på tilstande, og der findes ingen vej tilbage.
// Klassen gemmer aldrig hass-objektet og kalder aldrig tjenester, så de virtuelle katte kan ikke røre noget i huset.
// Entiteter findes i Home Assistants egne lister. Findes en ikke, sker der bare ingenting.
export default (K) => {
  const VÅDT = /rain|pouring|lightning|hail/, SNE = /snow/;
  const RUM = [[/drengenes|drenge/, "Bad 2"], [/bade?v/, "Bad 1"], [/udestue/, "Udestue"], [/kokken|køkken|alrum/, "Alrum"], [/sovev/, "Soveværelse"], [/kontor/, "Kontor"], [/garage|carport/, "Garage"], [/entre|bryggers|hoveddor|hoveddør/, "Bryggers"], [/gang/, "Gang"], [/stue/, "Opholdsstue"]];

  K.Huset = class {
    constructor(host, cfg) { this.host = host; this.cfg = cfg; this.nu = {}; this.sim = {}; this.før = null; this.liste = null; this.listeAntal = 0; }
    _find(st) { // hvilke entiteter der findes. Gentages kun, når antallet ændrer sig
      const n = Object.keys(st).length; if (this.liste && n === this.listeAntal) return this.liste;
      const id = Object.keys(st), s = this.cfg.signals || {}, a = (x) => (x == null ? [] : [].concat(x)), kl = (e) => st[e]?.attributes?.device_class, dom = (d) => id.filter((e) => e.startsWith(d + "."));
      const mp = dom("media_player").filter((e) => !/spotify/.test(e)), tv = a(s.tv).length ? a(s.tv) : mp.filter((e) => kl(e) === "tv" || /samsung|_tv$|\.tv_?(?!stue)|apple_tv/.test(e)), app = this.host.cfg?.appliances || {};
      this.listeAntal = n;
      return (this.liste = {
        tv, musik: a(s.music).length ? a(s.music) : mp.filter((e) => !tv.includes(e)), støv: a(s.vacuum).length ? a(s.vacuum) : dom("vacuum"), klipper: dom("lawn_mower"), opvask: a(s.dishwasher || (app.dishwasher ? `sensor.${String(app.dishwasher).replace(/^sensor\./, "")}_operation_state` : null)),
        person: dom("person"), dør: dom("binary_sensor").filter((e) => /^(door|garage_door|opening)$/.test(kl(e))), vindue: dom("binary_sensor").filter((e) => kl(e) === "window"), bevæg: dom("binary_sensor").filter((e) => /^(motion|occupancy)$/.test(kl(e))), klokke: [...dom("binary_sensor").filter((e) => /doorbell|ringeklokke|dorklokke/.test(e)), ...dom("event").filter((e) => /doorbell|ringeklokke|dorklokke/.test(e) || kl(e) === "doorbell")],
        indkøb: a(s.shopping || this.host.cfg?.todo?.entity || (st["todo.alrum_hjem"] ? "todo.alrum_hjem" : null)),
      });
    }
    rumFor(e) {
      const h = this.host._hass, x = h?.entities?.[e], ar = x?.area_id || h?.devices?.[x?.device_id]?.area_id, navn = String(h?.areas?.[ar]?.name || "").toLowerCase(), t = navn || e.toLowerCase();
      for (const [r, n] of RUM) if (r.test(t)) return n; for (const [r, n] of RUM) if (r.test(e.toLowerCase())) return n; return null;
    }
    // Øjebliksbillede af huset. g = geometrien fra _lightPlan
    læs(g, nu) {
      const st = this.host._hass?.states || {}, l = this._find(st), v = (e) => st[e]?.state, tal = (x) => (Number.isFinite(+x) && x !== "" && x != null ? +x : null), til = (e) => v(e) === "on", W = st[this.host.cfg?.weather?.entity]?.attributes || {};
      const n = { vejr: g.cond || "", ude: tal(W.temperature), vind: g.wind || 0, nat: !!g.night, sol: g.sol || 0, lys: { ...(g.lit || {}) }, tesla: !!g.tesla, klipper: !!g.mowing, mørke: g.dark ?? 0 };
      n.støvsuger = l.støv.some((e) => /cleaning/.test(v(e))); n.støvsugerHjem = l.støv.some((e) => /returning/.test(v(e)));
      const spil = (e) => v(e) === "playing"; n.tv = l.tv.some((e) => /^(on|playing|paused|idle)$/.test(v(e))); n.tvRum = (l.tv.find((e) => v(e) && !/off|unav|unk|standby/.test(v(e))) && this.rumFor(l.tv.find((e) => !/off|unav|unk|standby/.test(v(e))))) || "Opholdsstue";
      n.musik = [...new Set(l.musik.filter((e) => spil(e) && !/tv/i.test(st[e].attributes?.media_title || "")).map((e) => this.rumFor(e)).filter(Boolean))];
      n.lydstyrke = Math.max(0, ...l.musik.filter(spil).map((e) => +st[e].attributes?.volume_level || 0));
      n.opvask = l.opvask.some((e) => /run/i.test(v(e))); n.opvaskFærdig = l.opvask.some((e) => /finish/i.test(v(e)));
      const p = l.person.filter((e) => !/unav|unk/.test(v(e))); n.hjemme = p.length ? p.filter((e) => v(e) === "home").length : null;
      n.dør = l.dør.filter(til); n.vindue = l.vindue.filter(til).length; n.bevæg = l.bevæg.filter(til); n.klokke = l.klokke.map((e) => v(e)).join();
      const c = this.host.ce?.("charging") || this.host.ce?.("charge_state"); n.lader = !!(c && /charging|^on$/i.test(v(c) || ""));
      const k = this.host.cfg?.solar?.power; n.solceller = tal(k && v(typeof k === "string" ? k : k?.entity)); let pris = null; try { pris = this.host._prices?.(); } catch (e) { /* ingen priser */ } n.billigStrøm = !!(pris?.current != null && pris.mean && pris.current < pris.mean * 0.7);
      n.regn = VÅDT.test(n.vejr); n.sne = SNE.test(n.vejr); n.torden = /lightning/.test(n.vejr); n.blæst = n.vind > 38; n.tåge = /fog/.test(n.vejr); n.frost = n.ude != null && n.ude <= 0; n.varmt = n.ude != null && n.ude >= 24; n.koldt = n.ude != null && n.ude < 6;
      n.sneLigger = n.sne;
      const ds = (d) => { const x = new Date(d); return Number.isNaN(+x) ? "" : `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; }, i = ds(nu), m = ds(nu.getTime() + 864e5), ev = this.host.data?.events || [], idag = ev.filter((e) => e && ds(e.start) === i);
      n.fødselsdag = idag.some((e) => /\(f\. ?\d{4}\)|fødselsdag/i.test(e.title || "")); n.skrald = ev.some((e) => e?.waste && (ds(e.start) === i || ds(e.start) === m)); n.gæster = idag.some((e) => /gæst|fest|middag|besøg/i.test(e.title || "")); n.rejse = idag.some((e) => /rejse|ferie|fly|kuffert/i.test(e.title || "")); n.travl = idag.length > 4;
      n.kattemad = (this.host.data?.todo || []).some?.((t) => /katte?(mad|foder|grus)|kat\b/i.test(typeof t === "string" ? t : t?.summary || t?.name || "")) || false;
      // hvor kattene er i virkeligheden, hvis Home Assistant ved det: true = ude, false = inde, null = ukendt
      n.katte = [0, 1, 2].map((j) => { const e = this.cfg.presence?.[j], x = e ? v(e) : null; return x == null || /unav|unk/.test(x) ? null : /^(ude|out|outside|not_home|away|off|udendørs)$/i.test(x); });
      return (this.nu = { ...n, ...this.sim, lys: { ...n.lys, ...(this.sim.lys || {}) } });
    }
    // Hvad er der sket siden sidst? Svarer med en liste af [navn, data]
    nyt() {
      const a = this.før, b = this.nu, ud = []; this.før = b; if (!a) return ud;
      for (const r of new Set([...Object.keys(a.lys), ...Object.keys(b.lys)])) if (!!a.lys[r] !== !!b.lys[r]) ud.push([b.lys[r] ? "lys_tændt" : "lys_slukket", { rum: r }]);
      const skift = (f, til, fra) => { if (!a[f] && b[f] && til) ud.push([til, {}]); if (a[f] && !b[f] && fra) ud.push([fra, {}]); };
      skift("støvsuger", "støvsuger", "støvsuger_færdig"); skift("tv", "tv_tændt", "tv_slukket"); skift("klipper", "klipper", null); skift("opvask", "opvask", null); skift("opvaskFærdig", "opvask_færdig", null); skift("tesla", "bil_hjem", "bil_væk"); skift("lader", "lader", null); skift("regn", "regn", "regn_slut"); skift("sne", "sne", null); skift("torden", "torden", null); skift("fødselsdag", "fødselsdag", null); skift("kattemad", "kattemad", null);
      for (const r of b.musik) if (!a.musik.includes(r)) ud.push(["musik", { rum: r }]);
      if (a.hjemme != null && b.hjemme != null) { if (b.hjemme > a.hjemme) ud.push(["hjemkomst", {}]); if (b.hjemme < a.hjemme) ud.push([b.hjemme ? "afgang" : "alene", {}]); }
      if (b.dør.some((e) => !a.dør.includes(e))) ud.push(["dør", {}]); for (const e of b.bevæg) if (!a.bevæg.includes(e)) ud.push(["bevægelse", { rum: this.rumFor(e) }]); if (b.klokke !== a.klokke && a.klokke) ud.push(["ringeklokke", {}]);
      if (b.ude != null && a.ude != null && a.ude > 0 && b.ude <= 0) ud.push(["frost", {}]);
      return ud;
    }
  };
};
