// B.U.D.D.H.I. Code desktop launcher.
// A tiny local web server that serves the B.U.D.D.H.I. Code app from inside this program
// and opens it in your default browser. Your code runs on this computer; nothing is installed.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { exec } = require("child_process");

const HOST = "127.0.0.1";
const PORTS = [8765, 8766, 8767, 8768, 8769];

let sea = null;
try { const s = require("node:sea"); if (s.isSea()) sea = s; } catch (e) { /* running as a plain script */ }

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".wasm": "application/wasm", ".txt": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".webmanifest": "application/manifest+json", ".py": "text/plain; charset=utf-8",
};
const FILES = new Map();   // url path -> { type, gz: Buffer }

// The AI helper may talk to these services (only the one you choose, with your own key),
// the on-device AI downloads its model from Hugging Face once, and Python packages
// (numpy, pandas, matplotlib…) download from the Pyodide CDN the first time a program uses them.
const AI_HOSTS = [
  "https://generativelanguage.googleapis.com", "https://api.groq.com", "https://openrouter.ai", "https://api.mistral.ai",
  "https://api.openai.com", "https://api.anthropic.com",
  "https://huggingface.co", "https://*.huggingface.co", "https://*.hf.co", "https://raw.githubusercontent.com",
  "https://cdn.jsdelivr.net",
];
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "frame-src 'self' blob: data:",
  "connect-src 'self' blob: data: " + AI_HOSTS.join(" "),
].join("; ");

function loadAssets() {
  const list = JSON.parse(readAsset("files.json").toString("utf-8"));
  for (const name of list) {
    FILES.set("/" + name, { type: TYPES[path.extname(name)] || "application/octet-stream", gz: readAsset(name + ".gz") });
  }
  FILES.set("/", FILES.get("/index.html"));
}

function readAsset(name) {
  if (sea) return Buffer.from(sea.getAsset(name));
  return fs.readFileSync(path.join(__dirname, "assets", name));
}

function openBrowser(url) {
  const cmd = process.platform === "win32" ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`;
  exec(cmd, err => { if (err) console.log("Open this address in your browser: " + url); });
}

function handler(port) {
  const allowedHosts = new Set([`${HOST}:${port}`, `localhost:${port}`]);
  return (req, res) => {
    // Only answer this computer's own browser (protects against DNS-rebinding tricks).
    if (!allowedHosts.has(String(req.headers.host || "").toLowerCase())) { res.writeHead(403); res.end("Forbidden"); return; }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); res.end(); return; }
    let urlPath;
    try { urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch (e) { res.writeHead(400); res.end(); return; }
    if (urlPath === "/buddhi-ping") { res.writeHead(200, { "Content-Type": "text/plain" }); res.end("buddhi-code"); return; }
    const file = FILES.get(urlPath);
    if (!file) { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found"); return; }
    const headers = {
      "Content-Type": file.type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": urlPath.startsWith("/rt/") || urlPath.startsWith("/webllm") ? "max-age=604800" : "no-cache",
      "Content-Security-Policy": CSP,
      // lets Java and JavaScript programs wait for typing while they run (shared memory)
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "credentialless",
    };
    let body = file.gz;
    if (/\bgzip\b/.test(req.headers["accept-encoding"] || "")) headers["Content-Encoding"] = "gzip";
    else body = zlib.gunzipSync(file.gz);
    headers["Content-Length"] = body.length;
    res.writeHead(200, headers);
    res.end(req.method === "HEAD" ? undefined : body);
  };
}

function isOurs(port) {
  return new Promise(resolve => {
    const req = http.get({ host: HOST, port, path: "/buddhi-ping", timeout: 1500 }, r => {
      let d = ""; r.on("data", c => d += c); r.on("end", () => resolve(d === "buddhi-code"));
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => { req.destroy(); resolve(false); });
  });
}

function listen(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handler(port));
    server.once("error", reject);
    server.listen(port, HOST, () => resolve(server));
  });
}

async function main() {
  loadAssets();
  const noBrowser = process.argv.includes("--no-browser");
  for (const port of PORTS) {
    const url = `http://${HOST}:${port}/`;
    try {
      await listen(port);
      console.log("=".repeat(65));
      console.log("B.U.D.D.H.I. Code - write, run and fix code");
      console.log("Python, JavaScript, HTML/CSS, Java, C and C++, running on this computer.");
      console.log("Open: " + url);
      console.log("Your code is saved in your browser for this address.");
      console.log("Keep this window open while you code. Close it (or press Ctrl+C) to quit.");
      console.log("=".repeat(65));
      if (!noBrowser) openBrowser(url);
      return;
    } catch (err) {
      if (err.code !== "EADDRINUSE") throw err;
      if (await isOurs(port)) {
        console.log("B.U.D.D.H.I. Code is already running - opening it in your browser.");
        if (!noBrowser) openBrowser(url);
        setTimeout(() => process.exit(0), 1500);
        return;
      }
    }
  }
  console.log("Could not find a free port (" + PORTS.join(", ") + "). Close other programs using them and try again.");
  setTimeout(() => process.exit(1), 8000);
}

main().catch(err => { console.error("B.U.D.D.H.I. Code could not start:", err); setTimeout(() => process.exit(1), 8000); });
