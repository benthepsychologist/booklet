// Effects:
//   - reads: booklet.html, web/, art/icons/, the booklets in examples/ and test/fixtures/, and the built drawing (build/web.js)
//
// web/ draws what booklet.html draws. booklet.html keeps its own copy of the drawing, so these checks hold the two together:
// the words, the base themes, the fonts, the icons and the formula library are compared, and the Markdown, the looks, the query
// views and the safety screens are run both ways over every booklet here and compared.
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert");
const P=require("./page-context.js");
const R=path.join(__dirname,"..");
const built=path.join(R,"build","web.js");
if(!fs.existsSync(built)){console.log("FAIL: build/web.js is missing: run `npm run build`");process.exit(1);}
const W=require(built);
const page=P.load();
let checks=0;
const same=(a,b,what)=>{checks++;assert.deepStrictEqual(a,b,what);};
/* values made in the page's context have that context's prototypes: compare them as plain data */
const plain=v=>v===undefined?null:JSON.parse(JSON.stringify(v,(k,x)=>x instanceof Set||Object.prototype.toString.call(x)==="[object Set]"?[...x]:x===undefined?null:x));

const texts=[];
for(const dir of ["examples","test/fixtures"]) for(const f of fs.readdirSync(path.join(R,dir)).sort())
  if(f.endsWith(".md")) texts.push({name:dir+"/"+f,text:fs.readFileSync(path.join(R,dir,f),"utf8")});
assert.ok(texts.length,"no booklet texts");

const parsed=texts.map(t=>{page.set("__t",t.text);return {name:t.name,text:t.text,design:page.run("(parseFile(__t).template||null)")};});
const walk=(v,fn,seen=new Set())=>{if(!v||typeof v!=="object") {fn(v);return;}
  if(seen.has(v)) return;seen.add(v);fn(v);for(const k of Object.keys(v)) if(k!=="raw") walk(v[k],fn,seen);};

/* ---- words ---- */
const words=page.run("STRINGS");
const SAMPLES=[[0],[1],[2],["a"],[1,2,3],[2,"a, b",3,4]];
function sameWords(mine,theirs,where){
  if(typeof mine==="function"){same(typeof theirs,"function",where);
    for(const args of SAMPLES) same(mine(...args),theirs(...args),where+"("+args.join()+")");return;}
  if(mine&&typeof mine==="object"){for(const k of Object.keys(mine)) sameWords(mine[k],theirs&&theirs[k],where+"."+k);return;}
  same(mine,theirs,where);}
const LANGS=Object.keys(words);
same(Object.keys(W.STRINGS).sort(),[...LANGS].sort(),"the interface languages");
for(const lang of LANGS) sameWords(W.STRINGS[lang],words[lang],"strings."+lang);

/* every word the drawing or the compiler asks for by name is there in every language (its own, or English as the page falls back) */
const asked=new Map();
const ask=(g,k)=>{if(!asked.has(g+"."+k)) asked.set(g+"."+k,[g,k]);};
const sources=["web","compile"].flatMap(d=>fs.readdirSync(path.join(R,d)).filter(f=>/\.(ts|js)$/.test(f)).map(f=>fs.readFileSync(path.join(R,d,f),"utf8")));
for(const src of sources){
  for(const m of src.matchAll(/\b(?:strings|T)\("([a-z]+)"\)\.([A-Za-z]+)/g)) ask(m[1],m[2]);
  for(const a of src.matchAll(/\b([A-Za-z]+)=(?:strings|T)\("([a-z]+)"\)/g))
    for(const m of src.matchAll(new RegExp("(?<![A-Za-z.])"+a[1]+"\\.([A-Za-z]+)","g"))) ask(a[2],m[1]);}
/* the words asked for by a name held in a value: why an image is not drawn, a fold's name, a notice's lines and a view's own words */
for(const k of ["imgNotShown","imgMissing","imgBig","imgWrong","imgFailed","imgBroken"]) ask("ui",k);
for(const k of ["about","license","copyright","source","version"]) ask("notice",k);
for(const k of ["hint","solution","questionsN"]) ask("cards",k);
for(const k of ["rows","tone","chart","empty"]) ask("dv",k);
assert.ok(asked.size>20,"the words asked for were not found");
for(const lang of LANGS){W.setLang(lang);
  for(const [g,k] of asked.values()) same(W.strings(g)[k]!==undefined,true,"strings("+JSON.stringify(g)+")."+k+" in "+lang);}
W.setLang("en");

/* ---- the files: base themes, fonts, icons, the formula library ---- */
const css=page.html.slice(page.html.indexOf("<style>"),page.html.indexOf("</style>"));
const tables={};
for(const name of page.run("TH_BASES")){const open='[data-theme="'+name+'"]{',at=css.indexOf(open);
  assert.ok(at>=0,"the page holds no table for the base theme "+name);
  const body=css.slice(at+open.length,css.indexOf("}",at)),t=tables[name]={};
  for(const m of body.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) t[m[1]]=m[2].trim();}
same(W.BASE_THEMES,tables,"the base theme tables");

const FACE=/@font-face\{font-family:'([^']+)';font-style:([a-z]+);font-weight:(\d+);font-display:swap;src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\) format\('woff2'\);unicode-range:([^}]+)\}/g;
const faces=[...css.matchAll(FACE)].map(([,family,style,weight,b64,range])=>({family,style,weight,range:range.trim(),
  name:family.toLowerCase().replace(/\s+/g,"-")+(range.startsWith("U+0000-00FF")?"-latin-":"-latin-ext-")+weight+"-"+style+".woff2",b64}));
assert.ok(faces.length,"the page holds no font face");
const fontDir=path.join(R,"web","fonts");
same(fs.readdirSync(fontDir).filter(f=>f.endsWith(".woff2")).sort(),faces.map(f=>f.name).sort(),"the font files");
same(W.FONT_FACES,faces.map(({b64,...f})=>f),"the font faces");
for(const f of faces) same(fs.readFileSync(path.join(fontDir,f.name)).toString("base64"),f.b64,f.name);
const licence=fs.readFileSync(path.join(fontDir,"LICENSE.txt"),"utf8");
const flat=s=>s.replace(/\s+/g," ").trim();
checks++;assert.ok(flat(css).includes(flat(licence)),"the fonts' licence text is the page's");

const sprite={};
for(const m of page.html.matchAll(/<symbol id="bi-([a-z0-9-]+)" viewBox="0 0 24 24">([\s\S]*?)<\/symbol>/g)) sprite[m[1]]=m[2];
const icons={};
for(const f of fs.readdirSync(path.join(R,"art","icons"))) icons[f.replace(/\.svg$/,"")]=W.iconBody(fs.readFileSync(path.join(R,"art","icons",f),"utf8"));
same(icons,sprite,"the icons");

const temml=/<script type="text\/plain" id="lib-temml">([\s\S]*?)<\/script>/.exec(page.html)[1].replace(/<\\\/script/g,"</script").replace(/<\\!--/g,"<!--");
checks++;assert.ok(fs.readFileSync(path.join(R,"web","lib","temml.min.js"),"utf8")===temml,"the formula library is the page's");

/* ---- the Markdown of every piece of prose ---- */
const el=page.run("el");
const shape=n=>n===null||typeof n!=="object"?n:n.nodeType===3?n.textContent:Array.isArray(n)?Array.from(n,shape):{tag:n.tagName,attrs:{...n.attrs},text:n._text,kids:Array.from(n.children,shape)};
const hooks=make=>({mark:id=>make("sup",{},"mark "+id),link:(t,l)=>make("a",{},"wiki "+t+" "+(l===undefined?"":l)),math:(tex,d)=>make("math",{d:d?"1":"0"},tex),
  fence:(lang,code)=>lang==="x"?null:make("pre",{lang:String(lang)},code),embed:t=>/\^/.test(t)?make("figure",{},t):null,
  anchor:(slug,kids)=>make("a",{href:"#"+slug},...(Array.isArray(kids)?kids:[kids])),moduleLink:(t,kids)=>make("a",{m:t},...(kids||[]))});
W.setDrawing({el,lang:"en",moduleLinkNode:()=>null,linkHooks:()=>({})});
const pieces=new Set();
for(const p of parsed){pieces.add(p.text);walk(p.design,v=>{if(typeof v==="string") pieces.add(v);});}
for(const s of ["![a](b.png) <https://x.test> www.x.test **b** *i* ~~s~~ ==m== $x$ $$y$$ [[#H]] [[m.booklet]] ![[#^f]] [^1] [t](#h) [u](javascript:x)",
  "1. a\n   - [x] b\n2. c\n\n| a | b |\n|:--|--:|\n| 1 | %%c%% |\n\n> q\n\n```js\nx\n```\n\n    code\n\n---\n\nT\n===\n\n[r]: https://x.test \"t\"\n\n[r] and [s][r]"]) pieces.add(s);
let drawn=0;
/* inline drawing is given one paragraph at most, so it is compared on those only */
for(const piece of pieces){const one=!/\n[ \t]*\n/.test(piece);
  page.set("__t",piece);page.set("__o",{...hooks(el)});
  for(const [mine,theirs,what] of [[()=>W.mdNodes(piece,hooks(el)),()=>page.run("mdNodes(__t,__o)"),"blocks"],
    [()=>W.renderInline(piece,{refs:{},opts:hooks(el)}),()=>page.run("renderInline(__t,{refs:{},opts:__o})"),"inline"]]){
    if(what==="inline"&&!one) continue;
    same(shape(mine()),shape(theirs()),what+" of "+JSON.stringify(piece.slice(0,120)));drawn++;}}
assert.ok(drawn>100,"too little prose was drawn");

/* ---- the look of every theme block ---- */
const specs=[];
for(const p of parsed) if(p.design&&p.design.theme&&typeof p.design.theme==="object") specs.push(plain(p.design.theme));
assert.ok(specs.length,"no booklet here has a theme block");
for(const base of ["paper","daylight","night","contrast","nope"]){specs.push({base});
  for(const c of ["#000","#fff","#ff00aa","#2b6","#777777"]) specs.push({base,accent:c},{base,paper:c},{base,ink:c},{base,paper:c,ink:"#123456",good:c,warn:c,bad:c});}
for(const k of ["font","density","style"]) for(const v of ["default","serif","sans","mono","readable","compact","comfortable","roomy","teaching","briefing"]) specs.push({[k]:v});
for(const spec of specs){page.set("__s",spec);page.set("__tables",tables);
  same(plain(W.themeDerive(plain(spec),n=>tables[n]||null)),plain(page.run("themeDerive(__s,n=>__tables[n]||null)")),"the look of "+JSON.stringify(spec));}

/* ---- every query over a data block, in every view ---- */
page.run("var CAPTURED=null;Object.keys(VIEW_FNS).forEach(k=>{VIEW_FNS[k]=(set,groups,roles,cols,o)=>{CAPTURED={as:k,set,groups,roles,cols,tree:(o&&o.tree)||null};return [];};});");
const queries=[];
for(const p of parsed) walk(p.design,v=>{if(v&&typeof v==="object"&&v.type==="query"&&v.data&&!v.data.file) queries.push({name:p.name,b:v});});
assert.ok(queries.length,"no booklet here queries a data block");
const view=c=>{if(!c) return null;
  const rows=list=>list.map(r=>plain({...r}));
  const node=r=>{const t=c.tree;return {row:plain({...r}),has:t.has(r),open:t.open(r),more:t.has(r)?plain(t.more(r)):null,
    groups:(t.groups.get(r)||[]).map(g=>({key:g.key,label:g.label,rows:g.rows.map(node)}))};};
  return {as:c.as,roles:plain(c.roles),cols:plain(c.cols),groups:c.groups.map(g=>({name:g.name,rows:rows(g.rows)})),tree:c.tree?c.tree.roots.map(node):null};};
let views=0;
for(const q of queries){
  const written={...plain(q.b.view||{}),fields:plain(q.b.fields)};
  if(written.fields===null) delete written.fields;
  const keys=plain(Object.keys((q.b.data.rows||[])[0]||{}));
  const variants=[written];
  for(const as of ["cards","table","list","tiles","bars","line"]){variants.push({as},{as,limit:2});for(const k of keys.slice(0,4)) variants.push({as,group:k},{as,fields:[k]},{as,parent:k});}
  for(const v of variants){page.set("__q",{data:q.b.data,v,scope:""});
    const theirs=page.run("(CAPTURED=null,viewNodes(dataSet(__q.data),__q.v,{state:newViewState(),scope:__q.scope}),CAPTURED)");
    /* a data block's card never has its id or its group as a line (SPEC.md section 7), also when `fields:` names them */
    if(theirs&&theirs.as==="cards") theirs.cols=theirs.cols.filter(c=>c.key!=="id"&&c.key!==v.group);
    const mine=W.viewData(W.dataSet(plain(q.b.data)),plain(v),"");
    same(plain(view(mine)),plain(view(theirs)),q.name+": "+JSON.stringify(v));views++;}}
assert.ok(views>50,"too few views were drawn");

/* ---- the safety screens ---- */
same(W.TONES,plain(page.run("TONES")),"the tones a row may have");
for(const name of ["SVG_KEEP","SVG_STYLE_PROPS"]) same([...W[name]].sort(),[...page.run(name)].sort(),name);
same(String(W.SVG_ID),String(page.run("SVG_ID")),"SVG_ID");
same([W.LIB_SRI,W.LIB_GLOBAL],plain(page.run("[LIB_SRI,LIB_GLOBAL]")),"the diagram library's pin");
const figures=[];
for(const p of parsed) walk(p.design,v=>{if(typeof v==="string"&&/<svg|<\w+[\s>]|^(flowchart|graph|sequenceDiagram|pie|gantt)\b/.test(v)) figures.push(v);});
for(const p of parsed) for(const m of p.text.matchAll(/```(?:mermaid|svg|booklet widget)[^\n]*\n([\s\S]*?)\n```/g)) figures.push(m[1]);
const attrs=new Set(["onload","onclick","href","xlink:href","style","src","data-x","aria-label","class","id","d","fill","filter","transform","viewBox"]);
const values=new Set(["","red","url(#a)","url(http://x.test)","javascript:alert(1)","#a","data:image/png;base64,AA","expression(1)","a\\62","1 2 3","@import x","var(--x)"]);
for(const f of figures) for(const m of f.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)){attrs.add(m[1]);values.add(m[2]);}
/* each word a value may not hold, alone */
for(const word of ["url","image","src","expression","element","paint","cross-fade","attr","local","import","var","env"]) values.add(word+"(1)");
for(const a of attrs) same(W.svgNameOk(a.toLowerCase()),page.run("svgNameOk")(a.toLowerCase()),"the attribute name "+a);
for(const v of values) same(W.svgValueOk(v),page.run("svgValueOk")(v),"the value "+JSON.stringify(v));
for(const v of values) same(W.svgFamily(v),page.run("svgFamily")(v),"the font family "+v);
/* a tag and a style function apiece, so that a word let through on one side alone shows */
const TAGS=["a","p","div","span","font","mark","img","svg","br","b","i","u","s","strong","em","sub","sup","small","code"].map(t=>"graph TD\nA[\"<"+t+">x</"+t+">\"]");
const CSS_FNS=["var","url","attr","env","image","element","color","color-mix","rgb","rgba","hsl","hsla","hwb","lab","lch","oklab","oklch","calc","min","max","clamp"].map(f=>"graph TD\nA-->B\nstyle A fill:"+f+"(1)");
const diagrams=[...figures,...TAGS,...CSS_FNS,"%%{init: {}}%%\ngraph TD\nA-->B","---\ntitle: x\n---\ngraph TD","graph TD\nA[\"<img src=x>\"]","graph TD\nclick A \"http://x.test\"",
  "graph TD\nstyle A fill:url(x)","graph TD\nA-->B\nlinkStyle 0 stroke:red","sequenceDiagram\nA->>B: <br/>","graph TD\nA[x \\alpha]","graph TD\nclassDef c fill:#f9f;",
  "graph TD\nA@{ img: \"x\" }","graph TD\nA[fa:fa-car]","graph TD\nA-->B",
  "graph TD\nA[\"host://x\"]","graph TD\nA[\"![a](b)\"]","graph TD\nA[\"#60;b#62;\"]","graph TD\nA[\"paint(x)\"]","mindmap\n  src: x","graph TD\nA\\75 x",
  "graph TD\nstyle A fill:attr(x)"];
const reasons=new Set();
for(const d of diagrams){const mine=W.diagramRisk(d);reasons.add(mine);same(mine,page.run("diagramRisk")(d),"the diagram "+JSON.stringify(d.slice(0,80)));}
/* every reason the screen gives is reached, and a diagram that passes it */
for(const why of ["","directive","frontmatter","shape-block","key","line","markdown-image","html","entity","address","css","backslash"])
  assert.ok(reasons.has(why),"no diagram tried reaches “"+why+"”");
for(const s of ["a.png","a/b.JPG","../a.png","/a.png",".a.png","a..png","a.exe","http://x/a.png","a%20.png","a.svg","",null,"a".repeat(201)+".png"])
  same(plain(W.imagePath(s)),plain(page.run("imagePath")(s)),"the image path "+s);
for(const [ext,bytes] of [["png",[137,80,78,71,13,10,26,10]],["jpg",[255,216,255]],["gif",[71,73,70,56,57,97]],["webp",[82,73,70,70,0,0,0,0,87,69,66,80]],
  ["svg",[...Buffer.from('<?xml version="1.0"?><!-- c --><!DOCTYPE svg><svg >')]],["svg",[...Buffer.from("<html><svg>")]],["png",[1,2,3]]]){
  page.set("__b",bytes);same(W.imageIs(ext,new Uint8Array(bytes)),page.run("imageIs")(ext,new Uint8Array(bytes)),"the bytes of a "+ext);}

/* ---- the looks of a callout, a citation line and a chart's numbers ---- */
same(plain(W.CALLOUT_LOOK),plain(page.run("CALLOUT_LOOK")),"the callout looks");
for(const k of ["tip","TIP","nope","",null,"constructor"]) same(plain(W.calloutLook(k)),plain(page.run("calloutLook")(k)),"the look of "+k);
same(String(W.LEAD_EMOJI),String(page.run("LEAD_EMOJI")),"the leading emoji");
same(plain(W.COLOUR_NAMES),plain(page.run("COLOUR_NAMES")),"the colour names");
const Rt={page:p=>"p. "+p};
for(const v of [undefined,null,""," ",0,3,"12","art. 14"]){
  same(W.pageLine({page:v},Rt),page.run("pageLine")({page:v},Rt),"the page line of "+v);
  same(W.plainRef({source:v},null),page.run("plainRef")({source:v},null),"a plain reference "+v);}
for(const lang of LANGS){W.setLang(lang);page.set("lang",lang);
  for(const d of ["2026-03-03","2026-13-40","March 2026",""]) same(W.longDate(d),page.run("longDate")(d),lang+" date "+d);
  for(const n of [0,1,-2.5,1234.5678,1e9]) same(W.fmtNum(n),page.run("fmtNum")(n),lang+" number "+n);}
W.setLang("en");page.set("lang","en");
for(const [a,b] of [[0,0],[0,7],[-3,12],[5,5],[0,0.004],[1000,987654]]) same(plain(W.niceScale(a,b)),plain(page.run("niceScale")(a,b)),"the scale "+a+" to "+b);
for(const [t,n] of [["a long title that goes on",10],["short",10],[null,3]]) same(W.clip(t,n),page.run("clip")(t,n),"clip "+t);

console.log("web-page: "+checks+" checks, "+pieces.size+" pieces of prose, "+specs.length+" theme blocks, "+views+" views");
