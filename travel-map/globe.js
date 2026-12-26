// The satellite globe. One WebGL shader draws the whole Earth; around each scene, sharper "patches" of imagery
// with crisp coasts, lakes and rivers are laid over the flat world picture.
import { W, H, KM, RAD, clamp, dot } from "./geo.js?v=4f7ebd4d";

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const patchCode = i => `
  { vec4 A = pa[${i}], B = pb[${i}];
    vec2 q = A.zw + t * vec2(d.x*A.x + d.y*A.y, d.y*A.x - d.x*A.y);
    float dz = B.y + t*d.z, s = dz / (1. - (B.x + dz)*B.x), m = abs(s) < .2 ? s*(1. + s*s*(1./3. + s*s*(.2 + s*s/7.))) : .5*log((1. + s)/max(1. - s, 1e-6));
    vec2 uv = vec2(.5 + atan(q.y, q.x)*B.z, .5 - m*B.z), e = min(uv, 1. - uv);
    vec3 c = texture(tp${i}, uv).rgb;
    col = mix(col, c, q.x > 0. ? B.w * smoothstep(0., .09, e.x) * smoothstep(0., .09, e.y) : 0.); }`;

const FRAG = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec3 C, F, R, U, L; uniform vec2 ctr; uniform float cc, foc, k, night;
uniform sampler2D base, tp0, tp1, tp2, tp3; uniform vec4 pa[4], pb[4];
out vec4 o;
void main(){
  vec2 s = vec2(gl_FragCoord.x*k, ${H}. - gl_FragCoord.y*k);
  vec3 d = F + (s.x - ctr.x)/foc*R - (s.y - ctr.y)/foc*U;
  float a = dot(d, d), b = dot(C, d), disc = b*b - a*cc, sa = sqrt(a), sq = sqrt(max(disc, 0.)), t = (-b - sq)/a;
  vec3 P = C + t*d; float Z = clamp(P.z, -1., 1.), cl = sqrt(max(1. - Z*Z, 1e-5)), cv = max(sq/sa, .02);
  float fp = t*sa*k/foc/sqrt(cv);
  vec3 col = textureGrad(base, vec2(atan(P.y, P.x)/6.2831853 + .5, .5 - asin(Z)/3.14159265), vec2(fp/6.2831853/cl, 0.), vec2(0., fp/3.14159265)).rgb;
  ${[0, 1, 2, 3].map(patchCode).join("")}
  col *= 255.;
  float Y = dot(col, vec3(.30, .59, .11)); col = Y + (col - Y)*1.22; col = (col - 88.)*1.13 + 88.; col *= .97*vec3(.935, 1., .97);
  float sea = clamp((col.b - max(col.r, col.g) - 8.)/40., 0., 1.), m = dot(col, vec3(.25, .45, .30));
  col += (vec3(m*.55 + 4., m*1.02 + 3., m*1.75 + 8.) - col)*.55*sea;
  float q = clamp((dot(P, L) + .15)/.9, 0., 1.); q = q*q*(3. - 2.*q);
  col *= 1. - night*(1. - (.10 + .90*q));
  float k1 = 1. - cv, hz = min(1.15*k1*k1*k1*k1, .92); col += (vec3(126., 172., 214.)*(1. - night*(1. - (.25 + .75*q))) - col)*hz;
  float h = sqrt(max(dot(C, C) - b*b/a, 0.)) - 1., hp = max(h, 0.), g1 = exp(-hp/.0085), g2 = exp(-hp/.045);
  vec3 air = vec3(6. + g1*120. + g2*26., 9. + g1*165. + g2*52., 18. + g1*205. + g2*96.);
  float edge = b < 0. ? clamp(.5 - h/(sqrt(max(cc, 1e-6))*k/foc), 0., 1.) : 0.;
  o = vec4(mix(air, col, disc > 0. ? edge : 0.)/255., 1.);
}`;

const MERC = 40075.017;
const mercY = la => 0.5 - Math.asinh(Math.tan(clamp(la, -85, 85) * RAD)) / (2 * Math.PI);
const AB = {}; [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"].forEach((c, i) => AB[c] = i);

// ---- files ----
const blobs = new Map(), shapes = new Map(); let have = null;
export const file = async (path, kind) => { const r = await fetch(new URL(path, import.meta.url)); if (!r.ok) throw new Error(path + " " + r.status); return r[kind](); };
const once = (map, key, make) => { if (!map.has(key)) map.set(key, make().catch(e => { map.delete(key); throw e; })); return map.get(key); };
const blocks = () => have ||= file("data/blocks.json", "json").then(b => ({ 7: new Set(b[7]), 8: new Set(b[8]) })).catch(e => { have = null; throw e; });
const block = (z, x, y) => once(blobs, `${z}/${x}-${y}`, () => file(`img/${z}/${x}-${y}.webp`, "blob"));

// a ring of coast, lake or river as x, y in world units (0 to 1, Mercator)
function decode(s, cx, cy, coast) {
  const out = [], raw = []; let i = 0, x = 0, y = 0;
  const num = () => { let v = 0, sh = 0, c; do { c = AB[s[i++]]; v |= (c & 31) << sh; sh += 5; } while (c & 32); return v & 1 ? -((v + 1) >> 1) : v >> 1; };
  while (i < s.length) { x += num(); y += num(); out.push((cx + x / 2000 + 180) / 360, mercY(cy + y / 2000)); raw.push([x, y]); }
  if (coast) {                                                                    // the real shore, without the straight cuts between squares
    const side = v => v === 0 || v === 20000, cut = (a, b) => a[0] === b[0] && side(a[0]) || a[1] === b[1] && side(a[1]);
    let line = null; for (let k = 0, n = raw.length; k < n; k++) { const j = (k + 1) % n; if (cut(raw[k], raw[j])) { line = null; continue; } if (!line) coast.push(line = [out[k * 2], out[k * 2 + 1]]); line.push(out[j * 2], out[j * 2 + 1]); }
  }
  return out;
}
const shapeFile = (x, y) => once(shapes, `${x}_${y}`, async () => {
  let list = []; try { list = await file(`shapes/${x}_${y}.json`, "json"); } catch { return []; }
  return list.map(c => ({ x: c.x, y: c.y, raw: c }));
});
const ready = c => { if (!c.land) { c.coast = []; c.land = c.raw.land.map(r => decode(r, c.x, c.y, c.coast)); c.rims = []; c.lakes = c.raw.lakes.map(r => decode(r, c.x, c.y, c.rims)); c.rivers = c.raw.rivers.map(([w, r]) => [w, decode(r, c.x, c.y)]); c.raw = null; } return c; };

const canvas = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; return x; };

export class Globe {
  constructor() {
    this.canvas = document.createElement("canvas"); this.patches = new Map(); this.stamp = 0;
    const gl = this.gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("no-webgl");
    this.canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener("webglcontextrestored", () => { this.lost = false; this.setup(); this.onrestore?.(); });
    this.setup();
  }
  setup() {
    const gl = this.gl, sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = this.prog = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    this.u = n => (this._u ||= {})[n] ??= gl.getUniformLocation(p, n); this._u = {};
    this.aniso = gl.getExtension("EXT_texture_filter_anisotropic"); this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    ["base", "tp0", "tp1", "tp2", "tp3"].forEach((n, i) => gl.uniform1i(this.u(n), i));
    this.blank = this.texture(null); for (const q of this.patches.values()) q.tex = null;
    if (this.world) this.base = this.texture(this.world, true);
  }
  texture(img, world) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);
    if (img) {
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([8, 16, 34])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, world ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  async loadWorld(tell = () => {}) {
    const r = await fetch(new URL("img/world.jpg", import.meta.url)); if (!r.ok) throw new Error("world " + r.status); let b;
    if (r.body?.getReader) { const parts = [], from = r.body.getReader(), all = +r.headers.get("content-length") || 1.23e6; for (let n = 0;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); n += value.length; tell(Math.min(n / all, 1)); } b = new Blob(parts, { type: "image/jpeg" }); } else b = await r.blob(); let img = await createImageBitmap(b);
    if (this.maxTex < img.width) { const c = canvas(2048, 1024); c.drawImage(img, 0, 0, 2048, 1024); img = c.canvas; }
    this.world = img; this.base = this.texture(img, true);
  }

  // ---- patches ----
  patch(lat, lon, km, px, detail) {                                              // registers a patch; imagery comes with need()
    lat = clamp(lat, -78, 78); const id = [lat.toFixed(2), lon.toFixed(2), Math.round(km), px, +!!detail].join("|");
    if (!this.patches.has(id)) {
      const size = Math.min(km / (MERC * Math.cos(lat * RAD)), 1), lo = ((lon + 180) % 360 + 360) % 360 - 180;
      this.patches.set(id, { id, lat, lon: lo, km, px, detail, size, mx: (lo + 180) / 360, my: mercY(lat), z0: Math.sin(lat * RAD), c: Math.cos(lo * RAD), s: Math.sin(lo * RAD) });
    }
    return this.patches.get(id);
  }
  need(p) {                                                                       // resolves when the patch is ready to be shown
    return p.job ||= (async () => {
      const S = await blocks(), x0 = p.mx - p.size / 2, y0 = p.my - p.size / 2, want = p.px / p.size * .62, z = want <= 8192 ? 5 : want <= 32768 ? 7 : 8;
      const list = (lv, n) => { const out = []; for (let i = Math.floor(x0 * n); i <= Math.floor((x0 + p.size) * n); i++) for (let j = Math.max(0, Math.floor(y0 * n)); j <= Math.min(n - 1, Math.floor((y0 + p.size) * n)); j++) out.push([lv, i, j, n, ((i % n) + n) % n]); return out; };
      let T = list(5, 4); if (z > 5) { const t8 = z === 8 ? list(8, 32).filter(t => S[8].has(`${t[4]}-${t[2]}`)) : []; const c8 = new Set(t8.map(t => `${t[1]}-${t[2]}`));
        const full = t => z === 8 && [0, 1].every(a => [0, 1].every(b => c8.has(`${t[1] * 2 + a}-${t[2] * 2 + b}`) || (t[1] * 2 + a + 1) / 32 < x0 || (t[1] * 2 + a) / 32 > x0 + p.size || (t[2] * 2 + b + 1) / 32 < y0 || (t[2] * 2 + b) / 32 > y0 + p.size));
        T = T.concat(list(7, 16).filter(t => S[7].has(`${t[4]}-${t[2]}`) && !full(t)), t8); }
      const cells = []; if (p.detail) { const la = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / RAD, lo0 = x0 * 360 - 180, lo1 = (x0 + p.size) * 360 - 180, a0 = la(y0 + p.size), a1 = la(y0);
        for (let X = Math.floor(lo0 / 30) * 30; X <= lo1; X += 30) for (let Y = Math.floor(a0 / 30) * 30; Y <= a1; Y += 30) { const wx = ((X + 180) % 360 + 360) % 360 - 180;
          for (const c of await shapeFile(wx, Y)) { const sx = X - wx; if (c.x + sx <= lo1 && c.x + 10 + sx >= lo0 && c.y <= a1 && c.y + 10 >= a0) cells.push([ready(c), sx / 360]); } } }
      await Promise.all(T.map(t => block(t[0], t[4], t[2])));
      p.blob = await this.queue(() => this.compose(p, T, cells, x0, y0)); return p;
    })().catch(e => { p.job = null; throw e; });
  }
  queue(f) { return this.q = (this.q || Promise.resolve()).then(f, f); }          // one patch at a time keeps memory low
  async compose(p, T, cells, x0, y0) {
    const n = p.px, K = n / p.size, c = this.sheet?.canvas.width === n ? this.sheet : canvas(n); if (n > 1500) this.sheet = c;
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.fillStyle = "#081022"; c.fillRect(0, 0, n, n);
    for (const [z, i, j, m, w] of T) { const img = await createImageBitmap(await block(z, w, j)), s = K / m; c.drawImage(img, (i / m - x0) * K - .6, (j / m - y0) * K - .6, s + 1.2, s + 1.2); img.close?.(); }
    if (cells.length) this.detail(c, p, cells, x0, y0, K);
    return new Promise((ok, no) => c.canvas.toBlob(b => b ? ok(b) : no(new Error("patch")), "image/jpeg", .93));
  }
  detail(c, p, cells, x0, y0, K) {
    const n = p.px, kmpx = p.km / n, path = (kind, k = 1) => { const q = new Path2D(); for (const [cell, sx] of cells) for (const r of cell[kind]) { for (let i = 0; i < r.length; i += 2) { const X = (r[i] + sx - x0) * K * k, Y = (r[i + 1] - y0) * K * k; i ? q.lineTo(X, Y) : q.moveTo(X, Y); } if (kind === "land" || kind === "lakes") q.closePath(); } return q; };
    // The imagery is softer than the coast line, so land and sea are pulled apart, each is grown past the shore, and they are put back along the crisp line.
    if (kmpx < .75) {
      const m = Math.round(clamp(p.km / .45, 200, n)), k = m / n, small = path("land", k), shore = path("coast", k), band = 2.6 * .5 / (p.km / m) + 1.5;
      const grow = cut => { const a = canvas(m); a.drawImage(c.canvas, 0, 0, m, m); cut(a); let s = a, z = m; const L = [];
        while (z > 6) { z = Math.ceil(z / 2); const b = canvas(z); b.drawImage(s.canvas, 0, 0, z, z); L.push(b); s = b; }
        a.globalCompositeOperation = "destination-over"; for (const b of L) for (let r = 0; r < 2; r++) a.drawImage(b.canvas, 0, 0, m, m); return a.canvas; };
      const edge = a => { a.lineWidth = band; a.lineJoin = "round"; a.globalCompositeOperation = "destination-out"; a.stroke(shore); };
      const sea = grow(a => { edge(a); a.fill(small, "evenodd"); const I = a.getImageData(0, 0, m, m), D = I.data; for (let i = 0; i < D.length; i += 4) if (D[i + 2] - Math.max(D[i], D[i + 1]) < 6) D[i] = D[i + 1] = D[i + 2] = D[i + 3] = 0; a.putImageData(I, 0, 0); }), land = grow(a => { a.globalCompositeOperation = "destination-in"; a.fill(small, "evenodd"); edge(a); });
      const L = path("land"); c.drawImage(sea, 0, 0, n, n); c.save(); c.clip(L, "evenodd"); c.drawImage(land, 0, 0, n, n); c.restore();
      c.save(); c.clip(L, "evenodd"); c.strokeStyle = "rgba(214,205,170,.20)"; c.lineWidth = 3; c.stroke(path("coast")); c.restore();
    }
    const f = clamp(.19 / kmpx, .45, 1.5); c.lineJoin = c.lineCap = "round";
    for (const [cell, sx] of cells) for (const [w, r] of cell.rivers) { const q = new Path2D(); for (let i = 0; i < r.length; i += 2) { const X = (r[i] + sx - x0) * K, Y = (r[i + 1] - y0) * K; i ? q.lineTo(X, Y) : q.moveTo(X, Y); } c.strokeStyle = `rgba(26,62,106,${kmpx < .4 ? .85 : .6})`; c.lineWidth = clamp((12 - w) * .42, .8, 3.8) * f; c.stroke(q); }
    const K2 = path("lakes"), rim = path("rims"); c.strokeStyle = "rgba(8,16,18,.4)"; c.lineWidth = 6 * f; c.stroke(rim); c.fillStyle = "rgb(20,55,104)"; c.fill(K2, "evenodd");
    c.save(); c.clip(K2, "evenodd"); c.strokeStyle = "rgba(70,132,180,.12)"; for (const w of [30, 20, 11, 5]) { c.lineWidth = w * f; c.stroke(rim); } c.restore();
    c.strokeStyle = "rgba(150,190,220,.34)"; c.lineWidth = 1.4 * f; c.stroke(rim);
  }
  async show(p) {                                                                 // puts a finished patch on the graphics card
    if (p.tex || p.up) return p.up; p.up = (async () => { const img = await createImageBitmap(p.blob); if (!p.tex && !this.lost) p.tex = this.texture(img); img.close?.(); })(); await p.up; p.up = null;
  }
  trim(keep) {                                                                    // forgets textures that are not needed now
    for (const p of this.patches.values()) if (p.tex && !keep.has(p)) { this.gl.deleteTexture(p.tex); p.tex = null; }
  }
  forget(keep) { for (const [id, p] of this.patches) if (!keep.has(p)) { if (p.tex) this.gl.deleteTexture(p.tex); this.patches.delete(id); } }

  gone() { return !!this.lost || this.gl.isContextLost(); }                       // a phone may take the graphics away for a moment
  async awake(most = 20000) { for (let t = 0; this.gone(); t += 100) { if (t > most) throw new Error("the graphics card was taken away"); await new Promise(r => setTimeout(r, 100)); } }
  // ---- drawing ----
  draw(cam, w, h, night, patches) {
    const gl = this.gl, cv = this.canvas; if (this.lost) return cv; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); const u3 = (n, v) => gl.uniform3f(this.u(n), v[0], v[1], v[2]);
    u3("C", cam.C); u3("F", cam.f); u3("R", cam.r); u3("U", cam.u); u3("L", [0, 1, 2].map(i => -.52 * cam.r[i] + .42 * cam.u[i] - .74 * cam.f[i]));
    gl.uniform2f(this.u("ctr"), cam.px, cam.py); gl.uniform1f(this.u("cc"), cam.cc); gl.uniform1f(this.u("foc"), cam.foc); gl.uniform1f(this.u("k"), W / w); gl.uniform1f(this.u("night"), night);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.base || this.blank);
    const on = patches.filter(q => q.p.tex && q.a > .003).sort((a, b) => b.p.km / b.p.px - a.p.km / a.p.px).slice(-4);
    const A = new Float32Array(16), B = new Float32Array(16);
    for (let i = 0; i < 4; i++) {
      const q = on[i]; gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, q ? q.p.tex : this.blank);
      if (q) { const p = q.p, C = cam.C; A.set([p.c, p.s, C[0] * p.c + C[1] * p.s, C[1] * p.c - C[0] * p.s], i * 4); B.set([p.z0, C[2] - p.z0, 1 / (2 * Math.PI * p.size), q.a], i * 4); } else B.set([0, 0, 1, 0], i * 4);
    }
    gl.uniform4fv(this.u("pa"), A); gl.uniform4fv(this.u("pb"), B); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv;
  }
}
