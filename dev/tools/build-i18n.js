const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../i18n"), out = {};
const en = JSON.parse(fs.readFileSync(dir + "/en.json", "utf8"));
for (const f of fs.readdirSync(dir)) {
  const code = f.replace(".json", ""), d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const missing = Object.keys(en).filter(k => !(k in d)), extra = Object.keys(d).filter(k => !(k in en));
  if (missing.length || extra.length) console.log(code, "missing:", missing, "extra:", extra);
  out[code] = d;
}
// keys used by the app
const src = fs.readFileSync(path.join(__dirname, "../app/app.js"), "utf8") + fs.readFileSync(path.join(__dirname, "../app/index.html"), "utf8");
const used = new Set([...src.matchAll(/\bt\("(\w+)"/g)].map(m => m[1]).concat([...src.matchAll(/data-i18n(?:-placeholder|-title)?="(\w+)"/g)].map(m => m[1])).concat([...src.matchAll(/\["(tpl\w+)"/g)].map(m => m[1])).concat([...src.matchAll(/key: "(\w+)"/g)].map(m=>m[1])));
for (const k of ["loadingPython","loadingClang","running","compiling"]) used.add(k);
const undef = [...used].filter(k => !(k in en));
if (undef.length) console.log("used but not defined:", undef);
const unused = Object.keys(en).filter(k => !used.has(k));
if (unused.length) console.log("defined but unused:", unused);
const order = ["en", "hi", "te", "ja", "fr", "es", "de", "it", "pt"];
const js = "/* B.U.D.D.H.I. Code: the app's words in 9 languages. */\nwindow.BUDDHI_I18N = " + JSON.stringify(Object.fromEntries(order.map(c => [c, out[c]]))) + ";\n";
fs.writeFileSync(path.join(__dirname, "../app/i18n.js"), js);
console.log("i18n.js", js.length, "bytes");
