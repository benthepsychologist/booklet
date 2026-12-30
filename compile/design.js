/*
 * compile/design.js: the engine's model of a booklet, put into the shape draw.js draws.
 *
 * The engine reads the booklet (parseBooklet, and buildNav for its modules, cards, tabs and pages). This file reads no note
 * text: it arranges what the engine says into modules, activities, pages and blocks, and holds the lookups a drawing asks of
 * that shape (a tab's pages, a module's sources and citations, where a link to a heading leads). The lookups that look into
 * a block's Markdown look at one piece of prose at a time, for its headings and its first paragraph.
 *
 * Effects: none
 */
"use strict";
const path=require("path");
const E=require("../build/engine.js"),W=require("../build/web.js");

const isObj=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const tx=(v,f)=>W.tx(v,f);


const QUESTION_KINDS=new Set(["text","lines","widget","choice","multi","scale","number","date","matrix","listen"]);
/* An id belongs to its module (SPEC.md section 4). Inside the page an activity is known by its
   ADDRESS: its module's id, a slash, and the id the file gives it (an id never holds a slash, so
   the first one in an address is the divide). An activity outside any module fence is in the one
   module with no name and its address is just its id. */
const ADDR_SEP="/";
/* A widget's own words (its `copy`): one object of words, or none. */
const wordsOf=v=>isObj(v)?v:{};
/* an activity flagged `hidden` stays in the file and is not offered */
const isShown=a=>(a||{}).home!==false;
/* A widget block belongs to the module whose fence holds it (`w.module`), or to the data section
   (no `module`), and a module sees its own first, then the data section's, never another module's. */
/* the widget a widget block names, among `ws`: its own module's, else the data section's */
const widgetIn=(ws,id,scope)=>(scope&&ws.find(w=>w.id===id&&w.module===scope))||ws.find(w=>w.id===id&&!w.module)||null;
/* a booklet holds modules, a module holds its activities (`activities`, one or several) and an activity its pages
   (`pages`, one or several): one shape each, whatever their number */
/* a module with more than one activity opens on a page of its own */
const isMulti=m=>m.activities.length>1;
const addrOf=(scope,id)=>scope?scope+ADDR_SEP+id:id;
/* the module an address is in ("" for the module with no name), and the id the file gives it */
const scopeOfAddr=a=>{const s=String(a==null?"":a),i=s.indexOf(ADDR_SEP);return i<0?"":s.slice(0,i);};
const shortId=a=>{const s=String(a==null?"":a);return s.slice(s.indexOf(ADDR_SEP)+1);};
/* the scope a module's activities are in: its own id, or "" for a module outside every fence */
const scopeOfModule=m=>scopeOfAddr((m.activities[0]||{}).id);
/* the module a fence made, by its id, among `mods` (else the booklet's): the module held for a bare activity is not one
   (its id is its activity's, which may be a module's too) */
const fencedModule=(id,mods)=>mods.find(m=>m.id===id&&scopeOfModule(m)!=="")||null;
/* what a block asks of the engine drawing it — a page explaining a widget
   wants the real one, shown but not operable */
const engOpts=b=>({readonly:!!b.readonly,describe:!!b.describe});
const placeOf=b=>b.placement||"open";
/* A module's notice (SPEC.md section 3): the four things a module may say about itself, in the order a callout
   and a disclosure write them */
const NOTICE_KEYS=["license","copyright","source","version"];
/* a question's own hint or solution (`k`): the callout the parser put on it, or null (anything else there is not one) */
const ownPart=(b,k)=>isObj(b[k])&&b[k].type==="callout"?b[k]:null;
/* a question's own hint and solution, in the order the file wrote them (the order they were set): the reading order of what
   is drawn inside the question, which comes before what follows it (an unfolded hint written between them included) */
const qParts=b=>Object.keys(b).filter(k=>(k==="hint"||k==="solution")&&ownPart(b,k)).map(k=>b[k]);
/* Every block in a list, depth first: what it holds (`blocks`: a row's cells, a cell's or a callout's blocks), then a question's
   own hint and solution. `fn` is called on each; a block it returns false for is not gone into. */
function eachBlock(list,fn){(Array.isArray(list)?list:[]).forEach(b=>{if(!b||typeof b!=="object") return;
  if(fn(b)!==false) eachBlock([...blocksIn(b),...qParts(b)],fn);});}
/* every block in a list as one list, in eachBlock's order */
const blocksAll=l=>{const out=[];eachBlock(l,b=>{out.push(b);});return out;};
const foldName=b=>tx(b.label,b.id);
/* ---- choice and multi. An answer is the position of a listed option (from 1) or, for the reader's own option
   (`open`), their own words as a string: a choice holds one of them, a multi a list of them. Nothing of the
   reader's is written into the file's option list. `[x]` options (b.answer, positions) are shown as right or wrong
   once the reader has answered; nothing about that is stored. ---- */
const sameWords=(a,x)=>String(a).trim().toLowerCase()===String(x).trim().toLowerCase();
/* Is this callout a hint or a solution ("hint", "solution", or ""): its kind says, whether it is a question's own (drawn in the
   question) or one drawn where it stands. Either way it never shows a teaser. */
function hintKind(b){const k=String(b&&b.kind!=null?b.kind:"").toLowerCase();return k==="hint"||k==="solution"?k:"";}
/* ======================= 11. TABS AND PAGES, LINKS, READING MATERIAL =======================
   an activity's tabs and pages, the fold switch, links between activities, citations and callouts. */

/* ======================= AN ACTIVITY'S TABS AND PAGES =======================
   An activity is a list of PAGES, each a list of blocks: `pages: [{id, tab,
   blocks}, …]`, one page when no thematic break splits it. A TAB is an area of
   the activity meant to be very different from the rest (SPEC.md section 3):
   `tabs: [{id, title}]`, and each page names the tab it is in. The pages in no
   tab, before the first tab line, are the activity's opening, drawn above the
   tab bar on every tab. A page without a page line has no name and no menu
   (named pages are pageTree's); the pager at the activity's foot moves through
   the pages of the activity, or of the tab on show.

   Tabs and pages are presentation. The activity keeps one id, one draft and one
   set of kept entries whichever tab or page a block is on. Which tab and which
   page show are view state for this visit, per activity (each tab keeps the
   page it was left on), and go neither in the file nor in the browser save. */
const blocksIn=p=>p&&Array.isArray(p.blocks)?p.blocks:[];
/* an activity's (or a module's) tabs, null for none; a bar is drawn for two or more (one tab is no choice to make) */
const tabsIn=x=>x&&Array.isArray(x.tabs)&&x.tabs.length?x.tabs:null;
/* the pages the pager runs through: tab `t`'s, or every page of an activity with no tabs */
const tabPages=(a,t)=>tabsIn(a)?a.pages.filter(p=>p.tab===t):a.pages;
/* an activity's opening, when it has tabs: the blocks of the pages in no tab */
const tabOpening=a=>tabsIn(a)?a.pages.filter(p=>!p.tab).flatMap(blocksIn):[];
/* ---- A TAB'S PAGES (format 0.17, SPEC.md section 3) ----
   A screen of a tab (a `***` part) may belong to a named page: `np`, the page's id among the tab's, and the activity's `npages` hold
   each page's title, icon and parent. The screens of a tab are in reading order, so a page's parts are side by side; the words before
   the tab's first page line are its first page, which has no id and so no title, no parent and no children. pageTree(a, tab) is that
   tab's pages in reading order: {pages, top, named (does the tab hold a named page), of (screen -> its page)}, each page
   {id, title, icon, parent, kids, parts}. A tab with no named page keeps the 0.16 foot (Back, "Page 2 of 3", Next). */
const PAGE_TREES=new WeakMap();
function pageTree(a,t){let m=PAGE_TREES.get(a);if(!m) PAGE_TREES.set(a,m=new Map());const k=t||"";
  if(m.has(k)) return m.get(k);
  const pages=[],byId=new Map(),of=new Map(),list=a.npages||[];
  tabPages(a,t).forEach(s=>{const hit=s.np&&byId.get(s.np);
    if(hit){hit.parts.push(s);of.set(s,hit);return;}
    const n=s.np?list.find(x=>x.id===s.np&&(x.tab||"")===(s.tab||"")):null;
    const pg={id:n?n.id:null,named:!!n,title:n?n.title:"",icon:n?n.icon:undefined,up:n?n.parent||"":"",parent:null,kids:[],parts:[s]};
    pages.push(pg);of.set(s,pg);if(n) byId.set(n.id,pg);});
  pages.forEach(pg=>{const p=pg.up&&byId.get(pg.up);if(p&&p!==pg){pg.parent=p;p.kids.push(pg);}});
  const T={pages,top:pages.filter(pg=>!pg.parent),named:pages.some(pg=>pg.named),of};
  m.set(k,T);return T;}
/* ---- a module's tabs ----
   The tab lines of a module's opening declare its tabs; an activity is in the one its `tab:` names, else in the first. The
   module's screen lists the activities of the tab on show under its tab bar (the view's, for this visit), and opening an
   activity puts it on that activity's tab, so the overview opens where the reader came from. */
const moduleTabOf=(mod,a)=>{const ts=tabsIn(mod);return !ts?null:ts.some(t=>t.id===a.tab)?a.tab:ts[0].id;};
const isQuestion=q=>QUESTION_KINDS.has(q.type);
const isGroup=b=>!!b&&b.type==="callout"&&String(b.kind).toLowerCase()==="group";
/* ---- LINKS BETWEEN ACTIVITIES ----
   `[[#Check yourself]]` and `[Check yourself](#check-yourself)` are ordinary
   heading links. A heading is an activity's title, a tab's name, a heading in
   its prose or the title of one of its questions. A link opens the activity
   holding the heading, on the tab and page holding it. Text and slugs are compared the
   way Obsidian and GitHub do: case and spacing never matter. */
/* the file `![[name.ext]]` names: what stands for the picture where only words can */
const fileOf=t=>{const f=String(t).split("|")[0].trim();return E.mediaClass(f)?f:"";};
/* a line's Markdown as bare words: a picture is its alt text or its file, a formula its TeX */
const plainText=(s,refs)=>W.textOf(W.renderInline(String(s==null?"":s).replace(/\s*\n\s*/g," ").trim(),{opts:{...W.PLAIN_OPTS,embed:fileOf},refs:refs||{},el:W.TEXT_EL})).replace(/\s+/g," ").trim();
const linkNorm=s=>String(s==null?"":s).replace(/\s+/g," ").trim().toLowerCase();
const regList=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"):[];
/* a module's sources and citations, by key and by id, read out of its footnotes
   (the first of a repeated one wins; the linter reports the repeat). The activities outside every fence are one module
   (SPEC.md section 4), the booklet's opening with them: a footnote one defines is found from all. Source keys are kept apart by their list's place. */
function registries(BOOK,mod){const allModules=()=>BOOK.modules||[];const sources=new Map(),cites=new Map();
  const own=!mod||scopeOfModule(mod)===""?[...(BOOK.openNotes?[BOOK.openNotes]:[]),...allModules().filter(m=>scopeOfModule(m)==="")]:[mod];
  /* a module's own footnotes first, then the data section's (the booklet's own list) for any id it does not define */
  [...own,BOOK].forEach((o,i)=>{const key=k=>i+":"+k,srcs=regList(o&&o.sources);
    for(const s of srcs) if(typeof s.key==="string"&&s.key&&!sources.has(key(s.key))) sources.set(key(s.key),s);
    for(const c of regList(o&&o.citations)) if(typeof c.id==="string"&&c.id&&!cites.has(c.id))
      cites.set(c.id,srcs.some(s=>s.key===c.source)?{...c,source:key(c.source)}:c);});
  return {sources,cites};}
/* ======================= LINKS TO MODULES =======================
   ---- a link to a whole module ----
   `[[x.booklet]]` and `[t](x.booklet.md)` name the module x. The booklet holds it: the link opens it. It does not: a chip says so,
   and nothing is asked of anyone to draw it. Pressed, the chip reads the registry's list (the read Add a module makes) and offers
   the module if the list has it; the offer adds it as Add a module does (addFromRegistry). A link that names no module (`[[.booklet]]`)
   is its words. */
const moduleLinkId=t=>{let s=String(t==null?"":t).trim().replace(/[#?].*$/,"").split("/").pop();
  try{s=decodeURIComponent(s);}catch(e){/* as written */}
  return s.replace(/\.booklet(?:\.md)?$/i,"");};

/* ---- where a link to a heading leads ----
   A heading is an activity's title, a tab's name, a page's title, a heading in its prose or the title of one of its blocks. A
   link finds the first in the booklet's order, a module's tab before its activities; text and slugs are compared the way
   Obsidian and GitHub do. The same rule as booklet.html's, over the same shape. */
const linkSlug=s=>linkNorm(String(s==null?"":s).normalize("NFC").replace(/[\ufe0f\u200d]/g,""))
  .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu,"").replace(/\s/g,"-").replace(/^-+|-+$/g,"");
const plainHeading=s=>String(s).replace(/[ \t]+#+[ \t]*$/,"")
  .replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g,"$2").replace(/\[\[([^\]]*)\]\]/g,"$1")
  .replace(/!?\[([^\]]*)\]\([^)]*\)/g,"$1").replace(/[*_`]+/g,"").trim();
/* the headings of a piece of prose, outside its code fences */
function headingsOf(markdown){const out=[];let fence=null;
  for(const ln of String(markdown||"").split("\n")){const was=fence;fence=W.fenceStep(fence,ln,true);if(was||fence) continue;
    const m=W.ATX_RE.exec(ln),h=m&&m[2]?plainHeading(m[2]):"";if(h) out.push(h);}
  return out;}
/* every heading an activity holds, with the screen it is on (its title and its tabs' names marked so) */
function activityHeadings(a){const ps=a.pages,out=[];
  const t=plainText(tx(a.title,null));if(t) out.push({text:t,page:ps[0].id,title:true});
  (tabsIn(a)||[]).forEach(tb=>{const p=ps.find(x=>x.tab===tb.id),n=plainText(tx(tb.title,null));if(p&&n) out.push({text:n,page:p.id,tab:true});});
  ps.forEach(p=>{
    const q=p.np?pageTree(a,p.tab||null).of.get(p):null,named=q&&q.named&&q.parts[0]===p?plainText(tx(q.title,null)):"";
    if(named) out.push({text:named,page:p.id});
    eachBlock(blocksIn(p),b=>{if(b.type==="markdown"){headingsOf(b.text).forEach(h=>out.push({text:h,page:p.id}));return false;}
      if(b.type==="row"||b.type==="cell") return true;
      const l=plainText(tx(b.label,null));if(l) out.push({text:l,page:p.id});
      return QUESTION_KINDS.has(b.type);});});
  return out;}
function findHeading(mods,target,bySlug){
  let want;try{want=bySlug?linkSlug(decodeURIComponent(target)):linkNorm(target);}catch(e){want=bySlug?linkSlug(target):linkNorm(target);}
  if(!want) return null;
  /* a title's leading emoji is its picture: a link finds the title with it or without it */
  const is=text=>[text,text.replace(W.LEAD_EMOJI,"")].some(t=>(bySlug?linkSlug(t):linkNorm(t))===want);
  for(const m of mods){
    for(const t of isMulti(m)&&tabsIn(m)||[]){const n=plainText(tx(t.title,null));if(n&&is(n)) return {mod:m.id,mtab:t.id,heading:n};}
    for(const a of m.activities) for(const h of activityHeadings(a))
      if(is(h.text)) return {act:a.id,page:h.page,heading:h.text,title:!!h.title,tab:!!h.tab};}
  return null;}
/* What the drawing hands prose of the module `scope` (null: the whole booklet) so its links lead somewhere: a heading or a
   module is named, not drawn. A link is looked for in its own module, never in another's. */
const linkHooks=(design,scope)=>{const mods=()=>scope===null?design.modules:design.modules.filter(m=>scopeOfModule(m)===scope);
  const heading=(hit,kids)=>({__heading:{hit,kids}}),moduleLink=(target,kids)=>({__module:{target,kids}});
  return {
    moduleLink,
    link:(target,label)=>{if(W.isModuleLink(target)) return moduleLink(target,label!==undefined?[label]:null);
      if(target[0]!=="#"||target[1]==="^") return null;
      const h=target.slice(1).trim(),text=label!==undefined?label:h,hit=findHeading(mods(),h,false);
      return hit?heading(hit,[text]):text;},
    anchor:(slug,kids)=>{const hit=findHeading(mods(),slug,true);
      return hit?heading(hit,kids):kids;}};};
/* the figure a prose embed (`![[#^id]]`) names, the module's own first, else the booklet's */
function figureNamed(design,scope,target){const m=/^[^#|]*#\^([A-Za-z0-9-]+)\s*(?:\|.*)?$/.exec(target);
  if(!m) return null;
  const fs=design.figures,id=m[1],f=fs&&((scope&&fs[addrOf(scope,id)])||fs[id]);
  return f?{id,lang:f.lang,code:f.code}:null;}

/* ---- the model, arranged ---- */
/* The screens a reader pages through: one that holds nothing but blanks and comments is left out, unless it is the first of a named
   page or there is no other on its tab (SPEC.md section 3, "Pages"). */
const hasWords=p=>p.blocks.some(b=>b.type!=="markdown"||/\S/.test(b.text.replace(/<!--[\s\S]*?-->/g,"")));
function withWords(all){
  const firsts=new Set(),seen=new Set();
  for(const p of all) if(p.np){const k=(p.tab||"")+"/"+p.np;if(!seen.has(k)){seen.add(k);firsts.add(p);}}
  const full=p=>hasWords(p)||firsts.has(p);
  return all.filter((p,i)=>full(p)||(!p.np&&!all.some((q,j)=>j!==i&&q.tab===p.tab&&(full(q)||j<i))));}
/* the first paragraph of some pieces of prose that is plain (not a heading, a quote, a list or a fence), as plain words */
/* the addresses a scope's `[label]: address` lines give, by label: its own first, then its data's, then the shared data's; the first
   of a label holds. `scope`: a module's id, "" for the activities outside every module, null for the booklet's opening */
function refsOf(book,scope){const refs=Object.create(null);
  for(const d of E.referencesFor(book.references,scope)){const got=Object.create(null);
    W.extractDefs(d.text.replace(/\s*\n\s*/g," "),got);
    for(const k of Object.keys(got)) if(!(k in refs)) refs[k]=got[k];}
  return refs;}
const firstPara=(s,refs)=>W.plainText(String(s||"").replace(/<!--[\s\S]*?-->/g,"").split(/\n{2,}/).find(p=>p.trim()&&!/^\s*(#|>|[-*+] |\d+[.)] |`{3})/.test(p))||"",refs);
const idWord=s=>W.slugify(s).replace(/[^A-Za-z0-9-]+/g,"-").replace(/^-+|-+$/g,"").replace(/-{2,}/g,"-");

/* a callout that is not one of the question's own: what a page draws for it */
function calloutBlock(c,blocks){const kind=c.kind;
  return {id:"c"+c.line,type:"callout",kind,title:c.title||undefined,placement:c.fold==="-"?"folded":undefined,label:c.title||kind,
    ...(c.unknown?{unknown:true}:{}),...(c.help!=="own"&&hintKind(c)?{outside:true}:{}),blocks};}
const markdownBlock=(text,line)=>({id:"md"+line,type:"markdown",text});
/* words standing on their own, their blank ends off and a long run of blank lines made one, as a page takes them */
const wordsBlock=(text,line)=>markdownBlock(text.replace(/\n{3,}/g,"\n\n").trim(),line);
/* an `icon:` outside Booklet's set draws no picture */
const iconOf=name=>name&&E.LINTER_ICON_SET.has(name)?name:undefined;

/* a question's block */
function questionBlock(q,ctx){const module=ctx.module;
  const help=E.withoutNotes(String(q.help)).trim()||undefined;
  const b={id:q.id,type:q.kind,label:q.title,help};
  if(q.kind==="choice"||q.kind==="multi"){
    const listed=q.menu===null;
    b.open=q.open||undefined;b.options=q.options.map(o=>o.text);
    if(listed&&q.options.some(o=>o.reply.length)) b.replies=q.options.map(o=>o.reply.join("\n"));
    const right=q.options.map((o,n)=>o.correct?n+1:null).filter(Boolean);
    b.answer=q.kind==="multi"?right:right[0];}
  if(q.kind==="matrix"){b.items=q.items;b.anchors=q.anchors;}
  if(q.kind==="scale") b.anchors=q.anchors;
  if(q.kind==="widget"){b.widget=q.embed;b.module=module||undefined;if(q.readonly) b.readonly=true;if(q.describe) b.describe=true;}
  if(q.kind==="listen"&&q.media) b.media=q.media;
  if(q.each){b.each=q.each;
    /* asked for each row of a data block (its module, "" for the shared data), unless a question of the activity has the id */
    const src=ctx.act.segments.some(s=>s.id===q.each&&(s.type==="question"||s.type==="unsupported"))?null:ctx.data.find(d=>d.id===q.each&&d.module===(ctx.module||null))||ctx.data.find(d=>d.id===q.each&&d.module===null);
    if(src) b.eachRow=src.module||"";}
  return b;}

/* a query's block: what it reads and how it shows it */
function queryBlock(s,address,dataOf){
  const q=s.query,src=s.source,view={};
  if(q.as) view.as=q.as;
  if(q.group) view.group=q.group;
  if(q.parent) view.parent=q.parent;
  Object.assign(view,q.roles);
  if(q.readonly!==null) view.readonly=q.readonly;
  if(q.add) view.add=true;
  if(q.delete) view.delete=true;
  if(q.days!==null) view.days=q.days;
  if(q.limit!==null) view.limit=q.limit;
  if(q.summary) view.summary="on";
  const b={id:"query"+s.line,type:"query",from:q.from,fields:q.fields||undefined,empty:q.empty||undefined,view};
  if(src.kind==="data") b.data=dataOf(src.block);
  else{b.from=address(src.act);
    if(src.kind==="question"){b.field=src.id;b.fields=undefined;b.view={...view,value:src.id};}}
  return b;}

/* Segments as blocks. `ctx`: {module, address, dataOf, last}: `last` is the question a hint or a solution of its own goes on. */
function blocksOf(segments,ctx){
  const out=[];
  const place=(c,blocks)=>{const made=calloutBlock(c,blocks);
    if(c.help==="own"&&ctx.last) ctx.last[String(c.kind).toLowerCase()]=made;else out.push(made);};
  for(let i=0;i<segments.length;i++){
    const s=segments[i];
    if(s.type==="prose"){
      if(!s.parts) out.push(wordsBlock(s.markdown,s.line));
      else for(const p of s.parts){
        if(p.type==="text") out.push(wordsBlock(p.markdown,p.line));
        else if(p.type==="callout") place(p,p.markdown===""?[]:[markdownBlock(p.markdown,p.line)]);}}
    else if(s.type==="callout"){
      let depth=1,j=i+1;
      for(;j<segments.length;j++){const t=segments[j].type;if(t==="callout") depth++;else if(t==="callout-end"&&!--depth) break;}
      const own=s.help==="own"?ctx.last:null;
      const inner=blocksOf(segments.slice(i+1,j),ctx);
      if(own) ctx.last=own;
      place(s,inner);i=j;}
    else if(s.type==="row"){
      if(s.end||!s.cells) continue;
      const cells=s.cells.map((cell,n)=>({id:"cell"+s.line+"-"+n,type:"cell",blocks:blocksOf(cell,ctx)}));
      if(cells.length) out.push({id:"row"+s.line,type:"row",blocks:cells});
      i+=s.count;}
    else if(s.type==="question"){
      const b=questionBlock(s,ctx);ctx.last=b;out.push(b);}
    else if(s.type==="query"){if(s.source) out.push(queryBlock(s,ctx.address,ctx.dataOf));}
    else if(s.type==="copy") out.push({id:s.id||"copy"+s.line,type:"copy",label:s.title||s.label||undefined,lead:s.prompt,of:s.of});
    else if(s.type==="unsupported"&&s.callout)
      out.push(calloutBlock({kind:s.kind,title:s.title,fold:s.callout.fold,line:s.line,unknown:true},s.callout.markdown===""?[]:[markdownBlock(s.callout.markdown,s.line)]));}
  return out;}

/* design(book, nav, data): the booklet as draw.js draws it. `data(block)`: the rows and labels of a data block, as a query over
   it takes them. */
function design(book,nav,data){
  const fm=book.frontMatter;
  const scopes=new Map(),refsIn=scope=>{if(!scopes.has(scope)) scopes.set(scope,refsOf(book,scope));return scopes.get(scope);};
  const openingOf=id=>{const o=book.pageOpenings.find(x=>x.module===id);return o?o.parts:[];};
  const openingBlocks=parts=>parts.flatMap(p=>p.type==="text"?[wordsBlock(p.markdown,p.line)]
    :p.type==="callout"?[calloutBlock(p,p.markdown===""?[]:[markdownBlock(p.markdown,p.line)])]:[]);
  /* the modules, a fenced one and a bare activity alike, in the file's order */
  const fenced=book.modules.map((m,n)=>({m,n,nav:nav.mods.find(x=>!x.bare&&x.line===m.line),acts:[]}));
  const holderOf=a=>{let hit=null;for(const f of fenced) if(a.line>f.m.line&&(f.m.endLine===null||a.line<f.m.endLine)) hit=f;return hit;};
  const entries=[];
  for(const a of book.activities){
    const f=holderOf(a);
    if(!f){entries.push({line:a.line,fenced:null,acts:[a]});continue;}
    if(!f.acts.length) entries.push({line:f.m.line,fenced:f,acts:f.acts});
    f.acts.push(a);}
  entries.sort((x,y)=>x.line-y.line);

  /* a file with no activity line is one activity, whatever it holds: its notice is shown even when nothing else is drawn */
  const holds=e=>e.fenced||entries.length===1||e.acts.some(a=>a.line>=0||a.segments.length);
  const idOf=a=>a.id||idWord((a.untitled?fm.title:a.title)||"")||idWord(fm.id||"")||"activity-1";
  /* an activity no activity line opens has the booklet's title; one whose line gives none has its id (SPEC.md section 3, "A card's parts") */
  const titleOf=a=>!a.untitled?a.title:a.line<0?fm.title||undefined:idOf(a);
  const addresses=new Map();
  for(const e of entries){const scope=e.fenced?(e.fenced.m.id||"module-"+(e.fenced.n+1)):"";
    for(const a of e.acts) addresses.set(a,addrOf(scope,idOf(a)));}
  const address=a=>addresses.get(a);
  /* an id made from a title is an id of its module as a written one is: no other activity, question, copy line or menu may have it */
  const taken=new Set(book.menus.map(m=>addrOf(m.module||"",m.id)));
  for(const e of entries) for(const a of e.acts){const scope=scopeOfAddr(address(a));
    if(a.id) taken.add(address(a));
    for(const s of a.segments) if((s.type==="question"||s.type==="copy")&&s.id) taken.add(addrOf(scope,s.id));}
  for(const e of entries) if(holds(e)) for(const a of e.acts) if(!a.id){
    if(taken.has(address(a))) return {twice:{line:a.line+1,id:idOf(a)}};
    taken.add(address(a));}
  const navActs=new Map(nav.mods.flatMap(m=>m.acts).map(x=>[x.act,x]));

  const activity=(a,module,holder)=>{
    const na=navActs.get(a),refs=refsIn(module||""),ctx={module,address,dataOf:data,data:book.data,act:a,last:null};
    const id=address(a),title=titleOf(a);
    const out={id,kind:a.repeat?"entry":"board",title,...(a.hidden?{home:false}:{})};
    /* no page is made of a hidden activity, but a link may name a heading in it */
    if(!na) return {...out,home:false,pages:E.pagesOf(a.segments).map((part,i)=>({id:"p"+(i+1),blocks:blocksOf(part,ctx)}))};
    if(iconOf(na.icon)) out.icon=na.icon;
    if(holder&&holder.modTab) out.tab=na.modTab;
    if(na.statusOff) out.statusOff=true;
    const status=String(na.statusMd||"").replace(/<!--[\s\S]*?-->/g,"").trim();if(status) out.status=status;
    const all=[],npages=[];
    const screen=(segments,tab,np)=>all.push({id:"p"+(all.length+1),...(tab?{tab}:{}),...(np?{np}:{}),blocks:blocksOf(segments,ctx)});
    if(na.named&&na.opening.length) for(const part of E.pagesOf(na.opening)) screen(part,null,null);
    const tabs=[];
    for(const t of na.tabs){
      const tabId=na.named?t.id:null;
      if(na.named) tabs.push({id:t.id,title:t.title==="Tab"&&/^tab-\d+(-\d+)?$/.test(t.id)?t.id:t.title||t.id});
      /* The pages nest as rows do (the rule a page's `parent:` and a row's share): every page of a loop is
         drawn at the top, and the screens are in that tree's order, depth first. */
      const named=t.tree.filter(p=>p.named).sort((x,y)=>x.line-y.line);
      const rows=named.map(p=>({id:p.id,parent:p.parentId||"",pg:p})),nest=W.nestData({rows,all:rows,groupsOf:new Map()},"parent",null);
      for(const pg of t.tree) if(!pg.named) for(const part of pg.parts) screen(part,tabId,null);
      for(const row of nest.rows){
        const pg=row.pg,up=nest.up.get(row);
        npages.push({id:pg.id,title:pg.written,...(iconOf(pg.icon)?{icon:pg.icon}:{}),...(up?{parent:up.id}:{}),...(tabId?{tab:tabId}:{})});
        if(pg.breaksFirst) screen([],tabId,pg.id);
        for(const part of pg.parts) screen(part,tabId,pg.id);}}
    if(!all.length) screen([],null,null);
    const pages=withWords(all);
    if(tabs.length) out.tabs=tabs;
    if(npages.length) out.npages=npages;
    const first=(npages.length?pages.find(p=>p.blocks.length):pages[0]),b=first&&first.blocks[0];
    const lede=b&&b.type==="markdown"?firstPara(b.text,refs):"";if(lede) out.lede=lede;
    return {...out,pages};};

  const modules=entries.filter(holds).map(e=>{
    if(!e.fenced){const a=e.acts[0],id=idOf(a),title=titleOf(a);
      return {id,title:title||fm.title||id,activities:[activity(a,null,null)]};}
    const {m,n,nav:nm}=e.fenced,id=m.id||"module-"+(n+1);
    const written=nm?nm.written:m.title;
    /* a module line with no title takes the booklet's title, else its id (SPEC.md section 3, "A card's parts") */
    const out={id,title:written||fm.title||id};
    if(!written&&fm.title) out.titleFrom="booklet";
    const holder={modTab:!!(nm&&nm.tabs.length)};
    if(nm&&iconOf(nm.icon)) out.icon=nm.icon;
    const parts=openingOf(m.id),opening=[],tabs=[],intro=[];
    for(const p of parts){
      if(p.type==="tab"){const t=nm&&nm.tabs[tabs.length];
        tabs.push({id:t?t.id:"tab-"+(tabs.length+1),title:p.title==="Tab"&&t&&/^tab-\d+(-\d+)?$/.test(t.id)?t.id:p.title,blocks:[]});}
      else{const made=openingBlocks([p]);
        if(tabs.length) tabs[tabs.length-1].blocks.push(...made);
        else{opening.push(...made);
          intro.push(p.type==="text"?p.markdown:["> [!"+p.kind+"]"+p.fold+" "+p.title].concat(p.markdown.split("\n").map(l=>"> "+l)).join("\n"));}}}
    const blurb=firstPara(intro.join("\n\n"),refsIn(m.id));if(blurb) out.blurb=blurb;
    if(opening.length) out.opening=opening;
    if(tabs.length) out.tabs=tabs.map(t=>t.blocks.length?t:{id:t.id,title:t.title});
    /* the front matter's notice is a module's only in a file with nothing beside it */
    if(nm&&(nm.notice.length||nm.emptyNotice)&&!(nm.fromFront&&entries.filter(holds).length>1)){const no={};for(const [k,v] of nm.notice) if(v!=="") no[k]=v;out.notice=no;}
    out.activities=e.acts.map(a=>activity(a,id,holder));
    return out;});
  /* a file that holds one activity outside every module is covered by its front matter's license, copyright and source (the
     engine's model says the same of a fenced module) */
  if(modules.length===1&&!entries[0].fenced){const no={};for(const k of ["license","copyright","source"]) if(fm[k]) no[k]=String(fm[k]);
    if(Object.keys(no).length) modules[0].notice=no;}

  /* each footnote into the sources and citations of where it is defined: a module's, the activities outside every module (with
     the booklet's opening), or the data section's */
  const notes=list=>{const sources=[],citations=[];
    list.forEach((n,i)=>{const s=n.source;
      if(!s){citations.push({id:n.id,quote:String(n.text).trim()});return;}
      /* a page by its number (`p. 12`) is said in the page's language; any other place is as written */
      const paged=/^p\.\s*(?=\d+$)/i.exec(s.page),place=paged?s.page.slice(paged[0].length):s.page;
      const edition=s.detail,key="s"+(i+1);
      sources.push({key,title:s.title,edition:edition||undefined});
      citations.push({id:n.id,source:key,page:place||undefined,quote:s.quote,verifiedOn:s.verified||undefined});});
    return {sources,citations};};
  const out={id:fm.id||W.slugify(fm.title)||"booklet",version:fm.version||"",title:fm.title||undefined,modules};
  Object.defineProperty(out,"refsIn",{value:refsIn});
  const description=String(fm.description||"").trim();if(description) out.description=description;
  const opening=openingBlocks(openingOf(null));if(opening.length) out.opening=opening;
  for(const [n,m] of fenced.entries()){const target=modules.find(x=>x.id===(m.m.id||"module-"+(n+1)));
    if(!target) continue;
    const got=notes(book.notes.filter(x=>x.scope===m.m.id&&m.m.id!==""));
    if(got.citations.length){if(got.sources.length) target.sources=got.sources;target.citations=got.citations;}}
  const bare=notes(book.notes.filter(x=>x.scope===""));if(bare.citations.length) out.openNotes=bare;
  const shared=notes(book.notes.filter(x=>x.scope===null));
  if(shared.sources.length) out.sources=shared.sources;
  if(shared.citations.length) out.citations=shared.citations;
  out.widgets=book.widgets.map(w=>({...w.data,id:w.id,...(w.module?{module:w.module}:{})}));
  const figures={};
  for(const f of book.blocks){if(f.lang==="booklet") continue;const key=addrOf(f.module||"",f.id);
    if(!own(figures,key)) figures[key]={lang:f.lang,code:f.text};}
  if(Object.keys(figures).length) out.figures=figures;
  if(book.theme&&Object.keys(book.theme.spec).length) out.theme=book.theme.spec;
  return out;}

/* A page line in an open row ends the row and starts its page (booklet.html), where the engine's model keeps the row open and
   draws no page: the model is put that way before the pages are read from it. */
function endRows(book){
  for(const a of book.activities) for(const p of [...(a.rowPages||[])].reverse()){
    const list=a.segments;
    if(p.row!==null){
      const at=list.findIndex(s=>s.type==="row"&&!s.end&&s.line===p.row);
      list[at]={...list[at],cells:p.cells,count:p.count};
      const end=list.findIndex((s,i)=>i>at&&s.type==="row"&&s.end);
      if(end>=0){p.stray=list[end].line;list.splice(end,1);}}
    list.splice(p.at,0,{type:"page",id:p.id,title:p.title,parent:p.parent,icon:p.icon,line:p.line});}}

/* the widget engines the drawing knows, by name */
const ENGINES=Object.fromEntries(E.ENGINES.map(n=>[n,true]));

module.exports={ENGINES,endRows,design,linkHooks,figureNamed,findHeading,registries,QUESTION_KINDS,isShown,isMulti,tabsIn,tabPages,tabOpening,pageTree,blocksIn,blocksAll,qParts,isGroup,hintKind,isQuestion,
  placeOf,foldName,widgetIn,wordsOf,scopeOfModule,engOpts,moduleTabOf,fencedModule,linkNorm,moduleLinkId,addrOf,shortId,sameWords,plainText,fileOf,NOTICE_KEYS};
