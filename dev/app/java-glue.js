/* B.U.D.D.H.I. glue for the Java runner: streams System.out, reads System.in while the program runs,
   and gives the program the project's files. (Joined with bd-io.js and the java-wasm worker.) */
(function () {
  "use strict";
  let jb = "", jfd = 1, cur = null, pos = 0, eof = false;
  const jflush = () => { if (jb) { BD.write(jb, jfd); jb = ""; } };
  self.__bdPut = (c, fd) => {
    if (fd !== jfd) jflush();
    jfd = fd;
    jb += String.fromCharCode(c);
    if (c === 10 || jb.length > 512) jflush();
  };
  let boundary = false;
  self.__bdReadStdin = () => {
    if (eof) return -1;
    // after each line, report "nothing more for now" once, so Scanner and readers
    // take the line instead of waiting to fill their whole buffer
    if (boundary) { boundary = false; return -1; }
    if (cur === null || pos >= cur.length) {
      jflush();
      const l = BD.readLineSync();
      if (l === null) { eof = true; return -1; }
      BD.write(l + "\n", 3);
      cur = BD.encode(l + "\n"); pos = 0;
    }
    const c = cur[pos++];
    if (c === 10 && pos >= cur.length) boundary = true;
    return c;
  };
  const op = self.postMessage.bind(self);
  self.postMessage = m => {
    if (m && m.type === "result") {
      jflush(); BD.finish();
      m.needInput = BD.needInput || /BUDDHI_NEEDS_INPUT/.test(String(m.error || "") + String(m.stderr || ""));
    }
    op(m);
  };
  self.addEventListener("message", e => {
    const d = e.data;
    if (d && d.cmd === "bdcfg") { BD.configure(d.io); self.__bdFiles = d.files || []; cur = null; pos = 0; eof = false; boundary = false; jb = ""; }
  });
})();
