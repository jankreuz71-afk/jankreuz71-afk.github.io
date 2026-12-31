/*
 * Familieskærm – DNS-sikkerhed (Kameraer og netværk → DNS)
 * Viser AdGuard Home gennem Home Assistants egen integration "adguard". Den giver tal og kontakter,
 * men ikke hvilke domæner der er slået op, så dem viser siden ikke.
 */
const { Side, esc, ico } = await import(new URL(`./side.js?t=${Date.now()}`, import.meta.url).href);
const CSS = `
  .dns .tal { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; position:absolute; left:0; right:0; top:58px; height:112px; }
  .dns .tal > div { position:relative; border-radius:16px; background:var(--cardbg); border:1px solid var(--line); padding:14px 18px; }
  .dns .tal b { display:block; font-size:31px; line-height:1.25; letter-spacing:-.8px; } .dns .tal span { font-size:14px; } .dns .tal small { font-size:12.5px; color:var(--muted); }
  .dns .rk { display:flex; align-items:center; gap:14px; height:62px; border-top:1px solid var(--line); } .dns .rk:first-of-type { border:0; }
  .dns .rk b { font-weight:600; font-size:15px; display:block; } .dns .rk small { font-size:12.5px; color:var(--muted); }
  .dns .sk { margin-left:auto; width:62px; height:44px; flex:none; } .dns .sk i { width:54px; height:30px; border-radius:15px; background:#3a332d; position:relative; display:block; }
  .dns .sk i::after { content:""; position:absolute; left:3px; top:3px; width:24px; height:24px; border-radius:50%; background:#b9ada0; } .dns .sk.on i { background:#8b9f96; } .dns .sk.on i::after { left:27px; background:#fff; }
  .dns .trin { display:flex; gap:16px; text-align:left; padding:13px 0; border-top:1px solid var(--line); line-height:1.45; } .dns .trin > b { width:34px; height:34px; border-radius:50%; background:var(--accent); color:#1c140b; display:flex; align-items:center; justify-content:center; flex:none; }
`;
const SK = [
  ["protection", "Beskyttelse", "Hovedkontakten til det hele"],
  ["filtering", "Reklamer og sporing", "Blokerer kendte reklame- og sporingsadresser"],
  ["safe_browsing", "Farlige sider", "Blokerer kendt malware og phishing"],
  ["parental", "Voksenindhold", "Blokerer sider for voksne på hele netværket"],
  ["safe_search", "Sikker søgning", "Tvinger sikker søgning i Google, Bing og YouTube"],
];
class FSDns extends Side {
  constructor(h, T) { super(h, T, CSS); this.el.classList.add("dns"); this.tid = 0; }
  ent(dom, key) { return Object.values(this.host.hass.entities || {}).find((e) => e.platform === "adguard" && e.translation_key === key && e.entity_id.startsWith(dom + "."))?.entity_id; }
  aaben() { this.sig = ""; this.nyt(); }
  nyt() {
    const h = this.host, id = this.ent("sensor", "dns_queries");
    if (id && Date.now() - this.tid > 300000) { this.tid = Date.now(); this.historik(id); }
    const n = (k) => h.n(this.ent("sensor", k)), nf = this.T.nf;
    const sig = id ? JSON.stringify([["dns_queries", "dns_queries_blocked", "dns_queries_blocked_ratio", "average_processing_speed", "safe_browsing_blocked", "parental_control_blocked", "safe_searches_enforced", "rules_count"].map(n), SK.map(([k]) => h.v(this.ent("switch", k))), this.spørg, this.hist?.length]) : "mangler";
    if (sig === this.sig) return;
    this.sig = sig;
    if (!id) return void (this.el.innerHTML = this.guide());
    const down = h.v(id) === "unavailable", on = h.v(this.ent("switch", "protection")) === "on";
    const tal = (l, v, s) => `<div><span>${l}</span><b>${v}</b><small>${s}</small></div>`;
    const rk = (l, v, s) => `<div class="rk"><div><b>${l}</b><small>${s}</small></div><b style="margin-left:auto;font-size:19px">${v}</b></div>`;
    this.el.innerHTML = `
      <div style="position:absolute;left:4px;right:4px;top:0;height:48px;display:flex;align-items:center;gap:12px"><span style="color:var(--accent);display:flex">${ico("skjold", 30)}</span><div><h2>DNS-sikkerhed</h2><div class="muted" style="font-size:13px">AdGuard Home · opslag, ikke besøgte sider</div></div>
        <span class="chip" style="margin-left:auto;font-size:14px;padding:9px 16px;border-radius:20px;color:${down || !on ? "#e6bcc0" : "#b9d0c6"}">● ${down ? "AdGuard svarer ikke" : on ? "Beskyttelsen er slået til" : "Beskyttelsen er slået fra"}</span></div>
      <div class="tal">${tal("Opslag", nf(n("dns_queries"), 0), "I AdGuards periode")}${tal("Blokeret", nf(n("dns_queries_blocked"), 0), `${nf(n("dns_queries_blocked_ratio"), 1)} % af opslagene`)}${tal("Svartid", `${nf(n("average_processing_speed"), 1)} ms`, "Gennemsnit pr. opslag")}${tal("Farlige sider", nf(n("safe_browsing_blocked"), 0), "Malware og phishing stoppet")}</div>
      <div class="kort" style="left:0;top:182px;width:610px;bottom:0;padding:16px 20px"><h3 style="margin-bottom:4px">Hvad skal blokeres?</h3>${SK.map(([k, l, s]) => {
        const e = this.ent("switch", k), o = h.v(e) === "on";
        return e ? `<div class="rk"><div><b>${l}</b><small>${this.spørg === k ? "Tryk igen for at slå det fra for hele huset" : s}</small></div><button class="sk ${o ? "on" : ""}" role="switch" aria-checked="${o}" aria-label="${l}" data-g="sk" data-v="${k}"><i></i></button></div>` : "";
      }).join("")}${rk("Regler i brug", nf(n("rules_count"), 0), "Linjer i AdGuards lister")}</div>
      <div class="kort" style="left:622px;top:182px;right:0;height:250px;padding:16px 20px"><h3>Opslag det seneste døgn</h3>${this.graf()}</div>
      <div class="kort" style="left:622px;top:444px;right:0;bottom:0;padding:12px 20px">${rk("Voksenindhold", nf(n("parental_control_blocked"), 0), "Blokerede opslag")}${rk("Sikker søgning", nf(n("safe_searches_enforced"), 0), "Søgninger gjort sikre")}</div>`;
  }
  guide() {
    const t = [["Installér AdGuard Home", "I Home Assistant: Indstillinger → Apps → AdGuard Home → Installér og start."], ["Tilføj integrationen", "Indstillinger → Enheder og tjenester. AdGuard Home dukker op af sig selv. Tryk Tilføj."], ["Lad netværket bruge den", "I UniFi: Settings → Networks → dit netværk → DNS Server = Home Assistants adresse. Er Home Assistant slukket, virker opslag på internettet ikke, før adressen er sat tilbage."]];
    return `<div class="kort" style="left:204px;right:204px;top:48px;bottom:60px;padding:34px 48px"><div style="display:flex;align-items:center;gap:16px;margin-bottom:14px"><span style="color:var(--accent);display:flex">${ico("skjold", 46)}</span><div><h2>DNS-sikkerhed er ikke koblet på endnu</h2><div class="muted" style="margin-top:4px">AdGuard Home blokerer reklamer og farlige sider for alle enheder i huset. Siden udfyldes af sig selv bagefter.</div></div></div>${t.map(([a, b], i) => `<div class="trin"><b>${i + 1}</b><div><h3>${a}</h3><span class="muted">${b}</span></div></div>`).join("")}</div>`;
  }
  async historik(id) {
    try {
      const r = await this.ws("history/history_during_period", { start_time: new Date(Date.now() - 864e5).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false });
      this.hist = (r[id] || []).map((x) => [x.lu * 1000, parseFloat(x.s)]).filter((x) => x[1] >= 0);
      this.nyt();
    } catch (e) { this.hist = []; }
  }
  // Tallet i AdGuard er en løbende sum. Pr. time = stigningen (falder summen, er perioden rullet videre)
  graf() {
    const t0 = Math.floor(Date.now() / 36e5) * 36e5 - 23 * 36e5, b = Array(24).fill(0), h = this.hist || [];
    for (let i = 1; i < h.length; i++) { const k = Math.floor((h[i][0] - t0) / 36e5), d = h[i][1] - h[i - 1][1]; if (k >= 0 && k < 24 && d > 0) b[k] += d; }
    const mx = Math.max(...b);
    if (!mx) return `<div class="tom" style="height:170px">Der er ingen historik endnu</div>`;
    return `<div style="display:flex;align-items:flex-end;gap:5px;height:158px;margin-top:12px">${b.map((v) => `<i style="flex:1;height:${Math.max(2, (v / mx) * 100)}%;border-radius:4px;background:linear-gradient(var(--accent),rgba(150,105,55,.5))"></i>`).join("")}</div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:6px"><span>${new Date(t0).getHours()}.00</span><span>Flest: ${this.T.nf(mx, 0)} på en time</span><span>nu</span></div>`;
  }
  tryk(g, v) {
    if (g !== "sk") return;
    const e = this.ent("switch", v), o = this.host.v(e) === "on";
    if (o && this.spørg !== v) { this.spørg = v; clearTimeout(this.sp); this.sp = setTimeout(() => { this.spørg = null; this.nyt(); }, 5000); return this.nyt(); }
    this.spørg = null;
    this.host.call("switch", o ? "turn_off" : "turn_on", { entity_id: e });
    this.nyt();
  }
}
globalThis.FSDns = FSDns;
