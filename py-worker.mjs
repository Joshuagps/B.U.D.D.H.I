/* B.U.D.D.H.I. Python runner: Pyodide (CPython in WebAssembly) in the background,
   so a stuck program can always be stopped. */
import { loadPyodide } from "./rt/py/pyodide.mjs";
const base = new URL("./", import.meta.url).href;
let py = null, ready = null;
const send = (type, data) => self.postMessage(Object.assign({ type }, data));
const out = text => send("out", { text });
const err = text => send("err", { text });
function inputReader(input) {
  const lines = String(input || "").replace(/\r\n?/g, "\n").split("\n");
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  return () => (lines.length ? lines.shift() : null);
}
async function loadPython() {
  py = await loadPyodide({ indexURL: base + "rt/py/", stdLibURL: base + "rt/py/python_stdlib.zip.wasm", fullStdLib: false });
}

async function runPython(code, input) {
  const next = inputReader(input);
  const dec = new TextDecoder();
  py.setStdout({ write: buf => { out(dec.decode(buf, { stream: true })); return buf.length; } });
  py.setStderr({ write: buf => { err(dec.decode(buf, { stream: true })); return buf.length; } });
  // input() reads the next line of the Input box, and shows it like a terminal would
  py.setStdin({ stdin: () => { const l = next(); if (l === null) return null; out(l + "\n"); return l; }, autoEOF: true });
  const scope = py.globals.get("dict")();
  try {
    py.runPython(code, { globals: scope, filename: "main.py" });
    return { ok: true };
  } catch (e) {
    // keep only the user's part of the traceback
    const lines = String(e.message || e).split("\n");
    const keep = [];
    let skip = false;
    for (const l of lines) {
      if (/^\s+File "\/lib\/python|^\s+File "<frozen|_pyodide/.test(l)) { skip = true; continue; }
      if (/^\s+File "/.test(l)) skip = false;
      if (!skip || !/^\s{4}/.test(l)) keep.push(l);
    }
    const text = keep.join("\n").trim();
    err(text + "\n");
    const lineNums = [...text.matchAll(/File "(?:main\.py|<exec>)", line (\d+)/g)].map(m => +m[1]);
    return { ok: false, lines: lineNums.slice(-1), message: text.split("\n").pop() };
  } finally {
    scope.destroy();
  }
}


self.onmessage = async ({ data }) => {
  const { id, code, input } = data;
  try {
    if (data.type === "warm") { ready = ready || loadPython(); await ready; return send("warm", { id }); }
    if (!py) { send("status", { key: "loadingPython" }); ready = ready || loadPython(); await ready; }
    send("status", { key: "running" });
    send("done", Object.assign({ id }, await runPython(code, input)));
  } catch (e) {
    err(String(e && e.message || e) + "\n");
    send("done", { id, ok: false, message: String(e && e.message || e), crashed: true });
  }
};
