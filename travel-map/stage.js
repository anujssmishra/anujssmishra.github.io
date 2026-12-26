// The player: loads what the film needs, plays it on a canvas, and records it as an MP4.
import { Globe, file } from "./globe.js?v=4f7ebd4d";
import { Film, FPS, useFlags, forgetWidths } from "./film.js?v=4f7ebd4d";
import { clamp } from "./geo.js?v=4f7ebd4d";

const nap = ms => new Promise(r => setTimeout(r, ms));
const breathe = (() => { const c = new MessageChannel(); let q = []; c.port1.onmessage = () => { const r = q; q = []; r.forEach(f => f()); }; return () => new Promise(r => { q.push(r); c.port2.postMessage(0); }); })();

export class Stage {
  constructor(canvas, on = {}) { this.canvas = canvas; this.c = canvas.getContext("2d", { alpha: false }); this.on = on; this.t = 0; this.playing = false; this.film = null; this.scale = 1; this.slow = 0; }
  async start(tell) {
    this.globe = new Globe(); this.globe.onrestore = () => { for (const p of this.globe.patches.values()) p.up = null; };
    const fonts = file("data/film-fonts.json", "json").then(F => Promise.all(["500", "600", "700"].map(async weight => { const f = new FontFace("Inter Display", `url(${F[weight]})`, { weight }); await f.load(); document.fonts.add(f); }))).catch(() => {});      // the fallback font is fine
    const flags = file("data/flags.webp", "blob").then(createImageBitmap).then(useFlags).catch(() => {});
    await Promise.all([this.globe.loadWorld(tell), fonts, flags]); forgetWidths(); this.ready = true;
  }
  get dur() { return this.film ? this.film.dur : 0; }
  setTrip(trip, { keep = false } = {}) {
    const old = this.film; this.film = trip && trip.stops.length ? new Film(trip) : null; if (this.film && !this.film.legs.length) this.film = null;
    if (!keep || !this.film) this.t = 0; else this.t = Math.min(this.t, this.film.dur - .1);
    if (this.film) { const phone = Math.min(screen.width, screen.height) < 700; this.film.imagery(this.globe, phone ? 1536 : 2048); this.globe.forget(new Set(this.film.sheets.flat())); this.fetchAll(this.film); } else if (old) this.globe.forget(new Set());
    this.paint();
  }
  // imagery is fetched in the order the film needs it
  async fetchAll(film) {
    const list = film.sheets.flat(); let done = 0; film.have = 0; film.failed = 0;
    for (const p of list) { if (this.film !== film) return; try { await this.globe.need(p); } catch { film.failed++; } done++; film.have = done / list.length; this.on.load?.(film.have); if (!this.playing) this.paint(); }
  }
  sceneReady(film = this.film, k = null, most = 4000) { const P = (k === null ? (film?.sheets || []).find(s => s.length) : film?.sheets?.[k]) || []; return Promise.race([Promise.all(P.map(p => this.globe.need(p))).catch(() => {}), nap(most)]); }
  async sharpen(film, t, wait) {                                                  // graphics memory holds only the scenes around this moment
    const k = film.scene(t), S = film.sheets, near = [...new Set([k, k + 1, k - 1].flatMap(j => S[j] || []))], keep = new Set(near);
    if (wait) { for (const { p } of film.shown(t, film.camera(t).w)) if (!p.tex) { try { await this.globe.need(p); await this.globe.show(p); } catch { /* the plain globe is shown instead */ } } this.globe.trim(keep); return; }
    this.globe.trim(keep); for (const p of near) if (p.blob && !p.tex && !p.up) { this.globe.show(p).then(() => { p.since = performance.now(); if (!this.playing) this.paint(); }); break; }
  }

  // ---- playing ----
  resize() { const w = this.canvas.clientWidth || 270, d = Math.min(window.devicePixelRatio || 1, 3), n = Math.round(clamp(w * d, 270, 1080) * (this.playing ? this.scale : 1) / 2) * 2; if (this.canvas.width !== n) { this.canvas.width = n; this.canvas.height = Math.round(n * 16 / 9 / 2) * 2; } }
  paint() { if (!this.ready || this.busy || !this.film || this.asked) return; this.asked = requestAnimationFrame(() => { this.asked = 0; if (this.film && !this.busy && !this.playing) { this.resize(); this.sharpen(this.film, this.t); this.film.draw(this.c, this.globe, this.t, this.canvas.width, this.canvas.height); } }); }
  play() { if (!this.film || this.playing || this.busy) return; if (this.t >= this.dur - .05) this.t = 0; this.playing = true; this.last = 0; this.on.state?.(); this.loop = requestAnimationFrame(n => this.tick(n)); }
  pause() { if (!this.playing) return; this.playing = false; cancelAnimationFrame(this.loop); if (this.scale < 1) this.paint(); this.on.state?.(); }      // a film at rest is always drawn sharp
  seek(t) { this.t = clamp(t, 0, this.dur - .02); if (!this.playing) this.paint(); this.on.time?.(this.t); }
  tick(now) {
    if (!this.playing) return; const dt = this.last ? Math.min((now - this.last) / 1000, .1) : 0; this.last = now; this.t += dt;
    if (this.t >= this.dur) { if (this.on.end?.()) this.t = 0; else { this.t = this.dur - .02; this.pause(); } }
    const a = performance.now(); this.resize(); this.sharpen(this.film, this.t); this.film.draw(this.c, this.globe, this.t, this.canvas.width, this.canvas.height); this.on.time?.(this.t);
    this.slow = this.slow * .95 + Math.max(dt * 1000, performance.now() - a) * .05; if (this.slow > 34 && this.scale > .5) { this.scale *= .82; this.slow = 20; }      // slower phones get a smaller picture while previewing
    if (this.playing) this.loop = requestAnimationFrame(n => this.tick(n));
  }

  // ---- recording ----
  static async formats(seconds = 20) {                                            // every way this browser says it can make an MP4, best first
    const out = []; if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return out;
    for (const [width, height, most, codecs] of [[1080, 1920, 9e6, ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.640032"]], [720, 1280, 5e6, ["avc1.64001f", "avc1.4d001f", "avc1.42e01f"]]])
      for (const codec of codecs) for (const hardwareAcceleration of ["no-preference", "prefer-software"]) { const cfg = { codec, width, height, bitrate: Math.round(Math.max(most / 2, Math.min(most, 3.6e8 / seconds))), framerate: FPS, hardwareAcceleration, avc: { format: "avc" } }; try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) out.push(cfg); } catch { /* try the next one */ } }      // a long film gets fewer bits, so the file stays small enough to share
    return out;
  }
  async record({ progress = () => {}, signal } = {}) {
    const film = this.film; if (!film) throw new Error("nothing to record"); this.pause(); this.busy = true; const look = () => { if (document.hidden) this.away = true; }, back = async () => { while (document.hidden) { await nap(250); if (signal?.aborted) throw new DOMException("stopped", "AbortError"); } }; document.addEventListener("visibilitychange", look);
    try {
      const all = await Stage.formats(film.dur), plan = [all[0], all[1], all.find(c => c.width < 1080)].filter((c, i, A) => c && A.indexOf(c) === i); let again = 0;      // some phones say yes and then fail, so there is a second and a third way
      for (let i = 0; i < plan.length; i++) {
        this.away = document.hidden; try { return await this.encode(film, plan[i], progress, signal); }
        catch (e) { if (signal?.aborted) throw e; console.warn(`making the video failed with ${plan[i].codec} at ${plan[i].width}`, e); if (this.globe.gone()) throw e; if (this.away && again++ < 3) i--; await back(); }      // phones take the encoder away from a page nobody is looking at: start again
      }
      return await this.recordLive(film, progress, signal, back);
    } finally { document.removeEventListener("visibilitychange", look); this.busy = false; this.paint(); }
  }
  async encode(film, cfg, progress, signal) {
    const { Muxer, ArrayBufferTarget } = await import("./mp4-muxer.js?v=4f7ebd4d"), target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: "avc", width: cfg.width, height: cfg.height, frameRate: FPS }, fastStart: "in-memory" }), each = Math.round(1e6 / FPS);
    let bad = null, got = 0; const check = () => { if (signal?.aborted) throw new DOMException("stopped", "AbortError"); if (bad) throw bad; };
    const enc = new VideoEncoder({ error: e => { bad ||= e; }, output: (k, m) => { try { const d = new Uint8Array(k.byteLength); k.copyTo(d); mux.addVideoChunkRaw(d, k.type, k.timestamp, k.duration || each, m); got++; } catch (e) { bad ||= e; } } });      // not every browser fills in the duration
    const cv = document.createElement("canvas"); cv.width = cfg.width; cv.height = cfg.height; const c = cv.getContext("2d", { alpha: false });
    try {
      enc.configure(cfg);
      for (let f = 0; f < film.N; f++) {
        check(); const t = f / FPS; do { await this.globe.awake(); await this.sharpen(film, t, true); film.draw(c, this.globe, t, cv.width, cv.height); } while (this.globe.gone());
        const v = new VideoFrame(cv, { timestamp: Math.round(f * 1e6 / FPS), duration: each }); enc.encode(v, { keyFrame: f % 60 === 0 }); v.close();
        if (f % 4 === 0) { this.c.drawImage(cv, 0, 0, this.canvas.width, this.canvas.height); progress(f / film.N, t); await breathe(); }
        for (let idle = 0, n = got; enc.encodeQueueSize > 8; idle = got === n ? idle + 1 : 0, n = got) { if (idle > 2500) throw new Error("the encoder stopped answering"); await nap(4); check(); }
      }
      await Promise.race([enc.flush(), nap(30000).then(() => { throw new Error("the encoder never finished"); })]); check(); if (got < film.N * .9) throw new Error(`only ${got} of ${film.N} frames came back`);
    } finally { if (enc.state !== "closed") enc.close(); }
    mux.finalize(); progress(1, film.dur); return { blob: new Blob([target.buffer], { type: "video/mp4" }), ext: "mp4", width: cfg.width, height: cfg.height };
  }
  async recordLive(film, progress, signal, back) {                                 // older browsers: film it as it plays
    const type = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(t => window.MediaRecorder?.isTypeSupported(t)); if (!type || !HTMLCanvasElement.prototype.captureStream) throw new Error("no-recorder");
    const cv = document.createElement("canvas"); cv.width = 720; cv.height = 1280; const c = cv.getContext("2d", { alpha: false }), ext = type.includes("mp4") ? "mp4" : "webm";
    for (const p of film.sheets.flat()) { try { await this.globe.need(p); } catch { /* plain globe */ } if (signal?.aborted) throw new DOMException("stopped", "AbortError"); }
    for (;;) {                                                                    // from the start again if the page was out of sight for a moment
      await back(); this.away = false; const parts = [], rec = new MediaRecorder(cv.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 7e6 }); rec.ondataavailable = e => e.data.size && parts.push(e.data);
      film.draw(c, this.globe, 0, 720, 1280); rec.start(500); const t0 = performance.now();
      const whole = await new Promise((ok, no) => { rec.onerror = e => no(e.error || new Error("recorder")); const go = () => { if (signal?.aborted) { rec.stop(); return no(new DOMException("stopped", "AbortError")); } if (this.away) return ok(false); const t = (performance.now() - t0) / 1000; if (t >= film.dur) return ok(true); this.sharpen(film, t); film.draw(c, this.globe, t, 720, 1280); this.c.drawImage(cv, 0, 0, this.canvas.width, this.canvas.height); progress(t / film.dur, t); requestAnimationFrame(go); }; go(); });
      await new Promise(r => { rec.onstop = r; rec.stop(); }); if (whole) return { blob: new Blob(parts, { type: "video/" + ext }), ext, width: 720, height: 1280 };
    }
  }
}
