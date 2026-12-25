/* B.U.D.D.H.I. code runner. Runs C and C++ (Clang in WebAssembly) and JavaScript in the
   background (Python has its own runner, py-worker.mjs), so a stuck program can always be stopped. One worker runs
   one language; the page throws it away and makes a new one when you press Stop. */
"use strict";
const base = new URL("./", self.location.href).href;
let clang = {}, ready = null;

const send = (type, data) => self.postMessage(Object.assign({ type }, data));
const out = text => send("out", { text });
const err = text => send("err", { text });

function inputReader(input) {
  const lines = String(input || "").replace(/\r\n?/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  return () => (lines.length ? lines.shift() : null);
}

async function loadClang(lang) {
  if (!self.clangWasm) importScripts(base + "rt/clang/clang-wasm.global.js");
  clang[lang] = await self.clangWasm.createCompiler(lang, {
    baseUrl: base + "rt/clang/",
    std: lang === "c" ? "gnu17" : "gnu++20",
    compileArgs: ["-Wall"],
    onProgress: v => send("progress", { value: v }),
  });
}

async function runClang(lang, code, input) {
  const r = await clang[lang].run(code, String(input || ""));
  if (r.errors && r.errors.length) {
    const text = r.errors.join("\n");
    err(text + "\n");
    const file = lang === "c" ? "main\\.c" : "main\\.cpp";
    const re = new RegExp(file + ":(\\d+):\\d+: (?:fatal )?error", "g");
    const lines = [...text.matchAll(re)].map(m => +m[1]);
    const first = r.errors.find(l => /error/.test(l)) || r.errors[0];
    return { ok: false, compile: true, lines, message: first };
  }
  if (r.stdout) out(r.stdout);
  if (r.stderr) err(r.stderr);
  if (r.exitCode !== 0) return { ok: false, exitCode: r.exitCode, message: "Program exited with code " + r.exitCode };
  return { ok: true, ms: r.runMs };
}

function runJs(code, input) {
  const next = inputReader(input);
  const fmt = a => a.map(v => {
    if (typeof v === "string") return v;
    try { return v instanceof Error ? String(v) : JSON.stringify(v, null, 1); } catch (e) { return String(v); }
  }).join(" ");
  self.console = {
    log: (...a) => out(fmt(a) + "\n"), info: (...a) => out(fmt(a) + "\n"), debug: (...a) => out(fmt(a) + "\n"),
    warn: (...a) => err(fmt(a) + "\n"), error: (...a) => err(fmt(a) + "\n"), table: (...a) => out(fmt(a) + "\n"),
  };
  self.prompt = q => { if (q) out(String(q) + " "); const l = next(); out((l ?? "") + "\n"); return l; };
  self.alert = m => out(String(m) + "\n");
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  try {
    importScripts(url);
    return { ok: true };
  } catch (e) {
    const m = String(e && e.stack || e).match(/blob:[^\s)]*:(\d+):(\d+)/);
    const text = (e && e.name ? e.name + ": " + e.message : String(e)) + (m ? "  (line " + m[1] + ")" : "");
    err(text + "\n");
    return { ok: false, lines: m ? [+m[1]] : [], message: text };
  } finally {
    URL.revokeObjectURL(url);
  }
}

// A JS program may keep running after its last line (timers, promises): report those errors too.
self.addEventListener("unhandledrejection", e => err("Uncaught (in promise) " + (e.reason && e.reason.message || e.reason) + "\n"));

self.onmessage = async ({ data }) => {
  const { id, lang, code, input } = data;
  try {
    if (data.type === "warm") {
      if ((lang === "c" || lang === "cpp") && !clang[lang]) { ready = ready || loadClang(lang); await ready; ready = null; }
      return send("warm", { id });
    }
    let result;
    if (lang === "c" || lang === "cpp") {
      if (!clang[lang]) { send("status", { key: "loadingClang" }); await loadClang(lang); }
      send("status", { key: "compiling" });
      result = await runClang(lang, code, input);
    } else {
      send("status", { key: "running" });
      result = runJs(code, input);
    }
    send("done", Object.assign({ id }, result));
  } catch (e) {
    err(String(e && e.message || e) + "\n");
    send("done", { id, ok: false, message: String(e && e.message || e), crashed: true });
  }
};
