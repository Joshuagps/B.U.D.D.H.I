// B.U.D.D.H.I. code editor: CodeMirror 6 (MIT) with the six languages the app runs.
import { EditorView, basicSetup } from "codemirror";
import { EditorState, Compartment, StateEffect, StateField } from "@codemirror/state";
import { Decoration, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import { oneDark } from "@codemirror/theme-one-dark";

const LANGS = { python, javascript, html, css, java, c: cpp, cpp };

// Lines with errors get a red background until the code changes.
const setErrors = StateEffect.define();
const errorLines = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    for (const e of tr.effects) if (e.is(setErrors)) {
      const marks = [];
      for (const n of [...new Set(e.value)].sort((a, b) => a - b)) {
        if (n >= 1 && n <= tr.state.doc.lines) marks.push(Decoration.line({ class: "cm-errline" }).range(tr.state.doc.line(n).from));
      }
      return Decoration.set(marks);
    }
    return tr.docChanged ? Decoration.none : deco.map(tr.changes);
  },
  provide: f => EditorView.decorations.from(f),
});

const lightTheme = EditorView.theme({
  "&": { backgroundColor: "var(--ed-bg)", color: "var(--ed-fg)" },
  ".cm-gutters": { backgroundColor: "var(--ed-gutter)", color: "var(--ed-muted)", border: "none" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--ed-active)" },
});
const base = EditorView.theme({
  "&": { height: "100%", fontSize: "var(--ed-size, 14px)" },
  ".cm-scroller": { fontFamily: "var(--mono)", lineHeight: "1.55" },
  ".cm-errline": { backgroundColor: "rgba(220, 60, 60, .16)" },
  "&.cm-focused": { outline: "none" },
});

export function createEditor(parent, { lang = "python", doc = "", dark = false, onChange } = {}) {
  const langC = new Compartment(), themeC = new Compartment();
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        basicSetup, keymap.of([indentWithTab]), base, errorLines,
        langC.of((LANGS[lang] || python)()),
        themeC.of(dark ? oneDark : lightTheme),
        EditorView.updateListener.of(u => { if (u.docChanged && onChange) onChange(u.state.doc.toString()); }),
      ],
    }),
  });
  return {
    view,
    get value() { return view.state.doc.toString(); },
    set value(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); },
    setLang(l) { view.dispatch({ effects: langC.reconfigure((LANGS[l] || python)()) }); },
    setDark(d) { view.dispatch({ effects: themeC.reconfigure(d ? oneDark : lightTheme) }); },
    markErrors(lines) { view.dispatch({ effects: setErrors.of(lines || []) }); },
    goToLine(n) {
      if (n < 1 || n > view.state.doc.lines) return;
      const l = view.state.doc.line(n);
      view.dispatch({ selection: { anchor: l.from, head: l.to }, scrollIntoView: true });
      view.focus();
    },
    selection() { const s = view.state.selection.main; return view.state.sliceDoc(s.from, s.to); },
    insert(text) { const s = view.state.selection.main; view.dispatch({ changes: { from: s.from, to: s.to, insert: text } }); view.focus(); },
    focus() { view.focus(); },
  };
}
