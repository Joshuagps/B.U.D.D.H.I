/* B.U.D.D.H.I. Code — a coding app: write, run and fix code with an AI helper.
   Runs Python, JavaScript, HTML/CSS, Java, C and C++ on your own device. */
(() => {
"use strict";

const CFG = window.BUDDHI_CONFIG || {};
const MODE = CFG.mode || "web";              // "web" (website), "desktop" (Windows app), "claude" (Claude version)
const $ = id => document.getElementById(id);
const el = (tag, props, ...kids) => {
  const n = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v; else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null) n.setAttribute(k, v);
  }
  for (const k of kids) if (k !== null && k !== undefined) n.append(k);
  return n;
};
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- words of the app, in the chosen language ---------- */
const I18N = window.BUDDHI_I18N || { en: {} };
const LANG_NAMES = { en: "English", hi: "हिन्दी", te: "తెలుగు", ja: "日本語", fr: "Français", es: "Español", de: "Deutsch", it: "Italiano", pt: "Português" };
let ui = "en";
const t = (k, vars) => {
  let s = (I18N[ui] && I18N[ui][k]) || I18N.en[k] || k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split("{" + a + "}").join(b);
  return s;
};
function applyI18n() {
  document.documentElement.lang = ui;
  document.querySelectorAll("[data-i18n]").forEach(n => { n.textContent = t(n.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(n => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-title]").forEach(n => { n.title = t(n.dataset.i18nTitle); n.setAttribute("aria-label", t(n.dataset.i18nTitle)); });
  $("askYes").textContent = t("ok");
}

/* ---------- saved data ---------- */
const KEY = "buddhi-code-v1", KEYS = "buddhi-code-keys";
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
};
const LANGS = {
  python: { name: "Python", tag: "PY", ext: "py", fence: "python" },
  javascript: { name: "JavaScript", tag: "JS", ext: "js", fence: "javascript" },
  web: { name: "HTML/CSS/JS", tag: "WEB", ext: "html", fence: "html" },
  java: { name: "Java", tag: "JAVA", ext: "java", fence: "java" },
  c: { name: "C", tag: "C", ext: "c", fence: "c" },
  cpp: { name: "C++", tag: "C++", ext: "cpp", fence: "cpp" },
};

const TEMPLATES = {
  python: [
    ["tplHello", "print(\"Hello, world!\")\n"],
    ["tplInput", "name = input(\"What is your name? \")\nage = int(input(\"How old are you? \"))\nprint(f\"Hi {name}! In 10 years you will be {age + 10}.\")\n", "Asha\n14\n"],
    ["tplLoop", "# Times table\nn = 7\nfor i in range(1, 11):\n    print(f\"{n} x {i} = {n * i}\")\n"],
    ["tplGame", "import random\n\nsecret = random.randint(1, 20)\nprint(\"I'm thinking of a number from 1 to 20.\")\nfor turn in range(1, 6):\n    guess = int(input(\"Your guess: \"))\n    if guess == secret:\n        print(\"You got it in\", turn, \"tries!\")\n        break\n    print(\"Too low\" if guess < secret else \"Too high\")\nelse:\n    print(\"Out of tries. It was\", secret)\n", "10\n15\n12\n13\n14\n"],
  ],
  javascript: [
    ["tplHello", "console.log(\"Hello, world!\");\n"],
    ["tplInput", "const name = prompt(\"What is your name?\");\nconst age = Number(prompt(\"How old are you?\"));\nconsole.log(`Hi ${name}! In 10 years you will be ${age + 10}.`);\n", "Asha\n14\n"],
    ["tplLoop", "// Times table\nconst n = 7;\nfor (let i = 1; i <= 10; i++) {\n  console.log(`${n} x ${i} = ${n * i}`);\n}\n"],
    ["tplArray", "const marks = [78, 92, 65, 88, 71];\nconst total = marks.reduce((a, b) => a + b, 0);\nconsole.log(\"Average:\", total / marks.length);\nconsole.log(\"Highest:\", Math.max(...marks));\nconsole.log(\"Sorted:\", [...marks].sort((a, b) => a - b));\n"],
  ],
  web: [
    ["tplPage", { html: "<!DOCTYPE html>\n<html>\n<head>\n  <title>My page</title>\n</head>\n<body>\n  <h1>Hello!</h1>\n  <p>Click the button.</p>\n  <button id=\"btn\">Click me</button>\n  <p id=\"count\">Clicks: 0</p>\n</body>\n</html>\n", css: "body {\n  font-family: system-ui, sans-serif;\n  max-width: 600px;\n  margin: 40px auto;\n  padding: 0 16px;\n}\nh1 { color: #c96442; }\nbutton {\n  padding: 10px 18px;\n  border: 0;\n  border-radius: 8px;\n  background: #c96442;\n  color: white;\n  font-size: 16px;\n}\n", js: "let clicks = 0;\ndocument.getElementById(\"btn\").addEventListener(\"click\", () => {\n  clicks++;\n  document.getElementById(\"count\").textContent = \"Clicks: \" + clicks;\n  console.log(\"Clicked\", clicks, \"times\");\n});\n" }],
    ["tplBlank", { html: "<!DOCTYPE html>\n<html>\n<head>\n  <title>My page</title>\n</head>\n<body>\n\n</body>\n</html>\n", css: "", js: "" }],
  ],
  java: [
    ["tplHello", "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello, world!\");\n    }\n}\n"],
    ["tplInput", "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        System.out.print(\"What is your name? \");\n        String name = in.nextLine();\n        System.out.print(\"How old are you? \");\n        int age = in.nextInt();\n        System.out.println(\"Hi \" + name + \"! In 10 years you will be \" + (age + 10) + \".\");\n    }\n}\n", "Asha\n14\n"],
    ["tplLoop", "public class Main {\n    public static void main(String[] args) {\n        int n = 7;\n        for (int i = 1; i <= 10; i++) {\n            System.out.println(n + \" x \" + i + \" = \" + (n * i));\n        }\n    }\n}\n"],
  ],
  c: [
    ["tplHello", "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello, world!\\n\");\n    return 0;\n}\n"],
    ["tplInput", "#include <stdio.h>\n\nint main(void) {\n    int a, b;\n    printf(\"Enter two numbers: \");\n    scanf(\"%d %d\", &a, &b);\n    printf(\"\\n%d + %d = %d\\n\", a, b, a + b);\n    return 0;\n}\n", "5 7\n"],
    ["tplLoop", "#include <stdio.h>\n\nint main(void) {\n    int n = 7;\n    for (int i = 1; i <= 10; i++) {\n        printf(\"%d x %d = %d\\n\", n, i, n * i);\n    }\n    return 0;\n}\n"],
  ],
  cpp: [
    ["tplHello", "#include <iostream>\n\nint main() {\n    std::cout << \"Hello, world!\" << std::endl;\n    return 0;\n}\n"],
    ["tplInput", "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    int age;\n    cout << \"What is your name? \";\n    cin >> name;\n    cout << \"How old are you? \";\n    cin >> age;\n    cout << \"\\nHi \" << name << \"! In 10 years you will be \" << age + 10 << \".\" << endl;\n    return 0;\n}\n", "Asha\n14\n"],
    ["tplVector", "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n    vector<int> marks = {78, 92, 65, 88, 71};\n    sort(marks.begin(), marks.end());\n    int total = 0;\n    for (int m : marks) total += m;\n    cout << \"Sorted:\";\n    for (int m : marks) cout << \" \" << m;\n    cout << \"\\nAverage: \" << total / (double)marks.size() << endl;\n    return 0;\n}\n"],
  ],
};

let S = store.get(KEY, null);
function freshState() {
  return { v: 1, projects: [], current: null, settings: { ui: "", theme: "system", font: 14, provider: MODE === "claude" ? "claude" : "", local: "Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC", models: {} }, chats: {} };
}
if (!S || !Array.isArray(S.projects)) S = freshState();
S.settings = Object.assign(freshState().settings, S.settings || {});
S.chats = S.chats || {};
let KEYRING = store.get(KEYS, {});   // API keys: this device only, never synced

function makeProject(lang, tplIndex = 0, name) {
  const tpl = TEMPLATES[lang][tplIndex] || TEMPLATES[lang][0];
  const p = { id: uid(), name: name || t(tpl[0]) + " · " + LANGS[lang].name, lang, updated: Date.now(), input: tpl[2] || "" };
  if (lang === "web") p.files = Object.assign({}, tpl[1]); else p.code = tpl[1];
  return p;
}
if (!S.projects.length) { const p = makeProject("python", 1, "My first program"); S.projects.push(p); S.current = p.id; }
const cur = () => S.projects.find(p => p.id === S.current) || S.projects[0];

let saveTimer = null;
function save(now) {
  clearTimeout(saveTimer);
  const go = () => {
    const ok = store.set(KEY, S);
    $("savedNote").textContent = ok ? t("saved") : "";
    Sync.changed();
  };
  if (now) go(); else { $("savedNote").textContent = t("saving"); saveTimer = setTimeout(go, 600); }
}

/* ---------- theme ---------- */
const mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
const isDark = () => S.settings.theme === "dark" || (S.settings.theme === "system" && mq && mq.matches);
function applyTheme() {
  document.documentElement.dataset.theme = isDark() ? "dark" : "light";
  document.documentElement.style.setProperty("--ed-size", (S.settings.font || 14) + "px");
  if (editor) editor.setDark(isDark());
}
if (mq && mq.addEventListener) mq.addEventListener("change", applyTheme);

/* ---------- editor ---------- */
let editor = null, webFile = "html", loading = false;
function editorLang(p) { return p.lang === "web" ? webFile : p.lang; }
function loadProject() {
  const p = cur();
  loading = true;
  $("projectName").value = p.name;
  $("langSel").value = p.lang;
  $("ftabs").hidden = p.lang !== "web";
  if (p.lang === "web") {
    document.querySelectorAll("#ftabs button").forEach(b => b.classList.toggle("on", b.dataset.file === webFile));
    editor.setLang(webFile === "js" ? "javascript" : webFile);
    editor.value = p.files[webFile] || "";
  } else {
    editor.setLang(p.lang);
    editor.value = p.code || "";
  }
  $("stdin").value = p.input || "";
  $("bottom").classList.toggle("no-input", p.lang === "web");
  $("tabPreview").hidden = p.lang !== "web";
  showTab(p.lang === "web" && previewShown ? "preview" : "out");
  editor.markErrors([]);
  loading = false;
  renderProjects();
  renderThread();
}
function onEdit(text) {
  if (loading) return;
  const p = cur();
  if (p.lang === "web") p.files[webFile] = text; else p.code = text;
  p.updated = Date.now();
  save();
}

/* ---------- projects list ---------- */
function renderProjects() {
  const ul = $("plist");
  ul.textContent = "";
  for (const p of [...S.projects].sort((a, b) => b.updated - a.updated)) {
    const li = el("li", { class: p.id === S.current ? "on" : "", title: p.name },
      el("span", { class: "tag", text: LANGS[p.lang].tag }),
      el("span", { class: "nm", text: p.name }),
      el("button", { class: "del", title: t("delete"), "aria-label": t("delete"), text: "✕", onclick: e => { e.stopPropagation(); deleteProject(p); } }));
    li.addEventListener("click", () => { if (S.current !== p.id) { stopRun(); S.current = p.id; save(true); loadProject(); } setView("code"); });
    ul.append(li);
  }
}
async function deleteProject(p) {
  if (!(await ask(t("deleteTitle"), t("deleteText", { name: p.name }), { danger: true }))) return;
  S.projects = S.projects.filter(x => x.id !== p.id);
  delete S.chats[p.id];
  Sync.removed(p.id);
  if (!S.projects.length) S.projects.push(makeProject("python"));
  if (S.current === p.id) S.current = S.projects[0].id;
  save(true); loadProject();
}
function openNew() {
  const grid = $("tplGrid");
  grid.textContent = "";
  for (const [lang, list] of Object.entries(TEMPLATES)) {
    list.forEach(([key], i) => {
      grid.append(el("button", { class: "card", type: "button", onclick: () => {
        stopRun();
        const p = makeProject(lang, i);
        S.projects.push(p); S.current = p.id; webFile = "html";
        $("newDlg").close(); save(true); loadProject(); setView("code"); editor.focus();
      } }, el("b", { text: LANGS[lang].name }), el("small", { text: t(key) })));
    });
  }
  $("newDlg").showModal();
}

/* ---------- small dialogs (the app's own, because alert/prompt are blocked in some places) ---------- */
function ask(title, text, { input, danger, okText } = {}) {
  return new Promise(resolve => {
    const d = $("askDlg");
    $("askTitle").textContent = title;
    $("askText").textContent = text || "";
    $("askText").hidden = !text;
    const inp = $("askInput");
    inp.hidden = input === undefined;
    inp.value = input || "";
    $("askYes").textContent = okText || t("ok");
    $("askYes").className = "btn " + (danger ? "danger" : "primary");
    d.onclose = () => resolve(d.returnValue === "yes" ? (input === undefined ? true : inp.value) : (input === undefined ? false : null));
    d.returnValue = "";
    d.showModal();
    if (input !== undefined) inp.focus();
  });
}
let toastTimer;
function toast(msg) {
  let n = document.querySelector(".toast");
  if (!n) { n = el("div", { class: "toast", role: "status" }); document.body.append(n); }
  n.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => n.remove(), 2600);
}

/* ---------- output console ---------- */
const con = $("console");
let lastRun = null;          // { ok, output, message, lines }
let runOutput = "";
function write(text, cls) {
  runOutput += text;
  if (runOutput.length > 200000) runOutput = runOutput.slice(-150000);
  const span = el("span", { class: cls || "" });
  // make "line 12" / "main.cpp:12:" style references clickable
  const re = /(line (\d+)|(?:main\.(?:py|c|cpp)|Main\.java|[A-Z]\w*\.java):(\d+))/g;
  let i = 0, m;
  while ((m = re.exec(text))) {
    span.append(text.slice(i, m.index));
    const n = +(m[2] || m[3]);
    span.append(el("span", { class: "ln", text: m[0], title: t("goToLine"), onclick: () => editor.goToLine(n) }));
    i = m.index + m[0].length;
  }
  span.append(text.slice(i));
  con.append(span);
  if (con.childNodes.length > 4000) con.firstChild.remove();
  con.scrollTop = con.scrollHeight;
}
function info(text) { write(text + "\n", "i"); }
function setStatus(kind, text) {
  const s = $("status");
  s.className = "status " + (kind || "");
  s.textContent = "";
  if (kind === "busy") s.append(el("span", { class: "spin" }));
  s.append(text || "");
}

let previewShown = false;
function showTab(which) {
  previewShown = which === "preview";
  $("tabOut").classList.toggle("on", !previewShown);
  $("tabPreview").classList.toggle("on", previewShown);
  con.hidden = previewShown;
  $("preview").hidden = !previewShown;
}

/* ---------- running code ---------- */
const workers = {};      // lang -> Worker (kept warm between runs)
let running = null;      // { lang, worker?, id, t0 }
let javaRt = null, javaLoading = null;

function getWorker(lang) {
  if (!workers[lang]) workers[lang] = lang === "python" ? new Worker("py-worker.mjs", { type: "module" }) : new Worker("run-worker.js");
  return workers[lang];
}
function killWorker(lang) { if (workers[lang]) { workers[lang].terminate(); delete workers[lang]; } }

function setRunning(on) {
  $("runBtn").hidden = !!on;
  $("stopBtn").hidden = !on;
}

async function run() {
  if (running) return;
  const p = cur();
  if (p.lang === "web") return runWeb(p);
  con.textContent = ""; runOutput = "";
  showTab("out");
  editor.markErrors([]);
  const code = p.code || "", input = $("stdin").value;
  const id = uid(), t0 = performance.now();
  running = { lang: p.lang, id, t0 };
  setRunning(true);
  const finish = r => {
    if (!running || running.id !== id) return;
    running = null; setRunning(false);
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    lastRun = { lang: p.lang, ok: r.ok, output: runOutput.slice(-4000), message: r.message || "", lines: r.lines || [], input };
    if (r.lines && r.lines.length) editor.markErrors(r.lines);
    if (r.ok) setStatus("ok", "✓ " + t("finished", { s: secs }));
    else {
      setStatus("bad", r.compile ? t("compileError") : t("hadError"));
      if (!r.stopped) offerFix();
    }
  };
  if (p.lang === "java") return runJava(code, input, finish);
  const lang = p.lang;
  if (lang === "javascript") killWorker(lang);   // a fresh one each time, so old timers can't leak in
  const w = getWorker(lang);
  running.worker = w;
  w.onmessage = ({ data }) => {
    if (!running || running.id !== id) return;
    if (data.type === "out") write(data.text);
    else if (data.type === "err") write(data.text, "e");
    else if (data.type === "status") setStatus("busy", t(data.key));
    else if (data.type === "progress") setStatus("busy", t("loadingClang") + " " + Math.round(data.value * 100) + "%");
    else if (data.type === "done") finish(data);
  };
  w.onerror = e => { write(String(e.message || "The runner stopped.") + "\n", "e"); killWorker(lang); finish({ ok: false, message: e.message }); };
  setStatus("busy", t("running"));
  w.postMessage({ id, lang, code, input });
}

function loadScript(src) {
  return new Promise((ok, bad) => { const s = el("script", { src }); s.onload = ok; s.onerror = () => bad(new Error("Couldn't load " + src)); document.head.append(s); });
}
async function runJava(code, input, finish) {
  try {
    if (!javaRt) {
      setStatus("busy", t("loadingJava"));
      if (!window.JavaWasm) await loadScript("rt/java/java-wasm.iife.js");
      javaLoading = javaLoading || JavaWasm.createRuntime({ baseUrl: new URL("rt/java/", location.href).href });
      javaRt = await javaLoading;
      javaLoading = null;
    }
    if (!running) return;
    setStatus("busy", t("compiling"));
    const m = code.match(/public\s+(?:final\s+)?class\s+(\w+)/) || code.match(/class\s+(\w+)[^{]*\{[\s\S]*?static\s+void\s+main/);
    const r = await javaRt.run(code, { input, mainClass: m ? m[1] : undefined });
    if (!running) return;
    if (r.output) write(r.output);
    else { if (r.stdout) write(r.stdout); if (r.stderr) write(r.stderr, "e"); }
    if (!r.ok) {
      if (r.error && !(r.output || "").includes(r.error)) write(r.error + "\n", "e");
      const text = (r.error || r.stderr || "");
      const lines = [...text.matchAll(/\w+\.java:(\d+)/g)].map(x => +x[1]);
      finish({ ok: false, compile: r.compileMs !== undefined && r.runMs === undefined, lines, message: text.split("\n")[0] });
    } else finish({ ok: true });
  } catch (e) {
    javaLoading = null;
    write(String(e && e.message || e) + "\n", "e");
    finish({ ok: false, message: String(e && e.message || e) });
  }
}

function stopRun() {
  if (!running) return;
  const r = running;
  running = null;
  setRunning(false);
  if (r.lang === "java") { try { javaRt && javaRt.destroy(); } catch (e) {} javaRt = null; javaLoading = null; }
  else killWorker(r.lang);
  info("■ " + t("stopped"));
  setStatus("", t("stopped"));
}

/* HTML/CSS/JS: build the page and show it in a sandboxed frame. */
function runWeb(p) {
  con.textContent = ""; runOutput = "";
  editor.markErrors([]);
  const f = p.files;
  const bridge = "<script>(function(){var send=function(k,a){try{parent.postMessage({buddhiConsole:k,text:Array.prototype.map.call(a,function(v){if(typeof v==='string')return v;try{return JSON.stringify(v)}catch(e){return String(v)}}).join(' ')},'*')}catch(e){}};" +
    "['log','info','warn','error'].forEach(function(k){var o=console[k];console[k]=function(){send(k,arguments);o.apply(console,arguments)}});" +
    "window.addEventListener('error',function(e){send('error',[e.message+(e.lineno?' (script.js line '+(e.lineno-__OFF__)+')':'')])});})();<\/script>";
  let html = f.html || "";
  const style = "<style>\n" + (f.css || "") + "\n</style>";
  html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, style + "\n</head>") : style + "\n" + html;
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + bridge) : bridge + html;
  const script = "<script>\n" + (f.js || "") + "\n<\/script>";
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => script + "\n</body>") : html + script;
  // line offset so errors point at script.js lines
  const before = html.slice(0, html.lastIndexOf(script)).split("\n").length;
  html = html.replace("__OFF__", String(before));
  const frame = $("preview");
  frame.srcdoc = html;
  showTab("preview");
  lastRun = { lang: "web", ok: true, output: "", message: "", lines: [] };
  setStatus("ok", "✓ " + t("pageUpdated"));
}
window.addEventListener("message", e => {
  if (e.source !== $("preview").contentWindow || !e.data || !e.data.buddhiConsole) return;
  const k = e.data.buddhiConsole, text = String(e.data.text || "");
  write(text + "\n", k === "error" || k === "warn" ? "e" : "");
  if (k === "error") {
    lastRun = { lang: "web", ok: false, output: runOutput.slice(-4000), message: text, lines: [] };
    setStatus("bad", t("hadError"));
    const m = text.match(/script\.js line (\d+)/);
    if (m && webFile === "js") editor.markErrors([+m[1]]);
    $("tabOut").textContent = t("output") + " •";
  }
});

function offerFix() {
  const row = el("div", { class: "fixrow" },
    el("button", { class: "btn small primary", text: "✦ " + t("askFix"), onclick: () => { setView("ai"); aiAction("fix"); } }),
    el("button", { class: "btn small", text: t("askExplainError"), onclick: () => { setView("ai"); aiAction("error"); } }));
  con.append(row);
  con.scrollTop = con.scrollHeight;
}

// Start loading a language's runner in the background so the first Run is quicker.
function warm(lang) {
  if (lang === "python" || lang === "c" || lang === "cpp") getWorker(lang).postMessage({ type: "warm", lang, id: "w" });
}

/* ---------- AI helper ---------- */
const PROVIDERS = {
  local: { name: "On this device (free, private)", api: "local" },
  gemini: { name: "Google Gemini", site: "https://aistudio.google.com/apikey", free: true, api: "gemini", models: [["gemini-3.8-flash", "Gemini 3.8 Flash"], ["gemini-3.6-flash", "Gemini 3.6 Flash"], ["gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite"]] },
  groq: { name: "Groq", site: "https://console.groq.com/keys", free: true, api: "openai", base: "https://api.groq.com/openai/v1", models: [["llama-3.3-70b-versatile", "Llama 3.3 70B"], ["llama-3.1-8b-instant", "Llama 3.1 8B (fastest)"]] },
  openrouter: { name: "OpenRouter", site: "https://openrouter.ai/keys", free: true, api: "openai", base: "https://openrouter.ai/api/v1", models: [["openrouter/auto", "Auto"]] },
  mistral: { name: "Mistral", site: "https://console.mistral.ai/api-keys", free: true, api: "openai", base: "https://api.mistral.ai/v1", models: [["codestral-latest", "Codestral (made for code)"], ["mistral-small-latest", "Mistral Small"], ["mistral-large-latest", "Mistral Large"]] },
  openai: { name: "OpenAI", site: "https://platform.openai.com/api-keys", free: false, api: "openai", base: "https://api.openai.com/v1", models: [["gpt-4o-mini", "GPT-4o mini"], ["gpt-4o", "GPT-4o"]] },
  anthropic: { name: "Anthropic Claude", site: "https://console.anthropic.com/settings/keys", free: false, api: "anthropic", models: [["claude-haiku-5-5", "Claude Haiku 5.5"], ["claude-sonnet-5-5", "Claude Sonnet 5.5"], ["claude-opus-5-5", "Claude Opus 5.5"]] },
};
const LOCAL_MODELS = [
  ["Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC", "Qwen2.5 Coder 0.5B · ~0.5 GB · fastest"],
  ["Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC", "Qwen2.5 Coder 1.5B · ~1.2 GB · recommended"],
  ["Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC", "Qwen2.5 Coder 3B · ~2.3 GB"],
  ["Qwen2.5-Coder-7B-Instruct-q4f16_1-MLC", "Qwen2.5 Coder 7B · ~5 GB · smartest, needs a strong GPU"],
];

let claudeSample = null, claudeChecked = false;
if (MODE === "claude" && window.claude && window.claude.use) {
  window.claude.use("sample").then(s => { claudeSample = s; claudeChecked = true; renderAiWho(); }).catch(() => { claudeChecked = true; renderAiWho(); });
}

function aiChoice() {
  if (MODE === "claude") return claudeSample ? "claude" : null;
  const p = S.settings.provider;
  if (p === "local") return "local";
  if (p && PROVIDERS[p] && KEYRING[p]) return p;
  return null;
}
function renderAiWho() {
  const c = aiChoice();
  let txt;
  if (c === "claude") txt = "Claude";
  else if (c === "local") txt = t("aiLocalShort") + (localEngine ? "" : " · " + t("notLoaded"));
  else if (c) txt = PROVIDERS[c].name;
  else txt = MODE === "claude" ? (claudeChecked ? t("aiUnavailable") : "…") : t("aiNotSet");
  $("aiWho").textContent = txt;
}

const RULES = lang => [
  "You are B.U.D.D.H.I., a friendly coding helper inside a code editor. You only help with programming: writing, explaining, fixing and improving code, and learning to code.",
  "The person is often a student. Be clear and kind, and keep answers short. Explain in simple words, step by step when useful.",
  "The editor runs Python 3 (standard library only, no pip packages), JavaScript (console.log; prompt() reads the Input box), HTML/CSS/JS pages, Java (class Main), C (gnu17) and C++ (gnu++20). Input for input()/Scanner/cin/scanf comes from the Input box, one answer per line. There is no internet, files or graphics windows inside programs.",
  "When you give code, give the COMPLETE program in ONE fenced code block with the language name (```python, ```javascript, ```html, ```css, ```java, ```c, ```cpp), so the person can put it straight into the editor. For an HTML/CSS/JS project, give separate ```html, ```css and ```javascript blocks for index.html, style.css and script.js.",
  "Refuse anything harmful: malware, viruses, keyloggers, hacking or breaking into accounts or systems you don't own, cheating tools, or stealing data. Say briefly that you can't help with that and offer a safe alternative.",
  "If asked about something that is not about code, say kindly that you only help with coding here.",
  "Answer in " + (LANG_NAMES[lang] || "English") + (lang !== "en" ? ", but keep code, keywords and error messages in English." : "."),
].join("\n");

function projectContext() {
  const p = cur();
  let s = "Project: " + p.name + "\nLanguage: " + LANGS[p.lang].name + "\n";
  if (p.lang === "web") {
    for (const [k, n] of [["html", "index.html"], ["css", "style.css"], ["js", "script.js"]]) s += "\n" + n + ":\n```" + (k === "js" ? "javascript" : k) + "\n" + (p.files[k] || "").slice(0, 20000) + "\n```\n";
  } else {
    const numbered = (p.code || "").split("\n").map((l, i) => String(i + 1).padStart(3) + "| " + l).join("\n");
    s += "\nCode (with line numbers):\n```" + LANGS[p.lang].fence + "\n" + numbered.slice(0, 40000) + "\n```\n";
    if (p.input) s += "\nInput box:\n```\n" + p.input.slice(0, 2000) + "\n```\n";
  }
  if (lastRun && lastRun.lang === p.lang) {
    s += "\nLast run: " + (lastRun.ok ? "finished without errors" : "FAILED" + (lastRun.message ? " — " + lastRun.message : "")) + "\n";
    if (lastRun.output) s += "Output:\n```\n" + lastRun.output.slice(-3000) + "\n```\n";
  }
  return s;
}

const ACT = {
  explain: () => "Explain what my code does, part by part, in simple words. Don't rewrite it.",
  fix: () => (lastRun && !lastRun.ok ? "My code has an error (see the last run). Find the mistake, explain it in one or two sentences, then give the whole fixed program." : "Check my code for mistakes or bugs. Explain any you find in a sentence each, then give the whole fixed program. If it is already correct, say so."),
  error: () => "Explain the error from my last run in simple words: what it means, which line causes it and why. Then tell me how to fix it, without rewriting the whole program.",
  comment: () => "Add clear, short comments to my code explaining each part. Don't change what it does. Give the whole program.",
  improve: () => "Suggest how to make my code better (clearer names, simpler logic, edge cases), then give the whole improved program. Keep it at my level.",
};

let busy = null;          // AbortController of the running AI request
function chat() { const p = cur(); return (S.chats[p.id] = S.chats[p.id] || []); }

async function aiAction(kind) {
  if (kind === "write") {
    const what = await ask(t("writeTitle"), t("writeText"), { input: "", okText: t("actWrite") });
    if (!what || !what.trim()) return;
    return sendAi("Write a " + LANGS[cur().lang].name + " program that: " + what.trim() + "\nReplace my current code. Explain briefly how it works after the code.", "✦ " + t("actWrite") + " " + what.trim());
  }
  const label = { explain: t("actExplain"), fix: t("actFix"), error: t("askExplainError"), comment: t("actComment"), improve: t("actImprove") }[kind];
  return sendAi(ACT[kind](), "✦ " + label);
}

async function sendAi(text, shown) {
  if (busy) return;
  const choice = aiChoice();
  if (!choice) {
    if (MODE === "claude") { toast(t("aiUnavailable")); return; }
    openSettings(true);
    return;
  }
  const msgs = chat();
  msgs.push({ role: "user", content: text, shown: shown || text, ctx: true });
  if (msgs.length > 40) msgs.splice(0, msgs.length - 40);
  save();
  renderThread();
  const bubble = el("div", { class: "msg bot" }, el("div", { class: "thinking" }, el("span", { class: "spin" }), t("thinking")));
  $("thread").append(bubble);
  scrollThread();
  // what the model reads: rules, then the conversation; the latest question carries the current code
  const turns = [];
  msgs.slice(-12).forEach((m, i, arr) => {
    let c = m.content;
    if (m.role === "user" && i === arr.length - 1) c = projectContext() + "\n---\n" + c;
    turns.push({ role: m.role, content: c });
  });
  busy = new AbortController();
  $("sendBtn").hidden = true; $("aiStop").hidden = false;
  let answer = "";
  const onText = full => { answer = full; renderMarkdown(bubble, full, true); scrollThread(true); };
  try {
    answer = await callAi(choice, RULES(ui), turns, onText, busy.signal);
    if (!answer.trim()) throw new Error(t("aiEmpty"));
    msgs.push({ role: "assistant", content: answer });
  } catch (e) {
    const code = e && e.code;
    if (code === "cancelled" || (e && e.name === "AbortError")) {
      if (answer) msgs.push({ role: "assistant", content: answer + "\n\n_(" + t("stopped") + ")_" });
    } else {
      const msg = aiErrorText(e);
      if (answer) msgs.push({ role: "assistant", content: answer });
      msgs.push({ role: "assistant", content: "⚠ " + msg, error: true });
      if (code === "not_granted" || code === "sampling_disabled") { claudeSample = null; renderAiWho(); }
    }
  } finally {
    busy = null;
    $("sendBtn").hidden = false; $("aiStop").hidden = true;
    save();
    renderThread();
  }
}
function aiErrorText(e) {
  const code = e && e.code;
  if (code === "not_granted") return t("errNotGranted");
  if (code === "rate_limited") return t("errRate");
  if (code === "session_expired") return t("errSession");
  if (code === "refused") return t("errRefused");
  if (e && e.status === 401 || e && e.status === 403) return t("errKey");
  if (e && e.status === 429) return t("errRate");
  if (e && /Failed to fetch|NetworkError/i.test(e.message || "")) return t("errNetwork");
  return (e && e.message) || t("errGeneric");
}

async function readSSE(res, onLine, signal) {
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = "";
  for (;;) {
    if (signal.aborted) { reader.cancel(); throw new DOMException("Stopped", "AbortError"); }
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith("data:")) { const d = line.slice(5).trim(); if (d && d !== "[DONE]") { try { onLine(JSON.parse(d)); } catch (e) {} } }
    }
  }
}
async function httpError(res) {
  let msg = res.status + " " + res.statusText;
  try { const j = await res.json(); msg = (j.error && (j.error.message || j.error)) || j.message || msg; } catch (e) {}
  const err = new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  err.status = res.status;
  return err;
}

async function callAi(choice, rules, turns, onText, signal) {
  if (choice === "claude") {
    const r = await claudeSample([{ role: "user", content: rules }, ...turns], { cache: false, signal, onText: ({ text }) => onText(text) });
    return r.text;
  }
  if (choice === "local") {
    const eng = await ensureLocal(false);
    if (!eng) throw new Error(t("localNotReady"));
    let full = "";
    const stream = await eng.chat.completions.create({ stream: true, messages: [{ role: "system", content: rules }, ...turns], temperature: 0.3, max_tokens: 1500 });
    for await (const ch of stream) {
      if (signal.aborted) { try { eng.interruptGenerate(); } catch (e) {} throw new DOMException("Stopped", "AbortError"); }
      const d = ch.choices && ch.choices[0] && ch.choices[0].delta && ch.choices[0].delta.content;
      if (d) { full += d; onText(full); }
    }
    return full;
  }
  const P = PROVIDERS[choice], key = KEYRING[choice], model = S.settings.models[choice] || P.models[0][0];
  let full = "";
  if (P.api === "gemini") {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":streamGenerateContent?alt=sse", {
      method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: rules }] }, contents: turns.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })), generationConfig: { temperature: 0.3 } }),
    });
    if (!res.ok) throw await httpError(res);
    await readSSE(res, j => { const p = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts; if (p) { full += p.map(x => x.text || "").join(""); onText(full); } }, signal);
    return full;
  }
  if (P.api === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal,
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      body: JSON.stringify({ model, max_tokens: 4000, system: rules, stream: true, messages: turns }),
    });
    if (!res.ok) throw await httpError(res);
    await readSSE(res, j => { if (j.type === "content_block_delta" && j.delta && j.delta.text) { full += j.delta.text; onText(full); } }, signal);
    return full;
  }
  const headers = { "Content-Type": "application/json", Authorization: "Bearer " + key };
  if (choice === "openrouter") { headers["HTTP-Referer"] = CFG.siteUrl || location.origin; headers["X-Title"] = "B.U.D.D.H.I. Code"; }
  const res = await fetch(P.base + "/chat/completions", {
    method: "POST", signal, headers,
    body: JSON.stringify({ model, stream: true, temperature: 0.3, messages: [{ role: "system", content: rules }, ...turns] }),
  });
  if (!res.ok) throw await httpError(res);
  await readSSE(res, j => { const d = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content; if (d) { full += d; onText(full); } }, signal);
  return full;
}

/* on-device AI (WebLLM) */
let localEngine = null, localLoading = null;
async function ensureLocal(interactive) {
  if (localEngine) return localEngine;
  if (localLoading) return localLoading;
  if (!navigator.gpu) { if (interactive) setLocalMsg(t("noWebGPU"), "bad"); throw new Error(t("noWebGPU")); }
  const id = S.settings.local;
  localLoading = (async () => {
    const webllm = await import("./webllm.js");
    const eng = await webllm.CreateWebWorkerMLCEngine(new Worker("webllm-worker.js", { type: "module" }), id, {
      initProgressCallback: r => {
        const pct = Math.round((r.progress || 0) * 100);
        setLocalMsg(t("localLoading", { p: pct }), "");
        $("localProg").hidden = false; $("localProg").firstChild.style.width = pct + "%";
        $("aiNote").textContent = t("localLoading", { p: pct });
      },
    });
    localEngine = eng;
    $("aiNote").textContent = "";
    setLocalMsg(t("localReady"), "ok");
    renderAiWho();
    return eng;
  })();
  try { return await localLoading; } catch (e) { setLocalMsg(String(e.message || e), "bad"); $("aiNote").textContent = ""; throw e; } finally { localLoading = null; }
}
function setLocalMsg(text, cls) { const n = $("localMsg"); if (n) { n.textContent = text; n.className = "msgline " + (cls || ""); } }

/* ---------- AI thread rendering (safe: everything goes in as text) ---------- */
function scrollThread(soft) {
  const th = $("thread");
  if (!soft || th.scrollHeight - th.scrollTop - th.clientHeight < 140) th.scrollTop = th.scrollHeight;
}
function renderThread() {
  const th = $("thread");
  th.textContent = "";
  const msgs = chat();
  if (!msgs.length) {
    th.append(el("div", { class: "empty-ai" }, el("b", { text: t("aiHello") }), el("span", { text: t("aiHelloText") })));
  }
  for (const m of msgs) {
    if (m.role === "user") th.append(el("div", { class: "msg user", text: m.shown || m.content }));
    else { const b = el("div", { class: "msg bot" }); renderMarkdown(b, m.content, false); th.append(b); }
  }
  renderAiWho();
  scrollThread();
}
function inline(parent, text) {
  // `code`, **bold**, *italic*, [links](https://…)
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*|_[^_\n]+_)|(\[[^\]\n]+\]\((https:\/\/[^)\s]+)\))/g;
  let i = 0, m;
  while ((m = re.exec(text))) {
    parent.append(text.slice(i, m.index));
    if (m[1]) parent.append(el("code", { text: m[1].slice(1, -1) }));
    else if (m[2]) parent.append(el("b", { text: m[2].slice(2, -2) }));
    else if (m[3]) parent.append(el("i", { text: m[3].slice(1, -1) }));
    else if (m[4]) parent.append(el("a", { href: m[5], target: "_blank", rel: "noopener", text: m[4].slice(1, m[4].indexOf("]")) }));
    i = m.index + m[0].length;
  }
  parent.append(text.slice(i));
}
function renderMarkdown(box, md, streaming) {
  box.textContent = "";
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let i = 0, list = null, para = [];
  const flushPara = () => { if (para.length) { const p = el("p"); inline(p, para.join(" ")); box.append(p); para = []; } };
  const flushList = () => { list = null; };
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```\s*([\w+#.-]*)\s*$/);
    if (fence) {
      flushPara(); flushList();
      const lang = fence[1].toLowerCase();
      const body = [];
      i++;
      let closed = false;
      while (i < lines.length) { if (/^\s*```\s*$/.test(lines[i])) { closed = true; i++; break; } body.push(lines[i]); i++; }
      box.append(codeBlock(body.join("\n"), lang, streaming && !closed));
      continue;
    }
    const h = line.match(/^#{1,4}\s+(.*)/);
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (h) { flushPara(); flushList(); const n = el("h4"); inline(n, h[1]); box.append(n); }
    else if (li) {
      flushPara();
      if (!list) { list = el(/^\s*\d/.test(line) ? "ol" : "ul"); box.append(list); }
      const n = el("li"); inline(n, li[1]); list.append(n);
    } else if (!line.trim()) { flushPara(); flushList(); }
    else { flushList(); para.push(line.trim()); }
    i++;
  }
  flushPara();
}
const FENCE_TO = { python: "python", py: "python", javascript: "javascript", js: "javascript", html: "html", css: "css", java: "java", c: "c", cpp: "cpp", "c++": "cpp", cc: "cpp", h: "c", hpp: "cpp" };
function codeBlock(code, lang, partial) {
  const wrap = el("div", { class: "cblock" }, el("pre", { text: code }));
  if (partial) return wrap;
  const p = cur(), target = FENCE_TO[lang];
  const bar = el("div", { class: "bar" }, el("span", { text: lang || "code" }));
  let file = null;
  if (p.lang === "web") file = target === "html" ? "html" : target === "css" ? "css" : target === "javascript" ? "js" : null;
  const fits = p.lang === "web" ? !!file : (!target || target === p.lang || (p.lang === "cpp" && target === "c") || (p.lang === "c" && target === "cpp"));
  if (fits) {
    bar.append(el("button", { class: "btn small primary", type: "button", text: p.lang === "web" ? t("useIn", { f: { html: "index.html", css: "style.css", js: "script.js" }[file] }) : t("replaceCode"), onclick: () => putCode(code, file, true) }));
    bar.append(el("button", { class: "btn small", type: "button", text: t("insertCode"), onclick: () => putCode(code, file, false) }));
  }
  bar.append(el("button", { class: "btn small", type: "button", text: t("copy"), onclick: e => copyText(code, e.target) }));
  wrap.append(bar);
  return wrap;
}
function putCode(code, file, replace) {
  const p = cur();
  if (p.lang === "web" && file && file !== webFile) switchFile(file);
  if (replace) editor.value = code.endsWith("\n") ? code : code + "\n";
  else editor.insert(code);
  setView("code");
  toast(replace ? t("codeReplaced") : t("codeInserted"));
}
async function copyText(text, btn) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
    const ta = el("textarea"); ta.value = text; document.body.append(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch (e2) {}
    ta.remove();
  }
  if (btn) { const old = btn.textContent; btn.textContent = ok ? t("copied") : t("copyFailed"); setTimeout(() => (btn.textContent = old), 1500); }
}

/* ---------- web project file tabs ---------- */
function switchFile(f) {
  webFile = f;
  loadProject();
}

/* ---------- open / download files ---------- */
const EXT_LANG = { py: "python", js: "javascript", mjs: "javascript", html: "web", htm: "web", css: "web", java: "java", c: "c", h: "c", cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp" };
function openFile(file) {
  if (!file) return;
  if (file.size > 2000000) return toast(t("fileTooBig"));
  const r = new FileReader();
  r.onload = () => {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    const lang = EXT_LANG[ext] || cur().lang;
    const text = String(r.result);
    const p = makeProject(lang, lang === "web" ? 1 : 0, file.name);
    if (lang === "web") p.files[ext === "css" ? "css" : "html"] = text; else p.code = text;
    p.input = "";
    stopRun();
    S.projects.push(p); S.current = p.id; webFile = ext === "css" ? "css" : "html";
    save(true); loadProject(); setView("code");
  };
  r.readAsText(file);
}
let downloadsCap = null;
if (MODE === "claude" && window.claude && window.claude.use) window.claude.use("downloads").then(d => { downloadsCap = d; }).catch(() => {});
async function downloadCode() {
  const p = cur();
  const safe = (p.name || "code").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "code";
  let name, data;
  if (p.lang === "web") {
    const f = p.files;
    let html = f.html || "";
    const style = "<style>\n" + (f.css || "") + "\n</style>", script = "<script>\n" + (f.js || "") + "\n<\/script>";
    html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, style + "\n</head>") : style + "\n" + html;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => script + "\n</body>") : html + script;
    name = safe + ".html"; data = html;
  } else {
    name = (p.lang === "java" ? ((p.code.match(/public\s+class\s+(\w+)/) || [0, "Main"])[1]) : safe) + "." + LANGS[p.lang].ext;
    data = p.code;
  }
  if (MODE === "claude") {
    if (!downloadsCap) return toast(t("downloadUnavailable"));
    try { await downloadsCap.save({ filename: name, data }); } catch (e) { if (e && e.code && e.code !== "cancelled" && e.code !== "declined") toast(t("downloadUnavailable")); }
    return;
  }
  const url = URL.createObjectURL(new Blob([data], { type: "text/plain" }));
  const a = el("a", { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- settings ---------- */
function fillSelect(sel, items, value) {
  sel.textContent = "";
  for (const [v, label] of items) sel.append(el("option", { value: v, text: label }));
  if (value !== undefined) sel.value = value;
}
function openSettings(focusAi) {
  fillSelect($("uiLangSel"), Object.entries(LANG_NAMES), ui);
  $("themeSel").value = S.settings.theme;
  $("fontSel").value = String(S.settings.font || 14);
  if (MODE !== "claude") {
    const opts = [["", t("aiChoose")], ["local", t("aiLocal")]];
    for (const [k, P] of Object.entries(PROVIDERS)) if (k !== "local") opts.push([k, P.name + (P.free ? " · " + t("freeKey") : " · " + t("paidKey"))]);
    fillSelect($("providerSel"), opts, S.settings.provider || "");
    fillSelect($("localSel"), LOCAL_MODELS, S.settings.local);
    showProviderBox();
  }
  $("setDlg").showModal();
  if (focusAi && MODE !== "claude") { $("providerSel").focus(); $("aiSettings").scrollIntoView({ block: "start" }); }
}
function showProviderBox() {
  const p = $("providerSel").value;
  $("localBox").hidden = p !== "local";
  $("keyBox").hidden = !p || p === "local";
  if (p && p !== "local") {
    const P = PROVIDERS[p];
    const steps = $("keySteps");
    steps.textContent = "";
    const s1 = el("li"); s1.append(t("keyStep1") + " ", el("a", { href: P.site, target: "_blank", rel: "noopener", text: P.site.replace("https://", "") }));
    steps.append(s1, el("li", { text: t("keyStep2") }), el("li", { text: t("keyStep3") }));
    $("keyInput").value = KEYRING[p] || "";
    fillSelect($("modelSel"), P.models, S.settings.models[p] || P.models[0][0]);
    $("keyMsg").textContent = KEYRING[p] ? t("keySaved") : ""; $("keyMsg").className = "msgline ok";
  }
  if (p === "local") { setLocalMsg(localEngine ? t("localReady") : navigator.gpu ? t("localInfo") : t("noWebGPU"), localEngine ? "ok" : navigator.gpu ? "" : "bad"); }
}
function bindSettings() {
  $("uiLangSel").onchange = e => { setUi(e.target.value); };
  $("themeSel").onchange = e => { S.settings.theme = e.target.value; applyTheme(); save(); };
  $("fontSel").onchange = e => { S.settings.font = +e.target.value; applyTheme(); save(); };
  if (MODE === "claude") return;
  $("providerSel").onchange = e => { S.settings.provider = e.target.value; save(); showProviderBox(); renderAiWho(); };
  $("localSel").onchange = e => { S.settings.local = e.target.value; localEngine = null; save(); showProviderBox(); };
  $("localLoad").onclick = () => { S.settings.provider = "local"; save(); ensureLocal(true).catch(() => {}); };
  $("modelSel").onchange = e => { S.settings.models[$("providerSel").value] = e.target.value; save(); };
  $("keyRemove").onclick = () => { const p = $("providerSel").value; delete KEYRING[p]; store.set(KEYS, KEYRING); $("keyInput").value = ""; $("keyMsg").textContent = t("keyRemoved"); renderAiWho(); };
  $("keyTest").onclick = async () => {
    const p = $("providerSel").value, key = $("keyInput").value.trim();
    if (!key) return;
    KEYRING[p] = key; store.set(KEYS, KEYRING);
    S.settings.provider = p; save();
    const m = $("keyMsg"); m.className = "msgline"; m.textContent = t("testing");
    try {
      const ctl = new AbortController();
      const r = await callAi(p, "Reply with the single word OK.", [{ role: "user", content: "Say OK" }], () => {}, ctl.signal);
      m.className = "msgline ok"; m.textContent = r ? t("keyWorks") : t("keySaved");
    } catch (e) { m.className = "msgline bad"; m.textContent = aiErrorText(e); }
    renderAiWho();
  };
}
function setUi(code) {
  ui = I18N[code] ? code : "en";
  S.settings.ui = ui;
  applyI18n(); save();
  renderProjects(); renderThread();
  if ($("setDlg").open) openSettings();
}

/* ---------- account and sync ---------- */
const SB = CFG.supabase || null;
const Sync = (() => {
  let session = store.get("buddhi-session", null), timer = null, pushing = false, dirty = false;
  const removedIds = new Set();
  const can = () => MODE === "web" && SB && SB.url && SB.key;
  const hdr = (extra) => Object.assign({ apikey: SB.key, "Content-Type": "application/json" }, session ? { Authorization: "Bearer " + session.access_token } : {}, extra || {});
  async function auth(path, body) {
    const r = await fetch(SB.url + "/auth/v1/" + path, { method: "POST", headers: { apikey: SB.key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.msg || j.error_description || j.message || j.error || ("Error " + r.status)); e.status = r.status; throw e; }
    return j;
  }
  function keep(j) {
    session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, user: j.user ? { id: j.user.id, email: j.user.email } : session && session.user };
    store.set("buddhi-session", session);
  }
  async function fresh() {
    if (!session) return null;
    if (Date.now() < session.expires_at - 60000) return session;
    try { keep(await auth("token?grant_type=refresh_token", { refresh_token: session.refresh_token })); return session; }
    catch (e) { if (e.status === 400 || e.status === 401) { session = null; store.set("buddhi-session", null); renderWho(); } return null; }
  }
  async function getRow() {
    const r = await fetch(SB.url + "/rest/v1/buddhi_progress?select=data,updated_at&user_id=eq." + encodeURIComponent(session.user.id), { headers: hdr() });
    if (!r.ok) throw new Error("Could not read your saved data (" + r.status + ")");
    const rows = await r.json();
    return rows[0] ? rows[0].data || {} : {};
  }
  function shareable() {
    // never the API keys; chats stay on the device to keep the row small
    return { projects: S.projects, removed: [...removedIds], settings: { ui: S.settings.ui, theme: S.settings.theme, font: S.settings.font }, at: Date.now() };
  }
  function merge(remote) {
    if (!remote || !Array.isArray(remote.projects)) return false;
    const gone = new Set(remote.removed || []);
    const byId = new Map(S.projects.filter(p => !gone.has(p.id)).map(p => [p.id, p]));
    let changed = false;
    for (const rp of remote.projects) {
      if (!rp || !rp.id || !LANGS[rp.lang] || removedIds.has(rp.id)) continue;
      const lp = byId.get(rp.id);
      if (!lp || (rp.updated || 0) > (lp.updated || 0)) { byId.set(rp.id, rp); changed = true; }
    }
    if (byId.size !== S.projects.length) changed = true;
    S.projects = [...byId.values()];
    if (!S.projects.length) S.projects.push(makeProject("python"));
    if (!S.projects.find(p => p.id === S.current)) S.current = S.projects[0].id;
    if (remote.settings && !S.settings.ui && remote.settings.ui) S.settings.ui = remote.settings.ui;
    return changed;
  }
  async function pull() {
    if (!can() || !(await fresh())) return;
    try {
      const data = await getRow();
      if (merge(data.code)) { store.set(KEY, S); loadProject(); }
      push();
    } catch (e) { console.warn(e); }
  }
  async function push() {
    if (!can() || pushing) { dirty = true; return; }
    if (!(await fresh())) return;
    pushing = true; dirty = false;
    try {
      const data = await getRow();          // keep anything else saved in the account
      data.code = shareable();
      const r = await fetch(SB.url + "/rest/v1/buddhi_progress?on_conflict=user_id", {
        method: "POST", headers: hdr({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify({ user_id: session.user.id, data, updated_at: new Date().toISOString() }),
      });
      if (!r.ok) throw new Error("save " + r.status);
      $("whoLine").textContent = "☁ " + session.user.email + " · " + t("syncedNow");
    } catch (e) { console.warn(e); $("whoLine").textContent = "☁ " + session.user.email + " · " + t("syncFailed"); }
    finally { pushing = false; if (dirty) { dirty = false; setTimeout(push, 2000); } }
  }
  function changed() {
    if (MODE === "claude") return ClaudeSync.changed();
    if (!can() || !session) return;
    clearTimeout(timer); timer = setTimeout(push, 3000);
  }
  function removed(id) { removedIds.add(id); if (MODE === "claude") ClaudeSync.removed(id); }
  function renderWho() {
    if (MODE === "claude") return;
    $("whoLine").textContent = session ? "☁ " + session.user.email : (MODE === "web" ? t("notSignedIn") : "💻 " + t("savedOnPc"));
  }
  async function handleRedirect() {
    // links from emails come back with #access_token=…&type=signup|recovery
    if (!can() || !location.hash.includes("access_token=")) return;
    const h = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname + location.search);
    const tok = { access_token: h.get("access_token"), refresh_token: h.get("refresh_token"), expires_in: +h.get("expires_in") || 3600 };
    try {
      const r = await fetch(SB.url + "/auth/v1/user", { headers: { apikey: SB.key, Authorization: "Bearer " + tok.access_token } });
      const u = await r.json();
      if (!r.ok) throw new Error(u.msg || "link expired");
      tok.user = u; keep(tok); renderWho();
      if (h.get("type") === "recovery") {
        const pw = await ask(t("newPassTitle"), t("newPassText"), { input: "", okText: t("save") });
        if (pw && pw.length >= 6) {
          const r2 = await fetch(SB.url + "/auth/v1/user", { method: "PUT", headers: hdr(), body: JSON.stringify({ password: pw }) });
          toast(r2.ok ? t("passChanged") : t("errGeneric"));
        }
      } else toast(t("welcome"));
      pull();
    } catch (e) { toast(String(e.message || e)); }
  }
  return {
    get session() { return session; }, can, pull, push, changed, removed, renderWho, handleRedirect,
    async signIn(email, pass) { keep(await auth("token?grant_type=password", { email, password: pass })); renderWho(); await pull(); },
    async signUp(email, pass) { const j = await auth("signup?redirect_to=" + encodeURIComponent(CFG.siteUrl || location.href.split("#")[0]), { email, password: pass }); if (j.access_token) { keep(j); renderWho(); await pull(); return "in"; } return "check"; },
    async forgot(email) { await auth("recover?redirect_to=" + encodeURIComponent(CFG.siteUrl || location.href.split("#")[0]), { email }); },
    async signOut() {
      try { if (session) await fetch(SB.url + "/auth/v1/logout?scope=local", { method: "POST", headers: hdr() }); } catch (e) {}
      session = null; store.set("buddhi-session", null); renderWho();
    },
    async deleteAccount() {
      if (!(await fresh())) throw new Error(t("errSession"));
      const r = await fetch(SB.url + "/rest/v1/rpc/delete_my_account", { method: "POST", headers: hdr(), body: "{}" });
      if (!r.ok) throw await httpError(r);
      session = null; store.set("buddhi-session", null); renderWho();
    },
  };
})();

/* Claude version: keep projects in the artifact's private per-person storage */
const ClaudeSync = (() => {
  let db = null, me = null, timer = null, writing = new Set(), pendingIds = new Set();
  const col = () => db.collection("data/users/" + me);
  async function start() {
    if (MODE !== "claude" || !window.claude || !window.claude.use) return;
    try {
      const [d, u] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
      if (!d || !u) return;
      me = await u.id();
      if (!me) return;
      db = d;
      const snap = await col().get();
      let changed = false;
      const byId = new Map(S.projects.map(p => [p.id, p]));
      for (const doc of snap.docs) {
        const v = doc.data();
        if (!v || !v.project || !LANGS[v.project.lang]) continue;
        const rp = v.project, lp = byId.get(rp.id);
        if (!lp || (rp.updated || 0) > (lp.updated || 0)) { byId.set(rp.id, Object.assign({}, rp, { files: rp.files ? Object.assign({}, rp.files) : undefined })); changed = true; }
      }
      if (changed) {
        // drop the untouched starter project if real ones came back
        S.projects = [...byId.values()].filter(p => !(p.name === "My first program" && byId.size > 1 && p.code === TEMPLATES.python[1][1]));
        if (!S.projects.find(p => p.id === S.current)) S.current = S.projects[0].id;
        store.set(KEY, S); loadProject();
      }
      $("whoLine").textContent = "☁ " + t("savedClaude");
      S.projects.forEach(p => pendingIds.add(p.id));
      flush();
    } catch (e) { console.warn("storage", e); }
  }
  async function writeOne(p) {
    if (writing.has(p.id)) { pendingIds.add(p.id); return; }
    writing.add(p.id);
    try {
      const clean = JSON.parse(JSON.stringify(p));
      await col().doc("p_" + p.id.replace(/[^\w-]/g, "")).set({ project: clean });
    } catch (e) { console.warn("save", e && e.code); }
    finally { writing.delete(p.id); }
  }
  function flush() {
    if (!db) return;
    const ids = [...pendingIds]; pendingIds.clear();
    for (const id of ids) { const p = S.projects.find(x => x.id === id); if (p) writeOne(p); }
  }
  return {
    start,
    changed() { if (!db) return; pendingIds.add(S.current); clearTimeout(timer); timer = setTimeout(flush, 2500); },
    removed(id) { if (db) col().doc("p_" + id.replace(/[^\w-]/g, "")).delete().catch(() => {}); },
  };
})();

function openAccount() {
  const s = Sync.session;
  $("accOut").hidden = MODE !== "web" || !!s;
  $("accIn2").hidden = MODE !== "web" || !s;
  $("accDesktop").hidden = MODE === "web";
  $("siteLink").href = CFG.siteUrl || "https://joshuagps.github.io/B.U.D.D.H.I/";
  if (s) $("accWho").textContent = s.user.email;
  $("accMsg").textContent = ""; $("accMsg2").textContent = "";
  $("accDlg").showModal();
}
function bindAccount() {
  const msg = (text, cls) => { $("accMsg").textContent = text; $("accMsg").className = "msgline " + (cls || ""); };
  const creds = () => ({ email: $("accEmail").value.trim(), pass: $("accPass").value });
  $("accIn").onclick = async () => {
    const { email, pass } = creds();
    if (!email || !pass) return msg(t("needEmailPass"), "bad");
    msg(t("pleaseWait"));
    try { await Sync.signIn(email, pass); openAccount(); toast(t("welcome")); }
    catch (e) { msg(/confirm/i.test(e.message) ? t("confirmEmail") : /invalid/i.test(e.message) ? t("wrongPass") : e.message, "bad"); }
  };
  $("accUp").onclick = async () => {
    const { email, pass } = creds();
    if (!email || pass.length < 6) return msg(t("passShort"), "bad");
    msg(t("pleaseWait"));
    try { const r = await Sync.signUp(email, pass); if (r === "in") openAccount(); else msg(t("checkEmail"), "ok"); }
    catch (e) { msg(e.message, "bad"); }
  };
  $("accForgot").onclick = async () => {
    const { email } = creds();
    if (!email) return msg(t("needEmail"), "bad");
    try { await Sync.forgot(email); msg(t("resetSent"), "ok"); } catch (e) { msg(e.message, "bad"); }
  };
  $("accOutBtn").onclick = async () => { await Sync.signOut(); openAccount(); };
  $("accDelete").onclick = async () => {
    $("accDlg").close();
    if (!(await ask(t("deleteAccTitle"), t("deleteAccText"), { danger: true, okText: t("deleteAccount") }))) return openAccount();
    try { await Sync.deleteAccount(); toast(t("accDeleted")); } catch (e) { toast(e.message); }
  };
}

/* ---------- layout: side bar, AI panel, splitter, phone tabs ---------- */
function setView(v) {
  $("app").dataset.view = v;
  document.querySelectorAll("#mtabs button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  if (v === "code" && editor) setTimeout(() => editor.view.requestMeasure(), 0);
}
function bindLayout() {
  const app = $("app");
  const lay = store.get("buddhi-layout", {});
  app.classList.toggle("no-side", !!lay.noSide);
  app.classList.toggle("no-ai", !!lay.noAi);
  if (lay.outH) document.querySelector(".work").style.setProperty("--out-h", lay.outH);
  const saveLay = () => store.set("buddhi-layout", { noSide: app.classList.contains("no-side"), noAi: app.classList.contains("no-ai"), outH: document.querySelector(".work").style.getPropertyValue("--out-h") });
  $("toggleSide").onclick = () => { app.classList.toggle("no-side"); saveLay(); };
  $("toggleAi").onclick = () => { app.classList.toggle("no-ai"); saveLay(); };
  document.querySelectorAll("#mtabs button").forEach(b => (b.onclick = () => setView(b.dataset.v)));
  const sp = $("splitter"), work = document.querySelector(".work");
  sp.addEventListener("pointerdown", e => {
    sp.setPointerCapture(e.pointerId);
    const rect = work.getBoundingClientRect();
    const move = ev => {
      const h = Math.min(Math.max(rect.bottom - ev.clientY, 80), rect.height - 120);
      work.style.setProperty("--out-h", h + "px");
    };
    const up = () => { sp.removeEventListener("pointermove", move); sp.removeEventListener("pointerup", up); saveLay(); };
    sp.addEventListener("pointermove", move); sp.addEventListener("pointerup", up);
  });
}

/* ---------- start ---------- */
function start() {
  document.querySelectorAll("[data-web-only]").forEach(n => { if (MODE === "claude") n.remove(); });
  document.querySelectorAll("[data-claude-only]").forEach(n => { n.hidden = MODE !== "claude"; });
  if (MODE === "claude") $("aiNewChat").title = "";
  if (MODE === "web" && CFG.downloadUrl && $("getAppBtn")) { $("getAppBtn").href = CFG.downloadUrl; $("getAppBtn").hidden = false; }

  ui = S.settings.ui && I18N[S.settings.ui] ? S.settings.ui : "en";
  editor = BuddhiEditor.createEditor($("editor"), { lang: "python", dark: isDark(), onChange: onEdit });
  applyTheme();
  applyI18n();
  bindLayout();
  bindSettings();
  if (MODE !== "claude") bindAccount();
  loadProject();
  Sync.renderWho();

  $("projectName").addEventListener("input", e => { const p = cur(); p.name = e.target.value.slice(0, 80) || "Untitled"; p.updated = Date.now(); save(); renderProjects(); });
  $("langSel").addEventListener("change", async e => {
    const p = cur(), lang = e.target.value;
    const hasCode = p.lang === "web" ? Object.values(p.files).some(x => x.trim()) : (p.code || "").trim();
    if (hasCode && !(await ask(t("switchLangTitle"), t("switchLangText", { l: LANGS[lang].name }), { okText: t("newProject") }))) { e.target.value = p.lang; return; }
    stopRun();
    const np = makeProject(lang, 0);
    S.projects.push(np); S.current = np.id; webFile = "html";
    save(true); loadProject(); warm(lang);
  });
  $("ftabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) switchFile(b.dataset.file); });
  $("stdin").addEventListener("input", e => { const p = cur(); p.input = e.target.value; p.updated = Date.now(); save(); });
  $("runBtn").onclick = run;
  $("stopBtn").onclick = stopRun;
  $("clearBtn").onclick = () => { con.textContent = ""; runOutput = ""; setStatus("", ""); $("tabOut").textContent = t("output"); editor.markErrors([]); };
  $("tabOut").onclick = () => { showTab("out"); $("tabOut").textContent = t("output"); };
  $("tabPreview").onclick = () => showTab("preview");
  $("newBtn").onclick = openNew;
  $("settingsBtn").onclick = () => openSettings();
  if ($("accountBtn")) $("accountBtn").onclick = openAccount;
  $("openFileBtn").onclick = () => $("fileInput").click();
  $("fileInput").onchange = e => { openFile(e.target.files[0]); e.target.value = ""; };
  $("downloadBtn").onclick = downloadCode;
  document.querySelectorAll("#actions [data-act]").forEach(b => (b.onclick = () => aiAction(b.dataset.act)));
  const box = $("askBox");
  const sendBox = () => { const v = box.value.trim(); if (!v) return; box.value = ""; box.style.height = ""; sendAi(v); };
  $("sendBtn").onclick = sendBox;
  box.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendBox(); } });
  box.addEventListener("input", () => { box.style.height = "auto"; box.style.height = Math.min(box.scrollHeight, 140) + "px"; });
  $("aiStop").onclick = () => busy && busy.abort();
  $("aiNewChat").onclick = () => { if (busy) busy.abort(); S.chats[cur().id] = []; save(); renderThread(); };
  document.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); running ? null : run(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(true); toast(t("saved")); }
    if (e.key === "Escape" && running) stopRun();
  });
  window.addEventListener("beforeunload", () => { clearTimeout(saveTimer); store.set(KEY, S); });

  // first open: pick the app's language
  if (!S.settings.ui) {
    const g = $("langGrid");
    for (const [code, name] of Object.entries(LANG_NAMES)) g.append(el("button", { class: "card", value: code, text: name }));
    $("langDlg").onclose = () => setUi($("langDlg").returnValue || "en");
    $("langDlg").showModal();
  }
  Sync.handleRedirect().then(() => Sync.pull());
  ClaudeSync.start();
  setTimeout(() => warm(cur().lang), 1500);

  if (MODE === "web" && "serviceWorker" in navigator && CFG.pwa && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
start();
})();
