/* B.U.D.D.H.I. Python runner: Pyodide (CPython in WebAssembly) in the background, so a stuck
   program can always be stopped. input() waits for you to type while the program runs. */
import "./bd-io.js";
import { loadPyodide } from "./rt/py/pyodide.mjs";
const base = new URL("./", import.meta.url).href;
const WORK = "/home/pyodide/work", LIB = "/home/pyodide/bdlib";
let py = null, ready = null, events = [], eventWaiter = null, pkgBase = null;
const send = (type, data) => self.postMessage(Object.assign({ type }, data));
const canWait = () => typeof WebAssembly.Suspending === "function" && BD.mode === "jspi";

// called from Python
self.bdDrawJson = s => BD.draw(JSON.parse(s));
self.bdImage = b64 => BD.draw(["image", b64]);
self.bdReadLine = () => BD.readLineAsync();
self.bdSleep = ms => { BD.flush(); return BD.sleep(ms); };
self.bdCanWait = () => canWait();
self.bdWaitEvent = ms => {
  BD.flush();
  if (events.length) return Promise.resolve(events.shift());
  return new Promise(res => {
    const timer = setTimeout(() => { eventWaiter = null; res(""); }, Math.min(ms, 3600000));
    eventWaiter = ev => { clearTimeout(timer); eventWaiter = null; res(ev); };
  });
};
self.addEventListener("message", e => {
  if (e.data && e.data.type === "gfx-event") {
    const ev = JSON.stringify(e.data.event);
    if (eventWaiter) eventWaiter(ev); else if (events.length < 50) events.push(ev);
  }
});

async function loadPython() {
  py = await loadPyodide({ indexURL: base + "rt/py/", stdLibURL: base + "rt/py/python_stdlib.zip.wasm", ...(pkgBase ? { packageBaseUrl: pkgBase } : {}), env: { MPLBACKEND: "module://bd_backend", HOME: "/home/pyodide" } });
  py.FS.mkdirTree(LIB); py.FS.mkdirTree(WORK);
  for (const f of ["turtle.py", "draw.py", "bd_backend.py"]) {
    const r = await fetch(base + "pylib/" + f + ".txt");   // .txt: every host serves it
    py.FS.writeFile(LIB + "/" + f, await r.text());
  }
  py.runPython(`
import sys, builtins, time, os
sys.path.insert(0, ${JSON.stringify(LIB)})
import js
from pyodide.ffi import run_sync, can_run_sync

class _BDStdin:
    encoding = "utf-8"
    def _line(self):
        if js.bdCanWait() and can_run_sync():
            l = run_sync(js.bdReadLine())
        else:
            l = js.BD.readLineSync()
        if l is None:
            return None
        js.BD.write(str(l) + "\\n", 3)
        return str(l)
    def readline(self, size=-1):
        l = self._line()
        return "" if l is None else l + "\\n"
    def read(self, size=-1):
        out = []
        while True:
            l = self._line()
            if l is None: break
            out.append(l + "\\n")
        return "".join(out)
    def readlines(self): return self.read().splitlines(True)
    def __iter__(self):
        while True:
            l = self._line()
            if l is None: return
            yield l + "\\n"
    def isatty(self): return True
    def fileno(self): return 0
    def close(self): pass
    @property
    def closed(self): return False

_bd_stdin = _BDStdin()
def _bd_input(prompt=""):
    if prompt != "":
        sys.stdout.write(str(prompt))
    sys.stdout.flush()
    l = _bd_stdin._line()
    if l is None:
        raise EOFError("EOF when reading a line")
    return l
_real_sleep = time.sleep
def _bd_sleep(secs):
    if js.bdCanWait() and can_run_sync():
        run_sync(js.bdSleep(max(0, secs) * 1000))
    else:
        _real_sleep(secs)
`);
  self.__bdPyReady = true;
}

function clearDir(path) {
  for (const name of py.FS.readdir(path)) {
    if (name === "." || name === "..") continue;
    const p = path + "/" + name;
    if (py.FS.isDir(py.FS.stat(p).mode)) { clearDir(p); py.FS.rmdir(p); } else py.FS.unlink(p);
  }
}
function walk(path, prefix = "") {
  const out = [];
  for (const name of py.FS.readdir(path)) {
    if (name === "." || name === ".." || name === "__pycache__") continue;
    const p = path + "/" + name;
    if (py.FS.isDir(py.FS.stat(p).mode)) out.push(...walk(p, prefix + name + "/"));
    else out.push({ path: prefix + name, contents: py.FS.readFile(p) });
  }
  return out;
}

async function runPython(msg) {
  const dec = new TextDecoder();
  py.setStdout({ write: buf => { BD.write(dec.decode(buf, { stream: true }), 1); return buf.length; } });
  py.setStderr({ write: buf => { BD.write(dec.decode(buf, { stream: true }), 2); return buf.length; } });
  py.setStdin({ stdin: () => { const l = BD.readLineSync(); return l === null ? null : l + "\n"; } });
  clearDir(WORK);
  for (const f of msg.files) {
    const dir = f.path.includes("/") ? WORK + "/" + f.path.slice(0, f.path.lastIndexOf("/")) : WORK;
    py.FS.mkdirTree(dir);
    py.FS.writeFile(WORK + "/" + f.path, f.content);
  }
  const code = msg.files.find(f => f.path === msg.main).content;
  // packages the program imports (numpy, pandas, matplotlib…) are loaded from this app's own files
  let pkgError = "";
  if (pkgBase) {
    try {
      const allCode = msg.files.filter(f => f.path.endsWith(".py")).map(f => f.content).join("\n");
      await py.loadPackagesFromImports(allCode, { messageCallback: m => { if (/^Loading/.test(m)) send("status", { key: "loadingPackages" }); }, errorCallback: m => { pkgError = pkgError || String(m); } });
    } catch (e) { pkgError = pkgError || String(e && e.message || e); }
  }
  send("status", { key: "running" });
  const scope = py.globals.get("dict")();
  py.runPython(`
import sys, os, builtins, time, random
os.chdir(${JSON.stringify(WORK)})
if ${JSON.stringify(WORK)} not in sys.path: sys.path.insert(0, ${JSON.stringify(WORK)})
for _m in [k for k, v in list(sys.modules.items()) if getattr(v, "__file__", None) and str(getattr(v, "__file__", "")).startswith(${JSON.stringify(WORK)})]:
    del sys.modules[_m]
for _m in ("turtle", "draw"):
    sys.modules.pop(_m, None)
sys.stdin = _bd_stdin
builtins.input = _bd_input
time.sleep = _bd_sleep
sys.argv = ["main.py"]
if ${BD.mode === "replay" ? "True" : "False"}:
    random.seed(${msg.io.seed | 0})
try:
    import matplotlib.pyplot as _plt
    _plt.close("all")
except Exception:
    pass
`);
  try {
    await py.runPythonAsync(code, { globals: scope, filename: WORK + "/" + msg.main });
    if (BD.needInput) return { needInput: true };
    // charts made without plt.show() still appear
    py.runPython(`
import sys
if "matplotlib.pyplot" in sys.modules:
    import matplotlib.pyplot as _plt
    if _plt.get_fignums(): _plt.show()
`);
    return { ok: true, files: walk(WORK) };
  } catch (e) {
    if (BD.isNeedInput(e) || /BUDDHI_NEEDS_INPUT/.test(String(e && e.message))) return { needInput: true };
    let text = String(e.message || e);
    if (/SystemExit/.test(text.split("\n").pop()) || /Terminator/.test(text.split("\n").pop())) return { ok: true, files: walk(WORK) };
    // keep only the user's part of the traceback
    const keep = [];
    let skip = false;
    for (const l of text.split("\n")) {
      if (/^\s+File "\/lib\/python|^\s+File "<frozen|_pyodide|\/home\/pyodide\/bdlib\/(?!turtle|draw)/.test(l)) { skip = true; continue; }
      if (/^\s+File "/.test(l)) skip = false;
      if (!skip || !/^\s{4}/.test(l)) keep.push(l);
    }
    text = keep.join("\n").split(WORK + "/").join("").trim();
    text = text.replace(/\nThe module '[\w.]+' is included in the Pyodide distribution[\s\S]*?for more details\./, "");
    const missing = text.match(/ModuleNotFoundError: No module named '([\w.]+)'/);
    if (missing && py.lockfile && py.lockfile.packages && Object.keys(py.lockfile.packages).some(k => k.toLowerCase() === missing[1].split(".")[0].toLowerCase().replace(/_/g, "-") || (py.lockfile.packages[k].imports || []).includes(missing[1].split(".")[0]))) {
      text += pkgBase ? "\n(" + missing[1] + " is downloaded the first time you use it: check your internet connection and run again.)" : "\n(" + missing[1] + " isn't included in this version of B.U.D.D.H.I. Code. The website and the Windows app have it.)";
    }
    BD.write(text + "\n", 2);
    const errs = [...text.matchAll(/File "([^"]+\.py)", line (\d+)/g)].map(m => ({ file: m[1], line: +m[2] })).filter(x => msg.files.some(f => f.path === x.file));
    return { ok: false, errs: errs.slice(-1), message: text.split("\n").pop(), files: walk(WORK) };
  } finally {
    scope.destroy();
  }
}

self.onmessage = async ({ data }) => {
  if (data.type === "stdin" || data.type === "gfx-event") return;
  const { id } = data;
  try {
    if (data.pkgBase !== undefined && !py) pkgBase = data.pkgBase;
    if (data.type === "warm") { ready = ready || loadPython(); await ready; return send("warm", { id }); }
    BD.configure(data.io);
    if (!ready) ready = loadPython();
    if (!py || !self.__bdPyReady) send("status", { key: "loadingPython" });
    await ready;
    events = [];
    const result = await runPython(data);
    BD.finish();
    send("done", Object.assign({ id }, result));
  } catch (e) {
    if (BD.isNeedInput(e)) { BD.finish(); return send("done", { id, needInput: true }); }
    if (!self.__bdPyReady) ready = null;          // let the next Run try loading again
    BD.write(String(e && e.message || e) + "\n", 2); BD.finish();
    send("done", { id, ok: false, message: String(e && e.message || e), crashed: true });
  }
};
