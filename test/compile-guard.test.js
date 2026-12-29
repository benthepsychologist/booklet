// The compiler's guard (compile/, and the drawing in web/): what neither may ever do, checked by reading their own source.
//   1. One way to the text. The compiler hands a booklet's text to compile/read.js and nowhere else, and read.js takes the
//      engine's reading of it without saved answers. That no file of compile/ or web/ reads the format for itself is held by
//      the one-parse guard (engine/test/parse.test.mjs).
//   2. Every name it borrows exists. Each name compile/ takes from the engine, the drawing or design.js is exported by it,
//      and the fonts, the icons and the formula library are all there. No file of compile/, web/ or engine/core/ opens
//      booklet.html, runs code in a context of node's vm, or loads the tests' harness.
//   3. Records are never handed over. Neither folder reaches saved answers, drafts or the records section.
//   4. It installs nothing and fetches nothing. No package.json or node_modules under compile/ or web/, no module beyond fs,
//      path, crypto, what `npm run build` wrote and its own files, and no network call of any kind. One exception, for drawing
//      diagrams: diagrams.js starts diagrams-run.js, once, with spawnSync and no shell, and nothing else starts a process;
//      diagrams-run.js loads Playwright from the path it is handed (the one require that is not a plain string) and runs
//      Chromium offline, on a page that holds no script of the booklet's, with every request refused.
//   5. It writes only where it is told. Every file write is in compile.js's write() or the report, and never a .md file.
// web/lib/ is a library carried unmodified, and is not read here.
// Run: npm run build && node test/compile-guard.test.js
const fs=require("fs"),path=require("path");
const ROOT=path.join(__dirname,".."),DIR=path.join(ROOT,"compile");
let fails=0;const chk=(n,ok,d)=>{if(!ok)fails++;console.log((ok?"  ok    ":"  FAIL  ")+n+(d!==undefined&&!ok?"   → "+d:""));};

const files=fs.readdirSync(DIR).filter(f=>f.endsWith(".js")).sort();
const srcWhole=Object.fromEntries(files.map(f=>[f,fs.readFileSync(path.join(DIR,f),"utf8")]));
/* script.js's BANNED region names the words 4. forbids, as patterns and nothing else (checked in 6.). Only its own string
   and regular-expression literals are let off the words the checks look for (so the list of banned words is not itself a ban
   hit): neutral() blanks those literals and keeps everything else, so a call such as a fetch(...) written inside the region is
   still seen by every check below. */
const neutral=r=>r.replace(/\/\*[\s\S]*?\*\//g,"").replace(/^\s*\/\/.*$/gm,"").replace(/\/(?:[^\/\\\n]|\\.)+\/[a-z]*/g,"/x/").replace(/"(?:[^"\\]|\\.)*"/g,'""');
const BAN_A="/* BANNED\n",BAN_B="/* /BANNED */",sj=srcWhole["script.js"]||"";
const banA=sj.indexOf(BAN_A),banB=sj.indexOf(BAN_B);
const banRegion=banA>=0&&banB>banA?sj.slice(banA,banB+BAN_B.length):"";
const src={...srcWhole,...(banRegion?{"script.js":sj.slice(0,banA)+neutral(banRegion)+sj.slice(banB+BAN_B.length)}:{})};
/* the code without its comments: block comments, and line comments that start a line (the compiler writes no other kind) */
const code=Object.fromEntries(files.map(f=>[f,src[f].replace(/\/\*[\s\S]*?\*\//g,"").replace(/^\s*\/\/.*$/gm,"")]));
const allCode=files.map(f=>code[f]).join("\n");
const strip=t=>t.replace(/\/\*[\s\S]*?\*\//g,"").replace(/^\s*\/\/.*$/gm,"");
const WEB=path.join(ROOT,"web"),webFiles=fs.readdirSync(WEB).filter(f=>f.endsWith(".ts")).sort();
const CORE=path.join(ROOT,"engine","core"),coreFiles=fs.readdirSync(CORE).filter(f=>f.endsWith(".ts")).sort();
const webCode=Object.fromEntries(webFiles.map(f=>["web/"+f,strip(fs.readFileSync(path.join(WEB,f),"utf8"))]));
const coreCode=Object.fromEntries(coreFiles.map(f=>["engine/core/"+f,strip(fs.readFileSync(path.join(CORE,f),"utf8"))]));
chk("compile/ holds the files the compiler is made of",["built.js","compile.js","data.js","design.js","diagrams-run.js","diagrams.js","draw.js","html.js","read.js","renderer.js","script.js","views.js","theme.js"].every(f=>files.includes(f)),files.join(", "));

/* ---- 1. one way to the text ---- */
chk("draw.js takes where a link goes from the drawing's linkHooks",/R\.linkHooks\(/.test(code["draw.js"]));
/* the booklet's text goes to the reading and nowhere else: compile.js reads an input file in one place, parseInput, whose
   only job is to hand the text to X.parse */
const reads=(code["compile.js"].match(/readFileSync\(input\.file/g)||[]).length;
chk("compile.js reads a booklet file in exactly one place",reads===1,reads);
chk("…and that place hands the text straight to the reading, with the booklet's own folder (where its data files are), or none when it has none",/const parseInput=\(X,input\)=>X\.parse\(input\.text!=null\?input\.text:fs\.readFileSync\(input\.file,"utf8"\),\{dir:input\.dir\|\|\(input\.file\?path\.dirname\(input\.file\):null\)\}\);/.test(code["compile.js"]));
chk("read.js alone asks the engine to read a booklet, once, without its saved answers",
  files.filter(f=>/\bparseBooklet\b/.test(code[f])).join()==="read.js"&&(code["read.js"].match(/\bparseBooklet\(/g)||[]).length===1&&/E\.parseBooklet\(own,\{answers:false,asPage:true\}\)/.test(code["read.js"]));
chk("draw.js and html.js read no file at all",!/\bfs\b|readFileSync/.test(code["draw.js"]+code["html.js"]));

/* ---- 2. every borrowed name exists ---- */
const RENDERER=require("../compile/renderer.js");
const ENGINE=require("../build/engine.js"),DRAWING=require("../build/web.js"),DESIGN=require("../compile/design.js");
/* what renderer.js adds to the three, each reading the design being drawn */
const ADDED=["linkHooks","registries","figureHooks"];
const usedOf=re=>[...new Set([...allCode.matchAll(re)].map(m=>m[1]))];
const has=(from,n)=>from.some(o=>Object.prototype.hasOwnProperty.call(o,n));
const unknown=(re,...from)=>usedOf(re).filter(n=>!has(from,n));
{const not=unknown(/(?<![.\w])(?:X\.)?R\.([A-Za-z_$][\w$]*)/g,ENGINE,DRAWING,DESIGN,Object.fromEntries(ADDED.map(n=>[n,1])));
  chk("every R.<name> compile/ uses is exported by the engine, the drawing or design.js",!not.length,not.join(", "));}
{const not=unknown(/(?<![.\w])M\.([A-Za-z_$][\w$]*)/g,DRAWING);chk("every M.<name> compile/ uses is exported by the drawing",!not.length,not.join(", "));}
/* E, W, B and D: the name each file gives the module it requires under that letter */
const MODULES={"../build/engine.js":ENGINE,"../build/web.js":DRAWING,"./design.js":DESIGN,"./draw.js":require("../compile/draw.js"),"./data.js":require("../compile/data.js"),"./built.js":require("../compile/built.js")};
const borrowed=[];let looked=0;
for(const f of files) for(const [,letter,from] of code[f].matchAll(/\b([A-Z])=require\("([^"]+)"\)/g)){
  if(!MODULES[from]) continue;
  for(const [,n] of code[f].matchAll(new RegExp("(?<![.\\w])"+letter+"\\.([A-Za-z_$][\\w$]*)","g"))){looked++;if(!has([MODULES[from]],n)) borrowed.push(f+": "+letter+"."+n);}}
/* ...and the names taken out of one of them in braces, from its letter or from the require itself */
for(const f of files) for(const [,names,letter,direct] of code[f].matchAll(/\{([^{}]*)\}\s*=\s*(?:([A-Z])\b(?!\s*[.(\[])|require\("([^"]+)"\))/g)){
  const from=direct||(letter&&(code[f].match(new RegExp("\\b"+letter+"=require\\(\"([^\"]+)\"\\)"))||[])[1]);if(!MODULES[from]) continue;
  for(const n of names.split(",").map(x=>x.split(/[:=]/)[0].trim()).filter(Boolean)) if(!has([MODULES[from]],n)) borrowed.push(f+": {"+n+"}");}
chk("every name compile/ takes from the engine, the drawing or its own modules is exported there",looked>0&&!borrowed.length,[...new Set(borrowed)].join(", "));
/* the page's name is in no code of theirs, so no path to it is made in steps either */
{const hits=Object.entries({...Object.fromEntries(files.map(f=>["compile/"+f,code[f]])),...webCode,...coreCode}).flatMap(([f,text])=>
  [["names booklet.html",/booklet\.html/],["runs code in a context of node's vm",/\brunIn\w*Context\b|\bcreateContext\b/],["loads the tests' harness",/harness/]].filter(([,re])=>re.test(text)).map(h=>f+" "+h[0]));
  chk("no file of compile/, web/ or engine/core/ names booklet.html, runs code in a vm context or loads the tests' harness",!hits.length,hits.join("; "));}
/* node's vm is in one place, to ask whether the script's parts parse: it is never run */
chk("node's vm is used by script.js alone, only to parse",files.filter(f=>/\bvm\b/.test(code[f])).join()==="script.js"&&(code["script.js"].match(/\bvm\.\w+/g)||[]).join()==="vm.Script");
let X=null;try{X=RENDERER.load();}catch(e){chk("the compiler loads the built engine and drawing",false,e.message);}
if(X){
  chk("Temml draws a formula as MathML",/^<math[\s>]/.test(X.temml.renderToString("x^2",{throwOnError:true})));
  const looks=Object.values(X.R.CALLOUT_LOOK).map(l=>l.icon);
  const missingIcons=[...new Set([...looks,"lightbulb","circle-check"])].filter(i=>!X.icons[i]);
  chk("every icon a callout kind, a hint or a solution uses is among the line icons",!missingIcons.length,missingIcons.join(", "));
  const F=X.fonts();
  chk("the fonts: eight faces, Atkinson Hyperlegible and Lexend",F.faces.length===8&&new Set(F.faces.map(f=>f.family)).size===2,F.faces.map(f=>f.name).join(", "));
  chk("each face's bytes are a woff2 file",F.faces.every(f=>f.bytes.slice(0,4).toString("latin1")==="wOF2"));
  chk("the fonts' licence is the SIL Open Font License, whole",/SIL OPEN FONT LICENSE Version 1\.1/.test(F.licence)&&/OTHER DEALINGS IN THE FONT SOFTWARE\.\n$/.test(F.licence));
  chk("the tables the coverage test reads are there",!!(X.R.QUESTION_KINDS&&X.R.ENGINES&&X.R.QUERY_VIEWS&&X.R.COLOUR_NAMES));}
/* each way the engine finds that a booklet would publish records has its refusal */
const HAZARDS=["open-fence","records-line","record-block"],REFUSE=require("../compile/read.js").REFUSE;
chk("every publishing hazard the engine names has a refusal",HAZARDS.every(k=>typeof REFUSE[k]==="function")&&Object.keys(REFUSE).every(k=>HAZARDS.includes(k)),Object.keys(REFUSE).join(", "));

/* ---- 3. records are never handed over ---- */
for(const [what,re] of [["the drafts",/\bdrafts\b/],["the records section's bytes (.wrote)",/\.wrote\b/],
  ["saved records",/\.records\b|\[\s*["'`](?:records|answers|entries|drafts|wrote)["'`]\s*\]/],
  ["a reading that holds them",/\b(?:readRecords|parseNote|recordItems)\b/],["the records' counts (entries, answers)",/(?<!Object|fenced)\.entries\b|\.answers\b/]]){
  const hits=[...files.filter(f=>re.test(code[f])),...Object.keys(webCode).filter(f=>re.test(webCode[f]))];chk("no code under compile/ or web/ reaches "+what,!hits.length,hits.join(", "));}

/* ---- 4. installs nothing, fetches nothing ---- */
const tree=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?[e.name+"/",...tree(path.join(d,e.name)).map(x=>e.name+"/"+x)]:[e.name]);
const all=tree(DIR);
chk("no package.json, lock file or node_modules under compile/ or web/",![...all,...tree(WEB)].some(f=>/(^|\/)(package(-lock)?\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|node_modules\/)/.test(f)),all.join(", "));
chk("compile/ holds only the compiler's files, its stylesheet, its README and the script's parts",all.every(f=>/^(built|compile|data|design|diagrams|diagrams-run|draw|html|read|renderer|script|views|theme)\.js$|^booklet\.css$|^README\.md$|^script\/$|^script\/[A-Za-z0-9][A-Za-z0-9._-]*\.js$/.test(f)),all.join(", "));
const modsIn=f=>new Set([...code[f].matchAll(/require\(\s*["'`]([^"'`]+)["'`]\s*\)/g)].map(m=>m[1]));
const mods=new Set(files.flatMap(f=>[...modsIn(f)]));
const allowed=new Set(["fs","path","crypto","child_process","../build/engine.js","../build/web.js","../build/temml.js",...files.map(f=>"./"+f)]);
if(modsIn("script.js").has("vm")) allowed.add("vm");
chk("it requires only fs, path, crypto, child_process, the built files and its own",[...mods].every(m=>allowed.has(m)),[...mods].join(", "));
chk("child_process is required in diagrams.js alone",files.filter(f=>modsIn(f).has("child_process")).join()==="diagrams.js",files.filter(f=>modsIn(f).has("child_process")).join());
/* the module's name is written once in all of compile/ (const cp=require("child_process") in diagrams.js), so no other spelling can fetch it:
   require("child_process").execSync(...) and const {execFileSync}=require("child_process") each write the name a second time */
{const named=files.flatMap(f=>[...code[f].matchAll(/child_process/g)].map(()=>f));
  chk("the name child_process is written once under compile/, in diagrams.js",named.length===1&&named[0]==="diagrams.js",named.join(", "));
  /* what the one handle is used for: its declaration and one cp.spawnSync( call, and nothing else. Every other way into the module
     (exec, execSync, execFile, execFileSync, spawn, fork) is named nowhere. */
  const handle=files.flatMap(f=>[...code[f].matchAll(/\bcp\b/g)].map(()=>f));
  chk("the handle on it (cp) is written twice, in diagrams.js: its declaration and the one call",handle.length===2&&handle.every(f=>f==="diagrams.js"),handle.join(", "));
  const banned=files.flatMap(f=>[...code[f].matchAll(/\b(?:execSync|execFile|execFileSync|spawn|fork)\b|(?<![.\w])exec\b|\bcp\.(?!spawnSync\s*\()\w+/g)].map(m=>f+": "+m[0]));
  chk("no code under compile/ names exec, execSync, execFile, execFileSync, spawn or fork, nor any cp member but spawnSync",!banned.length,banned.join("; "));
  const sync=files.flatMap(f=>[...code[f].matchAll(/\bspawnSync\b/g)].map(()=>f));
  chk("spawnSync is written once under compile/",sync.length===1&&sync[0]==="diagrams.js",sync.join(", "));}
/* every require is a plain string but one: diagrams-run.js loads Playwright from the path the job names */
const dynamic=files.flatMap(f=>[...code[f].matchAll(/require\((?!\s*["'`][^"'`]+["'`]\s*\))([^)]*)\)/g)].map(m=>f+": require("+m[1]+")"));
chk("every require names its module as a plain string, but for the one that loads Playwright from the path it is handed",dynamic.length===1&&dynamic[0]==="diagrams-run.js: require(job.playwright)",dynamic.join("; "));
for(const [what,re] of [["fetch",/\bfetch\b/],["XMLHttpRequest",/XMLHttpRequest/],["WebSocket",/WebSocket/],["EventSource",/EventSource/],
  ["a dynamic import",/\bimport\s*\(/],["a network module",/["'`](?:node:)?(?:https?|http2|net|tls|dgram|dns|worker_threads|cluster|inspector)["'`]/],
  ["process.binding or process.dlopen",/process\.(?:binding|dlopen)/],["eval or new Function",/\beval\s*\(|new Function\b/]]){
  const hits=files.filter(f=>re.test(code[f]));chk("no "+what+" under compile/",!hits.length,hits.join(", "));}

const imports=Object.entries(webCode).flatMap(([f,t])=>[...t.matchAll(/(?:\bfrom|\brequire\()\s*["']([^"']+)["']/g)].map(m=>[f,m[1]]));
const outsideWeb=imports.filter(([,m])=>!/^\.\/[\w-]+$|^\.\.\/engine\/(?:core\/)?[\w-]+$/.test(m));
chk("web/ imports only itself and the engine",imports.length>0&&!outsideWeb.length,outsideWeb.join("; "));
for(const [what,re] of [["fetch",/\bfetch\(/],["XMLHttpRequest",/new XMLHttpRequest/],["WebSocket",/new WebSocket/],["EventSource",/new EventSource/],
  ["a dynamic import",/\bimport\s*\(\s*[^"'\s]/],["eval or new Function",/\beval\s*\(|new Function\b/],["a process or a file write",/child_process|writeFileSync|process\./]]){
  const hits=Object.keys(webCode).filter(f=>re.test(webCode[f]));chk("no "+what+" under web/",!hits.length,hits.join(", "));}

/* the one process the compiler starts: diagrams-run.js, by diagrams.js, with spawnSync, no shell, this same Node */
{const start=files.flatMap(f=>[...code[f].matchAll(/\bcp\.\w+\s*\(/g)].map(m=>f+": "+m[0].replace(/\s+/g,"")));
  chk("the only process it starts is one spawnSync call, in diagrams.js",start.length===1&&start[0]==="diagrams.js: cp.spawnSync(",start.join("; "));
  chk("…which runs this Node on diagrams-run.js, with no shell",/cp\.spawnSync\(process\.execPath,\[path\.join\(__dirname,"diagrams-run\.js"\)\]/.test(code["diagrams.js"])&&!/shell\s*:/.test(code["diagrams.js"]));
  const run=code["diagrams-run.js"]||"";
  chk("diagrams-run.js runs Chromium offline, refusing every request but the one page it serves itself",/offline:true/.test(run)&&/r\.abort\(\)/.test(run)&&/serviceWorkers:"block"/.test(run));
  chk("…on a page whose policy allows no connection, no frame and no image or font but data:, and no script but the part (by its digest)",
    /default-src 'none'; script-src 'sha256-/.test(run)&&/font-src data:; img-src data:/.test(run));
  chk("…hands a diagram's source to the library as data, never as script text",/page\.evaluate\(async \(\{g,id,code,seed\}\)=>/.test(run)&&!/addScriptTag\(\{content:[^}]*\bcode\b/.test(run));
  chk("…closes the browser however it ends",/finally\{\s*await browser\.close\(\)/.test(run));
  chk("…writes nothing to disk",!/fs\.(?:write|append|copy|rename|rm|unlink|mkdir)/.test(run));}

/* ---- 5. writes only where it is told ---- */
/* a write is found by its name alone, however fs is reached: fs.writeFileSync, require("fs").writeFileSync or a name taken out of it */
const writes=files.flatMap(f=>[...code[f].matchAll(/\b(writeFileSync|writeFile|appendFileSync|appendFile|copyFileSync|renameSync|rmSync|unlinkSync|createWriteStream|symlinkSync|cpSync|openSync|writeSync|writevSync|truncateSync|truncate|ftruncateSync|rm|rmdirSync|unlink|mkdtempSync|promises)\b(?=\s*[(.,}])/g)].map(m=>f+": "+m[1]));
chk("the only file writes are write()'s one and the report's",writes.length===2&&writes.every(w=>w==="compile.js: writeFileSync"),writes.join("; "));
{const hits=files.filter(f=>modsIn(f).has("fs")&&/\bfs\s*(?:\?\.)?\[/.test(code[f]));chk("no function of fs is reached by a name made in the code",!hits.length,hits.join(", "));}
chk("the report may not be a .md file",/--report names a \.md file/.test(code["compile.js"]));

/* ---- 6. the script (compile/script.js and compile/script/): the banned words, and the parts held to them ---- */
const SC=require("../compile/script.js");
chk("script.js holds one BANNED region",banA>=0&&banB>banA&&sj.indexOf(BAN_A,banA+1)<0);
chk("…which holds patterns and no call (no require, no function call but the pattern literals)",!/require\(|\.exec\(|\.test\(|\bfunction\b|=>/.test(strip(banRegion)));
chk("…whose only code, once its string and pattern literals are blanked, is the list itself",/^constBANNED=\[(?:\["",\/x\/\],?)+\];$/.test(neutral(banRegion).replace(/\s+/g,"")),neutral(banRegion).replace(/\s+/g,"").slice(0,120));
/* the exemption is only for literals: a call written inside the region is seen (made-up regions, each tried) */
for(const poison of ['const BANNED=[["x",(fetch("http://127.0.0.1:1").catch(Object),/x/)]];','const BANNED=[["x",/x/],(new XMLHttpRequest())];','const BANNED=[["x",/x/]]; eval("1");'])
  chk("a call inside the BANNED region is still seen by the no-network words: "+poison.slice(0,40),/\bfetch\b|XMLHttpRequest|\beval\s*\(/.test(neutral(poison)));
chk("…while the list's own words are blanked",!/\bfetch\b|XMLHttpRequest|\beval\b|localStorage/.test(neutral(banRegion)));
const partDir=path.join(DIR,"script"),parts=fs.existsSync(partDir)?fs.readdirSync(partDir).filter(f=>f.endsWith(".js")).sort():[];
for(const f of parts){const t=fs.readFileSync(path.join(partDir,f),"utf8");
  const hits=SC.scan(t);chk("script/"+f+" holds no banned word (nothing kept, nothing sent, no markup made at run time)",!hits.length,hits.map(h=>"line "+h.line+": "+h.why).join("; "));
  chk("script/"+f+" is one immediately called function",SC.shape(t)==="",SC.shape(t));
  chk("script/"+f+" reads no booklet text and no records (no reading, drafts or records)",!/\.raw\b|\bdrafts\b|\bBOOK\b|parseBooklet/.test(t));}
try{const built=SC.assemble();chk("the parts assemble into one script ("+(built?built.parts.length+" parts, "+built.text.length+" characters":"no parts")+")",true);}
catch(e){chk("the parts assemble into one script",false,e.message);}

console.log(fails?"\n"+fails+" FAILURES":"\ncompile guard passed");process.exit(fails?1:0);
