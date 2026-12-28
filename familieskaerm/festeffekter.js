// Festlige animationer til selskabslegene: dannebrog, fyrværkeri, konfetti, serpentiner, balloner og champagne.
// Tegnes på et lærred oven på skærmen, som ikke tager imod tryk.
const W = 1280, H = 776, TAU = Math.PI * 2;
const COL = ["#efcd86", "#abd6df", "#c9646f", "#8fb3ad", "#f2efdc", "#d8b545"];
const rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];
const sheet = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); return c; };
const dark = (hex, f) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)).join(",")})`;

// Figurer, der tegnes én gang og derefter kopieres
const art = {};
const get = (k, make) => (art[k] ||= make());
// Officielle mål: 28 høj (12-4-12) og 37 lang (12-4-21)
const flag = () => get("flag", () => sheet(148, 112, (c) => {
  c.fillStyle = "#c8102e"; c.fillRect(0, 0, 148, 112);
  c.fillStyle = "#fff"; c.fillRect(48, 0, 16, 112); c.fillRect(0, 48, 148, 16);
}));
const balloon = (col) => get("b" + col, () => sheet(120, 156, (c) => {
  const g = c.createRadialGradient(42, 40, 6, 60, 66, 74);
  g.addColorStop(0, "#fff"); g.addColorStop(0.18, col); g.addColorStop(1, dark(col, 0.55));
  c.fillStyle = g;
  c.beginPath(); c.moveTo(60, 142); c.bezierCurveTo(-18, 92, -2, 4, 60, 4); c.bezierCurveTo(122, 4, 138, 92, 60, 142); c.fill();
  c.beginPath(); c.moveTo(60, 138); c.lineTo(51, 152); c.lineTo(69, 152); c.fill();
}));
const bottle = () => get("bottle", () => sheet(150, 430, (c) => {
  const glass = c.createLinearGradient(10, 0, 140, 0);
  [[0, "#0d2418"], [0.22, "#3f7a56"], [0.4, "#1b4530"], [1, "#081610"]].forEach(([p, q]) => glass.addColorStop(p, q));
  c.fillStyle = glass;
  c.beginPath(); c.moveTo(55, 30); c.lineTo(55, 130); c.bezierCurveTo(52, 180, 10, 190, 10, 240); c.lineTo(10, 420); c.quadraticCurveTo(75, 434, 140, 420); c.lineTo(140, 240); c.bezierCurveTo(140, 190, 98, 180, 95, 130); c.lineTo(95, 30); c.fill();
  const gold = c.createLinearGradient(48, 0, 102, 0);
  [[0, "#8a7030"], [0.3, "#f6e3a0"], [1, "#8a7030"]].forEach(([p, q]) => gold.addColorStop(p, q));
  c.fillStyle = gold;
  c.fillRect(52, 24, 46, 92); c.fillRect(47, 16, 56, 14);
  c.fillStyle = "#efe6c8"; c.fillRect(10, 268, 130, 96);
  c.fillStyle = "#a6984f"; c.fillRect(10, 276, 130, 4); c.fillRect(10, 352, 130, 4);
  c.fillStyle = "#3a3420"; c.font = "italic 700 25px Georgia, serif"; c.textAlign = "center"; c.fillText("Skål!", 75, 325);
}));

const DRAW = {
  flag(c, o) {
    const w = 148 * o.s, h = 112 * o.s, n = 18, img = flag();
    c.fillStyle = "#e9e4d4"; c.fillRect(-4 * o.s, -6 * o.s, 6 * o.s, h * 2.1);
    c.fillStyle = "#e3c25a"; c.beginPath(); c.arc(-o.s, -9 * o.s, 7 * o.s, 0, TAU); c.fill();
    for (let i = 0; i < n; i++) {
      const p = o.ph - i * 0.42, y = Math.sin(p) * 9 * o.s * (i / n), x = (i * w) / n;
      c.drawImage(img, (i * 148) / n, 0, 148 / n, 112, x, y, w / n + 0.7, h);
      const d = Math.cos(p) * 0.24 * Math.min(1, i / 4);
      c.fillStyle = d > 0 ? `rgba(0,0,0,${d})` : `rgba(255,255,255,${-d})`;
      c.fillRect(x, y, w / n + 0.7, h);
    }
  },
  paper(c, o) {
    // Papiret vender sig i luften
    const f = Math.cos(o.ph);
    c.scale(1, Math.abs(f) < 0.12 ? 0.12 : f);
    c.fillStyle = f > 0 ? o.col : dark(o.col, 0.7);
    if (o.round) { c.beginPath(); c.arc(0, 0, o.s * 0.55, 0, TAU); c.fill(); } else c.fillRect(-o.s / 2, -o.s * 0.8, o.s, o.s * 1.6);
  },
  ribbon(c, o) {
    c.lineWidth = o.s;
    c.lineCap = "round";
    let x = Math.sin(o.ph) * o.r, y = 0;
    for (let j = 1; j < 34; j++) {
      const p = o.ph + j * 0.42, r = o.r * (1 - j / 60), nx = Math.sin(p) * r, ny = -j * 9;
      c.strokeStyle = Math.cos(p) > 0 ? o.col : o.back;
      c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke();
      x = nx; y = ny;
    }
  },
  balloon(c, o) {
    const w = 120 * o.s, h = 156 * o.s;
    c.strokeStyle = "rgba(240,240,230,.6)"; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, h * 0.46); c.bezierCurveTo(14, h * 0.8, -14, h, Math.sin(o.ph) * 12, h * 1.4); c.stroke();
    c.drawImage(balloon(o.col), -w / 2, -h / 2, w, h);
  },
  spark(c, o) {
    c.strokeStyle = o.col; c.lineWidth = o.s; c.lineCap = "round";
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-o.vx * 0.085, -o.vy * 0.085 + 0.5); c.stroke();
  },
  bubble(c, o) {
    c.strokeStyle = "rgba(246,227,160,.9)"; c.lineWidth = 1.6;
    c.beginPath(); c.arc(0, 0, o.s, 0, TAU); c.stroke();
    c.fillStyle = "rgba(255,248,214,.22)"; c.fill();
    c.fillStyle = "rgba(255,255,255,.85)"; c.beginPath(); c.arc(-o.s * 0.35, -o.s * 0.35, o.s * 0.2, 0, TAU); c.fill();
  },
  foam(c, o) { c.fillStyle = o.col; c.beginPath(); c.arc(0, 0, o.s, 0, TAU); c.fill(); },
  cork(c, o) {
    c.fillStyle = "#c79a63"; c.fillRect(-13, -4, 26, 30);
    c.fillStyle = "#e0b987"; c.beginPath(); c.ellipse(0, -6, 19, 13, 0, 0, TAU); c.fill();
  },
  bottle(c) { c.drawImage(bottle(), -75, -430); },
};

export const EFFEKTER = ["dannebrog", "fyrværkeri", "konfetti", "serpentiner", "balloner", "champagne"];
export class Festeffekter {
  constructor(parent) {
    this.cv = document.createElement("canvas");
    this.cv.className = "fx";
    this.cv.width = W;
    this.cv.height = H;
    this.cv.hidden = true;
    parent.append(this.cv);
    this.stop();
  }
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.l = [];
    this.todo = [];
    this.cv.hidden = true;
  }
  // Flere effekter kan køre samtidig. Hver af dem slutter af sig selv
  play(name) {
    this.now ??= 0;
    this[{ dannebrog: "_flags", fyrværkeri: "_fireworks", konfetti: "_confetti", serpentiner: "_ribbons", balloner: "_balloons", champagne: "_champagne", drys: "_burst" }[name]]();
    if (this.raf) return;
    this.cv.hidden = false;
    let last = performance.now();
    const step = (t) => {
      if (!this.cv.isConnected) return this.stop();
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      this._step(dt);
      if (!this.l.length && !this.todo.length) return this.stop();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  _at(s, f) { this.todo.push({ t: this.now + s, f }); }
  // g = tyngde, d = luftmodstand, l = liv fra 1 til 0, k = hvor hurtigt det svinder, sway = sving fra side til side
  _add(k, o) { this.l.push({ k, vx: 0, vy: 0, g: 0, d: 0, a: 0, va: 0, ph: rnd(0, TAU), vp: 0, sway: 0, l: 1, fade: 0, s: 1, ...o }); }
  _step(dt) {
    this.now += dt;
    const go = this.todo.filter((q) => q.t <= this.now);
    this.todo = this.todo.filter((q) => q.t > this.now);
    go.forEach((q) => q.f());
    const c = this.cv.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    const old = this.l;
    this.l = []; // figurerne kan selv tilføje nye undervejs
    for (const o of old) {
      const f = Math.max(0, 1 - o.d * dt);
      o.vx *= f;
      o.vy = o.vy * f + o.g * dt;
      o.ph += o.vp * dt;
      o.a += o.va * dt;
      o.x += (o.vx + Math.cos(o.ph) * o.sway) * dt;
      o.y += o.vy * dt;
      o.l -= o.fade * dt;
      if (o.each) o.each(o, dt);
      // Det, der er på vej væk fra skærmen, kommer ikke tilbage
      if (o.l > 0 && !(o.y > H + 330 && o.vy >= 0) && !(o.y < -260 && o.vy < 0 && !o.g)) this.l.push(o);
    }
    for (const o of this.l) {
      c.setTransform(1, 0, 0, 1, o.x, o.y);
      c.rotate(o.a);
      c.globalAlpha = Math.min(1, o.l * 1.6);
      DRAW[o.k](c, o);
    }
    c.globalAlpha = 1;
  }
  _flags() {
    for (let i = 0; i < 30; i++) this._at(i * 0.13, () => this._add("flag", { x: rnd(10, W - 110), y: -230, vy: rnd(170, 270), s: rnd(0.45, 1.05), a: rnd(-0.35, 0.35), va: rnd(-0.12, 0.12), vp: rnd(5, 8), sway: rnd(20, 60) }));
  }
  _shell(x, y) {
    const col = any(COL), two = any(COL), gold = Math.random() < 0.3, n = gold ? 70 : 90, ring = Math.random() < 0.3;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = ring ? rnd(290, 320) : rnd(60, 380);
      this._add("spark", { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gold ? 130 : 80, d: gold ? 1.5 : 1.3, fade: gold ? rnd(0.35, 0.5) : rnd(0.55, 0.9), s: gold ? 3 : 4, col: gold ? "#f4d47c" : i % 3 ? col : two });
    }
  }
  _fireworks() {
    for (let i = 0; i < 15; i++) this._at(i * 0.33 + rnd(0, 0.25), () => {
      const up = rnd(90, 330), x = rnd(160, W - 160), T = rnd(0.75, 1);
      // Raketten stiger, til farten er brugt, og springer dér
      const g = (2 * (H - up)) / (T * T);
      this._add("spark", { x, y: H, vy: -g * T, g, s: 5, col: "#ffe9b0", each: (o) => {
        this._add("spark", { x: o.x + rnd(-2, 2), y: o.y + 14, vx: rnd(-18, 18), vy: rnd(20, 90), fade: 2.4, s: 2.5, col: "#f0b95c" });
        if (o.vy >= 0) { o.l = 0; this._shell(o.x, o.y); }
      } });
    });
  }
  _cannon(x, dir, n, pow) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + dir * rnd(0.08, 0.75), v = rnd(0.45, 1) * pow;
      this._add("paper", { x, y: H + 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 420, d: 1.15, va: rnd(-4, 4), vp: rnd(5, 13), sway: rnd(10, 50), s: rnd(9, 17), round: i % 5 === 0, col: any(COL) });
    }
  }
  _confetti() { [0, 0.7, 1.5].forEach((t, i) => this._at(t, () => { this._cannon(0, 1, 75 - i * 15, 1750); this._cannon(W, -1, 75 - i * 15, 1750); })); }
  // Et lille drys i hjørnerne, når tiden stadig går og ordet skal kunne læses
  _burst() { this._cannon(0, 0.35, 22, 1150); this._cannon(W, -0.35, 22, 1150); }
  _ribbons() {
    for (let i = 0; i < 26; i++) this._at(i * 0.14, () => {
      const col = any(COL);
      this._add("ribbon", { x: rnd(40, W - 40), y: -10, vy: rnd(210, 330), vp: rnd(3, 6), sway: rnd(10, 40), a: rnd(-0.25, 0.25), s: rnd(7, 11), r: rnd(16, 30), col, back: dark(col, 0.6) });
    });
    this._at(0.4, () => this._burst());
  }
  _balloons() {
    for (let i = 0; i < 28; i++) this._at(i * 0.13, () => this._add("balloon", { x: rnd(50, W - 50), y: H + 130, vy: -rnd(190, 320), vp: rnd(1.2, 2.4), sway: rnd(20, 50), s: rnd(0.55, 1.15), col: any(["#c9646f", "#d8b545", "#6d9c94", "#7fbccb", "#e6e1c4"]) }));
  }
  _champagne() {
    const B = { x: 200, y: H + 24, a: 0.32 }, tip = { x: B.x + Math.sin(B.a) * 420, y: B.y - Math.cos(B.a) * 420 }, t0 = this.now;
    this._add("bottle", { ...B, each: (o) => { const s = this.now - t0; o.a = B.a + (s < 0.9 ? Math.sin(s * 55) * 0.03 * s : 0); if (s > 3.6) o.fade = 1.4; } });
    this._at(0.9, () => this._add("cork", { x: tip.x, y: tip.y, vx: 470, vy: -900, g: 620, a: B.a, va: 11 }));
    for (let i = 0; i < 44; i++) this._at(0.9 + i * 0.05, () => {
      for (let j = 0; j < 7; j++) {
        const a = -Math.PI / 2 + B.a + rnd(-0.24, 0.24), v = rnd(350, 1150) * (1 - i / 70);
        this._add("foam", { x: tip.x, y: tip.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 900, d: 0.4, fade: rnd(0.3, 0.6), s: rnd(3, 9), col: any(["#fffaf0", "#f6e9b8", "#f1d98a"]) });
      }
    });
    for (let i = 0; i < 90; i++) this._at(1 + i * 0.04, () => this._add("bubble", { x: rnd(20, W - 20), y: H + 20, vy: -rnd(180, 380), vp: rnd(2, 5), sway: rnd(10, 40), s: rnd(4, 15) }));
  }
}
