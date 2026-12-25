"""Patches the C/C++ and Java runners so B.U.D.D.H.I. can stream output, read input while a
program runs, compile many files and let programs read and write files.
Usage: patch-rt.py clang <file> | java <file>"""
import sys
kind, path = sys.argv[1], sys.argv[2]
s = open(path, encoding="utf-8").read()
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        sys.exit(f"patch-rt: expected {count} of {old[:70]!r} in {path}, found {n}")
    s = s.replace(old, new)
if kind == "clang":
    rep('fileName:u.fileName??a.fileName,', 'fileName:u.fileName??a.fileName,workspaceFiles:u.workspaceFiles,files:u.files,')
    rep('compileArgs:[...Y_,...i]})),f=Math.round', 'compileArgs:[...Y_,...i],workspaceFiles:e.workspaceFiles||[]})),f=Math.round')
    rep('async function kr(n,{args:e,input:t}){', 'async function kr(n,{args:e,input:t,files:F}){')
    rep('stdin:Dr(t),stdout:d=>{_.push(d),r.push(d)},stderr:d=>{_.push(d),i.push(d)}})',
        'files:F,stdin:self.__bdStdin||Dr(t),stdout:d=>{_.push(d),r.push(d),self.__bdOut&&self.__bdOut(d,1)},stderr:d=>{_.push(d),i.push(d),self.__bdOut&&self.__bdOut(d,2)}})')
    rep('exitCode:o.exitCode,runMs:a}', 'exitCode:o.exitCode,runMs:a,files:o.files}')
    rep('a=await WebAssembly.instantiate(i,{...o,wasi_unstable:_.wasiImport,wasi_snapshot_preview1:_.wasiImport});return s.current=a,{exitCode:_.start(a),stdout:t.stdout.getText(),stderr:t.stderr.getText()}}',
        'W=self.__bdWasi?self.__bdWasi(_):_.wasiImport,a=await WebAssembly.instantiate(i,{...o,wasi_unstable:W,wasi_snapshot_preview1:W});return s.current=a,{exitCode:self.__bdStart?await self.__bdStart(_,a,ln):_.start(a),stdout:t.stdout.getText(),stderr:t.stderr.getText(),files:self.__bdWalk?self.__bdWalk(t.rootDirectory):null}}')
    # read the renamed .gz.wasm files with the page's own sign-in
    rep('credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"', 'credentials:"same-origin",redirect:"follow"', s.count('credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"') or 1)
    rep('o.pathname.endsWith(".gz")', '(o.pathname.endsWith(".gz")||o.pathname.endsWith(".gz.wasm"))')
    # C files in a C++ project (and the other way round) must not get the other language's -std
    rep('language:te.path===N?_:te.path.endsWith(".c")?"C":"CPP",compileArgs:a,', 'language:te.path===N?_:te.path.endsWith(".c")?"C":"CPP",compileArgs:te.path.endsWith(".c")===N.endsWith(".c")?a:a.filter(x=>!/^-std=/.test(x)),')
    s = s.replace('.wasm.gz"', '.wasm.gz.wasm"').replace('sysroot.tar.gz"', 'sysroot.tar.gz.wasm"')
elif kind == "java":
    rep('o.clearSourceFiles(),o.addSourceFile("Main.java",t)', 'o.clearSourceFiles(),(typeof t=="string"?o.addSourceFile("Main.java",t):t.forEach(f=>o.addSourceFile(f.path,f.code)))')
    rep('v.readStdin=()=>o<s.length?s[o++]:-1', 'v.readStdin=self.__bdReadStdin||(()=>o<s.length?s[o++]:-1)')
    rep('v.putcharStdout=T=>{c+=String.fromCharCode(T&65535)}', 'v.putcharStdout=T=>{c+=String.fromCharCode(T&65535);self.__bdPut&&self.__bdPut(T,1)}')
    rep('v.putcharStderr=T=>{i+=String.fromCharCode(T&65535)}', 'v.putcharStderr=T=>{i+=String.fromCharCode(T&65535);self.__bdPut&&self.__bdPut(T,2)}')
    rep('Me=3e4', 'Me=1/0')
    # files: start each run from the project's files, and hand back what the program wrote
    rep('async function mt(t,e,r="posix"){await it(),', 'async function mt(t,e,r="posix"){await it(),N.clear();for(const f of self.__bdFiles||[])N.set(f.path,typeof f.contents=="string"?new TextEncoder().encode(f.contents):f.contents);')
    rep('return{stdout:c,stderr:x==null?i:', 'return{files:[...N].map(([k,q])=>({path:k,contents:q})),stdout:c,stderr:x==null?i:')
    rep('let{stdout:x,stderr:k,runMs:b,error:v}=await mt(g,r,s);return{ok:v==null,', 'self.__bdLastWasm=g;let{stdout:x,stderr:k,runMs:b,error:v,files:F}=await mt(g,r,s);return{files:F,ok:v==null,')
    # run the program again without compiling (for answering input by running again)
    rep('if(e==="run")try{', 'if(e==="rerun")try{let r=await mt(self.__bdLastWasm,"",t.data.platform||"posix");self.postMessage({type:"result",ok:r.error==null,exitCode:r.error==null?0:1,stdout:r.stdout,stderr:r.stderr,files:r.files,error:r.error,runMs:r.runMs})}catch(r){self.postMessage({type:"result",ok:!1,error:String(r&&r.message||r),exitCode:1})}if(e==="run")try{')
else:
    sys.exit("unknown kind")
open(path, "w", encoding="utf-8").write(s)
