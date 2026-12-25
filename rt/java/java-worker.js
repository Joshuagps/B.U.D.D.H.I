/* B.U.D.D.H.I. terminal for code runners (runs inside the background workers).
   - streams what a program prints to the page, a few times a second
   - reads a line of input while the program runs:
       "jspi":   the program pauses (WebAssembly JSPI) until you type the answer
       "sab":    the worker waits on shared memory until you type the answer
       "replay": the program stops, and runs again from the start with your answers
   - turns drawing commands (ESC ] B D ; name TAB args BEL) into pictures for the Graphics tab */
(function () {
  "use strict";
  const enc = new TextEncoder(), dec = new TextDecoder();
  class NeedInput extends Error { constructor() { super("BUDDHI_NEEDS_INPUT"); this.name = "NeedInput"; } }
  const post = m => self.postMessage(m);
  const BD = self.BD = {
    NeedInput, mode: "replay", inputs: [], needInput: false, waiting: null,
    sab: null, ctrl: null, data: null,
    events: [], size: 0, last: 0, esc: "", outBytes: 0, limitHit: false,
  };
  BD.configure = cfg => {
    BD.mode = cfg.mode || "replay";
    BD.inputs = (cfg.inputs || []).slice();
    BD.needInput = false; BD.esc = ""; BD.events = []; BD.size = 0; BD.outBytes = 0; BD.limitHit = false;
    if (cfg.sab) { BD.sab = cfg.sab; BD.ctrl = new Int32Array(cfg.sab, 0, 2); BD.data = new Uint8Array(cfg.sab, 8); }
    if (BD.mode === "replay") {
      // the same "random" numbers on every run, so running again with your answers gives the same program
      let a = (cfg.seed >>> 0) || 1234567;
      Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    }
  };
  function push(ev, size) {
    BD.events.push(ev); BD.size += size;
    const now = performance.now();
    if (BD.size > 16384 || now - BD.last > 40) BD.flush();
  }
  function text(s, fd) {
    if (!s) return;
    BD.outBytes += s.length;
    if (BD.outBytes > 4e6) {             // stop runaway output from freezing the page
      if (!BD.limitHit) { BD.limitHit = true; push({ t: "o", fd: 2, s: "\n[Too much output — B.U.D.D.H.I. stopped showing it]\n" }, 60); }
      return;
    }
    const e = BD.events[BD.events.length - 1];
    if (e && e.t === "o" && e.fd === fd) { e.s += s; BD.size += s.length; const now = performance.now(); if (BD.size > 16384 || now - BD.last > 40) BD.flush(); }
    else push({ t: "o", fd, s }, s.length);
  }
  const num = v => (v !== "" && !isNaN(v) ? +v : v);
  BD.drawText = cmd => { const parts = cmd.split("\t"); BD.draw([parts[0], ...parts.slice(1).map(num)]); };
  BD.draw = c => push({ t: "g", c }, 32);
  BD.write = (s, fd = 1) => {
    s = String(s);
    if (fd === 1 || fd === 2) {
      s = BD.esc + s; BD.esc = "";
      let i;
      while ((i = s.indexOf("\x1b]BD;")) >= 0) {
        const j = s.indexOf("\x07", i);
        if (j < 0) { BD.esc = s.slice(i); s = s.slice(0, i); break; }
        text(s.slice(0, i), fd);
        BD.drawText(s.slice(i + 5, j));
        s = s.slice(j + 1);
      }
      // a lone ESC at the end may be the start of a drawing command
      if (s.endsWith("\x1b") || s.endsWith("\x1b]") || s.endsWith("\x1b]B") || s.endsWith("\x1b]BD")) {
        const k = s.lastIndexOf("\x1b"); BD.esc = s.slice(k) + BD.esc; s = s.slice(0, k);
      }
    }
    text(s, fd);
  };
  BD.flush = () => {
    if (BD.events.length) { post({ type: "ev", list: BD.events }); BD.events = []; BD.size = 0; }
    BD.last = performance.now();
  };
  BD.finish = () => { if (BD.esc) { text(BD.esc, 1); BD.esc = ""; } BD.flush(); };

  /* input */
  BD.readLineSync = () => {
    BD.flush();
    if (BD.inputs.length) return BD.inputs.shift();
    if (BD.mode === "sab" && BD.ctrl) {
      Atomics.store(BD.ctrl, 0, 0);
      post({ type: "need-input" });
      Atomics.wait(BD.ctrl, 0, 0);
      const n = Atomics.load(BD.ctrl, 1);
      return n < 0 ? null : dec.decode(BD.data.slice(0, n));
    }
    BD.needInput = true;
    throw new NeedInput();
  };
  BD.readLineAsync = () => {
    BD.flush();
    if (BD.inputs.length) return Promise.resolve(BD.inputs.shift());
    post({ type: "need-input" });
    return new Promise(r => { BD.waiting = r; });
  };
  BD.sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
  self.addEventListener("message", e => {
    const d = e.data;
    if (d && d.type === "stdin" && BD.waiting) { const w = BD.waiting; BD.waiting = null; w(d.text); }
  });
  BD.isNeedInput = e => BD.needInput || (e && (e.name === "NeedInput" || /BUDDHI_NEEDS_INPUT/.test(String(e && e.message || e))));
  BD.encode = s => enc.encode(s);
  BD.decode = b => dec.decode(b);
})();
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
(()=>{var Ee=Object.create;var re=Object.defineProperty;var Oe=Object.getOwnPropertyDescriptor;var We=Object.getOwnPropertyNames;var Je=Object.getPrototypeOf,De=Object.prototype.hasOwnProperty;var ue=t=>{throw TypeError(t)};var Pe=(t,e,r)=>e in t?re(t,e,{enumerable:!0,configurable:!0,writable:!0,value:r}):t[e]=r;var Re=(t=>typeof require!="undefined"?require:typeof Proxy!="undefined"?new Proxy(t,{get:(e,r)=>(typeof require!="undefined"?require:e)[r]}):t)(function(t){if(typeof require!="undefined")return require.apply(this,arguments);throw Error('Dynamic require of "'+t+'" is not supported')});var Be=(t,e,r,s)=>{if(e&&typeof e=="object"||typeof e=="function")for(let o of We(e))!De.call(t,o)&&o!==r&&re(t,o,{get:()=>e[o],enumerable:!(s=Oe(e,o))||s.enumerable});return t};var Ne=(t,e,r)=>(r=t!=null?Ee(Je(t)):{},Be(e||!t||!t.__esModule?re(r,"default",{value:t,enumerable:!0}):r,t));var Z=(t,e,r)=>Pe(t,typeof e!="symbol"?e+"":e,r),fe=(t,e,r)=>e.has(t)||ue("Cannot "+r);var Q=(t,e,r)=>(fe(t,e,"read from private field"),r?r.call(t):e.get(t)),me=(t,e,r)=>e.has(t)?ue("Cannot add the same private member more than once"):e instanceof WeakSet?e.add(t):e.set(t,r),pe=(t,e,r,s)=>(fe(t,e,"write to private field"),s?s.call(t,r):e.set(t,r),r);var de=new Map,$e=/.+:wasm-function\[[0-9]+]:0x([0-9a-f]+).*/;function X(t){let e=de.get(t);return typeof e=="undefined"&&(e=new Function("return "+t+";"),de.set(t,e)),e()}function Le(t,e){new Function("value",t+" = value;")(e)}function ge(t,e,r){let s={exports:null,userExports:e,stackDeobfuscator:null};return r||Ue(t),Ve(t),ze(t),qe(t,s),He(t),Ze(t,s,r),t.teavmMath=Math,{supplyExports(o){s.exports=o},supplyStackDeobfuscator(o){s.stackDeobfuscator=o}}}var J=Symbol("javaException"),we,ye,D,be,he=(be=class extends(ye=Error,we=J,ye){constructor(e,r){super();me(this,D);Z(this,we);pe(this,D,e),this[J]=r,e.exports["teavm.setJsException"](r,this)}get message(){let e=Q(this,D).exports["teavm.exceptionMessage"],r=Q(this,D).exports["teavm.stringToJs"],s=Q(this,D).exports["teavm.exceptionToString"];if(typeof r=="function"){if(typeof e=="function"){let o=e(this[J]);if(o!=null)return r(o)}if(typeof s=="function"){let o=s(this[J]);if(o!=null)return r(o)}}return"(could not fetch message)"}},D=new WeakMap,be);function Ue(t){t["wasm:js-string"]={fromCharCode:e=>String.fromCharCode(e),fromCharCodeArray:()=>{throw new Error("Not supported")},intoCharCodeArray:()=>{throw new Error("Not supported")},concat:(e,r)=>e+r,charCodeAt:(e,r)=>e.charCodeAt(r),length:e=>e.length,substring:(e,r,s)=>e.substring(r,s)}}function Ve(t){t.teavmDate={currentTimeMillis:()=>new Date().getTime(),dateToString:e=>new Date(e).toString(),getYear:e=>new Date(e).getFullYear(),setYear(e,r){let s=new Date(e);return s.setFullYear(r),s.getTime()},getMonth:e=>new Date(e).getMonth(),setMonth(e,r){let s=new Date(e);return s.setMonth(r),s.getTime()},getDate:e=>new Date(e).getDate(),setDate(e,r){let s=new Date(e);return s.setDate(r),s.getTime()},create:(e,r,s,o,c,i)=>new Date(e,r,s,o,c,i).getTime(),createFromUTC:(e,r,s,o,c,i)=>Date.UTC(e,r,s,o,c,i)}}function ze(t){let e="",r="";t.teavmConsole={readStdin(){return-1},putcharStderr(s){s===10?(console.error(e),e=""):e+=String.fromCharCode(s)},putcharStdout(s){s===10?(console.log(r),r=""):r+=String.fromCharCode(s)}}}function V(t,e){return(t-1>>e)+1<<e}async function ve(t,e,r,s){var T,_,W,j,A,q,I,H,L,U,K,M;let o=(T=e.memory)!=null?T:{},c=r?Ke(r):{},i=o.external,p=(_=e.stack)!=null?_:2*(1<<20),l=(W=c.dataSize)!=null?W:0,d=0;for(let n of s){let a=Ye(n.wasmModule),f=(j=a.memorySize)!=null?j:0,u=(A=a.memoryAlignment)!=null?A:1,m=(q=a.tableSize)!=null?q:0,y=(I=a.tableAlignment)!=null?I:1;f>0&&(l=V(l,u),n.memoryOffset=l,l+=f),m>0&&(d=V(d,y),n.tableOffset=d,d+=m)}let w=-1,g=-1,x=-1;s.length>0&&(l=V(l,4),w=l,g=l,l+=p,l=V(l,4),x=l);let k=o.maxSize;l=V(l,8);let b=l;if(!i){let n=(H=c.min)!=null?H:0;l+=n,l=Math.max(l,(L=o.minSize)!=null?L:0);let a=(K=(U=o.shared)!=null?U:c.shared)!=null?K:!1;k!=null||(k=(1<<31)-1|0);let f=Math.max(n,s.length===0?1:256),u=a?f:(k-1>>16)+1;i=new WebAssembly.Memory({shared:a,initial:f,maximum:u})}let v=d>0?new WebAssembly.Table({initial:d,element:"anyfunc"}):null;t.env={memory:i},t.teavmMemory={linearMemory(){return i.buffer},notifyHeapResized:(M=o.onResize)!=null?M:function(){},heapOffset:new WebAssembly.Global({value:"i32",mutable:!1},b),maxSize:new WebAssembly.Global({value:"i32",mutable:!1},k)};let F={malloc:null,free:null,realloc:null};return await Promise.all(s.map(async({name:n,wasmModule:a,jsLoader:f,tableOffset:u,memoryOffset:m})=>{let y=await f({wasmMemory:i,instantiateWasm(S,C){S.env={memory:i,malloc:E=>F.malloc(E),free:E=>F.free(E),realloc:(E,Ce)=>F.realloc(E,Ce),__indirect_function_table:v,__memory_base:new WebAssembly.Global({value:"i32",mutable:!1},m!=null?m:0),__table_base:new WebAssembly.Global({value:"i32",mutable:!1},u!=null?u:0),__stack_pointer:new WebAssembly.Global({value:"i32",mutable:!0},w)},S["GOT.mem"]={__stack_low:new WebAssembly.Global({value:"i32",mutable:!0},g),__stack_high:new WebAssembly.Global({value:"i32",mutable:!0},x)},WebAssembly.instantiate(a,S).then(C)}}),h={};for(let{name:S,kind:C}of WebAssembly.Module.exports(a))if(C==="function"){let E=y["_"+S];typeof E=="function"&&(h[S]=E)}t[n]=h})),F}var Ge=class{constructor(t){Z(this,"ptr",0);Z(this,"array");this.array=t}readVarInt(){let t=0,e=0;for(;;){let r=this.array[this.ptr++];if(t|=(r&127)<<e,(r&128)===0)return t;e+=7}}};function Ye(t){let e=WebAssembly.Module.customSections(t,"dylink.0");if(e.length!==1)return{};let r=new Ge(new Int8Array(e[0])),s={};for(;r.ptr<r.array.length;){let o=r.array[r.ptr++],c=r.ptr+r.readVarInt();switch(o){case 1:s.memorySize=r.readVarInt(),s.memoryAlignment=r.readVarInt(),s.tableSize=r.readVarInt(),s.tableAlignment=r.readVarInt();break}r.ptr=c}return s}function qe(t,e){let r=new FinalizationRegistry(o=>{let c=e.exports["teavm.reportGarbageCollectedValue"];typeof c!="undefined"&&c(o.queue,o.ref)}),s=new FinalizationRegistry(o=>{var i;let c=(i=e.exports)==null?void 0:i["teavm.reportGarbageCollectedString"];typeof c=="function"&&c(o)});t.teavm={createWeakRef(o,c,i){return i!==null&&r.register(o,{ref:c,queue:i}),new WeakRef(o)},deref:o=>{let c=o.deref();return c!==void 0?c:null},createStringWeakRef(o,c){return s.register(o,c),new WeakRef(o)},stringDeref:o=>o.deref(),takeStackTrace(o){var p;let c=(p=new Error().stack)!=null?p:"",i=[];for(let l of c.split(`
`)){let d=$e.exec(l);d!==null&&d.length>=2&&i.push(parseInt(d[1],16))}return{getStack(){let l;if(e.stackDeobfuscator)try{l=e.stackDeobfuscator(i)}catch(d){console.warn("Could not deobfuscate stack",d)}if(!l)l=i.map(d=>({className:"java.lang.Throwable$FakeClass",method:"fakeMethod",file:"Throwable.java",line:d}));else if(o!==null){l.length>0&&l[0].className==="java.lang.Throwable"&&l[0].method==="fillInStackTrace"&&l.shift();let d=-1;for(let w=0;w<l.length&&l[w].method==="<init>";++w)if(l[w].className===o){d=w+1;break}d>=0&&l.splice(0,d)}return l}}},decorateException(o){new he(e,o)}}}function He(t){t.teavmAsync={offer(e,r,s){let o=Math.max(0,s-Date.now());return setTimeout(()=>{r(e)},o)},kill(e){clearTimeout(e)}}}function Ke(t){let e=WebAssembly.Module.customSections(t,"teavm.memoryRequirements");return e.length!==1?{}:JSON.parse(new TextDecoder().decode(e[0]))}function Ze(t,e,r){let s=Symbol("javaObject"),o=Symbol("functions"),c=Symbol("functionOrigin"),i=Symbol("wrapperCallMarker"),p=new WeakMap,l=new WeakMap,d=new Map,w=new FinalizationRegistry(n=>d.delete(n)),g=new WeakMap,x=2463534242,k=()=>{let n=x;return n^=n<<13,n^=n>>>17,n^=n<<5,x=n,n};function b(n){return n}function v(n){let a="",f=n.charAt(0);a+=F(f)?f:"_";for(let u=1;u<n.length;++u){let m=n.charAt(u);a+=T(m)?m:"_"}return a}function F(n){return n>="A"&&n<="Z"||n>="a"&&n<="z"||n==="_"||n==="$"}function T(n){return F(n)||n>="0"&&n<="9"}function _(n,a,f){n===null?Le(a,f):n[a]=f}function W(n){if(n instanceof WebAssembly.Exception){let a=e.exports["teavm.javaException"],f=e.exports["teavm.getJsException"];if(n.is(a)){let u=n.getArg(a,0),m=q(u);if(m!==null)return m;let y=f(u);return typeof y=="undefined"&&(y=new he(e,u)),y}}return n}function j(n){return J in n?n[J]:e.exports["teavm.js.wrapException"](n)}function A(n){throw e.exports["teavm.js.throwException"](j(n)),n}function q(n){return e.exports["teavm.js.extractException"](n)}function I(n){throw W(n)}function H(n,a){try{return n!==null?n[a]:X(a)}catch(f){A(f)}}function L(n,a){let f=[],u=[];for(let y=0;y<n.length;++y){let h="p"+y;f.push(h),u.push(h)}if(a){let y=u.length-1;u[y]="..."+u[y]}let m=u.join(", ");return new Function("rethrowJavaAsJs","fn",`return function(${m}) {
    try {
        return fn(${f.join(", ")});
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};`)(I,n)}function U(n,a){return new Function("constructor",`return function ${n}(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}
`)(a)}t.teavmJso={stringBuiltinsSupported:()=>r,isUndefined:n=>typeof n=="undefined",emptyArray:()=>[],appendToArray:(n,a)=>n.push(a),unwrapBoolean:n=>n?1:0,wrapBoolean:n=>!!n,getProperty:H,setProperty:_,setPropertyPure:_,global(n){try{return X(n)}catch(a){A(a)}},createClass(n,a,f){n=v(n!=null?n:"JavaObject");let u,m=U(n,function(h,S){if(h===i)u.call(this,S);else{if(f===null)throw new Error("This class can't be instantiated directly");try{return f.apply(null,arguments)}catch(C){I(C)}}});a===null?u=function(h){this[s]=h,this[o]=null}:u=function(h){a.call(this,h)},m.prototype=Object.create(a?a.prototype:Object.prototype),m.prototype.constructor=m;let y=U(n,function(h){return m.call(this,i,h)});return y[i]=m,y.prototype=m.prototype,y},exportClass(n){return n[i]},defineMethod(n,a,f,u){let m=[],y=[];for(let S=1;S<f.length;++S){let C="p"+S;m.push(C),y.push(C)}if(u){let S=y.length-1;y[S]="..."+y[S]}let h=y.join(", ");n.prototype[a]=new Function("rethrowJavaAsJs","fn",`return function(${h}) {
    try {
        return fn(${["this",...m].join(", ")});
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};`)(I,f)},defineStaticMethod(n,a,f,u){n[a]=L(f,u)},defineFunction:L,defineProperty(n,a,f,u){let m={get(){try{return f(this)}catch(y){I(y)}}};u!==null&&(m.set=function(y){try{u(this,y)}catch(h){I(h)}}),Object.defineProperty(n.prototype,a,m)},defineStaticProperty(n,a,f,u){let m={get(){try{return f()}catch(y){I(y)}}};u!==null&&(m.set=function(y){try{u(y)}catch(h){I(h)}}),Object.defineProperty(n,a,m)},javaObjectToJS(n,a){if(n===null)return null;let f=p.get(n);if(typeof f!="undefined"){let m=f.deref();if(typeof m!="undefined")return m}let u=new a(n);return p.set(n,new WeakRef(u)),u},unwrapJavaObject(n){return n[s]},asFunction(n,a){if(n==null)return null;let f=n[o];f===null&&(f=Object.create(null),n[o]=f);let u=f[a];return typeof u!="function"&&(u=function(){return n[a].apply(n,arguments)},u[c]=n,f[a]=u),u},functionAsObject(n,a){if(n==null)return null;let f=n[c];if(typeof f!="undefined"){let u=f[o];if(u!==void 0&&u[a]===n)return f}return{[a]:function(...u){try{return n(...u)}catch(m){I(m)}}}},wrapObject(n){var a,f;if(n===null)return null;if(typeof n=="object"||typeof n=="function"||typeof n=="symbol"){let m=n[s];return typeof m=="object"||(m=(a=l.get(n))==null?void 0:a.deref(),m!==void 0)||(m=e.exports["teavm.jso.createWrapper"](n),l.set(n,new WeakRef(m))),m}else{let u=(f=d.get(n))==null?void 0:f.deref();return u!==void 0||(u=e.exports["teavm.jso.createWrapper"](n),d.set(n,new WeakRef(u)),w.register(u,n)),u}},isPrimitive:(n,a)=>typeof n===a||n===null,instanceOf:(n,a)=>n instanceof a,instanceOfOrNull:(n,a)=>n===null||n instanceof a,sameRef:(n,a)=>n===a,hashCode:n=>{if(typeof n=="object"||typeof n=="function"||typeof n=="symbol"){let a=g.get(n);return typeof a=="number"||(a=k(),g.set(n,a)),a}else return typeof n=="number"?n|0:typeof n=="bigint"?Number(BigInt.asIntN(32,n)):typeof n=="boolean"&&n?1:0},apply:(n,a,f)=>{try{return n===null?X(a)(...f):n[a](...f)}catch(u){A(u)}},concatArray:(n,a)=>[...n,...a],getJavaException:n=>n[J],getJSException:n=>{let a=e.exports["teavm.getJsException"];return a(n)},jsExports:()=>e.userExports};for(let n of["wrapByte","wrapShort","wrapChar","wrapInt","wrapLong","wrapFloat","wrapDouble","unwrapByte","unwrapShort","unwrapChar","unwrapInt","unwrapLong","unwrapFloat","unwrapDouble"])t.teavmJso[n]=b;function K(n){try{return n()}catch(a){A(a)}}let M=[];for(let n=0;n<32;++n){let a=M.length===0?"":M.join(", "),f=[...M,"body"].join(", ");t.teavmJso["createFunction"+n]=new Function("wrapCallFromJavaToJs",...M,"body",`return new Function('wrapCallFromJavaToJs', ${f}).bind(this, wrapCallFromJavaToJs);`).bind(null,K),t.teavmJso["bindFunction"+n]=(u,...m)=>u.bind(null,...m),t.teavmJso["callFunction"+n]=new Function("rethrowJsAsJava","fn",...M,`try {
    return fn(${a});
} catch (e) {
    rethrowJsAsJava(e);
}`).bind(null,A),t.teavmJso["callMethod"+n]=new Function("rethrowJsAsJava","getGlobalName","instance","method",...M,`try {
    return instance !== null
        ? instance[method](${a})
        : getGlobalName(method)(${a});
} catch (e) {
    rethrowJsAsJava(e);
}`).bind(null,A,X),t.teavmJso["construct"+n]=new Function("rethrowJsAsJava","constructor",...M,`try {
    return new constructor(${a});
} catch (e) {
    rethrowJsAsJava(e);
}`).bind(null,A),t.teavmJso["arrayOf"+n]=new Function(...M,"return ["+a+"]"),M.push("p"+(n+1))}}async function Qe(t,e){let r=[],s={};for(let{module:o,name:c}of Xe(t)){if(o in e)continue;let i=s[o];if(i===void 0){let p=[];i=p,s[o]=i,r.push((async()=>{let l=await import(o),d={};for(let w of p){let g=w==="__self__"?l:l[w];d[w]=new WebAssembly.Global({value:"externref",mutable:!1},g)}e[o]=d})())}i.push(c)}r.length!==0&&await Promise.all(r)}function Xe(t){let e=WebAssembly.Module.customSections(t,"teavm.imports");return e.length!==1?WebAssembly.Module.imports(t).filter(r=>r.kind==="global"):JSON.parse(new TextDecoder().decode(e[0]))}async function xe(t,e){var T,_,W;e||(e={});let r=e.nodejs||typeof process!="undefined",s=(T=e.emscriptenModules)!=null?T:{},o=(_=e.stackDeobfuscator)!=null?_:{},c=(W=o.infoLocation)!=null?W:"auto",i=Ae(t,r),[p,l,d,w]=await Promise.all([o.enabled?et(t,o,r):Promise.resolve(null),i,nt(t,c,o,r),rt(s,r)]),g={},x={},k=ge(g,x,await ke()),b=await ve(g,e,l,w);typeof e.installImports!="undefined"&&e.installImports(g),typeof globalThis!="undefined"&&typeof globalThis.__teavmInstallFileImports=="function"&&globalThis.__teavmInstallFileImports(g),e.noAutoImports||await Qe(l,g);let v=await WebAssembly.instantiate(l,g);if(b.malloc=v.exports["teavm.malloc"],b.free=v.exports["teavm.free"],b.realloc=v.exports["teavm.realloc"],k.supplyExports(v.exports),p){let A=tt(c==="auto"||c==="embedded"?l:null,d,p);A!==null&&k.supplyStackDeobfuscator(A)}let F={exports:x,instance:v,module:l};typeof globalThis!="undefined"&&(globalThis.__teavmActiveProgram=F);for(let j in v.exports){let A=v.exports[j];A instanceof WebAssembly.Global&&Object.defineProperty(x,j,{get:()=>A.value})}return F}async function Ae(t,e){if(typeof t!="string")return await WebAssembly.compile(t,{builtins:["js-string"]});let[r,s]=await Se(t,e),o=await WebAssembly.compileStreaming(r,{builtins:["js-string"]});return s(),o}var oe=null;function ke(){return oe===null&&(oe=(async()=>{let t=new Int8Array([0,97,115,109,1,0,0,0,1,7,1,96,1,127,1,100,111,2,31,1,14,119,97,115,109,58,106,115,45,115,116,114,105,110,103,12,102,114,111,109,67,104,97,114,67,111,100,101,0,0,3,1,0,5,4,1,1,0,0,7,10,1,6,109,101,109,111,114,121,2,0,10,-127,-128,-128,0,0]);try{let e=new Response(t,{headers:{"Content-Type":"application/wasm"}}),r=await WebAssembly.compileStreaming(e,{builtins:["js-string"]});return await WebAssembly.instantiate(r,{}),!0}catch(e){return!1}})()),oe}async function et(t,e,r){var s;if(typeof t!="string"&&!e.path)return null;try{let o={},c=await Ae((s=e.path)!=null?s:`${t}-deobfuscator.wasm`,r),i=ge(o,{},await ke());await ve(o,{},c,[]);let p=await WebAssembly.instantiate(c,o);return i.supplyExports(p.exports),p}catch(o){return console.warn("Could not load deobfuscator",o),null}}async function Se(t,e){if(e){let s=await(await Fe()).open(t,"r"),o=await s.readableWebStream();return[new Response(o,{headers:{"Content-Type":"application/wasm"}}),()=>s.close()]}else return[await fetch(t),()=>{}]}var se;async function Fe(){return se||(se=import("node:fs/promises")),await se}function tt(t,e,r){let s=null,o=!1;function c(){if(!o){if(o=!0,e!==null)try{s=r.exports.createFromExternalFile.value(e)}catch(i){console.warn("Could not load create deobfuscator",i)}if(s==null&&t!==null)try{s=r.exports.createForModule.value(t)}catch(i){console.warn("Could not create deobfuscator from module data",i)}}}return i=>(c(),s!==null?s.deobfuscate(i):[])}async function nt(t,e,r,s){var i;if(!r.enabled||typeof t!="string"&&!r.externalInfoPath||e!=="auto"&&e!=="external")return null;if(typeof r.externalInfoPath=="object"&&r.externalInfoPath instanceof Int8Array)return r.externalInfoPath;let o=(i=r.externalInfoPath)!=null?i:t+".teadbg",c;if(s)c=(await(await Fe()).readFile(o)).buffer;else{let p=await fetch(o);if(!p.ok)return null;c=await p.arrayBuffer()}return new Int8Array(c)}async function rt(t,e){let r=Object.entries(t);return Promise.all(r.map(async([s,{pathToJs:o,pathToWasm:c}])=>{let[i,p]=await Se(c,e),[l,d]=await Promise.all([import(o),WebAssembly.compileStreaming(i)]),w={name:s,jsLoader:l.default,wasmModule:d};return p(),w}))}var Te=xe,Me=1/0,z=null,B=[],Ie="";async function ot(t){Ie=t,z=(await Te(t+"compiler.wasm")).exports.createCompiler();let r=new Int8Array(await(await fetch(t+"compile-classlib-teavm.bin.wasm")).arrayBuffer()),s=new Int8Array(await(await fetch(t+"runtime-classlib-teavm.bin.wasm")).arrayBuffer());z.setSdk(r),z.setTeaVMClasslib(s),z.onDiagnostic(o=>{let c=o,i=p=>{try{let l=c[p];return typeof l=="string"||typeof l=="number"?l:l==null?null:String(l)}catch(l){return null}};B.push({type:i("type"),severity:i("severity"),fileName:i("fileName"),lineNumber:i("lineNumber"),message:i("message")})})}var le=new Map,N=new Map,st=0,_e="livecodes.java.files",ce=!1,at="livecodes-java",$="files";function je(){return new Promise(t=>{try{let e=indexedDB.open(at,1);e.onupgradeneeded=()=>{e.result.objectStoreNames.contains($)||e.result.createObjectStore($)},e.onsuccess=()=>t(e.result),e.onerror=()=>t(null)}catch(e){t(null)}})}var ne=null;async function it(){if(ne=null,!ce)return;let t=await je();if(t)try{ne=await new Promise(e=>{let r=t.transaction($,"readonly").objectStore($).get(_e);r.onsuccess=()=>e(typeof r.result=="string"?r.result:null),r.onerror=()=>e(null)})}finally{t.close()}}function lt(t){ce&&je().then(e=>{if(e)try{e.transaction($,"readwrite").objectStore($).put(t,_e)}finally{e.close()}})}var ct=new TextEncoder,ut=new TextDecoder;function R(t){return t==null?new Uint8Array(0):t instanceof Uint8Array?t:t instanceof Int8Array?new Uint8Array(t.buffer,t.byteOffset,t.byteLength):ArrayBuffer.isView(t)?new Uint8Array(t.buffer,t.byteOffset,t.byteLength):t instanceof ArrayBuffer?new Uint8Array(t):new Uint8Array(0)}var O=t=>ut.decode(R(t));function G(t){let e=t!=null?t:new Uint8Array(0),r=new Int8Array(e.length+1);return r[0]=0,r.set(e,1),r}function Y(t){var s;let e=ct.encode(String((s=t==null?void 0:t.message)!=null?s:t)),r=new Int8Array(e.length+1);return r[0]=1,r.set(e,1),r}function P(t){let e=++st;return le.set(e,t),e}var ae=t=>{var e;return(e=le.get(t|0))!=null?e:Y(new Error("file operation result was released"))},ee=()=>G(new Uint8Array(0));function te(t,e){var c,i,p,l,d;let r=globalThis.__teavmActiveProgram,s=(c=r==null?void 0:r.wasmProgram)!=null?c:r,o=(d=(i=s==null?void 0:s.exports)==null?void 0:i.teavm_file_open_complete)!=null?d:(l=(p=s==null?void 0:s.instance)==null?void 0:p.exports)==null?void 0:l.teavm_file_open_complete;typeof o=="function"&&o(t|0,e|0)}function ft(t){let e={};e.loadFileSystem=()=>ne,e.saveFileSystem=o=>{typeof o=="string"&&(ne=o,lt(o))},e.setActiveProgram=o=>{globalThis.__teavmActiveProgram=o},e.errorResult=o=>Y(o),e.storeOperationBytes=o=>P(R(o)),e.operationBytes=o=>typeof o=="number"?ae(o):R(o),e.operationByteLength=o=>ae(o).length|0,e.operationByteAt=(o,c)=>ae(o)[c|0]|0,e.releaseOperationBytes=o=>{le.delete(o|0)};let r=(o,c)=>{let i=O(o),p=O(c)||"read",l=N.get(i);return l?G(l):p==="write"||p==="append"?G(new Uint8Array(0)):Y(new Error(`File not found: ${i}`))};e.open=r,e.openAsyncStart=(o,c,i)=>{let p=O(c),l=O(i)||"read",d=N.get(p);if(d||l==="write"||l==="append"){te(o,P(G(d!=null?d:new Uint8Array(0))));return}fetch(p).then(w=>w.ok?w.arrayBuffer():Promise.reject(new Error(`File not found: ${p}`)),()=>Promise.reject(new Error(`File not found: ${p}`))).then(w=>te(o,P(G(new Uint8Array(w)))),w=>te(o,P(Y(w))))},e.write=(o,c)=>(N.set(O(o),R(c)),ee()),e.writeSync=(o,c)=>(N.set(O(o),R(c)),P(ee())),e.close=(o,c,i)=>(i!=null&&N.set(O(o),R(i)),ee()),e.closeSync=(o,c,i)=>(i!=null&&N.set(O(o),R(i)),P(ee()));let s=o=>{te(o,P(Y(new Error("assets are not supported"))))};e.loadImageAsyncStart=o=>s(o),e.loadFontAsyncStart=o=>s(o),t.teavmFile=e,globalThis.teavmFile=e}async function mt(t,e,r="posix"){await it(),N.clear();for(const f of self.__bdFiles||[])N.set(f.path,typeof f.contents=="string"?new TextEncoder().encode(f.contents):f.contents);globalThis.__teavmWindowsPaths=r==="windows";let s=new TextEncoder().encode(e!=null?e:""),o=0,c="",i="",p=await Te(t,{stackDeobfuscator:{enabled:!0,infoLocation:"embedded",path:Ie+"compiler.wasm-deobfuscator.wasm"},installImports(b){var F;let v=(F=b.teavmConsole)!=null?F:b.teavmConsole={};v.readStdin=self.__bdReadStdin||(()=>o<s.length?s[o++]:-1),v.putcharStdout=T=>{c+=String.fromCharCode(T&65535);self.__bdPut&&self.__bdPut(T,1)},v.putcharStderr=T=>{i+=String.fromCharCode(T&65535);self.__bdPut&&self.__bdPut(T,2)},ft(b)}}),l=p.exports;if(typeof l.main!="function")throw new Error("generated program did not export main()");let d=()=>{let b=p.instance.exports.teavm_stopped;return typeof b=="function"?!!b():!1},w=performance.now(),g=!1,x=null;try{for(l.main([],()=>{g=!0});!g&&!d();){if(performance.now()-w>Me)throw new Error(`program did not finish within ${Me} ms`);await new Promise(b=>setTimeout(b,0))}}catch(b){x=String((b==null?void 0:b.message)||b)}let k=p.instance.exports.teavm_fs_snapshot;if(typeof k=="function")try{k()}catch(b){}return{files:[...N].map(([k,q])=>({path:k,contents:q})),stdout:c,stderr:x==null?i:`${i}${i?`
`:""}${x}`,runMs:performance.now()-w,error:x}}function ie(){return B.filter(t=>t.severity==="error").map(t=>{let{fileName:e,lineNumber:r,message:s}=t;return`${e?`${e}${r?`:${r}`:""}: `:""}${s!=null?s:""}`}).join(`
`)}async function pt(t,e,r,s="posix"){let o=z,c=performance.now();o.clearSourceFiles(),(typeof t=="string"?o.addSourceFile("Main.java",t):t.forEach(f=>o.addSourceFile(f.path,f.code))),B=[];let i=o.compile(),p=performance.now()-c;if(!i)return{ok:!1,compileMs:p,exitCode:1,stdout:"",stderr:ie(),diagnostics:[...B]};let l=performance.now(),d=o.generateWebAssembly({outputName:"app",mainClass:e,optimizationLevel:"SIMPLE"}),w=performance.now()-l;if(!d)return{ok:!1,compileMs:p,generateMs:w,exitCode:1,stdout:"",stderr:ie(),diagnostics:[...B]};let g=o.getWebAssemblyOutputFile("app.wasm");if(!g)return{ok:!1,compileMs:p,generateMs:w,exitCode:1,stdout:"",stderr:ie()||"compiler produced no WebAssembly output",diagnostics:[...B]};self.__bdLastWasm=g;let{stdout:x,stderr:k,runMs:b,error:v,files:F}=await mt(g,r,s);return{files:F,ok:v==null,compileMs:p,generateMs:w,runMs:b,exitCode:v==null?0:1,stdout:x,stderr:k,diagnostics:[...B]}}self.onmessage=async t=>{let{cmd:e}=t.data||{};if(e==="init"){let r=performance.now();try{let s=t.data.baseUrl||(()=>{try{return new URL(".",self.location.href).href}catch(o){throw new Error("java worker: baseUrl is required when loaded from a blob/data URL")}})();ce=t.data.persistFiles===!0,await ot(s),self.postMessage({type:"initialized",initMs:performance.now()-r})}catch(s){self.postMessage({type:"init-error",error:String((s==null?void 0:s.message)||s)})}return}if(e==="rerun")try{let r=await mt(self.__bdLastWasm,"",t.data.platform||"posix");self.postMessage({type:"result",ok:r.error==null,exitCode:r.error==null?0:1,stdout:r.stdout,stderr:r.stderr,files:r.files,error:r.error,runMs:r.runMs})}catch(r){self.postMessage({type:"result",ok:!1,error:String(r&&r.message||r),exitCode:1})}if(e==="run")try{let r=await pt(t.data.source,t.data.mainClass||"Main",t.data.input||"",t.data.platform||"posix");self.postMessage({type:"result",...r})}catch(r){self.postMessage({type:"result",ok:!1,error:String((r==null?void 0:r.message)||r)+`
`+String((r==null?void 0:r.stack)||""),exitCode:1})}};})();
