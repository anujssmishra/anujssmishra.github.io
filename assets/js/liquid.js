/* Anuj S.S Mishra: the water on the front page.
   One canvas behind the page draws it: a pool under every element that carries data-pool, and a trace of the same
   light on the page around them. A new link in index.html gets its pool by itself.
   Where a browser cannot draw it, the still pools in liquid.css stay. */

(function () {
  "use strict";

  var root = document.documentElement;
  var dark = window.matchMedia("(prefers-color-scheme: dark)"), calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Day and night: the same choice as on the rest of the site ---------- */

  var lamp = document.querySelector(".theme"), BAR = { light: "#f3f6f4", dark: "#0b100e" };
  function theme() { return root.dataset.theme || (dark.matches ? "dark" : "light"); }
  function sync() {
    lamp.setAttribute("aria-label", theme() === "dark" ? "Switch to light theme" : "Switch to dark theme");
    if (root.dataset.theme) document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute("content", BAR[theme()]); });
    all = true; wake();
  }
  lamp.addEventListener("click", function () {
    root.dataset.theme = theme() === "dark" ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) { /* no storage: the choice lasts for this visit */ }
    if (!window.MutationObserver) sync();
  });
  if (dark.addEventListener) dark.addEventListener("change", sync);
  if (window.MutationObserver) new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  /* a head start on the page behind a link, from the moment it is pressed */
  document.addEventListener("pointerdown", function (e) {
    var a = e.target.closest && e.target.closest("a"), link;
    if (!a || a.origin !== window.location.origin || a.dataset.warm) return;
    a.dataset.warm = "1"; link = document.createElement("link"); link.rel = "prefetch"; link.href = a.href; document.head.appendChild(link);
  });

  /* ---------- What the graphics chip runs ---------- */

  var REST = 75;                                     // seconds without a touch before the liquid rests
  var MAX = 14;                                      // pools on screen at once
  var CORNERS = "attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }";
  var HEAD = "precision highp float;\n#define MAX " + MAX + "\n" +
    "uniform vec2 res;\n" +                          // pixels of what is being drawn
    "uniform vec4 area;\n" +                         // the part of the page it covers: left, top, width, height
    "uniform float t, night;\n" +
    "vec2 place() { return area.xy + vec2(gl_FragCoord.x / res.x, 1. - gl_FragCoord.y / res.y) * area.zw; }\n" +
    "float grain() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5; }\n";

  /* 1. sunlight on the floor of a pool: eight waves bend the light, and where they squeeze it together it shines.
        Kept as numbers: how bright, how deep, how tilted */
  var WATER = HEAD + [
    "uniform float zoom;",
    "uniform vec4 rip[4];",                          // rings from a touch: x, y, age, strength
    "void main() {",
    "  vec2 p = place(), q = p;",
    "  float ring = 0.;",
    "  for (int i = 0; i < 4; i++) {",
    "    vec4 r = rip[i];",
    "    vec2 v = p - r.xy; float l = length(v), front = r.z * 340.;",
    "    float wave = sin((l - front) * .085) * exp(-abs(l - front) / 40.) * exp(-r.z * 1.9) * r.w;",
    "    q += v / max(l, 1.) * wave * 22.; ring += wave;",
    "  }",
    "  q *= zoom;",
    "  vec2 lean = vec2(0.), at = q; vec3 bend = vec3(0.);",
    "  for (int pass = 0; pass < 2; pass++) {",
    "    lean = vec2(0.); bend = vec3(0.);",
    "    for (int i = 0; i < 8; i++) {",
    "      float f = float(i), a = f * 2.39996 + .4, k = 3.1 * pow(1.23, f); vec2 d = vec2(cos(a), sin(a));",
    "      float turn = dot(d, at) * k + t * sqrt(k) * 1.15 + f * 1.7;",
    "      lean += d * cos(turn) / k; bend += vec3(d.x * d.x, d.y * d.y, d.x * d.y) * sin(turn);",
    "    }",
    "    at = q - lean * .40;",
    "  }",
    "  bend *= .345;",
    "  float light = 1. / (max((1. - bend.x) * (1. - bend.y) - bend.z * bend.z, 0.) + .11);",
    "  float glow = 1. - exp(-max(light - 1.05, 0.) * .27), deep = .5 + .5 * sin(q.x * .55 + .9 * sin(q.y * .45 + t * .16) + .3);",
    "  gl_FragColor = vec4(vec3(clamp(glow + ring * .30, 0., 1.), deep, .5 + lean.x + ring * .25) + grain() / 255., 1.);",
    "}"
  ].join("\n");

  /* 2. the page, plain, with a trace of that light; and the pools set into it */
  var SCENE = HEAD + [
    "uniform sampler2D sea;",
    "uniform float sharp, stir;",                    // pixels per css pixel; how much edges move
    "uniform vec4 box[MAX], kind[MAX];",             // centre and half size; radius, 1 pool 2 pointer, -, swell
    "vec2 uv(vec2 p) { vec2 k = (p - area.xy) / area.zw; return vec2(k.x, 1. - k.y); }",
    "vec4 join(vec4 a, vec4 b, float k) {",          // distance, direction out, swell
    "  float h = clamp(.5 + .5 * (a.x - b.x) / k, 0., 1.); vec4 m = mix(a, b, h); m.x -= k * h * (1. - h); return m;",
    "}",
    "void main() {",
    "  vec2 p = place();",
    "  vec4 pool = vec4(1e4, 0., 1., 0.);",
    "  for (int i = 0; i < MAX; i++) {",
    "    vec4 b = box[i], k = kind[i];",
    "    if (k.y < .5) break;",
    "    vec2 v = p - b.xy, side = vec2(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1.), q = abs(v) - b.zw + k.x, m = max(q, 0.);",
    "    float l = length(m);",
    "    vec4 d = vec4(l + min(max(q.x, q.y), 0.) - k.x, (l > 0. ? m / l : (q.x > q.y ? vec2(1., 0.) : vec2(0., 1.))) * side, k.w);",
    "    pool = join(pool, d, k.y > 1.5 ? 30. : 8.);",
    "  }",
    "  pool.x += sin(p.x * .021 + t * 2.3) * sin(p.y * .025 - t * 1.9) * stir * (.25 + 2.2 * pool.w);",

    // the page
    "  vec3 w = texture2D(sea, uv(p)).rgb;",
    "  vec3 c = mix(mix(vec3(.9410, .9550, .9480), vec3(1.), w.r * .54), vec3(.0400, .0590, .0510) + w.r * vec3(.014, .023, .020), night);",

    // a pool: a little deeper in colour, the light net clear, its edge drawn by the skin of the water
    "  if (pool.x < 1.) {",
    "    float in_ = clamp(-pool.x / 22., 0., 1.), rim = 1. - in_, facing = dot(pool.yz, vec2(-.55, -.835));",
    "    vec2 at = p - pool.yz * rim * rim * rim * 30.;",
    "    vec3 s = vec3(texture2D(sea, uv(at + pool.yz * rim * 2.5)).r, texture2D(sea, uv(at)).r, texture2D(sea, uv(at - pool.yz * rim * 2.5)).r), k = texture2D(sea, uv(at)).rgb;",
    "    vec3 day = mix(vec3(.892, .930, .918), vec3(.838, .892, .878), k.g) + (k.b - .5) * .034; day = mix(day, vec3(1.), s * .88);",
    "    vec3 dusk = mix(vec3(.060, .098, .087), vec3(.074, .132, .117), k.g) * (1. + (k.b - .5) * .6) + s * vec3(.085, .150, .132);",
    "    day *= 1. - rim * rim * max(facing, 0.) * .135; day += rim * rim * max(-facing, 0.) * .045;",
    "    dusk *= 1. - rim * rim * max(facing, 0.) * .45; dusk += rim * rim * max(-facing, 0.) * vec3(.030, .055, .048);",
    "    vec3 g = mix(day, dusk, night);",
    "    float line = smoothstep(1.6, .3, abs(pool.x + .7));",
    "    g = mix(g, mix(vec3(1.), vec3(.42, .62, .55), night), line * mix(.95, .40, night) * (.55 + .45 * abs(facing)));",
    "    c = mix(c, g, clamp(.5 - pool.x * sharp, 0., 1.));",
    "  }",
    "  gl_FragColor = vec4(c + grain() / 255., 1.);",
    "}"
  ].join("\n");

  /* ---------- Setting it up ---------- */

  var canvas = document.querySelector(".water"), gl, ext, sea, water, scene;
  var drops = [], links = new Map(), W = 0, H = 0, tall = 0, top = 0, scale = 1, sharp = 1;
  var box = new Float32Array(MAX * 4), kind = new Float32Array(MAX * 4), rip = new Float32Array(16), ring = 0;
  var clock = 8, last = 0, raf = 0, night = theme() === "dark" ? 1 : 0, open = -1, busy = 0, still = false, all = true, ready = false, shown = false;
  var quiet = 0, due = 3, mouse = { x: 0, y: 0, tx: 0, ty: 0, size: 0, on: false, px: 0, py: 0 }, tests = [], frames = 0;

  function shader(type, text) { var s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); return s; }
  function program(text) {
    var p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, CORNERS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, text));
    gl.bindAttribLocation(p, 0, "at"); gl.linkProgram(p); return { p: p, u: {} };
  }
  function use(g) { gl.useProgram(g.p); }
  function at(g, name) { return name in g.u ? g.u[name] : (g.u[name] = gl.getUniformLocation(g.p, name)); }
  function sheet() { return { tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 }; }
  function sizeSheet(s, w, h) {
    s.w = w; s.h = h; gl.bindTexture(gl.TEXTURE_2D, s.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function setUp() {
    gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    var fine = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!fine || fine.precision < 23) return false;
    ext = gl.getExtension("KHR_parallel_shader_compile");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    water = program(WATER); scene = program(SCENE); sea = sheet();
    return true;
  }

  /* ---------- Where everything is on the page ---------- */

  function measure() {
    var x = window.pageXOffset, y = window.pageYOffset; drops = [];
    document.querySelectorAll("[data-pool]").forEach(function (el, i) {
      var b = el.getBoundingClientRect(), d = links.get(el);
      if (!d) { d = { el: el, swell: 0, v: 0, want: 0 }; links.set(el, d); }
      drops.push(d);
      d.x = b.left + x + b.width / 2; d.y = b.top + y + b.height / 2; d.w = b.width / 2; d.h = b.height / 2;
      d.r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, d.w, d.h); d.i = i;
    });
    var w = root.clientWidth, h = Math.max(document.body.offsetHeight, root.clientHeight); if (!w || !h) return;
    if (w === W && h === H && canvas.width) { all = true; return; }
    W = w; H = h; fit();
  }

  /* the canvas covers the page, or on a long page the part around the screen */
  function fit() {
    var most = gl.getParameter(gl.MAX_TEXTURE_SIZE), high = window.innerHeight;
    tall = Math.min(H, Math.max(high * 3, 2000));
    sharp = Math.min(window.devicePixelRatio || 1, 2) * scale;
    sharp = Math.min(sharp, Math.sqrt(9e6 / (W * tall)), most / tall, most / W);
    canvas.width = Math.round(W * sharp); canvas.height = Math.round(tall * sharp);
    canvas.style.width = W + "px"; canvas.style.height = tall + "px";
    var k = Math.min(.5 * Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * .75), Math.sqrt(9e5 / (W * tall)));
    sizeSheet(sea, Math.ceil(W * k), Math.ceil(tall * k));
    top = Math.max(0, Math.min(H - tall, window.pageYOffset - (tall - high) / 2)); canvas.style.top = top + "px"; all = true;
  }

  /* ---------- Drawing ---------- */

  function strip(w, h, from, to) {                   // only the part of the page on screen
    var a = Math.max(0, Math.floor((1 - (to - top) / tall) * h)), b = Math.min(h, Math.ceil((1 - (from - top) / tall) * h));
    gl.viewport(0, 0, w, h); gl.scissor(0, a, w, Math.max(0, b - a));
  }
  function common(g, w, h) { use(g); gl.uniform2f(at(g, "res"), w, h); gl.uniform4f(at(g, "area"), 0, top, W, tall); gl.uniform1f(at(g, "t"), clock); gl.uniform1f(at(g, "night"), night); }

  function gather(from, to) {
    var n = 0, i, d, g, t, over, grow, w, h;
    for (i = 0; i < drops.length && n < MAX - 1; i++) {
      d = drops[i]; w = d.w; h = d.h; over = 0;
      if (open >= 0) {                               // on arrival each pool opens from a single drop
        t = open - Math.min(i, 9) * .09; if (t <= 0) continue;
        g = 1 - Math.exp(-6.4 * t) * Math.cos(6.2 * t); over = Math.max(0, g - 1) * 60; g = Math.min(1, g);
        w *= g; h *= g;
      }
      if (d.y + h < from - 40 || d.y - h > to + 40) continue;
      grow = d.swell * 4 + over; w = Math.max(1, w + grow); h = Math.max(1, h + grow);
      box.set([d.x, d.y, w, h], n * 4); kind.set([Math.min(d.r + Math.max(0, grow), w, h), 1, 0, Math.max(0, Math.min(1, d.swell))], n * 4); n++;
    }
    if (mouse.size > .5) { box.set([mouse.x, mouse.y, mouse.size, mouse.size], n * 4); kind.set([mouse.size, 2, 0, 0], n * 4); n++; }
    for (i = n; i < MAX; i++) kind[i * 4 + 1] = 0;
  }

  function draw() {
    var high = window.innerHeight, y = window.pageYOffset, from, to;
    if (tall < H && (y < top + Math.min(top, high * .25) || y + high > top + tall - Math.min(H - top - tall, high * .25))) {      // a long page: move the canvas along
      top = Math.max(0, Math.min(H - tall, y - (tall - high) / 2)); canvas.style.top = top + "px"; all = true;
    }
    from = all ? top : Math.max(top, y - high * .12); to = all ? top + tall : Math.min(top + tall, y + high * 1.12); all = false;
    gather(from, to);
    gl.enable(gl.SCISSOR_TEST);

    gl.bindFramebuffer(gl.FRAMEBUFFER, sea.fb); common(water, sea.w, sea.h); strip(sea.w, sea.h, from - 50, to + 50);
    gl.uniform1f(at(water, "zoom"), 1 / Math.max(80, Math.min(112, W * .036 + 64))); gl.uniform4fv(at(water, "rip[0]"), rip); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); common(scene, canvas.width, canvas.height); strip(canvas.width, canvas.height, from, to);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sea.tex); gl.uniform1i(at(scene, "sea"), 0); gl.uniform1f(at(scene, "sharp"), sharp);
    gl.uniform1f(at(scene, "stir"), calm.matches || still ? 0 : .8); gl.uniform4fv(at(scene, "box[0]"), box); gl.uniform4fv(at(scene, "kind[0]"), kind); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- Time ---------- */

  function step(dt, real) {
    var i, d, moving = false, aim = theme() === "dark" ? 1 : 0;
    quiet += dt; clock += dt * .24 * Math.max(0, Math.min(1, (REST - quiet) / 4));
    night += (aim - night) * (1 - Math.exp(-dt * 9)); if (Math.abs(aim - night) < .004) night = aim; else moving = true;
    for (i = 0; i < drops.length; i++) {             // each drop is on a soft spring
      d = drops[i]; d.v += ((d.want - d.swell) * 260 - d.v * 13) * dt; d.swell += d.v * dt;
      if (Math.abs(d.want - d.swell) > .01 || Math.abs(d.v) > .05) moving = true; else { d.swell = d.want; d.v = 0; }
    }
    for (i = 0; i < 16; i += 4) if (rip[i + 3] > 0) { rip[i + 2] += dt; moving = true; if (rip[i + 2] > 2.2) rip[i + 3] = 0; }
    d = 1 - Math.exp(-dt * 13); mouse.x += (mouse.tx - mouse.x) * d; mouse.y += (mouse.ty - mouse.y) * d;
    d = mouse.on ? 13 : 0; mouse.size += (d - mouse.size) * (1 - Math.exp(-dt * 8)); if (Math.abs(d - mouse.size) > .3 || Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > .4) moving = true;
    if (open >= 0) { open += real; moving = true; if (open > 1.5) { open = -1; root.classList.remove("open"); } }
    return moving;
  }

  function tick(now) {
    raf = 0;
    if (!ready || document.hidden) return;
    if (calm.matches || still) { settle(); draw(); show(); return; }
    if (quiet > REST && busy < 0) return;            // nobody has touched the page for a while: the liquid comes to rest
    raf = window.requestAnimationFrame(tick);
    if (now - last < (busy > 0 ? 12 : 30)) return;   // smooth while something moves, half as often while it only flows
    var real = Math.min(.3, (now - last) / 1000), begun; last = now;
    busy = step(Math.min(.05, real), real) ? 20 : busy - 1;
    begun = performance.now(); draw(); frames++; show();
    if (frames >= due) weigh(begun);
  }
  function wake() { if (!ready || (still && !all)) return; busy = 20; quiet = 0; if (!raf) { last = Math.max(last, performance.now() - 40); raf = window.requestAnimationFrame(tick); } }
  function settle() { drops.forEach(function (d) { d.swell = d.want; d.v = 0; }); night = theme() === "dark" ? 1 : 0; mouse.size = 0; open = -1; root.classList.remove("open"); rip.fill(0); }

  /* how long did that take? A slow chip gets a coarser picture, a very slow one a still picture */
  function weigh(begun) {
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); tests.push(performance.now() - begun); due = frames + 2;
    if (tests.length < (tests[tests.length - 1] > 90 ? 2 : 3)) return;
    var cost = Math.min.apply(null, tests); tests = []; due = frames + 900;
    if (cost < 9) return;
    if (scale <= .5) { if (cost > 26) { still = all = true; } return; }
    scale = Math.max(.5, scale * Math.max(.6, Math.sqrt(8 / cost))); fit(); due = frames + 3;
  }

  function show() { if (shown) return; shown = true; root.classList.remove("flat"); root.classList.add("gl"); }

  /* ---------- Touch, pointer, keyboard ---------- */

  function ripple(x, y, force) { if (calm.matches || still) return; rip.set([x, y, 0, force], ring * 4); ring = (ring + 1) % 4; wake(); }
  function swell(el, amount) {
    var a = el && el.closest ? el.closest("a, button") : null; drops.forEach(function (d) { d.want = a && a.contains(d.el) ? amount : 0; }); wake();
  }
  function listen() {
    var bare = window.matchMedia("(hover: hover) and (pointer: fine)");
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !bare.matches) return;
      if (!mouse.on) { mouse.x = e.pageX; mouse.y = e.pageY; mouse.px = e.pageX; mouse.py = e.pageY; } mouse.on = true; mouse.tx = e.pageX; mouse.ty = e.pageY;
      if (Math.hypot(e.pageX - mouse.px, e.pageY - mouse.py) > 130) { mouse.px = e.pageX; mouse.py = e.pageY; ripple(e.pageX, e.pageY, .40); } else wake();
    }, { passive: true });
    document.addEventListener("pointerover", function (e) { if (e.pointerType === "mouse") swell(e.target, 1); });
    root.addEventListener("pointerleave", function () { mouse.on = false; swell(null, 0); });
    document.addEventListener("pointerdown", function (e) { swell(e.target, -1.1); ripple(e.pageX, e.pageY, 1); });
    ["pointerup", "pointercancel"].forEach(function (n) { document.addEventListener(n, function (e) { swell(e.pointerType === "mouse" ? e.target : null, 1); }); });
    document.addEventListener("focusin", function (e) { if (e.target.matches(":focus-visible")) swell(e.target, 1); });
    document.addEventListener("focusout", function () { swell(null, 0); });
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", function () { last = performance.now(); all = true; wake(); });
    window.addEventListener("pageshow", function (e) { if (e.persisted) { swell(null, 0); all = true; } });
    if (calm.addEventListener) calm.addEventListener("change", wake);
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); ready = shown = false; root.classList.remove("gl", "open"); root.classList.add("flat"); });
    canvas.addEventListener("webglcontextrestored", function () { canvas.width = 0; if (setUp()) begin(); });
    if (window.ResizeObserver) new ResizeObserver(function () { if (ready) { measure(); if (!calm.matches && !still) draw(); wake(); } }).observe(document.body);
    window.addEventListener("resize", function () { if (ready) { measure(); wake(); } });
  }

  /* ---------- Start ---------- */

  function begin(late) {
    var made = [water, scene], first;
    if (ext && made.some(function (g) { return !gl.getProgramParameter(g.p, ext.COMPLETION_STATUS_KHR); })) { window.setTimeout(function () { begin(true); }, 30); return; }
    if (made.some(function (g) { return !gl.getProgramParameter(g.p, gl.LINK_STATUS); })) { gl = null; root.classList.add("flat"); return; }
    ready = true; measure(); last = performance.now();
    try { first = !sessionStorage.getItem("opened"); sessionStorage.setItem("opened", "1"); } catch (e) { first = true; }
    if (first && !calm.matches && !window.pageYOffset) { open = 0; root.classList.add("open"); drops.forEach(function (d, i) { d.el.style.setProperty("--i", Math.min(i, 9)); }); }
    wake();
  }

  sync();
  if (canvas && window.Map && setUp()) { listen(); begin(); } else root.classList.add("flat");
})();
