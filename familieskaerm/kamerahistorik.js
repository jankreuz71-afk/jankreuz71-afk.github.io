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
  const DAGE = 30; // så langt tilbage kan man bladre
  const SIDE = 60; // rækker ad gangen
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const to = (n) => String(n).padStart(2, "0");
  const dag = (n) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n); };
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
  .kh video { width:100%; height:100%; object-fit:contain; display:block; }`;

  class Historik {
    constructor(host) {
      Object.assign(this, { host, dage: 0, type: "alle", kamera: "", vis: SIDE, valgt: null, poster: [], fejl: [], henter: false, tur: 0, hentet: 0, lyd: false });
      this.signeret = new Map();
    }
    ws(besked) { return this.host._hass.callWS(besked); }

    // Kaldes ved hver gentegning af skærmen. Siden beholder sin egen DOM, så videoen ikke starter forfra
    mount(parent, kameraer) {
      this.kameraer = kameraer;
      if (!this.root) this.byg();
      if (this.root.parentNode !== parent) {
        parent.replaceChildren(this.root);
        this.hent();
      } else if (this.dage === 0 && !this.henter && Date.now() - this.hentet > 60000) this.hent(true);
    }
    // Åbn siden på et bestemt kamera
    vælg(kamera) {
      Object.assign(this, { kamera: kamera || "", type: "alle", dage: 0, vis: SIDE, valgt: null });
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
      const r = await this.ws({ type: "aarlo_library", entity_id: c.entity, at_most: 1000 });
      return (r.videos || [])
        .filter((v) => v.created_at >= fra && v.created_at < til)
        .map((v) => ({ id: `${c.entity}:${v.created_at}`, tid: v.created_at, sek: Math.round(v.duration || 0), typer: [arloType(v.object)], kamera: c.entity, navn: c.name, mini: v.thumbnail, url: v.url }));
    }

    async miniature(m) {
      const p = this.poster.find((x) => x.id === m.dataset.m);
      if (!p?.mini) return;
      try {
        let src = p.mini;
        if (p.sign) {
          src = this.signeret.get(p.id);
          if (!src) this.signeret.set(p.id, (src = (await this.ws({ type: "auth/sign_path", path: p.mini, expires: 3600 })).path));
        }
        const i = new Image();
        i.onload = () => m.replaceChildren(i);
        i.onerror = () => this.signeret.delete(p.id);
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
        const url = p.url || (await this.ws({ type: "media_source/resolve_media", media_content_id: p.id })).url;
        if (nr !== this.spil) return;
        const v = document.createElement("video");
        Object.assign(v, { controls: true, playsInline: true, autoplay: true, muted: true, src: url });
        v.setAttribute("playsinline", "");
        v.addEventListener("error", fejl);
        v.addEventListener("timeupdate", () => { if (v.isConnected) this.host.lastTouch = Date.now(); }); // pauseskærmen venter, mens der afspilles
        skærm.replaceChildren(v);
      } catch (e) { fejl(); }
    }

    tegn(top) {
      const d = dag(this.dage);
      const navn = this.dage === 0 ? "I dag" : this.dage === 1 ? "I går" : ["Søn", "Man", "Tirs", "Ons", "Tors", "Fre", "Lør"][d.getDay()] + `dag ${d.getDate()}/${d.getMonth() + 1}`;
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
