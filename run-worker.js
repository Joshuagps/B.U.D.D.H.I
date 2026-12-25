/* B.U.D.D.H.I. code runner for C, C++ (Clang in WebAssembly) and JavaScript.
   Runs in the background, so a stuck program can always be stopped. Python has its own runner
   (py-worker.mjs) and Java has java-worker.js. */
"use strict";
const base = new URL("./", self.location.href).href;
importScripts(base + "bd-io.js");
const send = (type, data) => self.postMessage(Object.assign({ type }, data));
const clang = {};

/* ---------- C and C++ ---------- */
const DRAW_H = String.raw`/* draw.h — drawing for B.U.D.D.H.I. Code. Pictures appear in the Graphics tab.
   Coordinates are pixels, (0, 0) is the top-left corner. Colours: "red", "#ff8800" or draw_color_rgb(). */
#ifndef BUDDHI_DRAW_H
#define BUDDHI_DRAW_H
#include <stdio.h>
#include <unistd.h>
#ifdef __cplusplus
extern "C" {
#endif
static inline void draw_canvas(int width, int height) { printf("\x1b]BD;canvas\t%d\t%d\a", width, height); }
static inline void draw_background(const char *color) { printf("\x1b]BD;background\t%s\a", color); }
static inline void draw_color(const char *color) { printf("\x1b]BD;color\t%s\a", color); }
static inline void draw_color_rgb(int r, int g, int b) { printf("\x1b]BD;color\trgb(%d,%d,%d)\a", r, g, b); }
static inline void draw_thickness(double px) { printf("\x1b]BD;thickness\t%g\a", px); }
static inline void draw_line(double x1, double y1, double x2, double y2) { printf("\x1b]BD;line\t%g\t%g\t%g\t%g\a", x1, y1, x2, y2); }
static inline void draw_circle(double x, double y, double r) { printf("\x1b]BD;circle\t%g\t%g\t%g\a", x, y, r); }
static inline void draw_fill_circle(double x, double y, double r) { printf("\x1b]BD;fillCircle\t%g\t%g\t%g\a", x, y, r); }
static inline void draw_rect(double x, double y, double w, double h) { printf("\x1b]BD;rect\t%g\t%g\t%g\t%g\a", x, y, w, h); }
static inline void draw_fill_rect(double x, double y, double w, double h) { printf("\x1b]BD;fillRect\t%g\t%g\t%g\t%g\a", x, y, w, h); }
static inline void draw_point(double x, double y) { printf("\x1b]BD;point\t%g\t%g\a", x, y); }
static inline void draw_text_size(double px) { printf("\x1b]BD;textSize\t%g\a", px); }
static inline void draw_text(double x, double y, const char *text) { printf("\x1b]BD;text\t%g\t%g\t%s\a", x, y, text); }
static inline void draw_clear(void) { printf("\x1b]BD;clear\a"); }
static inline void draw_pause(int ms) { fflush(stdout); usleep((useconds_t)ms * 1000); }
#ifdef __cplusplus
}
#endif
#endif
`;
const RT_C = "#include <stdio.h>\n__attribute__((constructor)) static void buddhi_unbuffered(void) { setvbuf(stdout, NULL, _IONBF, 0); }\n";

const pending = [];
self.__bdOut = (d, fd) => BD.write(d, fd);
self.__bdStdin = () => {
  if (BD.mode === "jspi") return pending.length ? pending.shift() : null;
  const l = BD.readLineSync();
  if (l !== null) BD.write(l + "\n", 3);
  return l === null ? null : l + "\n";
};
self.__bdWasi = w => {
  if (BD.mode !== "jspi" || typeof WebAssembly.Suspending !== "function") return w.wasiImport;
  const imp = Object.assign({}, w.wasiImport);
  const fdRead = w.wasiImport.fd_read, poll = w.wasiImport.poll_oneoff;
  imp.fd_read = new WebAssembly.Suspending(async (fd, iovs, n, nread) => {
    if (fd === 0) {
      const src = w.fds[0] && w.fds[0].source;
      if (src && src.currentOffset >= src.currentChunk.length && !pending.length) {
        const l = await BD.readLineAsync();
        if (l !== null) BD.write(l + "\n", 3);
        pending.push(l === null ? null : l + "\n");
      }
    }
    return fdRead(fd, iovs, n, nread);
  });
  imp.poll_oneoff = new WebAssembly.Suspending(async (inp, out, nsub, nevents) => {
    const v = new DataView(w.inst.exports.memory.buffer);
    if (nsub === 1 && v.getUint8(inp + 8) === 0) {       // one clock subscription = sleep
      const timeout = Number(v.getBigUint64(inp + 24, true)), flags = v.getUint16(inp + 40, true);
      let ms = timeout / 1e6;
      if (flags & 1) ms = (timeout / 1e6) - (v.getUint32(inp + 16, true) === 0 ? Date.now() : performance.now());
      BD.flush();
      await BD.sleep(ms);
      const o = new DataView(w.inst.exports.memory.buffer);
      o.setBigUint64(out, v.getBigUint64(inp, true), true); o.setUint16(out + 8, 0, true); o.setUint8(out + 10, 0);
      if (nevents !== undefined) o.setUint32(nevents, 1, true);
      return 0;
    }
    return poll(inp, out, nsub, nevents);
  });
  return imp;
};
self.__bdStart = async (w, inst, Exit) => {
  if (BD.mode !== "jspi" || typeof WebAssembly.promising !== "function") return w.start(inst);
  w.inst = inst;
  try { await WebAssembly.promising(inst.exports._start)(); return 0; }
  catch (t) { if (t instanceof Exit) return t.code; throw t; }
};
self.__bdWalk = (dir, prefix = "") => {
  const out = [];
  for (const [name, v] of dir.contents) {
    if (v && v.contents instanceof Map) out.push(...self.__bdWalk(v, prefix + name + "/"));
    else if (v && v.data) out.push({ path: prefix + name, contents: v.data });
  }
  return out;
};

const clangLoading = {};
function loadClang(lang) {
  if (!clangLoading[lang]) clangLoading[lang] = makeClang(lang).catch(e => { delete clangLoading[lang]; throw e; });
  return clangLoading[lang];
}
async function makeClang(lang) {
  if (!self.clangWasm) importScripts(base + "rt/clang/clang-wasm.global.js");
  clang[lang] = await self.clangWasm.createCompiler(lang, {
    baseUrl: base + "rt/clang/",
    std: lang === "c" ? "gnu17" : "gnu++20",
    compileArgs: ["-Wall"],
    onProgress: v => send("progress", { value: v }),
  });
}

async function runClang(msg) {
  const { lang, files, main } = msg;
  if (!clang[lang]) { send("status", { key: "loadingClang" }); await loadClang(lang); }
  send("status", { key: msg.replay ? "running" : "compiling" });
  pending.length = 0;
  const mainFile = files.find(f => f.path === main);
  const ws = files.filter(f => f.path !== main).map(f => ({ path: f.path, content: f.content }));
  if (!files.some(f => f.path === "draw.h")) ws.push({ path: "draw.h", content: DRAW_H });
  ws.push({ path: "buddhi_rt.c", content: RT_C });
  let r;
  try {
    r = await clang[lang].run(mainFile.content, "", { fileName: main, workspaceFiles: ws, files: files.map(f => ({ path: f.path, contents: f.content })) });
  } catch (e) {
    if (BD.isNeedInput(e)) return { needInput: true };
    throw e;
  }
  if (r.errors && r.errors.length) {
    const text = r.errors.filter(l => !/process exited with code/.test(l)).join("\n");
    BD.write(text + "\n", 2);
    const errs = [...text.matchAll(/([\w./-]+\.(?:c|cc|cpp|cxx|h|hpp)):(\d+):\d+: (?:fatal )?error/g)].map(m => ({ file: m[1], line: +m[2] }));
    const first = r.errors.find(l => /error/.test(l)) || r.errors[0];
    return { ok: false, compile: true, errs, message: first };
  }
  if (BD.needInput) return { needInput: true };
  const back = (r.files || []).filter(f => !/^(draw\.h|buddhi_rt\.c)$/.test(f.path));
  if (r.exitCode !== 0) return { ok: false, exitCode: r.exitCode, message: "exit code " + r.exitCode, files: back };
  return { ok: true, files: back };
}

/* ---------- JavaScript ---------- */
const JS_DRAW = {
  canvas: (w, h) => BD.draw(["canvas", w, h]), background: c => BD.draw(["background", c]),
  color: (r, g, b) => BD.draw(["color", g === undefined ? r : `rgb(${r},${g},${b})`]),
  thickness: px => BD.draw(["thickness", px]), line: (a, b, c, d) => BD.draw(["line", a, b, c, d]),
  circle: (x, y, r) => BD.draw(["circle", x, y, r]), fillCircle: (x, y, r) => BD.draw(["fillCircle", x, y, r]),
  rect: (x, y, w, h) => BD.draw(["rect", x, y, w, h]), fillRect: (x, y, w, h) => BD.draw(["fillRect", x, y, w, h]),
  point: (x, y) => BD.draw(["point", x, y]), textSize: px => BD.draw(["textSize", px]),
  text: (x, y, s) => BD.draw(["text", x, y, String(s)]), clear: () => BD.draw(["clear"]),
};
function runJs(msg) {
  const files = new Map(msg.files.map(f => [f.path, f.content]));
  const fmt = a => a.map(v => {
    if (typeof v === "string") return v;
    if (v instanceof Error) return v.stack || String(v);
    try { const s = JSON.stringify(v, null, 1); return s === undefined ? String(v) : s; } catch (e) { return String(v); }
  }).join(" ");
  self.console = {
    log: (...a) => BD.write(fmt(a) + "\n", 1), info: (...a) => BD.write(fmt(a) + "\n", 1), debug: (...a) => BD.write(fmt(a) + "\n", 1),
    warn: (...a) => BD.write(fmt(a) + "\n", 2), error: (...a) => BD.write(fmt(a) + "\n", 2), table: (...a) => BD.write(fmt(a) + "\n", 1),
    clear: () => {},
  };
  self.prompt = q => {
    if (q !== undefined) BD.write(String(q) + " ", 1);
    const l = BD.readLineSync();
    BD.write((l === null ? "" : l) + "\n", 3);           // fd 3 = your answer, shown like typing
    return l;
  };
  self.alert = m => BD.write(String(m) + "\n", 1);
  self.Draw = JS_DRAW;
  const fs = {
    readFileSync: (p) => { p = String(p).replace(/^\.\//, ""); if (!files.has(p)) { const e = new Error("ENOENT: no such file '" + p + "'"); e.code = "ENOENT"; throw e; } return files.get(p); },
    writeFileSync: (p, data) => { files.set(String(p).replace(/^\.\//, ""), String(data)); },
    appendFileSync: (p, data) => { p = String(p).replace(/^\.\//, ""); files.set(p, (files.get(p) || "") + String(data)); },
    existsSync: p => files.has(String(p).replace(/^\.\//, "")),
    readdirSync: () => [...files.keys()],
  };
  const cache = new Map();
  function load(path) {
    let p = String(path).replace(/^\.\//, "");
    if (!files.has(p) && files.has(p + ".js")) p += ".js";
    if (p === "fs") return fs;
    if (p === "readline-sync") return { question: q => self.prompt(q) };
    if (!files.has(p)) throw new Error("Cannot find module '" + path + "'");
    if (cache.has(p)) return cache.get(p).exports;
    const module = { exports: {} };
    cache.set(p, module);
    if (p.endsWith(".json")) { module.exports = JSON.parse(files.get(p)); return module.exports; }
    self.__bdModule = [module, module.exports, load];
    const url = URL.createObjectURL(new Blob(["(function (module, exports, require) {" + files.get(p) + "\n}).apply(self, self.__bdModule);\n//# sourceURL=" + p], { type: "text/javascript" }));
    try { importScripts(url); } finally { URL.revokeObjectURL(url); }
    return module.exports;
  }
  self.require = load;
  try {
    load(msg.main);
    return { ok: true, files: [...files].map(([path, content]) => ({ path, contents: BD.encode(content) })) };
  } catch (e) {
    if (BD.isNeedInput(e)) return { needInput: true };
    const st = String(e && e.stack || e);
    const m = st.match(/([\w./-]+\.js):(\d+):(\d+)/);
    const file = m ? m[1] : msg.main, line = m ? +m[2] : 0;
    const text = (e && e.name ? e.name + ": " + e.message : String(e)) + (line ? "  (" + file + " line " + line + ")" : "");
    BD.write(text + "\n", 2);
    return { ok: false, errs: line ? [{ file, line }] : [], message: text };
  }
}

self.addEventListener("unhandledrejection", e => { BD.write("Uncaught (in promise) " + (e.reason && e.reason.message || e.reason) + "\n", 2); BD.flush(); });

self.onmessage = async ({ data }) => {
  if (data.type === "stdin") return;
  const { id, lang } = data;
  try {
    if (data.type === "warm") {
      if ((lang === "c" || lang === "cpp") && !clang[lang]) await loadClang(lang);
      return send("warm", { id });
    }
    BD.configure(data.io);
    let result;
    if (lang === "c" || lang === "cpp") result = await runClang(data);
    else { send("status", { key: "running" }); result = runJs(data); }
    BD.finish();
    send("done", Object.assign({ id }, result));
  } catch (e) {
    if (BD.isNeedInput(e)) { BD.finish(); return send("done", { id, needInput: true }); }
    BD.write(String(e && e.message || e) + "\n", 2); BD.finish();
    send("done", { id, ok: false, message: String(e && e.message || e), crashed: true });
  }
};
