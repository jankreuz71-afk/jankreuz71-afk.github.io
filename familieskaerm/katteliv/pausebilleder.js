// Kattene på pauseskærmen: skåret ud af kalenderbillederne (../kalender/) og sat led i, så de kan bevæge sig som en tegnefilm.
// pause/<navn>.webp er billedet. pause/<navn>.json er skelettet: led [navn, forælder, x, y], og et net (p: sted og billedpunkt,
// i og v: hvilke led et punkt følger og hvor meget, t: trekanter). "gaalille" og "gaastor" er dem, der kan gå.
// w, h: kattens mål. låg: [x, y, b, h, x2, y2] = feltet over øjnene og stedet i billedet med de lukkede øjne. øjne: [x, y, rx, ry].
export default (K) => {
  K.PAUSEKATTE = {
    vink: { w: 203, h: 229, låg: [77, 26, 72, 50, 207, 0], øjne: [[99.5, 56.1, 14.2, 12.6], [132.0, 44.7, 10.2, 11.5]] },
    favn: { w: 313, h: 231, låg: [65, 35, 83, 58, 317, 0], øjne: [[122.1, 70.5, 17.2, 15.0], [82.9, 56.6, 11.0, 13.9]] },
    wow: { w: 224, h: 225, låg: [29, 42, 80, 72, 228, 0], øjne: [[84.0, 88.9, 16.8, 16.9], [47.0, 67.5, 11.2, 16.9]] },
    kig: { w: 160, h: 169, låg: [100, 18, 49, 48, 164, 0], øjne: [[117.6, 48.2, 11.2, 11.0], [137.6, 32.1, 6.4, 8.5]] },
    lur: { w: 200, h: 165, låg: [108, 86, 67, 45, 204, 0], øjne: [[130.0, 111.4, 14.0, 12.4], [161.0, 105.6, 8.0, 12.4]] },
    snig: { w: 244, h: 177, låg: [139, 80, 73, 48, 248, 0], øjne: [[161.0, 106.2, 14.6, 14.2], [197.6, 101.8, 8.5, 14.2]] },
    sov: { w: 182, h: 129 },
    bunke: { w: 325, h: 212, låg: [85, 43, 120, 87, 329, 0], øjne: [[105.6, 111.3, 13.0, 11.7], [128.4, 99.6, 9.8, 10.6], [183.6, 62.5, 13.7, 12.7], [151.1, 78.4, 9.8, 11.7]] },
    lys: { w: 346, h: 209, låg: [45, 31, 78, 67, 350, 0], øjne: [[69.2, 75.2, 15.6, 14.6], [103.8, 52.2, 12.1, 13.6]] },
    hiv: { w: 281, h: 214, låg: [32, 53, 40, 46, 285, 0], øjne: [[52.0, 76.0, 12.6, 15.0]] },
    gaver: { w: 341, h: 231 },
    paraply: { w: 385, h: 334, låg: [84, 123, 201, 84, 389, 0], øjne: [[129.0, 168.7, 15.4, 16.7], [102.0, 148.6, 11.5, 16.7], [261.8, 182.0, 15.4, 16.7], [229.1, 165.3, 11.5, 16.7]] },
    blade: { w: 362, h: 215, låg: [144, 109, 103, 56, 366, 0], øjne: [[173.8, 140.8, 19.9, 16.1], [224.4, 133.3, 14.5, 16.1]] },
    graeskar: { w: 323, h: 256, låg: [71, 44, 83, 67, 327, 0], øjne: [[129.2, 69.1, 16.2, 16.6], [88.8, 87.0, 11.3, 15.4]] },
    kurv: { w: 299, h: 253, låg: [90, 88, 84, 54, 303, 0], øjne: [[149.5, 118.9, 16.4, 15.2], [109.1, 110.1, 12.0, 13.9]] },
    gaalille: { w: 234, h: 206, låg: [280, 46, 74, 49, 387, 0], øjne: [[152.7, 97.8, 15.9, 14.0], [187.8, 91.3, 9.1, 14.0]] },
    gaastor: { w: 234, h: 206, låg: [274, 48, 81, 52, 394, 0], øjne: [[145.6, 89.2, 16.1, 15.6], [185.9, 84.3, 9.4, 15.6]] },
  };
  K.pausefil = (navn, type) => new URL(`./pause/${navn}.${type}`, import.meta.url).href;

  const VS = "attribute vec2 p,q;uniform vec2 st;varying vec2 v;void main(){v=q;gl_Position=vec4(p.x/st.x*2.-1.,1.-p.y/st.y*2.,0.,1.);}";
  const FS = "precision mediump float;varying vec2 v;uniform sampler2D b;uniform vec2 bs;uniform vec4 l;uniform vec2 l2;uniform float luk;void main(){vec4 c=texture2D(b,v/bs);vec2 r=v-l.xy;if(luk>0.&&r.x>0.&&r.y>0.&&r.x<l.z&&r.y<l.w*luk){vec4 d=texture2D(b,(l2+r)/bs);c=d+c*(1.-d.a);}gl_FragColor=c;}";
  const tal = (s, T) => new T(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer), KANT = 64; // KANT: luft om katten, så en vinkende pote ikke bliver skåret af

  // Tegner en kat med bøjede led. Ét fælles WebGL-lærred bruges til alle katte
  K.Ledtegner = class {
    constructor(tabt) {
      const c = (this.c = document.createElement("canvas")), g = (this.g = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true })); if (!g) return;
      c.addEventListener("webglcontextlost", () => { this.g = null; tabt?.(); });
      const s = (t, k) => { const o = g.createShader(t); g.shaderSource(o, k); g.compileShader(o); return o; }, p = g.createProgram(); g.attachShader(p, s(g.VERTEX_SHADER, VS)); g.attachShader(p, s(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) { this.g = null; return; }
      g.useProgram(p); this.u = Object.fromEntries(["st", "bs", "l", "l2", "luk"].map((n) => [n, g.getUniformLocation(p, n)])); this.a = ["p", "q"].map((n) => g.getAttribLocation(p, n)); this.a.forEach((n) => g.enableVertexAttribArray(n)); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
    // Henter billede og skelet. Uden WebGL vises katten bare uden bevægelige led
    async hent(navn) {
      const i = new Image(); i.crossOrigin = "anonymous"; i.src = K.pausefil(navn, "webp"); const [d] = await Promise.all([fetch(K.pausefil(navn, "json")).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }), i.decode()]), p = tal(d.p, Uint16Array), n = p.length / 4;
      const o = { i, led: d.led, nr: Object.fromEntries(d.led.map((e, k) => [e[0], k])), n, x: new Float32Array(n), y: new Float32Array(n), ud: new Float32Array(n * 2), uv: new Float32Array(n * 2), k: tal(d.i, Uint8Array), v: tal(d.v, Uint8Array), t: tal(d.t, Uint16Array) }; for (let j = 0; j < n; j++) { o.x[j] = p[j * 4] / 8 - 64; o.y[j] = p[j * 4 + 1] / 8 - 64; o.uv[j * 2] = p[j * 4 + 2] / 8; o.uv[j * 2 + 1] = p[j * 4 + 3] / 8; }
      return o;
    }
    // stilling: { led: [drejning, dx, dy] }. Returnerer et billede på (w + 2·KANT) × (h + 2·KANT) i målet s
    tegn(o, m, stilling, luk, s) {
      const g = this.g; if (!g) return null; const W = m.w + KANT * 2, H = m.h + KANT * 2, bw = Math.ceil(W * s), bh = Math.ceil(H * s), M = [];
      o.led.forEach(([n, f, x, y], k) => { const [r, a, b] = stilling[n] || [0, 0, 0], c = Math.cos(r), e = Math.sin(r), l = [c, e, -e, c, x - c * x + e * y + (a || 0), y - e * x - c * y + (b || 0)], F = f >= 0 ? M[f] : null; M[k] = F ? [F[0] * l[0] + F[2] * l[1], F[1] * l[0] + F[3] * l[1], F[0] * l[2] + F[2] * l[3], F[1] * l[2] + F[3] * l[3], F[0] * l[4] + F[2] * l[5] + F[4], F[1] * l[4] + F[3] * l[5] + F[5]] : l; });
      for (let j = 0; j < o.n; j++) { const x = o.x[j], y = o.y[j]; let X = 0, Y = 0, V = 0; for (let z = j * 3; z < j * 3 + 3; z++) { const v = o.v[z]; if (!v) continue; const q = M[o.k[z]]; X += (q[0] * x + q[2] * y + q[4]) * v; Y += (q[1] * x + q[3] * y + q[5]) * v; V += v; } o.ud[j * 2] = X / V + KANT; o.ud[j * 2 + 1] = Y / V + KANT; }
      if (this.c.width < bw || this.c.height < bh) { this.c.width = Math.max(this.c.width, bw); this.c.height = Math.max(this.c.height, bh); } g.viewport(0, this.c.height - bh, bw, bh); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      if (o.hos !== this) { o.hos = this; o.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, o.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, o.i); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); o.bp = g.createBuffer(); o.bq = g.createBuffer(); o.bt = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, o.bq); g.bufferData(g.ARRAY_BUFFER, o.uv, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.bt); g.bufferData(g.ELEMENT_ARRAY_BUFFER, o.t, g.STATIC_DRAW); }
      g.bindTexture(g.TEXTURE_2D, o.tex); g.bindBuffer(g.ARRAY_BUFFER, o.bp); g.bufferData(g.ARRAY_BUFFER, o.ud, g.DYNAMIC_DRAW); g.vertexAttribPointer(this.a[0], 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ARRAY_BUFFER, o.bq); g.vertexAttribPointer(this.a[1], 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, o.bt);
      const l = m.låg || [0, 0, 0, 0, 0, 0]; g.uniform2f(this.u.st, W, H); g.uniform2f(this.u.bs, o.i.naturalWidth, o.i.naturalHeight); g.uniform4f(this.u.l, l[0], l[1], l[2], l[3]); g.uniform2f(this.u.l2, l[4], l[5]); g.uniform1f(this.u.luk, m.låg ? luk : 0); g.drawElements(g.TRIANGLES, o.t.length, g.UNSIGNED_SHORT, 0);
      return { c: this.c, bw, bh, x: -KANT, y: -KANT, W, H };
    }
  };
};
