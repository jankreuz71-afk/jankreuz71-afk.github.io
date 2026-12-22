// Fælles byggesten: tilfældighed, matematik, farver og opgaver (små programmer, der kører over tid).
export default (K) => {
  K.rand = Math.random; // kan skiftes ud i test
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + K.rand() * (b - a);
  const heltal = (a, b) => Math.floor(rnd(a, b + 1));
  const chance = (p) => K.rand() < p;
  const vælg = (l) => l[Math.floor(K.rand() * l.length)];
  const vægtet = (l, f) => { // vælg ét element, hvor f giver vægten
    const w = l.map((x) => Math.max(0, f(x) || 0)), sum = w.reduce((a, b) => a + b, 0);
    if (!(sum > 0)) return null;
    let r = K.rand() * sum;
    for (let i = 0; i < l.length; i++) if ((r -= w[i]) <= 0 && w[i] > 0) return l[i];
    return l[w.findLastIndex((x) => x > 0)];
  };
  const bland = (l) => { const r = l.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(K.rand() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const klem = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const vinkel = (a) => a - TAU * Math.round(a / TAU);
  const afst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const blød = (t) => t * t * (3 - 2 * t);

  // Farver som [r, g, b], ganget med lyset (tone) på stedet
  const lager = new Map();
  const rgb = (h) => { let v = lager.get(h); if (!v) { v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); lager.set(h, v); } return v; };
  const farve = (h, tone, a = 1) => { if (h[0] !== "#") return h; const c = rgb(h); return `rgba(${(c[0] * tone[0]) | 0},${(c[1] * tone[1]) | 0},${(c[2] * tone[2]) | 0},${a})`; };
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return "#" + A.map((x, i) => klem(Math.round(x + (B[i] - x) * t), 0, 255).toString(16).padStart(2, "0")).join(""); };

  // En opgave er en generator, der giver det fra sig, den venter på:
  //   tal → sekunder · funktion(dt) → til den svarer true · {alle: [...]} → alle færdige · {første: [...]} → den første færdige
  class Opgave {
    constructor(gen) { this.gen = gen; this.vent = null; this.færdig = false; }
    trin(dt) {
      for (let n = 0; n < 60 && !this.færdig; n++) {
        if (!this.vent) {
          const r = this.gen.next();
          if (r.done) { this.færdig = true; break; }
          this.vent = this._vent(r.value);
        }
        if (!this.vent.trin(dt)) return false;
        this.vent.stop?.();
        this.vent = null;
        dt = 0;
      }
      return this.færdig;
    }
    stop() { if (this.færdig) return; this.færdig = true; this.vent?.stop?.(); this.vent = null; try { this.gen.return(); } catch (e) { console.warn("Katteliv:", e); } }
    _vent(v) {
      if (typeof v === "number") { let t = v; return { trin: (dt) => (t -= dt) <= 0 }; }
      if (typeof v === "function") return { trin: (dt) => v(dt) === true };
      const l = (v?.alle || v?.første || []).map((g) => new Opgave(g.next ? g : (function* () { yield g; })())), stop = () => l.forEach((o) => o.stop());
      return { stop, trin: (dt) => { const f = l.map((o) => o.færdig || o.trin(dt)); return v.alle ? f.every(Boolean) : f.some(Boolean); } };
    }
  }
  Object.assign(K, { TAU, rnd, heltal, chance, vælg, vægtet, bland, klem, lerp, vinkel, afst, blød, rgb, farve, mix, Opgave });
};
