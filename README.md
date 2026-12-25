# B.U.D.D.H.I. Code

Binary Understanding Data Driven Humanoid Intelligence: a coding app. Write, run and fix
**Python, JavaScript, HTML/CSS, Java, C and C++** right in the browser, with an AI helper that
explains code, fixes errors and writes programs. Every program runs on your own device: no
server runs your code, so it works offline once the runners have loaded.

Programs read input while they run (you type in the Output panel), projects can have many files
that programs can read and write, Python has turtle graphics and packages such as numpy, pandas
and matplotlib (downloaded once from the Pyodide CDN), and every language can draw pictures in
the Graphics tab (Python `draw`/`turtle`, JavaScript and Java `Draw`, C/C++ `draw.h`).

Live site: https://joshuagps.github.io/B.U.D.D.H.I/

## What's here

- `index.html`, `app.js` — the app (editor, runners, AI helper, projects, accounts)
- `editor.js` — CodeMirror 6, bundled (source in `dev/src/editor.js`)
- `i18n.js` — the app's words in 9 languages (source in `dev/i18n/*.json`)
- `run-worker.js` — runs C, C++ (Clang) and JavaScript in the background; `py-worker.mjs` runs Python (Pyodide); `rt/java/java-worker.js` runs Java
- `bd-io.js` — the terminal inside the runners (output, typing while a program runs, drawing commands)
- `gfx.js` — the Graphics tab; `pylib/` — Python's `turtle`, `draw` and chart modules (stored as .txt so every host serves them)
- `rt/` — the language runners: Pyodide, javac + TeaVM (Java), Clang 22 (C/C++). Binary files end in `.wasm` so every host serves them
- `webllm.js`, `webllm-worker.js` — the optional on-device AI (Qwen2.5-Coder models)
- `config.js` — Supabase project URL and publishable key (public by design; row-level security protects accounts)
- `sw.js`, `manifest.webmanifest`, `icons/` — install as an app and work offline
- `licenses.txt` — third-party notices
- `dev/` — sources and build scripts

## AI helper

Choose in Settings: on-device (free, private, needs WebGPU) or your own API key for Google Gemini,
Groq, OpenRouter, Mistral, OpenAI or Anthropic. Keys are saved only on the device that typed them.

## Accounts

Signed-in users' projects are saved under `data.code` in the `buddhi_progress` table, next to
anything the older versions saved there.
