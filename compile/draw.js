"use strict";
/* compile/draw.js: a booklet's design, drawn as one plain web page.

   The page is the renderer's print view made a web page (SPEC.md section 3, "a renderer with no tab bar"): every shown
   activity in file order, each under its title; its tabs one after another, each under its name; its pages run on with a
   quiet divider; its folds as <details>; its footnotes as numbered marks with the notes at the foot; its questions and
   widgets as a quiz that forgets (a pick-one or pick-any question answers when pressed, a widget's words highlight; the
   stylesheet does it, nothing is stored) or, where no response is defined, read-only. Prose is drawn by the renderer's own Markdown
   engine (renderer.js hands it this file's hooks for images, marks, math, figures and links), and every decision about
   the design (what is shown, a callout's look, a heading link's target, a citation's source) is the renderer's own helper,
   called by name. This file decides only the markup.

   What it cannot draw yet it marks: an HTML comment at the spot, and a line in the report (MARKED, below).
   It is handed the design and nothing else: no records, no drafts, no source text.

   One page or many. A booklet that shows one activity (or none) is one page, as in compile 0.1.0. A booklet that shows two or
   more is a contents page and one page per activity (planPages, below): drawPage is then called once for each page of the
   plan, with `unit` naming it. The contents page holds the booklet's opening, each module's opening and tabs, and a card
   for every activity; an activity's page holds the activity (and its module's opening when the module is that one
   activity). A link from one page to a heading or module that lives on another is left in xr.later while the pages are
   drawn, and settleLinks points it once every page has its ids. */
const H=require("./html.js");
const V=require("./views.js"),Th=require("./theme.js");
const {el,frag,trusted,comment}=H;

/* The compiler's own words: the few a page needs that the renderer has no string for. Every other word on the page
   (Hint, Solution, Notes, a callout kind's name, "About this module", an image's note) is the renderer's, in the
   booklet's language. */
const PAGE_WORDS={
  en:{toc:"On this page",back:"Back to the text",anchor:"Link to this section",diagram:"Diagram",contents:"Contents",notHere:"not in this booklet",dataMissing:f=>"The data file “"+f+"” could not be read.",
    dataWhy:{closed:"The page was built with no folder to read it from.",name:"Its name is not one a page reads.",missing:"It was not found beside the booklet.",big:"It is too big.",json:"It is not JSON.",path:"It holds nothing at the path the booklet names.",rows:"What it holds there is not a list of rows."},
    noEngine:e=>e?"This page cannot draw a widget of the engine “"+e+"”.":"This widget names no engine, so it is not drawn."},
  fr:{toc:"Sur cette page",back:"Retour au texte",anchor:"Lien vers cette section",diagram:"Diagramme",contents:"Sommaire",notHere:"absent de ce livret",dataMissing:f=>"Le fichier de données « "+f+" » n’a pas pu être lu.",
    dataWhy:{closed:"La page a été produite sans dossier où le lire.",name:"Une page ne lit pas un fichier de ce nom.",missing:"Il est introuvable à côté du livret.",big:"Il est trop volumineux.",json:"Ce n’est pas du JSON.",path:"Il ne contient rien au chemin que le livret indique.",rows:"Ce qu’il y contient n’est pas une liste de lignes."},
    noEngine:e=>e?"Cette page ne peut pas dessiner un widget du moteur « "+e+" ».":"Ce widget ne nomme aucun moteur : il n’est pas dessiné."},
  es:{toc:"En esta página",back:"Volver al texto",anchor:"Enlace a esta sección",diagram:"Diagrama",contents:"Contenido",notHere:"no está en este cuaderno",dataMissing:f=>"No se pudo leer el archivo de datos «"+f+"».",
    dataWhy:{closed:"La página se generó sin una carpeta de donde leerlo.",name:"Una página no lee un archivo con ese nombre.",missing:"No está junto al cuaderno.",big:"Es demasiado grande.",json:"No es JSON.",path:"No contiene nada en la ruta que indica el cuaderno.",rows:"Lo que contiene ahí no es una lista de filas."},
    noEngine:e=>e?"Esta página no puede dibujar un widget del motor «"+e+"».":"Este widget no nombra ningún motor, así que no se dibuja."}};

/* How each block type the renderer draws is drawn here: the name of its drawer in drawPage (DRAWERS), or {marked: the
   kind of mark it gets}. block() dispatches from this table, and drawPage refuses to run when a drawer it names is
   missing; COVERAGE, below, is made from it, and test/compile-coverage.test.js holds COVERAGE to the renderer's own
   tables. So a type marked drawn here is drawn, by a drawer that exists. */
const BLOCK_WAY={markdown:"prose",callout:"callout",row:"row",widget:"widget",
  text:"question",lines:"question",choice:"question",multi:"question",scale:"question",matrix:"question",number:"question",date:"question",listen:"question",
  query:"query",copy:{marked:"copy"}};
/* each widget engine drawn, and how: drawPage's ENGINE_DRAW must hold exactly these */
const ENGINE_WAY={"grid-select":"drawn: its words press and highlight on the page, nothing kept","svg-regions":"drawn: its figure, and its places by name, pressed and highlighted on the page, nothing kept"};
/* How each of the renderer's tables is handled: "drawn", or a reason it is marked instead. test/compile-coverage.test.js
   fails when the renderer has a block type, question kind, engine or query view that is in neither. Callout kinds are
   all drawn, each in its own look (CALLOUT_LOOK), and an unknown kind is marked and drawn as the renderer draws it. */
const COVERAGE={
  blocks:Object.fromEntries(Object.entries(BLOCK_WAY).map(([k,v])=>[k,typeof v==="string"?"drawn":"marked: "+v.marked])),
  engines:{...ENGINE_WAY},
  views:{cards:"drawn",table:"drawn",list:"drawn",tiles:"drawn",bars:"drawn",line:"drawn"}};
/* the things the page leaves off, and why, as the report and the comments word them */
const MARKED={
  data:"a data file that could not be read: its block has no rows",
  kept:"a query over kept entries or answers: drawn empty, since the compiler never reads a booklet's records",
  mermaid:"a diagram shown as its source, not drawn",
  regionsFigure:"the body map's figure is not drawn, but its places are named below it",
  link:"a link to a booklet not compiled with this one: drawn as its words, and that it is not here",
  each:"a question asked for each pick in another: not compiled (the reference renderer does not draw it either, and a page keeps no picks to draw it from)",
  eachRow:"a question asked for each row of a data block that no view in its activity draws: left off",
  kind:"an unknown callout kind: drawn as a note, with the renderer's line saying the kind is not known",
  engine:"a widget whose engine this compiler does not draw: its title and a line saying so are shown",
  widget:"a widget block whose widget is not in the file: left off",
  block:"a block this compiler does not know: left off",
  heading:"a link to a heading that is not on this page: drawn as its words",
  brokenMark:"a citation mark that names no note in its module: drawn as [?id]",
  figure:"an embed of a block that its module does not hold, or that is no figure: left off",
  figureInWords:"a figure embedded in a title, an option or other words of one line, which have no place for one: left off",
  image:"an image that is not drawn: its words and address are shown instead",
  media:"audio or video, which a compiled page does not play: its name and address are shown instead",
  copy:"a copy button: a compiled page keeps no answers and holds no clipboard code, so the button is left off"};

const HEAD=/^h([1-6])$/;
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);

/* HOME is the contents page's key in a plan (and a booklet's one page). It is a Symbol, not a word, so that no activity id,
   whatever its author wrote (`index` is a likely one), can be the same key and take the contents page's place. */
const HOME=Symbol("the contents page");
/* planPages(X, parsed, name): the pages a booklet makes. {paged: false, pages: [the one page]} for a booklet that shows no
   more than one activity (compile 0.1.0's single page, whole). Otherwise {paged: true, pages}: the contents page (key
   HOME, at the booklet's folder) and one page for each shown activity, in the order the booklet reads (its modules in
   file order, a module's activities as the renderer keeps them, a page before the ones under it). An activity's page is
   at <name>/<folder>/, the folder being the activity's id made a plain address by the renderer's slugify. The module
   is never in the address, since a booklet is usually one module and the id is what the author wrote; two activities
   of one id in two modules (ids are the module's own) take their module's id in front, and a clash that is left takes a
   number, so an address changes only when the author makes two the same. The page's title is the activity's, or, for
   a module of one activity, the module's (that module's card and page stand for it). */
/* where the `[label]: address` lines of a booklet's title are looked for: the opening's place, or its first module's when that names it */
const titleRefs=(R,d)=>d.refsIn(R.nonEmpty(R.tx(d.title,""))||!(d.modules||[]).length?null:R.scopeOfModule(d.modules[0]));
/* the same for a module's title, which is the booklet's when its line has none */
const modTitleRefs=(R,d,m)=>m.titleFrom==="booklet"?titleRefs(R,d):d.refsIn(R.scopeOfModule(m));
function planPages(X,P,name){
  const R=X.R,d=P.design,mods=d.modules||[];
  const seen=new Set(),acts=[];
  mods.forEach(m=>m.activities.forEach(a=>{if(R.isShown(a)&&!seen.has(a.id)){seen.add(a.id);acts.push({a,m});}}));
  const bookRaw=R.tx(d.title,"")||R.tx((mods[0]||{}).title,""),bookRefs=titleRefs(R,d),bookTitle=R.plainText(bookRaw,bookRefs)||name;
  if(acts.length<2) return {paged:false,pages:[{key:HOME,kind:"whole",folder:"",title:bookTitle}]};
  const slug=v=>R.slugify(v)||"page",base=acts.map(({a})=>slug(R.shortId(a.id)));
  const dup=new Set(base.filter((b,i)=>base.indexOf(b)!==i)),used=new Set();
  const folders=acts.map(({m},i)=>{const scope=R.scopeOfModule(m),f=dup.has(base[i])&&scope?slug(scope)+"-"+base[i]:base[i];
    let g=f,n=2;while(used.has(g)) g=f+"-"+(n++);used.add(g);return g;});
  const pages=[{key:HOME,kind:"contents",folder:"",title:bookTitle,md:bookRaw,refs:bookRefs}];
  acts.forEach(({a,m},i)=>{const single=!R.isMulti(m),raw=(single&&R.tx(m.title,""))||R.tx(a.title,"")||R.shortId(a.id),refs=single&&R.nonEmpty(R.tx(m.title,""))?modTitleRefs(R,d,m):d.refsIn(R.scopeOfModule(m));
    pages.push({key:a.id,kind:"activity",folder:folders[i],a,m,multi:!single,title:R.plainText(raw,refs),md:raw,refs});});
  const byKey=new Map(pages.map(p=>[p.key,p]));
  const modKey=id=>{const m=mods.find(x=>x.id===id&&R.scopeOfModule(x)!=="");
    const only=m&&!R.isMulti(m)?pages.find(p=>p.m===m):null;return only?only.key:HOME;};
  /* the address of page `to` as page `from` writes it */
  const href=(from,to)=>{const f=byKey.get(from),t=byKey.get(to),up=f&&f.kind==="activity"?"../":"";
    return t&&t.kind==="activity"?up+t.folder+"/":up||"./";};
  return {paged:true,pages,byKey,modKey,href};}

/* a page's title, as drawPage takes it and as the other booklets of a run list it: the booklet's title, else its first module's,
   else its address */
const titleOf=(X,P,name)=>{const d=P.design,t=v=>X.R.plainText(X.R.tx(v,""),titleRefs(X.R,d));return t(d.title)||t((d.modules[0]||{}).title)||name;};

/* drawPage(X, parsed, o): the page's article and what the page and the report need.
   o: {name, form: "standalone"|"site", forceScript (tests: say the page needs booklet.js), siblings: Map of the addresses compiled in the same run to their titles, image(rel, ext) ->
   {ok, width, height} | {ok:false, why: a renderer ui string's name, detail}, figure(svgText, idPrefix, labelOf) ->
   {ok, html} | {ok:false, why}, diagram(code, idPrefix, word) -> {ok, html} | {ok:false, why}}. A drawPage without figure or diagram
   draws neither: a figure is marked and a diagram is its source. A booklet of many pages also gives o.plan (planPages), o.unit
   (the plan's page to draw) and o.xr ({pages: new Map(), later: []}, shared by all the pages of one form). */
function drawPage(X,P,o){
  const R=X.R,M=X.M,design=P.design;
  X.setBook(design);
  const ui=R.tableTag(P.lang)||"en";
  X.setLang(ui);
  const T=g=>R.strings(g),W=PAGE_WORDS[ui.split("-")[0]]||PAGE_WORDS.en;
  const st={defs:Object.create(null),refs:[],pend:[],notes:[],noteBy:new Map(),heads:new Map(),mtabs:new Map(),modHead:new Map(),
    marked:[],pageHeads:[],images:[],links:[],readOnly:[],forIds:[],qn:0,needsScript:!!o.forceScript,counts:{modules:0,activities:0,callouts:0,folds:0,questions:0,widgets:0,queries:0,figures:0,diagrams:0,images:0,math:0,notes:0,links:0,pages:0},
    asks:[],said:new Set(),openNotes:[],where:"",scope:"",reg:null,regKey:null,act:null,lede:null,ledeAt:null,mathIds:new Set(),labelled:[],svgSeq:0,dgSeq:0};
  const tx=(v,f)=>R.tx(v,f),plain=v=>R.plainText(tx(v,""),st.defs);
  const bookTitle=titleOf(X,P,o.name);
  const U=o.unit||{kind:"whole"},plan=o.plan||null,xr=o.xr||null,KEY=U.key||HOME,deep=U.kind==="activity";
  const pageTitle=deep?U.title:bookTitle;
  /* the page's title as it is written: the activity's, or the booklet's, else its first module's; and where its links are looked for */
  const pageMd=deep?U.md:[tx(design.title,""),tx((design.modules[0]||{}).title,"")].find(t=>R.nonEmpty(t))||pageTitle,pageRefs=deep?U.refs:titleRefs(R,design);
  /* the ids and radio names the page's inputs take: the page's own address in them, so two fragments on one host page do not collide.
     A page of a booklet of many pages has its own address (the booklet's and its folder), so its ids differ from its sister pages' too */
  const IDP="bk-"+(String(o.name+(deep?"-"+U.folder:"")).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"page")+"-";

  /* ---- marks: what the page leaves off ---- */
  const mark=(kind,what,why)=>{st.marked.push({kind,what,where:st.where,...(why?{why}:{})});
    return comment("booklet: "+what+" ("+st.where+"): "+MARKED[kind]+(why?": "+why:""));};

  /* ---- the renderer's Markdown engine, with this page's hooks ---- */
  const headingLink=(hit,kids)=>{const a=el("a",{class:"bk-link"},...kids);st.pend.push({a,hit,where:st.where});return a;};
  /* The links in prose are the renderer's own link hooks (linkHooks, for the module in hand): which targets are links,
     which heading a link finds and which module a link names are design.js's and web/'s rules. Its headingLink and
     moduleLinkNode return what they were handed, and the element is made here. */
  const linkOut=x=>{if(x&&typeof x==="object"&&x.__heading) return headingLink(x.__heading.hit,Array.from(x.__heading.kids||[]));
    if(x&&typeof x==="object"&&x.__module) return moduleLink(x.__module.target,x.__module.kids?Array.from(x.__module.kids):null);
    return x;};
  const linkHooks={
    link:(target,label)=>linkOut(R.linkHooks(st.scope).link(target,label)),
    anchor:(slug,kids)=>linkOut(R.linkHooks(st.scope).anchor(slug,kids)),
    moduleLink:(target,kids)=>linkOut(R.linkHooks(st.scope).moduleLink(target,kids))};
  const proseOpts=()=>({keepDrawn:true,idPrefix:"",image,mark:id=>noteMark(id),math,embed,refs:st.defs,...linkHooks,
    fence:(lang,code)=>lang==="mermaid"?diagram(code,"a mermaid fence"):null});
  /* a booklet line's words (a title, a label, help, an option): inline Markdown (SPEC.md section 4), an image
     as in prose, no citation mark; `flat` (inside a fold's summary, an option) a link as its words */
  const labelOpts=flat=>({...R.PLAIN_OPTS,keepDrawn:true,image,embed:embedInWords,math:tex=>math(tex,false),anchor:(h,k)=>k,flat:!!flat,...(flat?{}:linkHooks)});
  const unlink=x=>{if(x instanceof H.Node&&x.tag==="a"){x.tag="";x.attrs={};}};
  /* `refs`: the addresses of reference links, for words written in another place than the one being drawn */
  const words=(s,flat,more,refs)=>{const out=M.renderInline(String(s==null?"":s),{opts:{...labelOpts(flat),...more},refs:refs||st.defs});
    if(flat) H.walk(out,unlink);else onlyOuter(out);return out;};
  /* a picture in a link is part of that link: a link of its own is its words */
  const onlyOuter=nodes=>H.walk(nodes,x=>{if(x instanceof H.Node&&x.tag==="a") H.walk(x.kids,unlink);});
  /* the words under a line (help, an option, a reply, an anchor, an item): the same, with their citation marks. A mark in an option is
     its number alone, since pressing the option picks it */
  const said=(s,flat,more)=>words(s,flat,{mark:id=>noteMark(id,flat),...more});
  /* the same words drawn a second time on a page (a title again in a crumb, a pager link or a card, or a card's blurb): a formula
     in them is not another formula of the booklet, so it is not counted again, and an image in them is its alt text */
  const again=(s,refs)=>{const n=st.counts.math,r=words(s,true,{image:R.PLAIN_OPTS.image,embed:R.fileOf},refs);st.counts.math=n;return r;};
  const prose=text=>tidyProse(M.mdNodes(String(text==null?"":text),proseOpts()));

  /* the engine's own classes renamed into the compiler's, its tables wrapped so a wide one scrolls on its own, and a
     paragraph that holds a block (a figure embedded in a line) split around it */
  function tidyProse(nodes){const out=[];
    const BLOCKISH=["pre","div","figure","table","ul","ol"];
    const blockish=k=>k instanceof H.Node&&(BLOCKISH.includes(k.tag)||k.tag===""&&k.kids.some(blockish));
    for(const n of nodes){
      H.walk(n,x=>{if(!(x instanceof H.Node)) return;if(x.attrs.class==="num") x.attrs.class="bk-num";});onlyOuter(n);
      if(n instanceof H.Node&&n.tag==="table") out.push(el("div",{class:"bk-table"},n));
      else if(n instanceof H.Node&&n.tag==="p"&&n.kids.some(blockish)){
        let cur=el("p",{});const flush=()=>{const k=cur.kids,n=k.length;if(n&&typeof k[n-1]==="string") k[n-1]=k[n-1].replace(/\s+$/,"");
          if(n&&typeof k[0]==="string") k[0]=k[0].replace(/^\s+/,"");
          if(k.some(x=>typeof x!=="string"||x.trim())) out.push(cur);cur=el("p",{});};
        for(const k of n.kids){if(blockish(k)){flush();out.push(k);}else cur.kids.push(k);}
        flush();}
      /* a paragraph of nothing but what was left off is no paragraph: only the marks stay */
      else if(n instanceof H.Node&&n.tag==="p"&&n.kids.some(k=>typeof k!=="string")&&nothing(n)) out.push(...n.kids.filter(k=>typeof k!=="string"));
      else out.push(n);}
    return out;}
  const nothing=x=>typeof x==="string"?!x.trim():x instanceof H.Comment||x instanceof H.Node&&(x.tag===""||x.tag==="p")&&x.kids.every(nothing);

  /* ---- images: a relative path by the renderer's rule, the file checked by compile.js; anything else as words ---- */
  /* an image, or what stands for it, with its title under it as its caption (SPEC.md section 6) */
  function image(alt,src,title){const node=picture(alt,src),made=R.nonEmpty(title)?el("span",{class:"bk-captioned"},node,el("span",{class:"bk-caption"},title)):node;
    made.said=alt||"";return made;}
  function picture(alt,src){
    const a=String(src==null?"":src).replace(/[\u0000-\u001f\u007f-\u009f]/g,""),shown=a.length>160?a.slice(0,160)+"…":a;
    const box=note=>frag(comment("booklet: "+(alt?"the image “"+alt+"”":"an image")+" at "+JSON.stringify(shown)+" ("+st.where+"): "+MARKED.image),
      el("span",{class:"bk-imgbox"},alt?el("span",{class:"bk-imgalt"},alt):null,el("span",{class:"bk-imgnote"},note),
        shown?el("code",{class:"bk-imgsrc"},shown):null));
    /* audio and video are never played here: their name and address, and an https address as a link (SPEC.md section 6, "Audio and video") */
    const media=R.mediaClass(a);
    if(media==="audio"||media==="video"){const code=el("code",{class:"bk-imgsrc"},shown);
      return frag(comment("booklet: "+(alt?"the "+media+" “"+alt+"”":media)+" at "+JSON.stringify(shown)+" ("+st.where+"): "+MARKED.media),
        el("span",{class:"bk-imgbox"},alt?el("span",{class:"bk-imgalt"},alt):null,
          /^https?:\/\//i.test(a)&&R.urlOk(a)?el("a",{class:"bk-link",href:a,target:"_blank",rel:"noopener noreferrer"},code):code));}
    /* a web address with no extension is a page, not a picture: a link (SPEC.md section 6, "Not part of the format") */
    if(R.WEB_ADDRESS.test(a)&&!/\/\/[^/]+\/.*\.[A-Za-z0-9]+$/.test(a.split(/[?#]/,1)[0])){st.counts.links++;
      return el("a",{href:a,target:"_blank",rel:"noopener noreferrer"},alt||shown);}
    const p=R.imagePath(a);
    if(!p){st.images.push({src:shown,ok:false,where:st.where,why:"not a relative path the renderer reads (letters, digits, _ . / -; no leading /, no part starting with a dot; an image extension)"});
      return box(T("ui").imgNotShown);}
    const r=o.image(p.rel,p.ext);
    if(!r.ok){st.images.push({src:p.rel,ok:false,where:st.where,why:r.detail||r.why});return box(T("ui")[r.why]||T("ui").imgNotShown);}
    st.images.push({src:p.rel,ok:true});st.counts.images++;
    return el("img",{src:(deep?"../":"")+p.rel,alt:alt||"",width:r.width,height:r.height});}

  /* ---- math, as MathML at build time; a formula Temml cannot read is shown as its TeX ---- */
  function math(tex,display){st.counts.math++;let ml=null;
    try{ml=X.temml.renderToString(String(tex),{displayMode:!!display,throwOnError:true,trust:false});}catch(e){ml=null;}
    const cls="bk-math"+(display?" bk-math-display":"");
    if(typeof ml!=="string"||!/^<math[\s>]/.test(ml)) return el("span",{class:cls+" bk-math-raw"},String(tex));
    /* Temml writes a display formula's one style as an inline style attribute; booklet.css sets the same thing
       (.bk-math-display math), so a host whose security policy refuses inline styles draws it the same */
    ml=ml.replace(/^(<math\b[^>]*?) style="display:block math;"/,"$1");
    /* \label writes an id and \ref / \eqref a link to one (href="#…"): both are given the bk-tml- prefix, so no label
       can take an id the page or a host uses, and a label written twice keeps its ids unique (the links go to the first) */
    ml=ml.replace(/(\sid=)(["'])([^"']*)\2/g,(m,a,q,id)=>a+q+mathId(id)+q).replace(/(\shref=)(["'])#([^"']*)\2/g,(m,a,q,id)=>a+q+"#bk-tml-"+id+q);
    const made=el("span",{class:cls},trusted(ml));made.said=String(tex);return made;}
  function mathId(id){const base="bk-tml-"+id;let v=base,i=2;while(st.mathIds.has(v)) v=base+"-"+(i++);st.mathIds.add(v);return v;}

  /* the ids of a figure or a diagram begin with the page's own prefix (IDP: bk-<name>- and, on an activity's page, bk-<name>-<folder>-) and the
     figure's number on the page (bk-<name>-dg2, bk-<name>-<folder>-f1), the same prefix the questions' ids take, so two pages put into one
     host page, each numbering from 1, keep their ids apart */
  /* A name or folder with a character an id cannot hold (or a capital) has it written as "-" in IDP, so "a.b" and "a-b" would share a prefix. A figure's
     or a diagram's prefix then gets a short hash of the raw name after it, so those two stay two (the questions' ids take IDP alone). */
  const rawKey=String(o.name+(deep?"-"+U.folder:"")),slug=IDP.slice(3,-1),
    figP=rawKey===slug?IDP:IDP+(()=>{let h=5381;for(const c of rawKey) h=(h*33+c.codePointAt(0))>>>0;return h.toString(36).slice(0,4);})()+"-";
  const idPrefix=kind=>figP+kind+(++st.svgSeq);

  /* ---- figures: a prose embed (![[#^id]]) read by the renderer's figureHooks; a diagram is drawn or shown as its source, anything else is code ---- */
  function embed(t){const f=R.figureHooks(st.scope).embed(t);
    /* `![[name.ext]]`, a file beside the booklet: a relative path, any `|size` left off (SPEC.md section 6, "Images") */
    const file=String(t).split("|")[0].trim();
    if(!f&&!file.startsWith("#")&&(R.mediaClass(file)||R.WEB_ADDRESS.test(file))) return image(file,file);
    if((!f||!f.__figure)&&/^[^|]*#\^/.test(file)) return mark("figure","the embed of “"+file+"”");
    if(!f||!f.__figure) return null;
    const g=f.__figure;
    if(g.lang==="mermaid") return diagram(g.code,"the figure “"+g.id+"”");
    return el("pre",{},el("code",g.lang?{"data-lang":g.lang}:{},g.code));}
  const isFigure=t=>{const f=R.figureHooks(st.scope).embed(t);return !!(f&&f.__figure);};
  const embedInWords=t=>isFigure(t)?mark("figureInWords","the figure “"+String(t)+"”"):embed(t);
  /* the ids an SVG carries are kept apart from the page's own: no heading takes one */
  const ownIds=svg=>{for(const m of String(svg).matchAll(/\sid="([^"]*)"/g)) st.mathIds.add(m[1]);};
  /* a diagram drawn at build time (o.diagram, compile.js), else its source with the reason in the mark; the source is the
     fallback, so a page without a browser to draw with still holds every diagram's words */
  function diagram(code,what){
    const r=o.diagram?o.diagram(String(code),idPrefix("dg"),W.diagram):{ok:false,why:"this build draws no diagrams"};
    const nth=++st.dgSeq;
    if(r&&r.ok){st.counts.diagrams++;ownIds(r.html);return el("figure",{class:"bk-diagram"},trusted(r.html,true));}
    /* the report names which diagram it is: its place among the booklet's diagrams and the first words of its source */
    const words=String(code).replace(/[\u0000-\u001f\u007f\u2028\u2029\u201c\u201d]+/g," ").replace(/\s+/g," ").trim();
    const ord=nth+(nth%100>=11&&nth%100<=13?"th":["th","st","nd","rd"][nth%10]||"th");
    return frag(mark("mermaid",what+" (its "+ord+" diagram, \u201c"+(words.length>28?words.slice(0,28)+"\u2026":words)+"\u201d)",r&&r.why),el("pre",{class:"bk-figure-src"},el("code",{"data-lang":"mermaid"},String(code))));}

  /* ---- links to a whole module (SPEC.md section 3) ---- */
  function moduleLink(target,kids){const id=R.moduleLinkId(target);
    if(!id) return kids&&kids.length?kids:String(target);
    const mod=R.fencedModule(id,design.modules);
    if(mod){st.counts.links++;const a=el("a",{class:"bk-link"},...(kids&&kids.length?kids:words(tx(mod.title,id),true)));
      const at=plan?plan.modKey(mod.id):KEY;
      if(at!==KEY) xr.later.push({a,key:at,from:KEY,find:T=>T.modHead.get(mod.id)||T.top,lose:()=>{a.tag="";a.attrs={};}});
      else st.refs.push({a,to:()=>st.modHead.get(mod.id)||st.top});
      return a;}
    if(o.siblings&&o.siblings.has(id)&&/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)){st.counts.links++;st.links.push({to:id,where:st.where});
      return el("a",{class:"bk-link",href:(deep?"../../":"../")+id+"/"},...(kids&&kids.length?kids:[String(o.siblings.get(id)||id)]));}
    return frag(mark("link","the link to “"+id+"”"),el("span",{class:"bk-away"},...(kids&&kids.length?kids:[id]),el("span",{class:"bk-away-n"}," ("+W.notHere+")")));}

  /* ---- citation marks: numbered on the page in reading order, the notes at its foot ---- */
  function noteMark(id,flat){
    const c=st.reg.cites.get(id),Rt=T("reading");
    if(!c) return frag(mark("brokenMark","the mark [^"+id+"]"),el("span",{class:"bk-broken",title:Rt.broken(id)},"[?"+id+"]"));
    const key=st.regKey+"\u0000"+id;let n=st.noteBy.get(key);
    if(!n){n={n:st.notes.length+1,c,src:st.reg.sources.get(c.source)||null,first:null,li:null};st.notes.push(n);st.noteBy.set(key,n);}
    if(flat){const s=el("sup",{class:"bk-mark"},String(n.n));if(!n.first){n.first=s;s.attrs.id="bk-ref-"+n.n;}return s;}
    const a=el("a",{class:"bk-mark-a","aria-label":Rt.mark(n.n)},String(n.n));
    if(!n.first){n.first=a;a.attrs.id="bk-ref-"+n.n;}
    st.refs.push({a,to:()=>n.li});
    return el("sup",{class:"bk-mark"},a);}
  /* a note as the renderer's endnote reads it (citeRefText), with the source's title as a <cite> and the verified badge */
  function noteBody(n){const Rt=T("reading"),c=n.c,src=n.src,out=[];
    const q=tx(c.quote,""),pl=R.pageLine(c,Rt);
    if(R.plainRef(c,src)){if(R.nonEmpty(q)) out.push(q);if(pl) out.push((out.length?". ":"")+pl);}
    else{
      if(src){const ed=tx(src.edition,"");out.push(el("cite",{},tx(src.title,src.key)),R.nonEmpty(ed)?", "+ed:"");}
      else out.push(el("span",{class:"bk-bad"},Rt.noSource(String(c.source==null?"":c.source))));
      if(pl) out.push(". "+pl);
      if(R.nonEmpty(q)) out.push(". ",el("q",{class:"bk-quote"},q));}
    if(R.hasVal(c.verifiedOn)) out.push(" ",el("span",{class:"bk-verified"},"✓ "+Rt.verified(R.longDate(String(c.verifiedOn).trim()))
      +(R.hasVal(c.verifiedBy)?" ("+Rt.how+": "+String(c.verifiedBy).trim()+")":"")));
    return out;}

  /* ---- icons, from the renderer's own sprite ---- */
  const iconSvg=name=>{const inner=X.icons[name];if(!inner) return null;
    return trusted('<svg class="bk-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+inner+"</svg>");};
  const icon=name=>{const svg=iconSvg(name);return svg?el("span",{class:"bk-ci","aria-hidden":"true"},svg):null;};

  /* ---- blocks ---- */
  /* a list of blocks drawn; a block that draws as several nodes (prose, a mark and what it marks) stands as those nodes */
  const blocks=list=>(Array.isArray(list)?list:[]).map(block).filter(x=>x!=null).flatMap(x=>x instanceof H.Node&&x.tag===""?x.kids:[x]);
  /* the drawers BLOCK_WAY names, and the words each kind of marked block is named by */
  const DRAWERS={prose:b=>frag(...prose(b.text)),callout:b=>callout(b),widget:b=>widget(b),question:b=>question(b),query:b=>query(b),
    row:b=>el("div",{class:"bk-row"},...R.blocksIn(b).map(c=>el("div",{class:"bk-rowcell"},...blocks(R.blocksIn(c)))))};
  const MARKED_AS={copy:b=>"the copy button “"+(plain(b.label)||b.id||"?")+"”"};
  for(const way of Object.values(BLOCK_WAY)) if(typeof way==="string"?!hasOwn(DRAWERS,way):!hasOwn(MARKED_AS,way.marked)||!hasOwn(MARKED,way.marked))
    throw new Error("draw.js: BLOCK_WAY names a way to draw that drawPage does not have: "+JSON.stringify(way));
  function block(b){
    if(!b||typeof b!=="object") return null;
    if(R.QUESTION_KINDS.has(b.type)&&b.each){
      /* one asked for each row is drawn in the rows of its source's views (query, above): with no such view it is drawn nowhere */
      if(st.asks.some(a=>a.b===b&&a.views>0)) return null;
      st.counts.questions++;return mark(b.eachRow!==undefined?"eachRow":"each","the question “"+(plain(b.label)||b.id)+"”");}
    const way=hasOwn(BLOCK_WAY,b.type)?BLOCK_WAY[b.type]:null;
    if(!way) return mark("block","the “"+String(b.type)+"” block “"+String(b.id||"?")+"”");
    if(typeof way!=="string") return mark(way.marked,MARKED_AS[way.marked](b));
    if(way==="callout") return DRAWERS.callout(b);
    const node=DRAWERS[way](b);
    if(R.QUESTION_KINDS.has(b.type)&&node instanceof H.Node&&node.tag==="fieldset") R.qParts(b).forEach(p=>node.append(fold(p)));
    if(b.type!=="callout"&&R.placeOf(b)==="folded"){st.counts.folds++;
      return el("details",{class:"bk-fold bk-plain"},el("summary",{},el("span",{class:"bk-ftitle"},...words(R.foldName(b),true))),el("div",{class:"bk-cb"},node));}
    return node;}

  /* a callout drawn where it stands: its kind's colour, picture and word, its title, its body */
  function callout(b){
    const grp=R.isGroup(b),unknown=!!b.unknown;
    const flag=unknown?mark("kind","the callout kind “"+String(b.kind)+"”"):null;
    if(R.placeOf(b)==="folded") return flag?frag(flag,fold(b)):fold(b);
    st.counts.callouts++;
    const title=tx(b.title,""),body=el("div",{class:"bk-cb"},...blocks(R.blocksIn(b)));
    if(grp) return el("section",{class:"bk-group"},R.nonEmpty(title)?el("p",{class:"bk-gtitle"},...words(title)):null,body);
    /* as the renderer's calloutNode: a hint or solution drawn outside its question is plain; an unknown kind takes the
       note's look (calloutLook's own fallback) and the renderer's line saying the kind is not known */
    const look=b.outside?null:R.calloutLook(b.kind);
    const box=el("aside",{class:"bk-callout"+(look?" bk-hue-"+look.hue+" bk-k-"+look.label:" bk-plain"),role:"note"},
      look?el("p",{class:"bk-chead"},icon(look.icon),el("span",{class:"bk-cl"},T("reading").kind[look.label]||look.label)):null,
      R.nonEmpty(title)?el("p",{class:"bk-ctitle"},...words(title)):null,
      unknown?el("p",{class:"bk-unknown"},T("reading").unknownKind(String(b.kind))):null,body);
    return flag?frag(flag,box):box;}
  /* a callout folded with "-", or a question's own hint or solution: a <details>, closed, that opens with no script */
  function fold(b){st.counts.folds++;
    const hs=R.hintKind(b);
    /* a kind the page does not know takes the note's look, as it does unfolded (calloutLook's own fallback). The renderer's
       own fold draws such a kind plain, under the word Note; the compiler keeps folded and unfolded alike */
    const look=hs||R.isGroup(b)?null:R.calloutLook(b.kind),word=look||(hs?null:R.calloutLook(b.kind));
    const named=tx(b.title,"");
    const body=blocks(R.blocksIn(b));
    if(b.unknown) body.unshift(el("p",{class:"bk-unknown"},T("reading").unknownKind(String(b.kind))));
    let title=R.nonEmpty(named)?named:hs?T("cards")[hs]:word&&!R.isGroup(b)?T("reading").kind[word.label]:R.foldName(b);
    /* an untitled group is named by the first words of what it holds */
    if(R.isGroup(b)&&!R.nonEmpty(named)){let first="";
      H.walk(body,x=>{if(first) return false;if(x instanceof H.Node&&(x.tag==="p")){first=H.nameOf(x);return false;}});
      if(!first){const q=R.blocksAll(R.blocksIn(b)).find(R.isQuestion);if(q) first=plain(q.label);}
      if(R.nonEmpty(first)) title=R.clip(first,80);}
    const pic=look?icon(look.icon):hs?icon(hs==="hint"?"lightbulb":"circle-check"):null;
    const cls="bk-fold"+(hs?" bk-compact bk-"+hs:look?" bk-hue-"+look.hue+" bk-k-"+look.label:" bk-plain");
    return el("details",{class:cls},el("summary",{},pic,el("span",{class:"bk-ftitle"},...words(title,true))),el("div",{class:"bk-cb"},...body));}

  /* ---- questions ----
     A question is a <fieldset class="bk-q" data-bk-kind="…">. A pick-one or pick-any question is a quiz: its options are real
     inputs and the page answers the way the renderer's own question does (SPEC.md section 5, "[x] marks a correct
     option"), with the stylesheet alone: the picked option is marked right or not quite, a right one the reader missed is
     marked as the answer, an option's reply shows under the options, and a pick-any question has a Check that marks every
     option at once. Nothing is stored: the inputs are the open page's, and autocomplete="off" keeps a browser from
     restoring them on reload. The one thing the stylesheet cannot do is speak: a graded question has an empty live
     region, and the script (compile/script/10-quiz.js, which only a graded question asks for) copies into it, as text,
     the sentence the compiler already wrote beside the question, so a screen reader hears the verdict.
     Every other kind stays read-only as in 0.1.0 (the renderer defines no response for a scale, a number, a date or a
     matrix, and a free-text prompt or an "add your own" option would need somewhere to keep what was typed); the build
     report lists each as "read-only here". The answer key is in the page's markup (a class on each right option), as it is
     in the booklet file: a page that must not give its answers away should not mark any. */
  /* the question's words; returns the ask line, which names the fieldset to a screen reader */
  function qHead(box,n,label,help){let ask=null;
    const head=tx(label,"");if(R.nonEmpty(head)){ask=el("p",{class:"bk-q-ask",id:IDP+"q"+n+"-ask"},...words(head));box.append(ask);st.labelled.push([box,ask]);}
    const h=tx(help,"");if(R.nonEmpty(h)) tidyProse([el("p",{},...said(h,false,{embed}))]).forEach(x=>{if(x instanceof H.Node&&x.tag==="p") x.attrs.class="bk-q-help";box.append(x);});
    return ask;}
  const readOnly=(b,why)=>{if(!st.said.has(b)){st.said.add(b);readOnlyOnce(b,why);}},readOnlyOnce=(b,why)=>st.readOnly.push({kind:b.type,what:"the "+b.type+" question “"+(plain(b.label)||b.id||"?")+"”",where:st.where,why});
  const READ_ONLY={text:"a free-text prompt is shown as text: a box to type in would need somewhere to keep what was typed",
    lines:"a list of lines is shown as text: boxes to type in would need somewhere to keep what was typed",
    scale:"the renderer defines no response for a scale",matrix:"the renderer defines no response for a matrix",
    number:"the renderer defines no response for a number",date:"the renderer defines no response for a date",
    listen:"playing media and ticking it as done would need a player and somewhere to keep the place: the media is shown as its name and address",
    open:"the reader's own words (open) would need somewhere to keep them"};
  /* a pick-one or pick-any question as a quiz: the right options (b.answer, positions from 1), its fieldset's extra classes */
  const quizOf=b=>{const listed=b.options||[],multi=b.type==="multi";
    const right=(Array.isArray(b.answer)?b.answer:b.answer?[b.answer]:[]).filter(k=>Number.isInteger(k)&&k>=1&&k<=listed.length);
    return {listed,multi,right,graded:right.length>0,gated:right.length>0&&multi};};
  function question(b,picked){st.counts.questions++;
    const kind=b.type,pick=kind==="choice"||kind==="multi",quiz=pick&&!b.open?quizOf(b):null;
    const box=el("fieldset",{class:"bk-q bk-q-"+kind+(quiz&&quiz.gated?" bk-gated":""),"data-bk-kind":kind,"data-bk-graded":quiz&&quiz.graded?true:null});
    const n=++st.qn;
    if(!qHead(box,n,b.label,b.help)) box.attrs["aria-label"]=plain(b.help)||String(b.id||kind);
    if(quiz) quizOptions(box,n,b,quiz,picked);
    else if(pick){readOnly(b,READ_ONLY.open);
      const ul=el("ul",{class:"bk-options "+(kind==="multi"?"bk-pick-many":"bk-pick-one")},...(b.options||[]).map(x=>el("li",{},...said(x))));
      if(b.open) ul.append(el("li",{class:"bk-own"},T("question").addOwn));
      box.append(ul);}
    else if(kind==="scale"){readOnly(b,READ_ONLY.scale);box.append(el("ul",{class:"bk-scale"},...(b.anchors||[]).map(a=>el("li",{},...said(a.text)))));}
    else if(kind==="matrix"){readOnly(b,READ_ONLY.matrix);const anchors=b.anchors||[];
      /* a grid where the items and the row of anchors fit side by side, else each item with the anchors under it as its options, by the
         width of the column the table stands in. The width a grid needs: 14rem for an item, and for each anchor its longest word */
      const need=14+anchors.reduce((w,a)=>w+Math.max(3.5,.62*Math.max(...plain(a.text).split(/\s+/).map(x=>x.length))+1),0);
      const size=need<=26?"s":need<=36?"m":need<=46?"l":"x";
      box.append(el("div",{class:"bk-mx bk-mx-"+size},el("div",{class:"bk-table"},el("table",{class:"bk-matrix"},
        el("thead",{},el("tr",{},el("td",{}),...anchors.map(a=>el("th",{scope:"col"},...said(a.text))))),
        el("tbody",{},...(b.items||[]).map(it=>el("tr",{},el("th",{scope:"row"},...said(it)),
          ...anchors.map(a=>el("td",{"aria-hidden":"true"},"○",el("span",{class:"bk-mx-a",hidden:true}," ",...again(a.text)))))))))));}
    else if(READ_ONLY[kind]) readOnly(b,READ_ONLY[kind]);
    if(b.media) box.append(el("div",{class:"bk-q-media"},...prose(b.media)));
    return box;}
  /* the options of a quiz, with their verdicts, replies and (pick-any with a right answer) Check, all in the markup and shown by the stylesheet */
  function quizOptions(box,n,b,Qz,picked){const Q=T("question"),{listed,multi,right,graded,gated}=Qz;
    /* Everything that only a press shows (a verdict, a reply, the verdict sentences, Check) is written with the hidden
       attribute, so a page read without its stylesheet (Reader View, a feed, a text browser, a snippet) shows the options
       alone, as 0.1.0 did, and never an answer. The stylesheet shows each by the state of the inputs. */
    const verdict=(cls,text)=>el("span",{class:"bk-verdict bk-v-"+cls,hidden:true},(cls==="wrong"?"✗ ":"✓ ")+text);
    const ul=el("ul",{class:"bk-options "+(multi?"bk-pick-many":"bk-pick-one")},...listed.map((o,i)=>{
      const k=i+1,isRight=right.includes(k),oid=IDP+"q"+n+"-o"+k;
      const inp=el("input",{type:multi?"checkbox":"radio",name:multi?null:IDP+"q"+n,id:oid,autocomplete:"off",checked:i===picked?true:null}),lab=el("label",{for:oid},...said(o,true));
      st.forIds.push([lab,inp]);
      const kids=[inp,lab];
      if(graded) kids.push(...(isRight?[verdict("right",Q.right),verdict("answer",Q.theAnswer)]:[verdict("wrong",Q.notQuite)]));
      const reply=Array.isArray(b.replies)&&typeof b.replies[i]==="string"?b.replies[i]:"";
      if(R.nonEmpty(reply)) kids.push(el("span",{class:"bk-reply",hidden:true},...reply.split("\n").map(l=>el("span",{class:"bk-reply-line"},...said(l)))));
      return el("li",{class:"bk-opt"+(isRight?" bk-right":"")},...kids);}));
    box.append(ul);
    /* Check follows the options (so it is the last stop after them for the keyboard) and is shown only once something is ticked */
    if(gated){const cid=IDP+"q"+n+"-check",cb=el("input",{type:"checkbox",class:"bk-check",id:cid,autocomplete:"off"}),
        lab=el("label",{class:"bk-check-btn",for:cid,"aria-hidden":"true"},Q.check);
      st.forIds.push([lab,cb]);box.append(el("p",{class:"bk-acts",hidden:true},cb,lab));}
    if(graded){
      const answer=right.map(k=>R.plainText(listed[k-1],st.defs)).join(", ");
      box.append(el("p",{class:"bk-say",hidden:true},el("span",{class:"bk-say-ok",hidden:true},Q.liveRight),el("span",{class:"bk-say-no",hidden:true},Q.liveNot(answer))),
        el("p",{class:"bk-live bk-sr","aria-live":"polite"}));
      st.keyed=true;}}

  /* ---- queries (SPEC.md section 6): a data block's rows, through the renderer's own pipeline ----
     A query over a data block is drawn as the view it asks for. A query over kept entries or answers is drawn empty (its
     `empty:` line, if it wrote one): the compiler is handed the design and never the records, and a summary of kept entries
     never has rows. Both are said, a mark at the spot for the second. */
  function query(b){
    const empty=typeof b.empty==="string"?b.empty.trim():"";
    if(!b.data){st.counts.queries++;
      /* each of these says which it is: its view (or a summary) and its place among the page's queries, so a list of them can be told apart */
      const v=b.view||{},which=(b.field?", the answers to “"+String(b.field)+"”":"")+(v.summary?", a summary":v.as?", as "+String(v.as):"");
      return frag(mark("kept","the query"+(b.from?" over “"+String(b.from)+"”":"")+which+" (query "+st.counts.queries+" on the page)"),el("p",{class:"bk-hint"},empty||T("dv").empty));}
    /* a data block whose file could not be read is still a block that names a file (compile/data.js leaves its fence as written), so it
       is found in its own module by the parse; its quiet box names the file (the reason is in the report) */
    const nf=b.data.file,gone=nf?{...((P.dataFiles||[]).find(f=>!f.ok&&f.src===nf.name&&f.key===nf.path)||{why:""}),src:nf.name,id:b.from}:null;
    if(gone){st.counts.queries++;const note=el("p",{class:"bk-hint"},W.dataMissing(gone.src)+(W.dataWhy[gone.code]?" "+W.dataWhy[gone.code]:""));
      return frag(mark("data","the data file “"+gone.src+"” (block “"+gone.id+"”)",gone.why),note);}
    const asks=st.asks.filter(a=>a.b.each===b.from&&a.mod===(b.data.mod||""));
    const cap=X.queryView(b,st.scope,asks.map(a=>a.b));
    st.counts.queries++;
    if(!cap) return el("p",{class:"bk-hint"},empty||T("dv").empty);
    const node=V.draw(cap,{R,T:T("dv"),icon:name=>iconSvg(name),lead:leadNodes,ask:askRow,askLine});
    if(!node) return mark("block","the “"+String(cap.as)+"” view of the query over “"+String(b.from)+"”");
    return node;}
  /* A question asked for each row, on the row `r`. It starts from what the row's field of its id holds: a value, or a list the reader
     would add to, which is shown under the question; a choice's own option that says the same is picked. */
  const heldBy=(q,r)=>Object.prototype.hasOwnProperty.call(r,q.id)?(Array.isArray(r[q.id])?r[q.id]:[r[q.id]]).map(R.cellText).filter(t=>t.trim()):[];
  const optionOf=(q,v)=>(q.options||[]).findIndex(x=>plain(x).trim().toLowerCase()===v.trim().toLowerCase());
  function askRow(q,r){const vals=heldBy(q,r),list=Array.isArray(r[q.id]);
    const at=!list&&vals.length?optionOf(q,vals[0]):-1,node=question(q,at);
    const rest=at>=0?[]:vals;
    if(rest.length) node.append(list?el("ul",{class:"bk-q-held"},...rest.map(v=>el("li",{},v))):el("p",{class:"bk-q-held"},rest[0]));
    R.qParts(q).forEach(p=>node.append(fold(p)));
    return node;}
  /* the same question on a row's line, as words: what the row holds, else the options it offers */
  function askLine(q,r){const vals=heldBy(q,r);
    if(vals.length) return [vals.join(", ")];
    const opts=(q.options||(q.anchors||[]).map(a=>a.text)||[]).map(x=>el("span",{class:"bk-q-opt"},...words(x,true)));
    return opts.flatMap((x,i)=>i?[" ",x]:[x]);}
  /* a row's `link` role leads its label there, as the same target does in prose: where it goes is the renderer's leadNodes,
     which asks the same link hooks; a heading or a module comes back named, and the element is made here */
  function leadNodes(set,r,roles,kids){
    return R.leadNodes(set,r,roles,kids).map(x=>{
      if(x&&typeof x==="object"&&x.tagName==="a"){const a=x.attrs||{};
        return el("a",{href:a.href,target:a.target,rel:a.rel},...Array.from(x.children||[],c=>typeof c==="string"?c:H.textOf(c)));}
      return linkOut(x);});}


  /* ---- widgets ----
     Each engine's words are real inputs a reader can press (a checkbox with its label drawn as the word's chip), unless the
     widget line says `readonly` (SPEC.md section 7), when they are shown as words with nothing to press. A press
     highlights the word and, when the cell or place has a note and `describe` is not already showing the notes, shows the
     note beside it. The stylesheet does it all; the pick lives only in the open page (an input's own state) and is gone on
     reload. The renderer's own field for a word of the reader's, and the words they wrote before, would need somewhere to
     keep them and are not drawn. */
  const pickable=(op,label,note,id)=>{
    if(op.readonly) return el("li",{},label);
    const inp=el("input",{type:"checkbox",id,autocomplete:"off"}),lab=el("label",{for:id},label);st.forIds.push([lab,inp]);
    return el("li",{class:"bk-pickable"},inp,lab,R.nonEmpty(note)&&!op.describe?el("span",{class:"bk-shows",hidden:true},note):null);};
  function widget(b){st.counts.widgets++;
    const Wd=R.widgetIn(design.widgets||[],b.widget,b.module);
    if(!Wd) return mark("widget","the widget block “"+(b.id||"?")+"” (widget “"+String(b.widget||"?")+"”)");
    const eng=String(Wd.engine||"");
    const C=R.wordsOf(Wd.copy);
    if(!hasOwn(R.ENGINES,eng)||!hasOwn(ENGINE_WAY,eng)){const t=tx(b.label,C.h);
      return frag(mark("engine","the widget “"+String(Wd.id||b.widget)+"” (engine “"+eng+"”)"),
        el("div",{class:"bk-q"},R.nonEmpty(t)?el("p",{class:"bk-q-ask"},...words(t)):null,el("p",{class:"bk-hint"},W.noEngine(eng))));}
    const box=el("fieldset",{class:"bk-q bk-widget bk-w-"+eng,"data-bk-kind":"widget"});
    if(!qHead(box,++st.qn,tx(b.label,C.h),tx(b.help,C.p))) box.attrs["aria-label"]=String(b.id||Wd.id||"widget");
    [C.stance,C.invite].filter(R.nonEmpty).forEach(x=>box.append(el("p",{class:"bk-q-hint"},x)));
    ENGINE_DRAW[eng](box,Wd,R.engOpts(b));
    return box;}
  let pickN=0;
  const ENGINE_DRAW={
    /* the grid: its axes, its cells in their colour names (or a quiet ramp by position), its items as words, and with
       `describe` each cell's note */
    "grid-select":(box,Wd,op)=>{const cells=Wd.cells||[],ax=Wd.axes||{},tone=(c,i)=>{const t=R.colourOf(c);return t?"bk-c-"+t:"bk-c-n"+(i%6);};
      const axis=(side,v)=>R.nonEmpty(tx(v,""))?el("p",{class:"bk-ax bk-ax-"+side},tx(v,"")):el("span",{class:"bk-ax bk-ax-"+side});
      box.append(el("div",{class:"bk-grid"},axis("top",ax.top),axis("left",ax.left),
        el("div",{class:"bk-cells"},...cells.map((c,i)=>el("div",{class:"bk-cell "+tone(c,i)},el("p",{class:"bk-cell-name"},tx(c.label,c.id)),
          el("ul",{class:"bk-words"},...(Wd.items||[]).filter(it=>it.cell===c.id).map(it=>pickable(op,tx(it.label,it.id),tx(c.note,""),IDP+"w"+(++pickN))))))),
        axis("right",ax.right),axis("bottom",ax.bottom)));
      if(op.describe&&cells.some(c=>c.note)) box.append(el("dl",{class:"bk-notes-of"},...cells.map((c,i)=>
        el("div",{class:"bk-cell "+tone(c,i)},el("dt",{},tx(c.label,c.id)),el("dd",{},tx(c.note,""))))));},
    /* the body map: each figure drawn as the SVG its file holds (checked, and written out again: diagrams.js figure()), with its
       places named beneath it; a figure that fails the checks is marked, and its places are still named */
    "svg-regions":(box,Wd,op)=>{const figs=Wd.figures||[],labelOf=id=>{const r=(Wd.regions||[]).find(x=>x.id===id);return r?tx(r.label,id):id;};
      const noteOf=id=>{const r=(Wd.regions||[]).find(x=>x.id===id);return r?tx(r.note,""):"";};
      const list=ids=>el("ul",{class:"bk-words"},...ids.map(id=>pickable(op,labelOf(id),noteOf(id),IDP+"w"+(++pickN))));
      if(!figs.length) box.append(list((Wd.regions||[]).map(r=>r.id)));
      figs.forEach(f=>{
        if(figs.length>1) box.append(el("p",{class:"bk-places-h"},tx(f.label,f.id)));
        if(typeof f.svg==="string"&&f.svg.trim()){
          const r=o.figure?o.figure(f.svg,idPrefix("f"),id=>plain(labelOf(id))):{ok:false,why:"this build draws no figures"};
          if(r&&r.ok){st.counts.figures++;ownIds(r.html);box.append(el("div",{class:"bk-svgfig"},trusted(r.html,true)));}
          else box.append(mark("regionsFigure","the figure “"+String(f.id)+"” of the widget “"+String(Wd.id||"")+"”",r&&r.why));}
        box.append(list(f.regions||[]));});
      /* `chips`: places offered beside the figure, those that no figure lists */
      const more=figs.length?(Wd.chips||[]).filter((id,i,a)=>a.indexOf(id)===i&&(Wd.regions||[]).some(r=>r.id===id)&&!figs.some(f=>(f.regions||[]).includes(id))):[];
      if(more.length) box.append(list(more));
      if(op.describe&&(Wd.regions||[]).some(r=>r.note)) box.append(el("dl",{class:"bk-notes-of"},...(Wd.regions||[]).filter(r=>r.note).map(r=>
        el("div",{class:"bk-cell bk-c-plain"},el("dt",{},tx(r.label,r.id)),el("dd",{},tx(r.note,""))))));}};
  if(JSON.stringify(Object.keys(ENGINE_DRAW).sort())!==JSON.stringify(Object.keys(ENGINE_WAY).sort()))
    throw new Error("draw.js: ENGINE_DRAW and ENGINE_WAY name different engines");

  /* ---- headings: the booklet's shallowest is one below its container, deeper ones keep their depth ---- */
  const levelOf=n=>n instanceof H.Node?+((HEAD.exec(n.tag)||[])[1]||0):0;
  function level(nodes,base){let min=7;
    for(const n of nodes){const L=levelOf(n);if(L&&L<min) min=L;}
    if(min===7) H.walk(nodes,x=>{const L=levelOf(x);if(L&&L<min) min=L;});
    if(min===7) return nodes;
    const by=base-min;
    H.walk(nodes,x=>{const L=levelOf(x);if(L) x.tag="h"+Math.max(Math.min(base,6),Math.min(6,L+by));});
    return nodes;}
  const heading=(lv,kids,cls)=>el("h"+Math.min(6,lv),cls?{class:cls}:{},...kids);
  /* a section of blocks drawn at `base`; `title`: the words a leading heading would repeat, drawn once */
  function section(list,base,title,titleNode){const nodes=blocks(list);
    if(title) dropTitle(nodes,title,titleNode);
    return level(nodes,base);}
  /* "draw the title once": the first heading that repeats the title above it is dropped, as the renderer drops it */
  /* the pictures and formulas among some nodes, each as it is written on the page */
  const drawnIn=nodes=>{const out=[];H.walk(nodes,x=>{if(!(x instanceof H.Node)||typeof x.said!=="string") return true;out.push(H.html(x));return false;});return out;};
  /* the pictures and formulas a title's Markdown draws: asked, not drawn, so nothing is counted, listed or left to be linked */
  const drawnBy=(md,refs)=>{const c={...st.counts},ids=new Set(st.mathIds),lists=[st.images,st.marked,st.pend,st.refs,st.links],n=lists.map(l=>l.length);
    const out=drawnIn(words(md,false,null,refs));
    Object.assign(st.counts,c);st.mathIds=ids;lists.forEach((l,i)=>{l.length=n[i];});return out;};
  function dropTitle(nodes,title,titleNode){let first=null;
    H.walk(nodes,x=>{if(first) return false;if(levelOf(x)){first=x;return false;}});
    if(!first||!R.sameWords(H.nameOf(first).replace(/\s+/g," "),String(title).replace(/\s+/g," "))) return;
    /* a picture or a formula the title does not draw is no repeat of it */
    const shown=drawnIn(titleNode||[]);
    if(drawnIn(first).every(x=>shown.includes(x))) H.removeFirst(nodes,x=>x===first);}
  /* the first paragraph under a title, drawn larger in place (the lede); the page's first one is its description */
  /* a line the page says of itself, or of rows that are not there, is no paragraph of the booklet: neither its lede nor its description */
  const isHint=p=>/\bbk-hint\b/.test(String(p.attrs.class||""));
  function lede(nodes){const f=nodes.find(n=>!(n instanceof H.Comment)&&!(typeof n==="string"&&!n.trim()));
    let p=f;if(p instanceof H.Node&&p.tag==="") p=p.kids.find(k=>!(typeof k==="string"&&!k.trim()));
    if(p instanceof H.Node&&p.tag==="p"&&!isHint(p)){p.attrs.class=(p.attrs.class?p.attrs.class+" ":"")+"bk-lede";if(!st.lede) st.lede=p;}}

  /* ---- an activity's headings, for links to them (findHeading says which activity; this finds the node) ---- */
  const norm=s=>R.linkNorm(s);
  function noteHeads(addr,nodes,title,tabs){const r={title,tabs:new Map(),text:new Map()};
    (tabs||[]).forEach(([t,n])=>{if(!r.tabs.has(norm(t))) r.tabs.set(norm(t),n);});
    H.walk(nodes,x=>{if(!(x instanceof H.Node)) return;
      const cls=String(x.attrs.class||"");
      if(levelOf(x)||/\bbk-(q-ask|ctitle|gtitle|ftitle)\b/.test(cls)){const t=norm(H.nameOf(x));if(t&&!r.text.has(t)) r.text.set(t,x);}});
    st.heads.set(addr,r);}

  /* ---- an activity, drawn whole ---- */
  function activity(a,base,ownHead,titleNode,titleText,first){
    st.act=a.id;st.where="activity “"+(plain(a.title)||a.id)+"”";st.counts.activities++;
    const out=[],tabsDrawn=[];let cb=base;
    /* the activity's questions asked for each row of a data block, each with how many of its views draw rows to ask it of */
    {const all=R.blocksAll(a.pages.flatMap(p=>R.blocksIn(p))),views=all.filter(b=>b.type==="query"&&b.data&&["table","list","cards"].includes((b.view||{}).as||"table"));
      st.asks=all.filter(b=>R.isQuestion(b)&&b.eachRow!==undefined).map(b=>({b,mod:b.eachRow,views:views.filter(v=>v.from===b.each&&(v.data.mod||"")===b.eachRow).length}));}
    let head=titleNode;
    if(ownHead){head=heading(base,words(tx(a.title,a.id)));out.push(head);cb=base+1;}
    const ts=R.tabsIn(a),flow=[];
    const pagesOf=ps=>{const nodes=[];ps.forEach((p,i)=>{if(i) nodes.push(el("hr",{class:"bk-next-page"}));nodes.push(...blocks(R.blocksIn(p)));});return nodes;};
    /* A named page (format 0.17, SPEC.md section 3, "Pages") is a titled section of its tab, and the tab's pages are drawn in the
       renderer's reading order, which pageTree keeps: depth first, a page, then the pages under it. `base` is the level of the tab's
       prose headings; a top page's title is a heading of that level, a page under it one deeper, and so on (no further than h6), and
       a page's own prose headings start one below its title. Each part of a page (a `***` section) keeps its page's title: the
       first is the page's heading, with the anchor, and a later part's is the same words again, quietly marked (bk-page-more) so the
       contents list and the share links leave it out. The words before a tab's first page line are its first page, drawn as they
       always were, so a tab with no page line is drawn exactly as before. A page with no words in its title is called by its id (SPEC.md
       section 3, the card's parts). The pages under a page follow it as sections of their own,
       inside its section; Back, Up and Next, a page menu, search and a trail are not drawn (the report says so). */
    const pageSection=(pg,lv)=>{
      const raw=R.nonEmpty(tx(pg.title,""))?tx(pg.title,""):pg.id,at=Math.min(6,lv),kids=[];st.counts.pages++;
      pg.parts.forEach((part,i)=>{
        const h=heading(at,i?again(raw):words(raw,true),i?"bk-page-title bk-page-more":"bk-page-title");
        if(!i) st.pageHeads.push({h,id:pg.id,tab:part.tab||""});
        if(i) kids.push(el("hr",{class:"bk-next-page"}));
        kids.push(h,...level(blocks(R.blocksIn(part)),Math.min(6,at+1)));});
      pg.kids.forEach(k=>kids.push(pageSection(k,lv+1)));
      return el("section",{class:"bk-page"},...kids);};
    const tabBody=(tab,base)=>{const T=R.pageTree(a,tab);
      if(!T.named) return {nodes:pagesOf(tab===null?a.pages:R.tabPages(a,tab)),pages:[]};
      return {nodes:pagesOf(T.pages.filter(pg=>!pg.named).flatMap(pg=>pg.parts)),pages:T.top.filter(pg=>pg.named).map(pg=>pageSection(pg,base))};};
    if(ts&&ts.length>1){
      const op=R.tabOpening(a);
      if(op.length) flow.push({nodes:blocks(op),pages:[],base:cb});
      ts.forEach(t=>{const h=heading(cb,words(tx(t.title,t.id),true));tabsDrawn.push([plain(t.title)||t.id,h]);
        flow.push({head:h,...tabBody(t.id,cb+1),base:cb+1});});}
    else{const op=blocks(R.tabOpening(a)),b=tabBody(ts?ts[0].id:null,cb);flow.push({nodes:[...op,...b.nodes],pages:b.pages,base:cb});
      /* a lone tab draws no title, so a link to its name goes to the activity (SPEC.md section 3) */
      if(ts&&head) tabsDrawn.push([plain(ts[0].title)||ts[0].id,head]);}
    /* the title is drawn once: the first heading of the activity's own text that repeats it goes */
    const all=flow.flatMap(f=>f.nodes);
    dropTitle(all,titleText,head);
    flow.forEach(f=>{f.nodes=f.nodes.filter(n=>all.includes(n));level(f.nodes,f.base);});
    if(first) lede(flow[0]?flow[0].nodes:[]);
    flow.forEach(f=>{if(f.head) out.push(el("section",{class:"bk-tab"},f.head,...f.nodes,...f.pages));else out.push(...f.nodes,...f.pages);});
    noteHeads(a.id,out,head,tabsDrawn);
    return ownHead?[el("section",{class:"bk-activity"},...out)]:out;}

  /* ---- a module ---- */
  function module(m,base){
    const acts=m.activities.filter(R.isShown),multi=R.isMulti(m);
    st.scope=R.scopeOfModule(m);st.defs=design.refsIn(st.scope);st.reg=R.registries(m);st.regKey=st.scope;
    const opening=Array.isArray(m.opening)?m.opening:[];
    if(!acts.length&&!opening.length&&!(multi&&R.tabsIn(m))) return [];
    st.counts.modules++;
    const mt=tx(m.title,""),mrefs=modTitleRefs(R,design,m),titleText=R.plainText(mt,mrefs)||(multi?m.id:plain((acts[0]||{}).title)||m.id);
    const shown=()=>drawnBy(pageMd,pageRefs);
    /* a module's title is drawn unless the page's title says and draws the same */
    const own=!R.sameWords(titleText,pageTitle)||drawnBy(mt,mrefs).some(x=>!shown().includes(x)),out=[];
    let head=st.top,cb=base;
    if(own){head=heading(base,words(R.nonEmpty(mt)?mt:titleText,false,null,mrefs));out.push(head);cb=base+1;}
    st.modHead.set(m.id,head);
    let first=!st.lede;
    if(opening.length){st.where="the opening of the module “"+titleText+"”";
      const nodes=section(opening,cb,titleText,head);if(first) lede(nodes);first=false;out.push(...nodes);}
    if(!multi){if(acts[0]) out.push(...activity(acts[0],cb,false,head,titleText,first));}
    else{
      const mts=R.tabsIn(m);
      const drawActs=(list,lv)=>U.kind==="contents"?(list.length?[cardItems(list.map(a=>({a,src:a})))]:[]):list.flatMap(a=>activity(a,Math.min(6,lv),true,null,plain(a.title)||a.id,false));
      if(mts){const tabs=new Map();
        mts.forEach(t=>{st.where="the tab “"+(plain(t.title)||t.id)+"” of the module “"+titleText+"”";
          const h=heading(cb,words(tx(t.title,t.id),true));tabs.set(norm(plain(t.title)||t.id),h);
          const nodes=section(t.blocks||[],cb+1,null);
          out.push(el("section",{class:"bk-tab"},h,...nodes,...drawActs(acts.filter(a=>R.moduleTabOf(m,a)===t.id),cb+1)));});
        st.mtabs.set(m.id,tabs);}
      else out.push(...drawActs(acts,cb));}
    /* the module's notice: at the end of its own part of a contents page, else at the page's foot */
    if(U.kind==="contents"&&own){const n=noticeOf({m,titleText},false);if(n) out.push(n);}
    else if(m.notice&&typeof m.notice==="object") st.notices.push({m,titleText});
    return own?[el("section",{class:"bk-module"},...out)]:out;}

  /* a module's notice (SPEC.md section 3): a quiet fold, closed, of its licence, copyright, source and version, as text (a source is a
     link only when it is a web address); null when it says nothing */
  function noticeOf({m,titleText},named){const N=T("notice"),rows=[];
    if(!m.notice||typeof m.notice!=="object") return null;
    R.NOTICE_KEYS.forEach(k=>{const v=typeof m.notice[k]==="string"?m.notice[k].trim():"";if(!v) return;
      const val=k==="source"&&/^https?:\/\//i.test(v)?el("a",{href:v,rel:"noopener noreferrer"},v):v;
      rows.push(el("div",{},el("dt",{},N[k]),el("dd",{},val)));});
    return rows.length?el("details",{class:"bk-about"},el("summary",{class:"bk-about-h"},N.about+(named?": "+titleText:"")),el("dl",{},...rows)):null;}

  /* ---- one activity of a module of several, alone on its page ---- */
  function lone(m,a){
    st.scope=R.scopeOfModule(m);st.defs=design.refsIn(st.scope);st.reg=R.registries(m);st.regKey=st.scope;
    if(m.notice&&typeof m.notice==="object") st.notices.push({m,titleText:R.plainText(tx(m.title,""),modTitleRefs(R,design,m))||m.id});
    return activity(a,2,false,st.top,pageTitle,true);}

  /* ---- the way on from an activity's page: back to the contents, and to the page before and the page after ---- */
  function pager(){
    const acts=plan.pages.filter(p=>p.kind==="activity"),i=acts.findIndex(p=>p.key===KEY),Pg=T("pages");
    const link=(pg,cls,rel,word,pre,post)=>el("a",{class:cls,rel,href:plan.href(KEY,pg.key),"aria-label":word+": "+pg.title},pre,...again(pg.md,pg.refs),post);
    const prev=acts[i-1],next=acts[i+1];
    return el("nav",{class:"bk-pager","aria-label":W.contents},
      prev?link(prev,"bk-prev","prev",Pg.back,"← ",""):el("span",{}),
      el("a",{class:"bk-up",href:plan.href(KEY,HOME)},W.contents),
      next?link(next,"bk-next","next",Pg.next,""," →"):el("span",{}));}

  /* ---- cards: the activities of a booklet of many pages, each a link to its page (SPEC.md section 3, "A card's parts") ---- */
  /* the card's title and picture: the line's `icon:` (when the sprite has it), else an emoji the title begins with (which
     leaves the title), else the card's number in its list, as the renderer's cardPicture does */
  function cardPic(title,n,iconName){
    const ic=iconName&&X.icons[iconName]?icon(iconName):null;
    if(ic) return {title,pic:ic};
    const t=String(title==null?"":title).trim(),m=R.LEAD_EMOJI.exec(t);
    if(m&&t.slice(m[0].length).trim()) return {title:t.slice(m[0].length),pic:m[1]};
    return {title:t,pic:String(n)};}
  /* the line under a card: the activity's own (`status:` lines), else what it holds; "how far the reader has got" is a
     saved answer, which a compiled page does not have */
  function cardStatus(a,refs){if(a.statusOff) return null;
    const own=tx(a.status,"");if(R.nonEmpty(own)) return words(own,false,null,refs);
    const n=R.blocksAll(a.pages.flatMap(p=>R.blocksIn(p))).filter(R.isQuestion).length;
    return n?T("cards").questionsN(n):null;}
  function cardItems(list){
    return el("ol",{class:"bk-cards"},...list.map((e,i)=>{const a=e.a,src=e.src||a;
      const refs=design.refsIn(R.scopeOfModule((plan.byKey.get(a.id)||{}).m||{activities:[a]}));
      const c=cardPic(tx(src.title,tx(a.title,R.shortId(a.id))),i+1,src.icon||a.icon);
      const blurb=tx(src.blurb,tx(a.blurb,tx(a.lede,""))),bl=R.nonEmpty(blurb)?again(blurb,refs):[],status=cardStatus(a,refs);
      return el("li",{class:"bk-card"},el("span",{class:"bk-card-pic","aria-hidden":"true"},c.pic),
        el("div",{class:"bk-card-body"},el("a",{class:"bk-card-title",href:plan.href(KEY,a.id)},...again(c.title,src!==a&&R.nonEmpty(tx(src.title,""))?modTitleRefs(R,design,src):refs)),
          bl.length&&H.nameOf(bl).trim()?el("p",{class:"bk-card-blurb"},...bl):null,
          status?el("p",{class:"bk-card-status"},status):null));}));}

  /* ---- the page ---- */
  st.notices=[];
  const article=el("article",{class:"booklet",lang:P.lang||null});
  st.top=article;
  const kids=[];
  if(deep) kids.push(el("p",{class:"bk-crumb"},el("a",{href:plan.href(KEY,HOME)},...again(plan.pages[0].md,plan.pages[0].refs))));
  if(o.form==="standalone"){const h1=el("h1",{},...words(pageMd,false,null,pageRefs));kids.push(h1);st.top=h1;}
  /* the booklet's own look: its theme block, worked out by the renderer, as attributes of the article (and of a standalone
     page's body); what was left out for its contrast goes in the report. Every page of a booklet carries it, a deep one too */
  const look=Th.theme(design.theme,design.theme&&typeof design.theme==="object"&&Object.keys(design.theme).length?X.themeOf(design.theme):null);
  if(look.attrs) Object.assign(article.attrs,look.attrs);
  if(!deep&&Array.isArray(design.opening)&&design.opening.length){st.where="the booklet's opening";st.scope=null;st.defs=design.refsIn(null);st.reg=R.registries(null);st.regKey="";
    const nodes=section(design.opening,2,pageTitle,st.top);lede(nodes);kids.push(...nodes);
    /* the opening's notes are numbered and listed on their own (SPEC.md section 3, "Footnotes in the opening") */
    st.openNotes=st.notes;st.notes=[];st.noteBy=new Map();}
  if(deep) kids.push(...(U.multi?lone(U.m,U.a):module(U.m,2)));
  else{
    /* on the contents page a run of modules of one activity (and bare activities) is one list of cards */
    let run=[];const flush=()=>{if(run.length) kids.push(cardItems(run));run=[];};
    (design.modules||[]).forEach(m=>{const a=m.activities.find(R.isShown);
      if(U.kind==="contents"&&!R.isMulti(m)&&a) run.push({a,src:m});
      else{flush();kids.push(...module(m,2));}});
    flush();}
  article.append(...kids);

  /* the notes, at the foot, in the order their first marks are read */
  st.counts.notes=st.openNotes.length+st.notes.length;
  for(const list of [st.openNotes,st.notes]) if(list.length){const Rt=T("reading");
    const ol=el("ol",{class:"bk-notes-list"},...list.map(n=>{n.li=el("li",{id:"bk-note-"+n.n},...noteBody(n));
      const back=el("a",{class:"bk-back","aria-label":W.back},"↩");st.refs.push({a:back,to:()=>n.first});n.li.append(" ",back);return n.li;}));
    const h=el("h2",{id:"bk-notes-h",class:"bk-notes-h"},Rt.notes+(list===st.openNotes&&st.notes.length?": "+bookTitle:"")),sec=el("section",{class:"bk-notes"},h,ol);st.labelled.push([sec,h]);
    article.append(sec);}
  if(st.notices.length) article.append(el("div",{class:"bk-foot"},...st.notices.map(x=>noticeOf(x,st.notices.length>1))));

  /* ids: every heading gets one from the renderer's slug, made unique on the page; then every in-page link is pointed */
  const used=new Set(st.mathIds);
  const slugOf=n=>R.slugify(H.textOf(n))||R.slugify(H.nameOf(n));
  const uniq=base=>{let b=String(base||"").slice(0,60)||"bk-section",id=b,i=2;while(used.has(id)) id=b+"-"+(i++);used.add(id);return id;};
  /* a named page's anchor is its page id (format 0.17: the id after settlement, a written one kept as written), claimed before any
     heading's slug so that no heading's words can take it. Page ids are unique within a tab only: a page whose id an earlier page
     of another tab holds is anchored under its tab's id first, then numbered if it must be. */
  const settled=new Set();
  for(const p of st.pageHeads){const want=used.has(p.id)&&p.tab?p.tab+"-"+p.id:p.id;p.h.attrs.id=uniq(want);settled.add(p.h);}
  H.walk(article,x=>{if(!(x instanceof H.Node)||settled.has(x)) return;
    if(levelOf(x)&&!x.attrs.id) x.attrs.id=slugOf(x);
    if("id" in x.attrs) x.attrs.id=uniq(x.attrs.id);});
  const idOf=n=>{if(!n) return null;if(!n.attrs.id) n.attrs.id=uniq(n===article?"bk-top":slugOf(n));return n.attrs.id;};
  /* a region named by its heading keeps pointing at it when the heading's id was made unique */
  for(const [sec,h] of st.labelled) sec.attrs["aria-labelledby"]=h.attrs.id;
  /* a label keeps pointing at its input when the input's id was made unique */
  for(const [lab,inp] of st.forIds) lab.attrs.for=inp.attrs.id;
  /* heading links: findHeading named the activity (or module tab) and the heading's words; the node is looked up here, and
     on a booklet of many pages, a heading that lives on another page is looked up there once every page is drawn */
  const findHead=h=>{
    if(h.mtab){const m=st.mtabs.get(h.mod);return m&&m.get(norm(h.heading));}
    const r=st.heads.get(h.act);return r?(h.title?r.title:h.tab?r.tabs.get(norm(h.heading)):r.text.get(norm(h.heading))):null;};
  for(const p of st.pend){const h=p.hit,to=findHead(h),at=plan?(h.mtab?HOME:plan.byKey.has(h.act)?h.act:null):null;
    const lose=()=>{p.a.tag="";p.a.attrs={};
      st.marked.push({kind:"heading",what:"the link to “"+h.heading+"”",where:p.where});
      p.a.kids.unshift(comment("booklet: the link to “"+h.heading+"” ("+p.where+"): "+MARKED.heading));};
    if(to){st.refs.push({a:p.a,to:()=>to});st.counts.links++;}
    else if(at&&at!==KEY) xr.later.push({a:p.a,key:at,from:KEY,find:T=>T.findHead(h),ok:()=>{st.counts.links++;},lose});
    else lose();}
  for(const r of st.refs){const t=r.to();const id=idOf(t);if(id) r.a.attrs.href="#"+id;else{r.a.tag="";r.a.attrs={};}}

  /* "On this page": the top heading level, when there are at least two such headings outside folds and callouts */
  const tops=[];let topLevel=7;
  H.walk(article,x=>{if(!(x instanceof H.Node)) return;
    if(x.tag==="details"||x.tag==="aside"||x.tag==="nav"||/\bbk-(notes|foot|q|group)\b/.test(String(x.attrs.class||""))) return false;
    if(/\bbk-page-more\b/.test(String(x.attrs.class||""))) return;
    const L=levelOf(x);if(L>1&&H.nameOf(x).trim()){if(L<topLevel){topLevel=L;tops.length=0;}if(L===topLevel) tops.push(x);}});
  let toc=null;
  if(tops.length>=2){
    /* a plain list: a heading that carries its own number keeps it, and the list adds none */
    const tocId=uniq("bk-toc-h");
    toc=el("nav",{class:"bk-toc","aria-labelledby":tocId},el("p",{class:"bk-toc-h",id:tocId},W.toc),
      el("ul",{},...tops.map(h=>el("li",{},el("a",{href:"#"+h.attrs.id},H.nameOf(h).trim())))));
    /* after the lede when the page opens with one, else after the title */
    let placed=false;
    if(st.lede) H.walk(article,x=>{if(placed||!(x instanceof H.Node)) return;
      const i=x.kids.indexOf(st.lede);if(i>=0){x.kids.splice(i+1,0,toc);placed=true;return false;}});
    if(!placed){const i=article.kids.findIndex(k=>levelOf(k)===1);article.kids.splice(i>=0?i+1:deep?1:0,0,toc);}}

  /* a small link on each heading, so a reader can share a section (it shows on hover and on focus) */
  H.walk(article,x=>{if(!(x instanceof H.Node)) return;if(x.tag==="details"||x.tag==="nav") return false;
    const L=levelOf(x);if(L>1&&L<5&&x.attrs.id&&x.attrs.class!=="bk-notes-h"&&!/\bbk-page-more\b/.test(String(x.attrs.class||""))) {x.append(" ",el("a",{class:"bk-anchor",href:"#"+x.attrs.id,"aria-label":W.anchor},"#"));return false;}});

  /* on a booklet of many pages: the way on, and what the other pages need to point at this one */
  if(deep) article.append(pager());
  if(xr) xr.pages.set(KEY,{findHead,idOf,modHead:st.modHead,top:st.top});

  /* The front matter's `description:` (format 0.17, SPEC.md section 2) is the booklet's own: one sentence of plain words that the file wrote
     for whatever shows a description of it. A tool that makes a web page may use it as the page's description, so it is the description
     of the booklet's own page (the one page, or the contents page) and goes into the head, the Open Graph tag, the data for search engines
     and a site's front matter as written, its spaces and line breaks made single spaces and not cut. An activity's page keeps its own
     first paragraph, since the file's sentence says what the booklet is. A file without one has the first paragraph, as before. */
  const written=!deep&&typeof design.description==="string"?design.description.replace(/\s+/g," ").trim():"";
  return {article,bookTitle,title:deep?pageTitle:R.plainText(tx(design.title,""),titleRefs(R,design))||pageTitle,description:written||describe(st.lede?descText(st.lede):firstPara(article)),
    lang:P.lang||"",counts:st.counts,marked:st.marked,images:st.images,links:st.links,toc:!!toc,needsScript:st.needsScript||needsScript(article),keyed:!!st.keyed,readOnly:st.readOnly,theme:look.report,bodyAttrs:look.attrs};}

/* needsScript(article): THE RULE for whether a compiled page links booklet.js. One small function, so it can be read, tested and
   changed in one place. It looks at the finished page (every link resolved, the heading links and the contents list in), and
   it answers yes only when something on the page is a thing the script acts on, because without the script every one of
   these still reads (tabs one after another under their names, folds closed as written, marks as links to the notes at the
   foot, a view in the order written, a question answering by the stylesheet alone). The script acts on:
     (a) a tab bar: two or more section.bk-tab that are siblings (reading-tabs.js);
     (b) a citation mark, a.bk-mark-a (reading-cites.js shows the note beside it);
     (c) a fold the author made, details.bk-fold that is not a hint or a solution (reading-folds.js, "Open all"); a hint and a
         solution are plain details that open by pressing them;
     (d) a data view that can be sorted and filtered: [data-bk-view] other than "line" (a line chart keeps its order) that holds
         two or more rows [data-bk-row] and a value [data-bk-col] (reading-views.js leaves a smaller view alone);
     (e) a graded question, fieldset[data-bk-graded], a quiz question with a right answer (10-quiz.js speaks its verdict).
   It never asks for the script because of a heading's share link (a.bk-anchor: the page works without the copy), a drawn
   figure or diagram (drawn at build time), a widget's markup that the stylesheet handles, or a prose page. o.forceScript (tests)
   is the only other way a page says it needs it. */
function needsScript(article){
  const has=(n,c)=>String(n.attrs.class||"").split(/\s+/).includes(c);
  const kidsOf=n=>n.kids.flatMap(k=>k instanceof H.Node?(k.tag===""?kidsOf(k):[k]):[]);
  const sortable=v=>{let rows=0,col=false;
    H.walk(v.kids,x=>{if(!(x instanceof H.Node)) return;if("data-bk-view" in x.attrs) return false;
      if("data-bk-row" in x.attrs) rows++;if("data-bk-col" in x.attrs) col=true;});
    return rows>=2&&col;};
  const tabbed=n=>{let run=0;for(const k of kidsOf(n)){run=k.tag==="section"&&has(k,"bk-tab")?run+1:0;if(run>1) return true;}return false;};
  let need=false;
  H.walk(article,x=>{if(need) return false;if(!(x instanceof H.Node)) return;const a=x.attrs;
    need=(x.tag==="a"&&has(x,"bk-mark-a"))
      ||(x.tag==="details"&&has(x,"bk-fold")&&!has(x,"bk-hint")&&!has(x,"bk-solution"))
      ||(x.tag==="fieldset"&&"data-bk-graded" in a)
      ||("data-bk-view" in a&&a["data-bk-view"]!=="line"&&sortable(x))
      ||tabbed(x);
    return need?false:undefined;});
  return need;}

/* settleLinks(xr, plan): every link that waited for another page's ids (xr.later), pointed now that every page is drawn */
function settleLinks(xr,plan){
  for(const it of xr.later){const T=xr.pages.get(it.key),n=T&&it.find(T),id=n&&T.idOf(n);
    if(id){it.a.attrs.href=plan.href(it.from,it.key)+"#"+id;if(it.ok) it.ok();}else it.lose();}
  xr.later.length=0;}

/* the first paragraph of the page's own text, when it has no lede (not one in a fold, a callout or a question) */
function firstPara(article){let t="";H.walk(article,x=>{if(t) return false;
  if(x instanceof H.Node&&(["nav","details","aside","footer"].includes(x.tag)||/\bbk-(q|group|notes|foot)\b/.test(String(x.attrs.class||"")))) return false;
  if(x instanceof H.Node&&x.tag==="p"&&!x.attrs.class) {t=descText(x);return false;}});return t;}
/* a paragraph's words for the description: no image box (its note and address), no citation number, no share link */
const descText=x=>Array.isArray(x)?x.map(descText).join(""):typeof x==="string"?x
  :x instanceof H.Node?(/\bbk-(imgbox|mark|anchor|away-n)\b/.test(String(x.attrs.class||""))?"":descText(x.kids)):"";
/* the description: the first paragraph as plain text, cut at a sentence's end near 160 characters */
function describe(text){const t=String(text||"").replace(/\s+/g," ").trim();
  if(t.length<=160) return t;
  let cut=-1;for(const m of t.matchAll(/[.!?…](?=\s)/g)){if(m.index+1<=160) cut=m.index+1;else break;}
  if(cut>=60) return t.slice(0,cut);
  const sp=t.lastIndexOf(" ",157);return t.slice(0,sp>60?sp:157).replace(/[\s,;:]+$/,"")+"…";}

module.exports={drawPage,needsScript,titleOf,planPages,HOME,settleLinks,describe,COVERAGE,BLOCK_WAY,ENGINE_WAY,MARKED};
