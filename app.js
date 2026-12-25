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
const PY_PACKAGES = !!CFG.pyPackages;
// Python packages (numpy, pandas, matplotlib…): bundled with the app ("local"), or downloaded once from the Pyodide CDN ("cdn")
const PKG_BASE = CFG.pyPackages === "cdn" ? "https://cdn.jsdelivr.net/pyodide/v" + (CFG.pyodideVersion || "314.0.8") + "/full/" : CFG.pyPackages === "local" ? new URL("rt/py/pkgs/", location.href).href : null;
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
  python: { name: "Python", tag: "PY", ext: "py", fence: "python", main: "main.py" },
  javascript: { name: "JavaScript", tag: "JS", ext: "js", fence: "javascript", main: "main.js" },
  web: { name: "HTML/CSS/JS", tag: "WEB", ext: "html", fence: "html", main: "index.html" },
  java: { name: "Java", tag: "JAVA", ext: "java", fence: "java", main: "Main.java" },
  c: { name: "C", tag: "C", ext: "c", fence: "c", main: "main.c" },
  cpp: { name: "C++", tag: "C++", ext: "cpp", fence: "cpp", main: "main.cpp" },
};
// editor colouring by file type
const EXT_MODE = { py: "python", js: "javascript", mjs: "javascript", json: "javascript", html: "html", htm: "html", css: "css", java: "java", c: "c", h: "c", cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp" };
const extOf = name => (String(name).split(".").pop() || "").toLowerCase();
const modeOf = name => EXT_MODE[extOf(name)] || "text";

const TEMPLATES = {
  python: [
    ["tplHello", { "main.py": "print(\"Hello, world!\")\n" }],
    ["tplInput", { "main.py": "name = input(\"What is your name? \")\nage = int(input(\"How old are you? \"))\nprint(f\"Hi {name}! In 10 years you will be {age + 10}.\")\n" }],
    ["tplGame", { "main.py": "import random\n\nsecret = random.randint(1, 20)\nprint(\"I'm thinking of a number from 1 to 20.\")\nfor turn in range(1, 6):\n    guess = int(input(\"Your guess: \"))\n    if guess == secret:\n        print(\"You got it in\", turn, \"tries!\")\n        break\n    print(\"Too low\" if guess < secret else \"Too high\")\nelse:\n    print(\"Out of tries. It was\", secret)\n" }],
    ["tplTurtle", { "main.py": "import turtle\n\nt = turtle.Turtle()\nt.speed(8)\nturtle.bgcolor(\"black\")\ncolors = [\"red\", \"orange\", \"yellow\", \"green\", \"cyan\", \"violet\"]\nfor i in range(72):\n    t.pencolor(colors[i % 6])\n    t.circle(100)\n    t.left(5)\nturtle.done()\n" }],
    ["tplTurtleGame", { "main.py": "import turtle\n\n# Click on the Graphics tab, then use the arrow keys to move.\nscreen = turtle.Screen()\nscreen.bgcolor(\"lightgreen\")\nt = turtle.Turtle()\nt.shape(\"turtle\")\nt.color(\"darkgreen\")\nt.speed(0)\n\ndef up(): t.setheading(90); t.forward(20)\ndef down(): t.setheading(270); t.forward(20)\ndef left(): t.setheading(180); t.forward(20)\ndef right(): t.setheading(0); t.forward(20)\n\nscreen.onkey(up, \"Up\")\nscreen.onkey(down, \"Down\")\nscreen.onkey(left, \"Left\")\nscreen.onkey(right, \"Right\")\nscreen.listen()\nturtle.done()\n" }],
    ["tplChart", { "main.py": "import matplotlib.pyplot as plt\nimport numpy as np\n\nx = np.linspace(0, 2 * np.pi, 100)\nplt.plot(x, np.sin(x), label=\"sin\")\nplt.plot(x, np.cos(x), label=\"cos\")\nplt.title(\"Sine and cosine\")\nplt.legend()\nplt.show()\n" }],
    ["tplFiles", { "main.py": "from helper import greet\n\nprint(greet(\"Asha\"))\n\n# read a file from the project\nwith open(\"marks.txt\") as f:\n    marks = [int(line) for line in f if line.strip()]\nprint(\"Average mark:\", sum(marks) / len(marks))\n\n# write a new file: it appears as a tab after the run\nwith open(\"result.txt\", \"w\") as f:\n    f.write(f\"Average: {sum(marks) / len(marks)}\\n\")\n", "helper.py": "def greet(name):\n    return f\"Hello, {name}!\"\n", "marks.txt": "78\n92\n65\n88\n71\n" }],
  ],
  javascript: [
    ["tplHello", { "main.js": "console.log(\"Hello, world!\");\n" }],
    ["tplInput", { "main.js": "const name = prompt(\"What is your name?\");\nconst age = Number(prompt(\"How old are you?\"));\nconsole.log(`Hi ${name}! In 10 years you will be ${age + 10}.`);\n" }],
    ["tplArray", { "main.js": "const marks = [78, 92, 65, 88, 71];\nconst total = marks.reduce((a, b) => a + b, 0);\nconsole.log(\"Average:\", total / marks.length);\nconsole.log(\"Highest:\", Math.max(...marks));\nconsole.log(\"Sorted:\", [...marks].sort((a, b) => a - b));\n" }],
    ["tplDraw", { "main.js": "// Pictures appear in the Graphics tab\nDraw.canvas(400, 300);\nDraw.background(\"skyblue\");\nDraw.color(\"green\");\nDraw.fillRect(0, 220, 400, 80);\nDraw.color(\"gold\");\nDraw.fillCircle(320, 70, 40);\nDraw.color(\"brown\");\nDraw.fillRect(80, 150, 100, 80);\nDraw.color(\"red\");\nDraw.text(60, 40, \"My house\");\n" }],
    ["tplFiles", { "main.js": "const { average } = require(\"./stats\");\nconst fs = require(\"fs\");\n\nconst marks = fs.readFileSync(\"marks.txt\", \"utf8\").trim().split(\"\\n\").map(Number);\nconsole.log(\"Average:\", average(marks));\nfs.writeFileSync(\"result.txt\", \"Average: \" + average(marks) + \"\\n\");\n", "stats.js": "function average(list) {\n  return list.reduce((a, b) => a + b, 0) / list.length;\n}\nmodule.exports = { average };\n", "marks.txt": "78\n92\n65\n88\n71\n" }],
  ],
  web: [
    ["tplPage", { "index.html": "<!DOCTYPE html>\n<html>\n<head>\n  <title>My page</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <h1>Hello!</h1>\n  <p>Click the button.</p>\n  <button id=\"btn\">Click me</button>\n  <p id=\"count\">Clicks: 0</p>\n  <script src=\"script.js\"></script>\n</body>\n</html>\n", "style.css": "body {\n  font-family: system-ui, sans-serif;\n  max-width: 600px;\n  margin: 40px auto;\n  padding: 0 16px;\n}\nh1 { color: #c96442; }\nbutton {\n  padding: 10px 18px;\n  border: 0;\n  border-radius: 8px;\n  background: #c96442;\n  color: white;\n  font-size: 16px;\n}\n", "script.js": "let clicks = 0;\ndocument.getElementById(\"btn\").addEventListener(\"click\", () => {\n  clicks++;\n  document.getElementById(\"count\").textContent = \"Clicks: \" + clicks;\n  console.log(\"Clicked\", clicks, \"times\");\n});\n" }],
    ["tplCanvas", { "index.html": "<!DOCTYPE html>\n<html>\n<head>\n  <title>Bouncing ball</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n  <canvas id=\"c\" width=\"400\" height=\"300\"></canvas>\n  <script src=\"game.js\"></script>\n</body>\n</html>\n", "style.css": "body { margin: 0; display: grid; place-items: center; min-height: 100vh; background: #222; }\ncanvas { background: #111; border-radius: 8px; }\n", "game.js": "const c = document.getElementById(\"c\");\nconst ctx = c.getContext(\"2d\");\nlet x = 50, y = 50, dx = 3, dy = 2;\n\nfunction frame() {\n  ctx.clearRect(0, 0, c.width, c.height);\n  ctx.fillStyle = \"orange\";\n  ctx.beginPath();\n  ctx.arc(x, y, 15, 0, Math.PI * 2);\n  ctx.fill();\n  x += dx; y += dy;\n  if (x < 15 || x > c.width - 15) dx = -dx;\n  if (y < 15 || y > c.height - 15) dy = -dy;\n  requestAnimationFrame(frame);\n}\nframe();\n" }],
    ["tplBlank", { "index.html": "<!DOCTYPE html>\n<html>\n<head>\n  <title>My page</title>\n  <link rel=\"stylesheet\" href=\"style.css\">\n</head>\n<body>\n\n  <script src=\"script.js\"></script>\n</body>\n</html>\n", "style.css": "", "script.js": "" }],
  ],
  java: [
    ["tplHello", { "Main.java": "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello, world!\");\n    }\n}\n" }],
    ["tplInput", { "Main.java": "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        System.out.print(\"What is your name? \");\n        String name = in.nextLine();\n        System.out.print(\"How old are you? \");\n        int age = in.nextInt();\n        System.out.println(\"Hi \" + name + \"! In 10 years you will be \" + (age + 10) + \".\");\n    }\n}\n" }],
    ["tplClasses", { "Main.java": "public class Main {\n    public static void main(String[] args) {\n        Dog rex = new Dog(\"Rex\", 3);\n        Dog bella = new Dog(\"Bella\", 5);\n        rex.bark();\n        bella.bark();\n        System.out.println(rex.getName() + \" is \" + rex.getAge() + \" years old.\");\n    }\n}\n", "Dog.java": "public class Dog {\n    private final String name;\n    private final int age;\n\n    public Dog(String name, int age) {\n        this.name = name;\n        this.age = age;\n    }\n\n    public String getName() { return name; }\n    public int getAge() { return age; }\n\n    public void bark() {\n        System.out.println(name + \" says: Woof!\");\n    }\n}\n" }],
    ["tplDraw", { "Main.java": "public class Main {\n    public static void main(String[] args) {\n        // Pictures appear in the Graphics tab\n        Draw.canvas(400, 300);\n        Draw.background(\"midnightblue\");\n        for (int i = 0; i < 12; i++) {\n            Draw.color(i % 2 == 0 ? \"gold\" : \"white\");\n            Draw.fillCircle(30 + i * 30, 150 + Math.sin(i) * 60, 10);\n            Draw.pause(150);\n        }\n        Draw.color(\"white\");\n        Draw.text(20, 280, \"Stars made with Java\");\n    }\n}\n" }],
  ],
  c: [
    ["tplHello", { "main.c": "#include <stdio.h>\n\nint main(void) {\n    printf(\"Hello, world!\\n\");\n    return 0;\n}\n" }],
    ["tplInput", { "main.c": "#include <stdio.h>\n\nint main(void) {\n    int a, b;\n    printf(\"Enter two numbers: \");\n    scanf(\"%d %d\", &a, &b);\n    printf(\"%d + %d = %d\\n\", a, b, a + b);\n    return 0;\n}\n" }],
    ["tplHeader", { "main.c": "#include <stdio.h>\n#include \"mathutil.h\"\n\nint main(void) {\n    for (int i = 1; i <= 5; i++)\n        printf(\"%d squared is %d, %d! is %ld\\n\", i, square(i), i, factorial(i));\n    return 0;\n}\n", "mathutil.h": "#ifndef MATHUTIL_H\n#define MATHUTIL_H\n\nint square(int n);\nlong factorial(int n);\n\n#endif\n", "mathutil.c": "#include \"mathutil.h\"\n\nint square(int n) {\n    return n * n;\n}\n\nlong factorial(int n) {\n    return n <= 1 ? 1 : n * factorial(n - 1);\n}\n" }],
    ["tplDraw", { "main.c": "#include \"draw.h\"\n\n/* Pictures appear in the Graphics tab */\nint main(void) {\n    draw_canvas(400, 300);\n    draw_background(\"white\");\n    for (int i = 0; i < 10; i++) {\n        draw_color_rgb(25 * i, 100, 255 - 25 * i);\n        draw_fill_rect(20 + i * 36, 250 - i * 20, 30, i * 20 + 20);\n        draw_pause(100);\n    }\n    draw_color(\"black\");\n    draw_text(20, 30, \"A bar chart made in C\");\n    return 0;\n}\n" }],
  ],
  cpp: [
    ["tplHello", { "main.cpp": "#include <iostream>\n\nint main() {\n    std::cout << \"Hello, world!\" << std::endl;\n    return 0;\n}\n" }],
    ["tplInput", { "main.cpp": "#include <iostream>\n#include <string>\nusing namespace std;\n\nint main() {\n    string name;\n    int age;\n    cout << \"What is your name? \";\n    getline(cin, name);\n    cout << \"How old are you? \";\n    cin >> age;\n    cout << \"Hi \" << name << \"! In 10 years you will be \" << age + 10 << \".\" << endl;\n    return 0;\n}\n" }],
    ["tplVector", { "main.cpp": "#include <iostream>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint main() {\n    vector<int> marks = {78, 92, 65, 88, 71};\n    sort(marks.begin(), marks.end());\n    int total = 0;\n    for (int m : marks) total += m;\n    cout << \"Sorted:\";\n    for (int m : marks) cout << \" \" << m;\n    cout << \"\\nAverage: \" << total / (double)marks.size() << endl;\n    return 0;\n}\n" }],
    ["tplClasses", { "main.cpp": "#include <iostream>\n#include <fstream>\n#include \"Shape.h\"\nusing namespace std;\n\nint main() {\n    Rectangle r(4, 5);\n    Circle c(3);\n    cout << \"Rectangle area: \" << r.area() << endl;\n    cout << \"Circle area: \" << c.area() << endl;\n\n    ofstream out(\"areas.txt\");   // a new file: it appears as a tab after the run\n    out << r.area() << \"\\n\" << c.area() << \"\\n\";\n    return 0;\n}\n", "Shape.h": "#pragma once\n\nclass Shape {\npublic:\n    virtual double area() const = 0;\n    virtual ~Shape() {}\n};\n\nclass Rectangle : public Shape {\n    double w, h;\npublic:\n    Rectangle(double w, double h);\n    double area() const override;\n};\n\nclass Circle : public Shape {\n    double r;\npublic:\n    Circle(double r);\n    double area() const override;\n};\n", "Shape.cpp": "#include \"Shape.h\"\n\nRectangle::Rectangle(double w, double h) : w(w), h(h) {}\ndouble Rectangle::area() const { return w * h; }\n\nCircle::Circle(double r) : r(r) {}\ndouble Circle::area() const { return 3.14159265 * r * r; }\n" }],
    ["tplDraw", { "main.cpp": "#include \"draw.h\"\n#include <cmath>\n\n// Pictures appear in the Graphics tab\nint main() {\n    draw_canvas(400, 400);\n    draw_background(\"black\");\n    draw_thickness(2);\n    for (int i = 0; i < 36; i++) {\n        double a = i * 10 * M_PI / 180;\n        draw_color_rgb(128 + 127 * std::sin(a), 128 + 127 * std::cos(a), 200);\n        draw_line(200, 200, 200 + 180 * std::cos(a), 200 + 180 * std::sin(a));\n        draw_pause(40);\n    }\n    return 0;\n}\n" }],
  ],
};

let S = store.get(KEY, null);
function freshState() {
  return { v: 2, projects: [], current: null, settings: { ui: "", theme: "system", font: 14, provider: MODE === "claude" ? "claude" : "", local: "Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC", models: {} }, chats: {} };
}
if (!S || !Array.isArray(S.projects)) S = freshState();
S.settings = Object.assign(freshState().settings, S.settings || {});
S.chats = S.chats || {};
let KEYRING = store.get(KEYS, {});   // API keys: this device only, never synced

// projects from the first coding version had one "code" text (or html/css/js): turn them into files
function upgrade(p) {
  if (!p || !LANGS[p.lang]) return null;
  if (p.lang === "web" && p.files && ("html" in p.files || "css" in p.files || "js" in p.files)) {
    p.files = { "index.html": p.files.html || "", "style.css": p.files.css || "", "script.js": p.files.js || "" };
  } else if (!p.files || typeof p.files !== "object") {
    p.files = { [LANGS[p.lang].main]: p.code || "" };
  }
  delete p.code; delete p.input;
  if (!p.main || !(p.main in p.files)) p.main = Object.keys(p.files).find(f => f === LANGS[p.lang].main) || Object.keys(p.files)[0];
  if (!p.open || !(p.open in p.files)) p.open = p.main;
  return p;
}
S.projects = S.projects.map(upgrade).filter(Boolean);
function makeProject(lang, tplIndex = 0, name) {
  const tpl = TEMPLATES[lang][tplIndex] || TEMPLATES[lang][0];
  const files = Object.assign({}, tpl[1]);
  const main = LANGS[lang].main in files ? LANGS[lang].main : Object.keys(files)[0];
  return { id: uid(), name: name || t(tpl[0]) + " · " + LANGS[lang].name, lang, updated: Date.now(), files, main, open: main };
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

/* ---------- editor and file tabs ---------- */
let editor = null, loading = false;
function loadProject() {
  const p = cur();
  loading = true;
  $("projectName").value = p.name;
  $("langSel").value = p.lang;
  renderTabs();
  editor.setLang(modeOf(p.open));
  editor.value = p.files[p.open] || "";
  editor.markErrors([]);
  $("tabPreview").hidden = p.lang !== "web";
  showTab(p.lang === "web" && outTab === "preview" ? "preview" : outTab === "graphics" ? "graphics" : "out");
  loading = false;
  renderProjects();
  renderThread();
}
function renderTabs() {
  const p = cur(), nav = $("ftabs");
  nav.textContent = "";
  for (const name of Object.keys(p.files)) {
    const b = el("button", { class: "ftab" + (name === p.open ? " on" : ""), title: name === p.main ? t("mainFile") : t("renameHint"), "data-file": name },
      name === p.main ? el("span", { class: "mainmark", text: "▶" }) : null, el("span", { text: name }));
    if (name !== p.main) b.append(el("span", { class: "x", title: t("deleteFile"), "aria-label": t("deleteFile"), text: "×", "data-del": name }));
    nav.append(b);
  }
  nav.append(el("button", { class: "ftab add", title: t("addFile"), "aria-label": t("addFile"), text: "+", "data-add": "1" }));
}
function switchFile(name) {
  const p = cur();
  if (!(name in p.files)) return;
  p.open = name;
  loading = true;
  editor.setLang(modeOf(name));
  editor.value = p.files[name];
  editor.markErrors([]);
  loading = false;
  renderTabs();
  save();
}
const FILE_NAME_OK = /^[\w][\w.\- ]{0,60}$/;
async function addFile() {
  const p = cur();
  const choice = await ask(t("addFile"), t("addFileText"), { input: suggestName(p), okText: t("create") });
  if (choice === null) return;
  const name = choice.trim();
  if (!FILE_NAME_OK.test(name) || name.includes("..")) return toast(t("badFileName"));
  if (name in p.files) return toast(t("fileExists"));
  p.files[name] = starterFor(name);
  p.updated = Date.now();
  switchFile(name);
}
function suggestName(p) {
  const ext = { python: "py", javascript: "js", web: "js", java: "java", c: "c", cpp: "cpp" }[p.lang];
  if (p.lang === "java") return "Helper.java";
  for (let i = 1; ; i++) { const n = (i === 1 ? "helper" : "helper" + i) + "." + ext; if (!(n in p.files)) return n; }
}
function starterFor(name) {
  const ext = extOf(name), base = name.replace(/\.[^.]+$/, "");
  if (ext === "java") return "public class " + base + " {\n\n}\n";
  if (ext === "h" || ext === "hpp") { const g = base.toUpperCase().replace(/\W/g, "_") + "_H"; return "#ifndef " + g + "\n#define " + g + "\n\n#endif\n"; }
  return "";
}
async function renameFile(name) {
  const p = cur();
  const choice = await ask(t("renameFile"), "", { input: name, okText: t("save") });
  if (choice === null) return;
  const nn = choice.trim();
  if (!nn || nn === name) return;
  if (!FILE_NAME_OK.test(nn) || nn.includes("..")) return toast(t("badFileName"));
  if (nn in p.files) return toast(t("fileExists"));
  const files = {};
  for (const [k, v] of Object.entries(p.files)) files[k === name ? nn : k] = v;
  p.files = files;
  if (p.main === name) p.main = nn;
  if (p.open === name) p.open = nn;
  p.updated = Date.now();
  switchFile(p.open);
}
async function deleteFile(name) {
  const p = cur();
  if (name === p.main) return;
  if (!(await ask(t("deleteFileTitle"), t("deleteText", { name }), { danger: true, okText: t("delete") }))) return;
  delete p.files[name];
  if (p.open === name) p.open = p.main;
  p.updated = Date.now();
  switchFile(p.open);
}
function onEdit(text) {
  if (loading) return;
  const p = cur();
  p.files[p.open] = text;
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
    li.addEventListener("click", () => { if (S.current !== p.id) { stopRun(true); S.current = p.id; save(true); clearOutput(); loadProject(); } setView("code"); });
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
function openAddMenu(btn) {
  const menu = $("addMenu");
  menu.hidden = !menu.hidden;
  if (menu.hidden) return;
  const r = btn.getBoundingClientRect(), host = $("addMenu").parentElement.getBoundingClientRect();
  menu.style.left = Math.max(4, Math.min(r.left - host.left, host.width - 190)) + "px";
  menu.style.top = (r.bottom - host.top + 2) + "px";
  const close = e => { if (!menu.contains(e.target) && e.target !== btn) { menu.hidden = true; document.removeEventListener("pointerdown", close, true); } };
  document.addEventListener("pointerdown", close, true);
  menu.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    menu.hidden = true; document.removeEventListener("pointerdown", close, true);
    if (b.dataset.m === "new") addFile();
    else if (b.dataset.m === "upload") $("uploadInput").click();
    else if (b.dataset.m === "rename") renameFile(cur().open);
  };
}
function openNew() {
  const grid = $("tplGrid");
  grid.textContent = "";
  for (const [lang, list] of Object.entries(TEMPLATES)) {
    list.forEach(([key], i) => {
      if (key === "tplChart" && !PY_PACKAGES) return;
      grid.append(el("button", { class: "card", type: "button", onclick: () => {
        stopRun(true);
        const p = makeProject(lang, i);
        S.projects.push(p); S.current = p.id;
        $("newDlg").close(); save(true); clearOutput(); loadProject(); setView("code"); editor.focus(); warm(lang);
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
    if (input !== undefined) { inp.focus(); inp.select(); }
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

/* ---------- terminal (output and typing) ---------- */
const con = $("console");
let lastRun = null;          // { ok, output, message, errs }
let runOutput = "";
function clearOutput() {
  con.textContent = ""; runOutput = ""; setStatus("", "");
  $("tabOut").textContent = t("output");
  if (gfx) gfx.reset();
  $("tabGfx").hidden = true;
}
// make "line 12", "main.cpp:12:", 'File "main.py", line 12' clickable
const LINK_RE = /(File "([\w./ -]+)", line (\d+))|(([\w./-]+\.(?:py|js|java|c|cpp|cc|h|hpp)):(\d+))|(\(([\w./-]+\.js) line (\d+)\))|(line (\d+))/g;
function goTo(file, line) {
  const p = cur();
  if (file && file in p.files && file !== p.open) switchFile(file);
  editor.goToLine(line);
}
function write(text, cls) {
  if (!text) return;
  runOutput += text;
  if (runOutput.length > 200000) runOutput = runOutput.slice(-150000);
  const span = el("span", { class: cls || "" });
  let i = 0, m;
  LINK_RE.lastIndex = 0;
  while ((m = LINK_RE.exec(text))) {
    span.append(text.slice(i, m.index));
    const file = m[2] || m[5] || m[8] || null, line = +(m[3] || m[6] || m[9] || m[11]);
    span.append(el("span", { class: "ln", text: m[0], title: t("goToLine"), onclick: () => goTo(file, line) }));
    i = m.index + m[0].length;
  }
  span.append(text.slice(i));
  const inp = con.querySelector(".term-line");
  if (inp) con.insertBefore(span, inp); else con.append(span);
  while (con.childNodes.length > 5000) con.firstChild.remove();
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

let outTab = "out";
function showTab(which) {
  outTab = which;
  $("tabOut").classList.toggle("on", which === "out");
  $("tabPreview").classList.toggle("on", which === "preview");
  $("tabGfx").classList.toggle("on", which === "graphics");
  con.hidden = which !== "out";
  $("preview").hidden = which !== "preview";
  $("gfx").hidden = which !== "graphics";
  if (which === "out") { const l = con.querySelector(".term-input"); if (l) l.focus({ preventScroll: true }); }
}

/* Ask for a line of input inside the terminal, like a real one. */
function askLine() {
  removeLine();
  const input = el("input", { class: "term-input", type: "text", spellcheck: "false", autocomplete: "off", "aria-label": t("typeAnswer") });
  const line = el("span", { class: "term-line" }, input, el("span", { class: "term-hint", text: t("typeAnswerHint") }));
  con.append(line);
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); const v = input.value; removeLine(); answer(v); }
    else if ((e.key === "d" || e.key === "z") && e.ctrlKey) { e.preventDefault(); removeLine(); answer(null); }
  });
  if (outTab !== "out" && !(outTab === "graphics" && gfx && gfx.used)) showTab("out");
  if (outTab === "out") setTimeout(() => input.focus({ preventScroll: true }), 0);
  else $("tabOut").textContent = t("output") + " •";
  con.scrollTop = con.scrollHeight;
  setStatus("busy", t("waitingInput"));
}
function removeLine() { const l = con.querySelector(".term-line"); if (l) l.remove(); }

/* ---------- running code ---------- */
// How a program reads input while it runs: "jspi" (pauses), "sab" (waits) or "replay" (runs again with your answers).
const HAS_JSPI = typeof WebAssembly.Suspending === "function" && typeof WebAssembly.promising === "function";
const HAS_SAB = typeof SharedArrayBuffer === "function" && self.crossOriginIsolated === true;
function ioMode(lang) {
  if ((lang === "python" || lang === "c" || lang === "cpp") && HAS_JSPI) return "jspi";
  if (HAS_SAB) return "sab";
  return "replay";
}
const workers = {};      // lang -> { w, sab }
let running = null;      // the current run session
let gfx = null;

function getWorker(lang) {
  if (!workers[lang]) {
    let w;
    if (lang === "python") w = new Worker("py-worker.mjs", { type: "module" });
    else if (lang === "java") w = new Worker("rt/java/java-worker.js");
    else w = new Worker("run-worker.js");
    workers[lang] = { w, sab: HAS_SAB ? new SharedArrayBuffer(8 + 65536) : null, javaReady: null };
  }
  return workers[lang];
}
function killWorker(lang) { if (workers[lang]) { workers[lang].w.terminate(); delete workers[lang]; } }

function setRunning(on) {
  $("runBtn").hidden = !!on;
  $("stopBtn").hidden = !on;
}
function filesForRun(p) {
  return Object.entries(p.files).map(([path, content]) => ({ path, content }));
}

async function run() {
  if (running) return;
  const p = cur();
  save(true);
  if (p.lang === "web") return runWeb(p);
  clearOutput();
  showTab("out");
  editor.markErrors([]);
  const lang = p.lang;
  running = { id: uid(), lang, project: p.id, t0: performance.now(), inputs: [], shown: 0, gfxShown: 0, seen: 0, gfxSeen: 0, mode: ioMode(lang), seed: (Math.random() * 2 ** 31) | 0, files: filesForRun(p), main: p.main, replays: 0 };
  setRunning(true);
  startRun();
}

function startRun() {
  const r = running;
  r.seen = 0; r.gfxSeen = 0;
  r.runId = uid();
  const lang = r.lang;
  if (lang === "javascript") killWorker(lang);       // a fresh one each run, so old timers can't leak in
  const wk = getWorker(lang), w = wk.w;
  r.worker = wk;
  const io = { mode: r.mode, inputs: r.mode === "replay" ? r.inputs.slice() : [], seed: r.seed, sab: wk.sab };
  w.onmessage = ({ data }) => onWorkerMessage(r, data);
  w.onerror = e => { if (running !== r) return; write(String(e.message || "The runner stopped.") + "\n", "e"); killWorker(lang); finish(r, { ok: false, message: e.message }); };
  setStatus("busy", r.replays ? t("running") : t("starting"));
  if (lang === "java") return startJava(r, wk, io);
  w.postMessage({ type: "run", id: r.runId, lang, files: r.files, main: r.main, io, replay: r.replays > 0, pkgBase: PKG_BASE });
}

function startJava(r, wk, io) {
  const w = wk.w;
  const mainFile = r.files.find(f => f.path === r.main);
  const sources = r.files.filter(f => f.path.endsWith(".java")).map(f => ({ path: f.path, code: f.content }));
  const usesDraw = sources.some(f => /\bDraw\s*\./.test(f.code)) && !sources.some(f => f.path === "Draw.java");
  // java.util.Scanner waits for more input than one line in the browser: use B.U.D.D.H.I.'s own Scanner
  const usesScanner = sources.some(f => /\bScanner\b/.test(f.code)) && !sources.some(f => f.path === "Scanner.java");
  if (usesScanner) for (const f of sources) f.code = f.code.replace(/^[ \t]*import\s+java\.util\.Scanner\s*;/gm, "").replace(/\bjava\.util\.Scanner\b/g, "Scanner");
  const go = () => {
    w.postMessage({ cmd: "bdcfg", io, files: r.files.filter(f => !f.path.endsWith(".java")).map(f => ({ path: f.path, contents: f.content })) });
    if (r.replays > 0 && r.compiled) w.postMessage({ cmd: "rerun" });
    else {
      setStatus("busy", t("compiling"));
      const m = (mainFile && mainFile.content.match(/(?:public\s+)?(?:final\s+)?class\s+(\w+)[^{]*\{[\s\S]*?static\s+void\s+main\s*\(/)) || [0, r.main.replace(/\.java$/, "")];
      w.postMessage({ cmd: "run", source: sources.concat(usesDraw ? [{ path: "Draw.java", code: JAVA_DRAW }] : [], usesScanner ? [{ path: "Scanner.java", code: JAVA_SCANNER }] : []), mainClass: m[1] });
    }
  };
  if (!wk.javaReady) {
    setStatus("busy", t("loadingJava"));
    wk.javaReady = new Promise((ok, bad) => { wk.onInit = { ok, bad }; });
    w.postMessage({ cmd: "init", baseUrl: new URL("rt/java/teavm/", location.href).href });
  }
  wk.javaReady.then(() => { if (running === r) go(); }, e => { if (running === r) { write(String(e) + "\n", "e"); finish(r, { ok: false, message: String(e) }); } });
}

function onWorkerMessage(r, data) {
  // Java's start-up messages
  if (data.type === "initialized" || data.type === "init-error") {
    const wk = workers.java;
    if (wk && wk.onInit) { data.type === "initialized" ? wk.onInit.ok() : wk.onInit.bad(data.error); wk.onInit = null; }
    if (data.type === "init-error") wk && (wk.javaReady = null);
    return;
  }
  if (running !== r) return;
  if (data.type === "ev") return handleEvents(r, data.list);
  if (data.type === "status") return setStatus("busy", t(data.key));
  if (data.type === "progress") return setStatus("busy", t("loadingClang") + " " + Math.round(data.value * 100) + "%");
  if (data.type === "need-input") return askLine();
  if (data.type === "done") {
    if (data.id !== r.runId) return;
    if (data.needInput) return askLine();
    return finish(r, data);
  }
  if (data.type === "result") {           // Java
    r.compiled = r.compiled || data.ok || data.runMs !== undefined;
    if (data.needInput) return askLine();
    if (!data.ok) {
      const text = String(data.error || data.stderr || "");
      const streamed = runOutput;
      if (text && !streamed.includes(text.trim().split("\n")[0])) write(text.trim() + "\n", "e");
      const errs = [...text.matchAll(/([\w/]+\.java):(\d+)/g)].map(x => ({ file: x[1], line: +x[2] }));
      return finish(r, { ok: false, compile: data.runMs === undefined, errs, message: text.split("\n")[0], files: data.files });
    }
    return finish(r, { ok: true, files: data.files });
  }
}

function handleEvents(r, list) {
  for (const ev of list) {
    if (ev.t === "o") {
      let s = ev.s;
      // when a program runs again with your answers, skip what is already on screen
      if (r.seen < r.shown) { const skip = Math.min(s.length, r.shown - r.seen); r.seen += skip; s = s.slice(skip); }
      if (!s) continue;
      r.seen += s.length; r.shown = Math.max(r.shown, r.seen);
      write(s, ev.fd === 2 ? "e" : ev.fd === 3 ? "a" : "");
    } else if (ev.t === "g") {
      if (r.gfxSeen < r.gfxShown) { r.gfxSeen++; continue; }
      r.gfxSeen++; r.gfxShown = Math.max(r.gfxShown, r.gfxSeen);
      gfxQueue.push(ev.c);
    }
  }
  if (gfxQueue.length) { gfx.push(gfxQueue, false); gfxQueue = []; }
}
let gfxQueue = [];

function answer(text) {
  const r = running;
  if (!r) return;
  setStatus("busy", t("running"));
  if (r.mode === "replay") {
    r.inputs.push(text);
    r.replays++;
    return startRun();
  }
  if (r.mode === "sab") {
    const wk = r.worker, ctrl = new Int32Array(wk.sab, 0, 2), data = new Uint8Array(wk.sab, 8);
    if (text === null) Atomics.store(ctrl, 1, -1);
    else { const b = new TextEncoder().encode(text).slice(0, data.length); data.set(b); Atomics.store(ctrl, 1, b.length); }
    Atomics.store(ctrl, 0, 1);
    Atomics.notify(ctrl, 0);
    return;
  }
  r.worker.w.postMessage({ type: "stdin", text });
}

function finish(r, res) {
  if (running !== r) return;
  running = null;
  setRunning(false);
  removeLine();
  const secs = ((performance.now() - r.t0) / 1000).toFixed(1);
  const p = S.projects.find(x => x.id === r.project);
  if (p && res.files) takeFiles(p, res.files, r.files);
  lastRun = { lang: r.lang, ok: !!res.ok, output: runOutput.slice(-4000), message: res.message || "", errs: res.errs || [] };
  if (res.errs && res.errs.length && p === cur()) {
    const e = res.errs[0];
    if (e.file && e.file in p.files && e.file !== p.open) switchFile(e.file);
    editor.markErrors(res.errs.filter(x => !x.file || x.file === cur().open).map(x => x.line));
  }
  if (res.ok) setStatus("ok", "✓ " + t("finished", { s: secs }));
  else {
    setStatus("bad", res.compile ? t("compileError") : t("hadError"));
    if (!res.stopped) offerFix();
  }
}

// files the program made or changed come back into the project as tabs
function takeFiles(p, files, before) {
  const old = new Map(before.map(f => [f.path, f.content]));
  const dec = new TextDecoder("utf-8", { fatal: true });
  const changed = [];
  for (const f of files) {
    if (!f || !f.path || /(^|\/)(__pycache__|\.)/.test(f.path) || /\.(pyc|class|o|wasm)$/.test(f.path)) continue;
    const bytes = f.contents instanceof Uint8Array ? f.contents : new Uint8Array(f.contents || []);
    if (bytes.length > 1000000) continue;
    let text;
    try { text = dec.decode(bytes); } catch (e) { continue; }
    if (old.get(f.path) === text) continue;
    if (!old.has(f.path) && !FILE_NAME_OK.test(f.path.split("/").pop())) continue;
    p.files[f.path] = text;
    changed.push(f.path);
  }
  if (!changed.length) return;
  p.updated = Date.now();
  save();
  if (p === cur()) {
    renderTabs();
    if (changed.includes(p.open)) { loading = true; editor.value = p.files[p.open]; loading = false; }
  }
  toast(t("filesUpdated", { f: changed.join(", ") }));
}

function stopRun(quiet) {
  if (!running) return;
  const r = running;
  running = null;
  setRunning(false);
  removeLine();
  killWorker(r.lang);
  if (!quiet) { info("■ " + t("stopped")); setStatus("", t("stopped")); }
}

/* HTML/CSS/JS: build the page from the project's files and show it in a sandboxed frame. */
function buildPage(p) {
  const files = p.files;
  let html = files[p.main] || "";
  // put linked style sheets and scripts from the project straight into the page
  html = html.replace(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi, (m, href) => {
    const f = href.replace(/^\.\//, "");
    return /stylesheet/i.test(m) && f in files ? "<style data-file=\"" + f + "\">\n" + files[f] + "\n</style>" : m;
  });
  const lineMap = [];
  html = html.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)><\/script>/gi, (m, a, src, b) => {
    const f = src.replace(/^\.\//, "");
    if (!(f in files)) return m;
    lineMap.push(f);
    return "<script" + a + b + ">\n//# sourceURL=" + f + "\n" + files[f].replace(/<\/script/gi, "<\\/script") + "\n<\/script>";
  });
  return html;
}
function runWeb(p) {
  clearOutput();
  editor.markErrors([]);
  const bridge = "<script>(function(){var send=function(k,a){try{parent.postMessage({buddhiConsole:k,text:Array.prototype.map.call(a,function(v){if(typeof v==='string')return v;try{return JSON.stringify(v)}catch(e){return String(v)}}).join(' ')},'*')}catch(e){}};" +
    "['log','info','warn','error'].forEach(function(k){var o=console[k];console[k]=function(){send(k,arguments);o.apply(console,arguments)}});" +
    "window.addEventListener('error',function(e){var f=(e.filename||'').split('/').pop();send('error',[e.message+(e.lineno?' ('+(f&&f.indexOf('.js')>0?f:'index.html')+' line '+(f&&f.indexOf('.js')>0?e.lineno-1:e.lineno)+')':'')])});})();<\/script>";
  let html = buildPage(p);
  html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + bridge) : bridge + html;
  $("preview").srcdoc = html;
  showTab("preview");
  lastRun = { lang: "web", ok: true, output: "", message: "", errs: [] };
  setStatus("ok", "✓ " + t("pageUpdated"));
}
window.addEventListener("message", e => {
  if (e.source !== $("preview").contentWindow || !e.data || !e.data.buddhiConsole) return;
  const k = e.data.buddhiConsole, text = String(e.data.text || "");
  write(text + "\n", k === "error" || k === "warn" ? "e" : "");
  if (k === "error") {
    const m = text.match(/\(([\w./-]+) line (\d+)\)$/);
    lastRun = { lang: "web", ok: false, output: runOutput.slice(-4000), message: text, errs: m ? [{ file: m[1], line: +m[2] }] : [] };
    setStatus("bad", t("hadError"));
    if (m && m[1] === cur().open) editor.markErrors([+m[2]]);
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
  if (running && running.lang === lang) return;
  if (lang === "python" || lang === "c" || lang === "cpp") getWorker(lang).w.postMessage({ type: "warm", lang, id: "w", pkgBase: PKG_BASE });
}

const JAVA_SCANNER = "import java.io.*;\nimport java.util.NoSuchElementException;\nimport java.util.InputMismatchException;\n\n/**\n * A Scanner for B.U.D.D.H.I. Code. It reads what you type while the program runs.\n * (Added for you, in place of java.util.Scanner, so typing works line by line in the browser.)\n */\npublic class Scanner implements Closeable {\n    private final Reader in;\n    private int peeked = -2;          // -2: nothing peeked yet\n\n    public Scanner(InputStream source) { this.in = new InputStreamReader(source); }\n    public Scanner(Readable source) { this.in = source instanceof Reader ? (Reader) source : new StringReader(source.toString()); }\n    public Scanner(String text) { this.in = new StringReader(text); }\n    public Scanner(File file) throws FileNotFoundException { this.in = new BufferedReader(new FileReader(file)); }\n\n    private int peek() {\n        if (peeked == -2) {\n            try { peeked = in.read(); } catch (IOException e) { peeked = -1; }\n        }\n        return peeked;\n    }\n    private int take() { int c = peek(); peeked = -2; return c; }\n    private void skipSpace() { while (peek() >= 0 && Character.isWhitespace((char) peek())) take(); }\n\n    public String nextLine() {\n        if (peek() < 0) throw new NoSuchElementException(\"No line found\");\n        StringBuilder sb = new StringBuilder();\n        while (true) {\n            int c = take();\n            if (c < 0 || c == '\\n') break;\n            if (c == '\\r') { if (peek() == '\\n') take(); break; }\n            sb.append((char) c);\n        }\n        return sb.toString();\n    }\n    public boolean hasNextLine() { return peek() >= 0; }\n\n    private String token() {\n        skipSpace();\n        if (peek() < 0) throw new NoSuchElementException();\n        StringBuilder sb = new StringBuilder();\n        while (peek() >= 0 && !Character.isWhitespace((char) peek())) sb.append((char) take());\n        return sb.toString();\n    }\n    private String pending = null;     // a token read by hasNextInt() and friends\n    public String next() { if (pending != null) { String t = pending; pending = null; return t; } return token(); }\n    public boolean hasNext() {\n        if (pending != null) return true;\n        skipSpace();\n        return peek() >= 0;\n    }\n    private String look() {\n        if (pending == null) { if (!hasNext()) return null; pending = token(); }\n        return pending;\n    }\n    public int nextInt() { String t = next(); try { return Integer.parseInt(t.trim()); } catch (NumberFormatException e) { throw new InputMismatchException(\"For input string: \\\"\" + t + \"\\\"\"); } }\n    public long nextLong() { String t = next(); try { return Long.parseLong(t.trim()); } catch (NumberFormatException e) { throw new InputMismatchException(\"For input string: \\\"\" + t + \"\\\"\"); } }\n    public short nextShort() { return (short) nextInt(); }\n    public byte nextByte() { return (byte) nextInt(); }\n    public double nextDouble() { String t = next(); try { return Double.parseDouble(t.trim()); } catch (NumberFormatException e) { throw new InputMismatchException(\"For input string: \\\"\" + t + \"\\\"\"); } }\n    public float nextFloat() { return (float) nextDouble(); }\n    public boolean nextBoolean() {\n        String t = next();\n        if (t.equalsIgnoreCase(\"true\")) return true;\n        if (t.equalsIgnoreCase(\"false\")) return false;\n        throw new InputMismatchException(\"For input string: \\\"\" + t + \"\\\"\");\n    }\n    public boolean hasNextInt() { String t = look(); if (t == null) return false; try { Integer.parseInt(t); return true; } catch (NumberFormatException e) { return false; } }\n    public boolean hasNextLong() { String t = look(); if (t == null) return false; try { Long.parseLong(t); return true; } catch (NumberFormatException e) { return false; } }\n    public boolean hasNextDouble() { String t = look(); if (t == null) return false; try { Double.parseDouble(t); return true; } catch (NumberFormatException e) { return false; } }\n    public boolean hasNextBoolean() { String t = look(); return t != null && (t.equalsIgnoreCase(\"true\") || t.equalsIgnoreCase(\"false\")); }\n    public void close() { try { in.close(); } catch (IOException e) { } }\n}\n";
const JAVA_DRAW = "/**\n * Draw \u2014 simple drawing for B.U.D.D.H.I. Code. Pictures appear in the Graphics tab.\n * Coordinates are pixels and (0, 0) is the top-left corner.\n * Colours can be names (\"red\"), \"#ff8800\", or Draw.color(r, g, b).\n *\n *     Draw.canvas(400, 300);\n *     Draw.background(\"lightblue\");\n *     Draw.color(\"orange\");\n *     Draw.fillCircle(200, 150, 60);\n */\npublic class Draw {\n    private static void send(String cmd) {\n        System.out.print(\"\\u001b]BD;\" + cmd + \"\\u0007\");\n        System.out.flush();\n    }\n    private static String n(double v) {\n        if (v == Math.rint(v) && Math.abs(v) < 1e15) return Long.toString((long) v);\n        return Double.toString(v);\n    }\n    public static void canvas(int width, int height) { send(\"canvas\\t\" + width + \"\\t\" + height); }\n    public static void background(String color) { send(\"background\\t\" + color); }\n    public static void color(String color) { send(\"color\\t\" + color); }\n    public static void color(int r, int g, int b) { send(\"color\\trgb(\" + r + \",\" + g + \",\" + b + \")\"); }\n    public static void thickness(double px) { send(\"thickness\\t\" + n(px)); }\n    public static void line(double x1, double y1, double x2, double y2) { send(\"line\\t\" + n(x1) + \"\\t\" + n(y1) + \"\\t\" + n(x2) + \"\\t\" + n(y2)); }\n    public static void circle(double x, double y, double r) { send(\"circle\\t\" + n(x) + \"\\t\" + n(y) + \"\\t\" + n(r)); }\n    public static void fillCircle(double x, double y, double r) { send(\"fillCircle\\t\" + n(x) + \"\\t\" + n(y) + \"\\t\" + n(r)); }\n    public static void rect(double x, double y, double w, double h) { send(\"rect\\t\" + n(x) + \"\\t\" + n(y) + \"\\t\" + n(w) + \"\\t\" + n(h)); }\n    public static void fillRect(double x, double y, double w, double h) { send(\"fillRect\\t\" + n(x) + \"\\t\" + n(y) + \"\\t\" + n(w) + \"\\t\" + n(h)); }\n    public static void point(double x, double y) { send(\"point\\t\" + n(x) + \"\\t\" + n(y)); }\n    public static void textSize(double px) { send(\"textSize\\t\" + n(px)); }\n    public static void text(double x, double y, String s) { send(\"text\\t\" + n(x) + \"\\t\" + n(y) + \"\\t\" + s.replace('\\t', ' ').replace('\\u0007', ' ')); }\n    public static void clear() { send(\"clear\"); }\n    public static void pause(int ms) {\n        try { Thread.sleep(ms); } catch (InterruptedException e) { }\n    }\n}\n";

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
  "The editor runs real programs on the person's device: Python 3 (standard library, plus " + (PY_PACKAGES ? "numpy, pandas, matplotlib, scipy, scikit-learn, sympy and more" + (CFG.pyPackages === "cdn" ? " (downloaded the first time a program imports them)" : "") + "; plt.show() shows charts" : "no extra packages") + "; turtle works and draws in a Graphics tab), JavaScript (console.log, prompt() reads typed input, require('./file') and require('fs') work), HTML/CSS/JS pages (several files, linked with <link>/<script src>), Java (any class with main; several .java files), C (gnu17) and C++ (gnu++20) with several .c/.cpp/.h files. Programs read input while they run (input(), Scanner, cin, scanf): the person types answers in the Output panel. Programs can read and write files in the project. There is no internet inside programs.",
  "Simple drawing works in every language and shows in the Graphics tab: Python `import draw` (draw.canvas(w,h), draw.color('red'), draw.fill_circle(x,y,r), draw.line, draw.rect, draw.fill_rect, draw.text(x,y,s), draw.pause(ms)), JavaScript `Draw.canvas(w,h); Draw.fillCircle(x,y,r)`, Java `Draw.canvas(w,h); Draw.fillCircle(x,y,r); Draw.pause(ms)` (no import needed), C/C++ `#include \"draw.h\"` with draw_canvas, draw_color, draw_color_rgb, draw_fill_circle, draw_line, draw_rect, draw_text, draw_pause. (0,0) is the top-left corner.",
  "When you give code, give the COMPLETE file in a fenced code block with the language name (```python, ```javascript, ```html, ```css, ```java, ```c, ```cpp), so the person can put it straight into the editor. When the project has several files, or you add a new file, write the file name in bold on the line just before each code block, like **main.py**.",
  "Refuse anything harmful: malware, viruses, keyloggers, hacking or breaking into accounts or systems you don't own, cheating tools, or stealing data. Say briefly that you can't help with that and offer a safe alternative.",
  "If asked about something that is not about code, say kindly that you only help with coding here.",
  "Answer in " + (LANG_NAMES[lang] || "English") + (lang !== "en" ? ", but keep code, keywords and error messages in English." : "."),
].join("\n");

function projectContext() {
  const p = cur();
  let s = "Project: " + p.name + "\nLanguage: " + LANGS[p.lang].name + "\nMain file: " + p.main + "\nFile open in the editor: " + p.open + "\n";
  let budget = 60000;
  const names = Object.keys(p.files).sort((a, b) => (a === p.open ? -1 : b === p.open ? 1 : 0));
  for (const name of names) {
    const body = p.files[name] || "";
    const numbered = body.split("\n").map((l, i) => String(i + 1).padStart(3) + "| " + l).join("\n");
    const part = numbered.slice(0, Math.max(0, budget));
    budget -= part.length;
    s += "\n" + name + " (with line numbers):\n```" + (modeOf(name) === "text" ? "" : modeOf(name)) + "\n" + part + (part.length < numbered.length ? "\n…" : "") + "\n```\n";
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
const FILE_IN_TEXT = /([\w][\w.\-]*\.(?:py|js|mjs|html|htm|css|java|c|cpp|cc|h|hpp|txt|csv|json|md))\b/g;
function renderMarkdown(box, md, streaming) {
  box.textContent = "";
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let i = 0, list = null, para = [], lastText = "";
  const flushPara = () => { if (para.length) { const p = el("p"); inline(p, para.join(" ")); box.append(p); lastText = para.join(" "); para = []; } };
  const flushList = () => { list = null; };
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```\s*([\w+#.-]*)\s*([\w.\-]*)\s*$/);
    if (fence) {
      if (para.length) lastText = para.join(" ");
      flushPara(); flushList();
      let lang = fence[1].toLowerCase();
      let hint = fence[2] || "";
      if (/\.\w+$/.test(lang) && !hint) { hint = fence[1]; lang = EXT_MODE[extOf(hint)] || ""; }
      if (!hint) { const names = [...lastText.matchAll(FILE_IN_TEXT)].map(m => m[1]); hint = names.length ? names[names.length - 1] : ""; }
      lastText = "";
      const body = [];
      i++;
      let closed = false;
      while (i < lines.length) { if (/^\s*```\s*$/.test(lines[i])) { closed = true; i++; break; } body.push(lines[i]); i++; }
      box.append(codeBlock(body.join("\n"), lang, streaming && !closed, hint));
      continue;
    }
    const h = line.match(/^#{1,4}\s+(.*)/);
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (h) { flushPara(); flushList(); const n = el("h4"); inline(n, h[1]); box.append(n); lastText = h[1]; }
    else if (li) {
      flushPara();
      if (!list) { list = el(/^\s*\d/.test(line) ? "ol" : "ul"); box.append(list); }
      const n = el("li"); inline(n, li[1]); list.append(n); lastText = li[1];
    } else if (!line.trim()) { flushPara(); flushList(); }
    else { flushList(); para.push(line.trim()); }
    i++;
  }
  flushPara();
}
const FENCE_TO = { python: "python", py: "python", javascript: "javascript", js: "javascript", html: "html", css: "css", java: "java", c: "c", cpp: "cpp", "c++": "cpp", cc: "cpp", h: "c", hpp: "cpp" };
function codeBlock(code, lang, partial, hint) {
  const wrap = el("div", { class: "cblock" }, el("pre", { text: code }));
  if (partial) return wrap;
  const p = cur(), target = FENCE_TO[lang];
  const bar = el("div", { class: "bar" }, el("span", { text: hint || lang || "code" }));
  // which file this code is for: the file named next to it, else the open file if the language fits
  let file = null;
  if (hint && (hint in p.files || FILE_NAME_OK.test(hint))) file = hint;
  else {
    const openMode = modeOf(p.open);
    const fitsOpen = !target || target === openMode || (openMode === "cpp" && target === "c") || (openMode === "c" && target === "cpp");
    if (fitsOpen) file = p.open;
    else file = Object.keys(p.files).find(f => modeOf(f) === target) || null;
  }
  if (file) {
    bar.append(el("button", { class: "btn small primary", type: "button", text: file === p.open && Object.keys(p.files).length === 1 ? t("replaceCode") : t("useIn", { f: file }), onclick: () => putCode(code, file, true) }));
    if (file in p.files) bar.append(el("button", { class: "btn small", type: "button", text: t("insertCode"), onclick: () => putCode(code, file, false) }));
  }
  bar.append(el("button", { class: "btn small", type: "button", text: t("copy"), onclick: e => copyText(code, e.target) }));
  wrap.append(bar);
  return wrap;
}
function putCode(code, file, replace) {
  const p = cur();
  if (!(file in p.files)) { p.files[file] = ""; p.updated = Date.now(); }
  if (file !== p.open) switchFile(file);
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

/* ---------- open / download files ---------- */
const EXT_LANG = { py: "python", js: "javascript", mjs: "javascript", html: "web", htm: "web", css: "web", java: "java", c: "c", h: "c", cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp" };
function readText(file) {
  return new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(r.error); r.readAsText(file); });
}
// "Open a file": a code file becomes a new project
async function openFile(file) {
  if (!file) return;
  if (file.size > 2000000) return toast(t("fileTooBig"));
  const text = await readText(file);
  const ext = extOf(file.name);
  const lang = EXT_LANG[ext] || cur().lang;
  const p = makeProject(lang, 0, file.name);
  const name = lang === "web" && ext === "css" ? "style.css" : (lang === "web" ? "index.html" : (FILE_NAME_OK.test(file.name) ? file.name : LANGS[lang].main));
  if (lang === "web") { p.files = { "index.html": ext === "css" ? TEMPLATES.web[2][1]["index.html"] : text, "style.css": ext === "css" ? text : "", "script.js": "" }; }
  else p.files = { [name]: text };
  p.main = lang === "web" ? "index.html" : name; p.open = lang === "web" && ext === "css" ? "style.css" : p.main;
  stopRun(true);
  S.projects.push(p); S.current = p.id;
  save(true); clearOutput(); loadProject(); setView("code");
}
// "+" > upload: add files from the computer to this project
async function uploadToProject(list) {
  const p = cur();
  let last = null;
  for (const file of list) {
    if (file.size > 1000000) { toast(t("fileTooBig")); continue; }
    const name = file.name.replace(/[^\w.\- ]/g, "_");
    p.files[name] = await readText(file);
    last = name;
  }
  if (last) { p.updated = Date.now(); switchFile(last); }
}
let downloadsCap = null;
if (MODE === "claude" && window.claude && window.claude.use) window.claude.use("downloads").then(d => { downloadsCap = d; }).catch(() => {});
// a tiny .zip writer (files stored without compression), for projects with several files
function makeZip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  const crcTable = makeZip.t || (makeZip.t = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }));
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  let offset = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), c = crc(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, c, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nb.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), nb);
    offset += 30 + nb.length + data.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let o = 0; for (const b of all) { out.set(b, o); o += b.length; }
  return out;
}
async function downloadCode() {
  const p = cur();
  const safe = (p.name || "code").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "code";
  const entries = Object.entries(p.files);
  let name, data, type = "text/plain";
  if (entries.length === 1) { name = entries[0][0]; data = entries[0][1]; }
  else { name = safe + ".zip"; data = makeZip(entries); type = "application/zip"; }
  if (MODE === "claude") {
    if (!downloadsCap) return toast(t("downloadUnavailable"));
    try { await downloadsCap.save({ filename: name, data: typeof data === "string" ? data : new Blob([data], { type }) }); }
    catch (e) { if (e && e.code && e.code !== "cancelled" && e.code !== "declined") toast(t("downloadUnavailable")); }
    return;
  }
  const url = URL.createObjectURL(new Blob([data], { type }));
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
      if (!lp || (rp.updated || 0) > (lp.updated || 0)) { if (upgrade(rp)) { byId.set(rp.id, rp); changed = true; } }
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
        if (!lp || (rp.updated || 0) > (lp.updated || 0)) { const np = upgrade(Object.assign({}, rp, { files: rp.files ? Object.assign({}, rp.files) : undefined })); if (np) { byId.set(rp.id, np); changed = true; } }
      }
      if (changed) {
        // drop the untouched starter project if real ones came back
        S.projects = [...byId.values()].filter(p => !(p.name === "My first program" && byId.size > 1 && p.files && p.files["main.py"] === TEMPLATES.python[1][1]["main.py"] && Object.keys(p.files).length === 1));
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
    const hasCode = Object.values(p.files).some(x => x.trim());
    if (hasCode && !(await ask(t("switchLangTitle"), t("switchLangText", { l: LANGS[lang].name }), { okText: t("newProject") }))) { e.target.value = p.lang; return; }
    stopRun(true);
    const np = makeProject(lang, 0);
    S.projects.push(np); S.current = np.id;
    save(true); clearOutput(); loadProject(); warm(lang);
  });
  $("ftabs").addEventListener("click", e => {
    if (e.target.dataset.del) { e.stopPropagation(); return deleteFile(e.target.dataset.del); }
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.add) return openAddMenu(b);
    if (b.dataset.file === cur().open) return;
    switchFile(b.dataset.file);
  });
  $("ftabs").addEventListener("dblclick", e => { const b = e.target.closest("button"); if (b && b.dataset.file) renameFile(b.dataset.file); });
  $("ftabs").addEventListener("contextmenu", e => { const b = e.target.closest("button"); if (b && b.dataset.file) { e.preventDefault(); renameFile(b.dataset.file); } });
  $("uploadInput").onchange = e => { uploadToProject([...e.target.files]); e.target.value = ""; };
  $("runBtn").onclick = run;
  $("stopBtn").onclick = () => stopRun();
  $("clearBtn").onclick = () => { if (running) { [...con.childNodes].forEach(n => { if (!n.classList || !n.classList.contains("term-line")) n.remove(); }); runOutput = ""; } else { clearOutput(); } editor.markErrors([]); };
  $("tabOut").onclick = () => { showTab("out"); $("tabOut").textContent = t("output"); };
  $("tabPreview").onclick = () => showTab("preview");
  $("tabGfx").onclick = () => showTab("graphics");
  con.addEventListener("click", () => { const i = con.querySelector(".term-input"); if (i && !getSelection().toString()) i.focus({ preventScroll: true }); });
  gfx = BuddhiGfx.create($("gfx"), {
    onEvent: ev => { if (running && running.lang === "python" && running.worker) running.worker.w.postMessage({ type: "gfx-event", event: ev }); },
    onActivity: () => {
      $("tabGfx").hidden = false;
      if (outTab !== "graphics") showTab("graphics");
      // give pictures room: make the output panel at least half the height
      const work = $("work"), b = $("bottom");
      if (b.clientHeight < work.clientHeight * 0.48) work.style.setProperty("--out-h", "52%");
    },
  });
  gfx.setEmptyText(t("gfxEmpty"));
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
    if (e.key === "Escape" && running && !e.target.closest("dialog")) stopRun();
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
