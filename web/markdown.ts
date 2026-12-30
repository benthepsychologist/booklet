/*
 * The Markdown of a piece of a booklet's prose, drawn through the caller's element builder.
 *
 * Effects: none
 */
import { el, lang, type Attrs, type El } from "./context";
import { imgNoteText } from "./words";

/* a string with something other than whitespace in it; null and undefined are empty */
export const nonEmpty=(v: unknown)=>typeof v==="string"&&v.trim().length>0;
export const slugify=(s: unknown)=>String(s==null?"":s).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").normalize("NFC")
  .toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,"-").replace(/^-+|-+$/g,"").slice(0,60).replace(/-+$/,"");
/* A booklet's own words: a plain string, since a file is written in one language (SPEC.md section 9);
   anything else takes the fallback. */
export const tx=<F>(v: unknown,fallback: F)=>typeof v==="string"?v:fallback;
/* a line's words as inline Markdown reads them: `snake_case` and `$x$` stay as written, emphasis marks, link
   addresses, footnote marks and image addresses go, and an image is its alt text (the section preview reads a
   paragraph the same way, and draws it). Read as text with no page: the reader makes text (TEXT_EL), not elements. */
/* what a caller may draw itself; each hook's null is "draw it as written" */
export interface MdOptions {
  image?: (alt: string,src: string,title?: string)=>unknown; mark?: (id: string)=>unknown; embed?: (target: string)=>unknown;
  link?: (target: string,label?: string)=>unknown; moduleLink?: (target: string,kids: unknown)=>unknown;
  anchor?: (slug: string,kids: unknown)=>unknown; math?: (tex: string,display: boolean)=>unknown;
  fence?: (lang: string,code: string)=>unknown; flat?: boolean; keepDrawn?: boolean; idPrefix?: string;
  /* the link and image addresses defined elsewhere in the file; one the text defines itself comes first */
  refs?: Refs;
}
export type Refs=Record<string,{ url: string; title?: string }>;
export interface Ctx { opts: MdOptions; refs: Refs; el?: El; idPrefix?: string }
export const PLAIN_OPTS: MdOptions={image:alt=>alt||"",mark:()=>"",embed:()=>"",link:(t,lb)=>lb!==undefined?lb:t.replace(/^#/,"")};
export const TEXT_EL=(_tag: string,_attrs?: Attrs,...kids: unknown[])=>textOf(kids);
export const plainText=(s: unknown,refs: Refs={})=>{const one=String(s==null?"":s).replace(/\s*\n\s*/g," ").trim();if(!one) return "";
  try{return textOf(renderInline(one,{opts:PLAIN_OPTS,refs,el:TEXT_EL})).replace(/\s+/g," ").trim();}catch(e){return one;}};
/* ======================= 6. MARKDOWN TO NODES =======================
   the Markdown reader, mdNodes: text in, DOM nodes out. */
/* MDNODES */
/* mdNodes(text, opts): turns a chunk of Markdown into an array of DOM nodes,
   for the Booklet renderer. Builds every element through the page's own
   `el(tag,attrs,...kids)` helper (defined in the helpers above this
   engine, or `ctx.el` for text) and never through innerHTML or any HTML
   string. Security rule:
   the text comes from files strangers hand people, so raw HTML in it is
   never parsed as markup — it is just characters that fall through to a
   plain text node, which is safe by construction because `el` never sets
   innerHTML for content we pass it. Link/image URLs are checked against an
   allow-list of schemes (http, https, mailto for links only, or a
   scheme-less relative path / bare #fragment); anything else — javascript:,
   data:, vbscript:, file:, an obfuscated scheme hidden behind whitespace or
   control characters, mixed case — renders as the plain-text label/alt
   instead of a live link/image. External http(s) links get target="_blank"
   rel="noopener noreferrer". This never throws: any failure falls back to a
   single paragraph of the raw text. */
export const CTRL=/[\u0000-\u001f\u007f-\u009f]/g;
export const cleanScheme=(s: unknown)=>{const c=String(s==null?"":s).replace(/[\u0000-\u001f\u007f-\u009f\s]/g,"");
  const m=/^([A-Za-z][A-Za-z0-9+.-]*):/.exec(c);return {scheme:m?m[1].toLowerCase():null};};
export const urlOk=(raw: unknown,allowMailto?: boolean)=>{const {scheme}=cleanScheme(raw);
  return scheme===null||scheme==="http"||scheme==="https"||(allowMailto&&scheme==="mailto");};
export const textOf=(x: unknown): string=>Array.isArray(x)?x.map(textOf).join(""):typeof x==="string"?x:(x&&typeof x==="object"&&"textContent" in x&&typeof x.textContent==="string"?x.textContent:"");
/* slugify: reuses the page's own Unicode-aware slugify() (see exportName()); test/md.js supplies a simpler one when it runs this engine on its own. */
/* a web address is written with no space in it: cleanScheme strips spaces to read a scheme, so `ht tps://x` would pass as https and keep its space */
export const WEB_ADDRESS=/^https?:\/\/\S+$/i;
/* a link to a whole module (SPEC.md section 3): `x.booklet`, `x.booklet.md`, with or without a folder. The page that draws the prose says how (opts.moduleLink: see moduleLinkNode); a reader of Markdown with no page around it shows the words. */
export const isModuleLink=(t: unknown)=>cleanScheme(t).scheme===null&&/^[^#?]*\.booklet(?:\.md)?(?:[#?].*)?$/i.test(String(t==null?"":t).trim());
export const mkLink=(label: unknown,url: string,title: string|undefined,ctx: Ctx): unknown=>{const kids=typeof label==="string"?renderInline(label,ctx):label;
  /* a link that leads nowhere is its words; `keepDrawn` keeps the pictures and formulas among them as they are drawn */
  const bare=()=>ctx.opts.keepDrawn?kids:textOf(kids);
  if(ctx.opts.flat) return bare();
  if(isModuleLink(url)) return typeof ctx.opts.moduleLink==="function"?ctx.opts.moduleLink(url,kids):bare();
  if(!urlOk(url,true)) return bare();
  {const sc=cleanScheme(url).scheme;if((sc==="http"||sc==="https")&&!WEB_ADDRESS.test(String(url).trim())) return bare();}
  const E=ctx.el||el;
  /* a link to a heading in the same document: the page decides where that leads */
  if(typeof url==="string"&&url.startsWith("#")&&typeof ctx.opts.anchor==="function"){
    let n=null;try{n=ctx.opts.anchor(url.slice(1),kids);}catch(e){n=null;}
    if(n!=null) return n;}
  const {scheme}=cleanScheme(url);const attrs: Record<string, unknown>={href:String(url).replace(CTRL,""),title};
  if(scheme==="http"||scheme==="https"){attrs.target="_blank";attrs.rel="noopener noreferrer";}
  return E("a",attrs,...(Array.isArray(kids)?kids:[kids]));};
/* An image is fetched only from the host's declared store, or the default folder beside the renderer on a page that
   declares none, and only for a booklet opened from it (SPEC.md section 6; storeImage, region 12). Every other image, and
   one that cannot be drawn, is drawn as the alt text in a quiet framed box that says the image is not shown, with the
   address as plain text beneath, so a reader can see what was meant. Nothing is requested for any other address, and a
   typed or file-written address of any kind (remote, //host, data:, or a relative path in a booklet not opened from the
   store or the folder) is treated alike. The address is shown, never used. */
export const mkImg=(alt: string,src: string,ctx?: Ctx,title?: string): unknown=>{
  /* a caller that draws the image, or wants only text in its place (a card's blurb), says so here */
  if(ctx&&ctx.opts&&typeof ctx.opts.image==="function"){const n=ctx.opts.image(alt,src,title);if(n!=null) return n;}
  const a=String(src==null?"":src).replace(CTRL,""),shown=a.length>160?a.slice(0,160)+"\u2026":a;
  const E=(ctx&&ctx.el)||el;
  return E("span",{class:"imgbox"},
    ...(alt?[E("span",{class:"imgalt"},alt)]:[]),
    E("span",{class:"imgnote"},imgNoteText()),
    ...(shown?[E("code",{class:"imgsrc"},shown)]:[]));};
export const resolveRef=(ctx: Ctx,label: string)=>ctx.refs[String(label||"").trim().toLowerCase()]||null;
/* INLINE: one alternation, longer/more-specific delimiters (**, embed ![[)
   before the shorter/generic ones that share a leading char (*, [), so the
   specific one wins; opts-backed constructs (embed/wikilink/footnote) come
   before the plain link/emphasis fallback that would otherwise eat the same
   brackets. */
export const INLINE_RE=new RegExp(
  "\\\\(?<esc>[\\\\`*_{}\\[\\]()#+.!~=$<>|-])"+
  "|(?<cf>`+)(?<code>[\\s\\S]*?)\\k<cf>"+
  "|\\$\\$(?<mathb>[\\s\\S]+?)\\$\\$"+
  "|\\$(?<mathi>(?:\\\\[\\s\\S]|[^\\s$\\\\])(?:(?:\\\\[\\s\\S]|[^$\\\\])*?(?:\\\\[\\s\\S]|[^\\s$\\\\]))?)\\$(?![0-9])"+
  "|!\\[\\[(?<embed>[^\\]]+)\\]\\]"+
  "|!\\[(?<imgreflabel>[^\\]]*)\\]\\[(?<imgrefid>[^\\]]*)\\]"+
  "|!\\[(?<imgalt>[^\\]]*)\\]\\((?<imgurl><[^>]*>|(?:[^()\\s]|\\([^()\\s]*\\))*)(?:\\s+\"(?<imgtitle>[^\"]*)\"|\\s+'(?<imgtitle2>[^']*)')?\\)"+
  "|\\[\\[(?<wikitarget>[^\\]|]+)(?:\\|(?<wikilabel>[^\\]]+))?\\]\\]"+
  "|\\[\\^(?<footref>[^\\]\\s]+)\\]"+
  "|\\[(?<linklabel>(?:\\\\[\\s\\S]|\\[[^\\[\\]]*\\]|[^\\[\\]\\\\])*)\\]\\((?<linkurl><[^>]*>|(?:[^()\\s]|\\([^()\\s]*\\))*)(?:\\s+\"(?<linktitle>[^\"]*)\"|\\s+'(?<linktitle2>[^']*)')?\\)"+
  "|\\[(?<linkreflabel>(?:\\\\[\\s\\S]|\\[[^\\[\\]]*\\]|[^\\[\\]\\\\])*)\\]\\[(?<linkrefid>[^\\]]*)\\]"+
  "|\\[(?<shortlabel>[^\\[\\]]+)\\]"+
  "|<(?<autourl>https?:\\/\\/[^\\s<>]+|mailto:[^\\s<>]+)>"+
  "|(?<bareurl>https?:\\/\\/[^\\s<>\\)\\]]+)"+
  "|(?<run>\\*+|_+)"+
  "|~~(?<strike>[\\s\\S]+?)~~"+
  "|==(?<mark>[\\s\\S]+?)=="
  ,"g");
export function renderInline(src: string,ctx: Ctx): unknown[]{
  if(!src) return [];
  // A fresh regex per call: this function recurses (bold containing italic,
  // a link's label), and sharing one stateful `g` RegExp's lastIndex across
  // an outer and inner call would let the inner call's exhaustion reset it
  // to 0 under the outer loop's feet, matching the same span forever.
  const re=new RegExp(INLINE_RE.source,"g"),E=ctx.el||el;
  const out: unknown[]=[];let last=0,runs=false;let m: RegExpExecArray|null;
  const put=(x: unknown)=>{if(Array.isArray(x)) out.push(...x);else out.push(x);};
  while((m=re.exec(src))){
    if(m.index>last) out.push(src.slice(last,m.index));
    const g=m.groups||{};
    if(g.esc!==undefined) out.push(g.esc);
    else if(g.code!==undefined) out.push(E("code",{},g.code));
    else if(g.mathb!==undefined||g.mathi!==undefined){const disp=g.mathb!==undefined,tex=disp?g.mathb:g.mathi;let n=null;
      if(typeof ctx.opts.math==="function") n=ctx.opts.math(tex,disp);
      out.push(n!=null?n:E(disp?"div":"span",{class:"math"},tex));}
    else if(g.embed!==undefined){const t=g.embed.trim();let n=null;
      if(typeof ctx.opts.embed==="function") n=ctx.opts.embed(t);
      out.push(n!=null?n:("![["+t+"]]"));}
    else if(g.imgreflabel!==undefined){const ref=resolveRef(ctx,g.imgrefid||g.imgreflabel);
      out.push(ref?mkImg(g.imgreflabel,ref.url,ctx,ref.title):("![" +g.imgreflabel+"]["+g.imgrefid+"]"));}
    else if(g.imgalt!==undefined){const u=(g.imgurl||"").replace(/^<|>$/g,"");
      out.push(mkImg(g.imgalt,u,ctx,g.imgtitle!==undefined?g.imgtitle:g.imgtitle2));}
    else if(g.wikitarget!==undefined){const t=g.wikitarget.trim();const lb=g.wikilabel!==undefined?g.wikilabel.trim():undefined;let n=null;
      if(typeof ctx.opts.link==="function"){try{n=ctx.opts.link(t,lb);}catch(e){n=null;}}
      out.push(n!=null?n:(lb!==undefined?"[["+t+"|"+lb+"]]":"[["+t+"]]"));}
    else if(g.footref!==undefined){const id=g.footref;let n=null;
      if(typeof ctx.opts.mark==="function"){try{n=ctx.opts.mark(id);}catch(e){n=null;}
        out.push(n!=null?n:("[^"+id+"]"));}
      else out.push("[^"+id+"]");}
    else if(g.linklabel!==undefined){const u=(g.linkurl||"").replace(/^<|>$/g,"");
      put(mkLink(g.linklabel,u,g.linktitle!==undefined?g.linktitle:g.linktitle2,ctx));}
    else if(g.linkreflabel!==undefined){const key=g.linkrefid||g.linkreflabel;const ref=resolveRef(ctx,key);
      put(ref?mkLink(g.linkreflabel,ref.url,ref.title,ctx):("["+g.linkreflabel+"]["+g.linkrefid+"]"));}
    else if(g.shortlabel!==undefined){const ref=resolveRef(ctx,g.shortlabel);
      put(ref?mkLink(g.shortlabel,ref.url,ref.title,ctx):m[0]);}
    else if(g.autourl!==undefined) put(mkLink([g.autourl],g.autourl,undefined,ctx));
    else if(g.bareurl!==undefined){const raw=g.bareurl;const trimmed=raw.replace(/[.,;:!?]+$/,"");
      if(trimmed.length<raw.length) re.lastIndex=m.index+trimmed.length;
      put(mkLink([trimmed],trimmed,undefined,ctx));}
    else if(g.run!==undefined){const r=new Run(g.run,src[m.index-1]||" ",src[re.lastIndex]||" ");runs=runs||r.closes;out.push(r);}
    else if(g.strike!==undefined) out.push(E("del",{},...renderInline(g.strike,ctx)));
    else if(g.mark!==undefined) out.push(E("mark",{},...renderInline(g.mark,ctx)));
    last=re.lastIndex;
  }
  if(last<src.length) out.push(src.slice(last));
  if(runs) emphasis(out,E);
  return asWords(out);
}
/* ---- emphasis ----
   A run of `*` or `_` opens emphasis when words follow it and closes it when words come before it; `_` does neither inside a word.
   Each closing run is paired with the nearest run before it that can open, two marks at a time where both have two (strong), else one
   (emphasis), so one may stand inside the other and `***both***` is both. A mark left over is itself. */
class Run{ch: string;n: number;whole: number;opens: boolean;closes: boolean;
  constructor(run: string,before: string,after: string){this.ch=run[0]!;this.n=this.whole=run.length;
    const inWord=(c: string)=>this.ch==="_"&&/[A-Za-z0-9]/.test(c);
    this.opens=!/\s/.test(after)&&!inWord(before);this.closes=!/\s/.test(before)&&!inWord(after);}}
const pairs=(o: Run,c: Run)=>o.opens&&o.n>0&&o.ch===c.ch&&(!(o.closes||c.opens)||(o.whole+c.whole)%3!==0||(o.whole%3===0&&c.whole%3===0));
function emphasis(out: unknown[],E: El){
  for(let c=0;c<out.length;c++){const C=out[c];if(!(C instanceof Run)||!C.closes) continue;
    while(C.n>0){
      let o=c-1;while(o>=0&&!(out[o] instanceof Run&&pairs(out[o] as Run,C))) o--;
      if(o<0) break;
      const O=out[o] as Run,two=O.n>1&&C.n>1,kids=asWords(out.splice(o+1,c-o-1));
      out.splice(o+1,0,E(two?"strong":"em",{},...kids));c=o+2;
      O.n-=two?2:1;C.n-=two?2:1;}}}
/* the pieces with each unpaired mark as the text it is, joined to the words beside it */
function asWords(list: unknown[]): unknown[]{
  if(!list.some(x=>x instanceof Run)) return list;
  const out: unknown[]=[];let glue=false;
  for(const x of list){const t=x instanceof Run?x.ch.repeat(x.n):x;
    if(t===""){glue=true;continue;}
    const prev=out[out.length-1];
    if(typeof t==="string"&&typeof prev==="string"&&(glue||x instanceof Run)) out[out.length-1]=prev+t;else out.push(t);
    glue=x instanceof Run&&x.n>0;}
  return out;}
/* ======================= BLOCK ======================= */
export const FENCE_RE=/^ {0,3}(`{3,}|~{3,})(.*)$/;
/* Open-fence tracking, one line at a time. `st` is null outside a fence, else
   {c, n}: the fence character and its length. Returns the state after `ln`. A
   fence closes on a line of the same character with no info text and at least
   as many characters; `loose` (the heading and row scanners) accepts any
   length. A line belongs to a fence when the state before it or after it is
   not null. */
export type Fence={ c: string; n: number }|null;
export function fenceStep(st: Fence,ln: string,loose?: boolean): Fence{const f=FENCE_RE.exec(ln);if(!f) return st;
  if(!st) return {c:f[1][0],n:f[1].length};
  return f[1][0]===st.c&&(loose||f[1].length>=st.n)&&!f[2].trim()?null:st;}
export const ATX_RE=/^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
export const HR_RE=/^ {0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/;
export const SETEXT_RE=/^ {0,3}(=+|-+)[ \t]*$/;
export const LIST_RE=/^ {0,3}(?:([-*+])|(\d{1,9})[.)])[ \t]+(.*)$/;
export const TASK_RE=/^\[([ xX])\][ \t]+(.*)$/;
export const NUMCELL_RE=/^[+\-\u2212]?[$\u20ac\u00a3]?[+\-\u2212]?\d[\d,. \u00a0]*%?$/;
export const TABLESEP_RE=/^[ \t]*\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
export const isBlockStart=(l: string)=>FENCE_RE.test(l)||ATX_RE.test(l)||/^ {0,3}>/.test(l)||LIST_RE.test(l)||HR_RE.test(l)||SETEXT_RE.test(l);
export const heading=(level: number,raw: string,ctx: Ctx)=>{const tag="h"+Math.min(6,level+1);const kids=renderInline(raw,ctx);
  const id=(ctx.idPrefix||"")+slugify(textOf(kids));return el(tag,{id},...kids);};
export function splitRow(line: string){const cells: string[]=[];let cur="";
  const s=line.trim().replace(/^\|/,"").replace(/\|$/,"");
  for(let j=0;j<s.length;j++){const c=s[j];
    if(c==="\\"&&s[j+1]==="|"){cur+="|";j++;}
    else if(c==="|"){cells.push(cur);cur="";}
    else cur+=c;}
  cells.push(cur);return cells.map(c=>c.trim());}
export function parseList(lines: string[],i: number,ctx: Ctx): { node: unknown; next: number }{
  const m0=LIST_RE.exec(lines[i]);
  if(!m0) throw new TypeError("not a list line");
  const ordered=m0[2]!==undefined;const startAttr=ordered?m0[2]:null;
  const liNodes: unknown[]=[];
  while(i<lines.length){
    const m=LIST_RE.exec(lines[i]);
    if(!m||(m[2]!==undefined)!==ordered) break;
    let text=m[3];i++;
    const indentLines: string[]=[];
    while(i<lines.length){
      if(lines[i].trim()===""){
        if(i+1<lines.length&&/^(?: {2,}|\t)/.test(lines[i+1])){indentLines.push("");i++;continue;}
        break;}
      if(/^(?: {2,}|\t)/.test(lines[i])){indentLines.push(lines[i].replace(/^(?: {1,4}|\t)/,""));i++;continue;}
      break;}
    let checked: boolean|null=null;const tm=TASK_RE.exec(text);
    if(tm){checked=tm[1].toLowerCase()==="x";text=tm[2];}
    const kids: unknown[]=[];if(checked!==null) kids.push(checked?"☑ ":"☐ ");
    /* lines indented under an item continue its sentence: they are read as inline Markdown with the first line (so a
       code span, a bold word or a link may run across the line break), never drawn as raw text with its marks showing */
    const more=indentLines.length&&!LIST_RE.test(indentLines[0])?indentLines.join(" ").trim():"";
    kids.push(...renderInline(more?text+" "+more:text,ctx));
    if(indentLines.length&&LIST_RE.test(indentLines[0])){const sub=parseList(indentLines,0,ctx);kids.push(sub.node);}
    liNodes.push(el("li",{},...kids));
  }
  const attrs: Record<string, unknown>={};if(ordered&&startAttr!=="1") attrs.start=startAttr;
  return {node:el(ordered?"ol":"ul",attrs,...liNodes),next:i};
}
export function parseBlocks(lines: string[],ctx: Ctx): unknown[]{
  const nodes: unknown[]=[];let i=0;
  while(i<lines.length){
    const line=lines[i];
    if(line.trim()===""){i++;continue;}
    let m: RegExpExecArray|null;
    if((m=FENCE_RE.exec(line))){
      const info=m[2].trim();let st: Fence={c:m[1][0],n:m[1].length};
      const codeLines: string[]=[];i++;
      while(i<lines.length){
        st=fenceStep(st,lines[i]);
        if(!st){i++;break;}
        codeLines.push(lines[i]);i++;}
      const lang=/^[A-Za-z0-9_+-]+/.exec(info);
      const codeAttrs: Record<string,string>={};if(lang) codeAttrs["data-lang"]=lang[0];
      let fn: unknown=null;
      if(lang&&typeof ctx.opts.fence==="function") fn=ctx.opts.fence(lang[0].toLowerCase(),codeLines.join("\n"));
      nodes.push(fn!=null?fn:el("pre",{},el("code",codeAttrs,codeLines.join("\n"))));
      continue;}
    if((m=ATX_RE.exec(line))){
      nodes.push(heading(m[1].length,(m[2]||"").replace(/[ \t]+#+[ \t]*$/,"").trim(),ctx));
      i++;continue;}
    if(HR_RE.test(line)){nodes.push(el("hr"));i++;continue;}
    if(/^ {0,3}>/.test(line)){
      const inner: string[]=[];
      while(i<lines.length&&/^ {0,3}>/.test(lines[i])){
        inner.push(lines[i].replace(/^ {0,3}>[ \t]?/,""));i++;}
      nodes.push(el("blockquote",{},...parseBlocks(inner,ctx)));
      continue;}
    if(LIST_RE.test(line)){const r=parseList(lines,i,ctx);nodes.push(r.node);i=r.next;continue;}
    if(line.includes("|")&&i+1<lines.length&&TABLESEP_RE.test(lines[i+1])&&/-/.test(lines[i+1])){
      const header=splitRow(line);i+=2;const body: string[][]=[];
      while(i<lines.length&&lines[i].trim()!==""&&lines[i].includes("|")){body.push(splitRow(lines[i]));i++;}
      /* a cell that is only a number (sign, digits, separators, a % or a currency mark) is set right */
      const cell=(tag: string,c: string,num?: boolean)=>el(tag,num||NUMCELL_RE.test(c)?{class:"num"}:{},...renderInline(c,ctx));
      /* a column of numbers (a dash or a blank where one is missing) has its heading set right too */
      const numCol=header.map((_,j)=>body.some(r=>NUMCELL_RE.test(r[j]||""))&&body.every(r=>NUMCELL_RE.test(r[j]||"")||/^(?:[-\u2013\u2014]|)$/.test((r[j]||"").trim())));
      const thead=el("thead",{},el("tr",{},...header.map((h,j)=>cell("th",h,numCol[j]))));
      const tbody=el("tbody",{},...body.map(r=>el("tr",{},...r.map(c=>cell("td",c)))));
      nodes.push(el("table",{},thead,tbody));
      continue;}
    const buf=[line];i++;
    while(i<lines.length&&lines[i].trim()!==""&&!isBlockStart(lines[i])){buf.push(lines[i]);i++;}
    if(i<lines.length&&SETEXT_RE.test(lines[i])){
      const lvl=lines[i].trim()[0]==="="?1:2;
      nodes.push(heading(lvl,buf.join(" ").trim(),ctx));i++;
    } else nodes.push(el("p",{},...renderInline(buf.join(" ").trim(),ctx)));
  }
  return nodes;
}
/* ======================= DEFINITIONS ======================= */
export const REFDEF_RE=/^ {0,3}\[([^\]]+)\]:\s*(<[^>]*>|\S+)(?:\s+"([^"]*)"|\s+'([^']*)'|\s+\(([^)]*)\))?\s*$/;
export const FOOTDEF_RE=/^ {0,3}\[\^([^\]]+)\]:[ \t]?(.*)$/;
/* HTML comments, `<!-- … -->`, are the writer's own notes and are not drawn: one
   line or several, inline or on lines of their own. The file keeps them (the
   renderer writes a booklet's design back as written); only the drawing drops
   them. A backtick span shows one literally, and so does a fenced block, which
   extractDefs never hands to this. `st.open` carries an unfinished comment to
   the next line. */
export function cutComments(line: string,st: { open: boolean }){
  let out="",i=0,cut=false;
  while(i<line.length){
    if(st.open){const e=line.indexOf("-->",i);cut=true;if(e<0){i=line.length;break;}st.open=false;i=e+3;continue;}
    if(line[i]==="`"){let j=i;while(line[j]==="`") j++;
      const run=line.slice(i,j);let k=j,end=-1;
      for(;;){const x=line.indexOf(run,k);if(x<0) break;
        if(line[x-1]!=="`"&&line[x+run.length]!=="`"){end=x+run.length;break;}
        k=x+1;while(line[k]==="`") k++;}
      if(end>=0){out+=line.slice(i,end);i=end;}else{out+=run;i=j;}
      continue;}
    if(line.startsWith("<!--",i)){st.open=true;cut=true;i+=4;continue;}
    out+=line[i];i++;}
  return {text:out,cut};}
export function extractDefs(text: string,refs: Refs){
  const rawLines=text.replace(/\r\n/g,"\n").split("\n");
  const lines: string[]=[];let fence: Fence=null;
  const com={open:false};
  for(let i=0;i<rawLines.length;i++){
    let line=rawLines[i];
    if(!fence&&(com.open||line.includes("<!--"))){const r=cutComments(line,com);
      if(r.cut){if(!r.text.trim()) continue;line=r.text.replace(/\s+$/,"");}}
    const was=fence;fence=fenceStep(fence,line);
    if(was||fence){lines.push(line);continue;}
    const dm=REFDEF_RE.exec(line);
    if(dm){const label=dm[1].trim().toLowerCase();const url=dm[2].replace(/^<|>$/g,"");
      const title=dm[3]!==undefined?dm[3]:dm[4]!==undefined?dm[4]:dm[5];
      refs[label]={url,title};continue;}
    const fnm=FOOTDEF_RE.exec(line);
    if(fnm){while(i+1<rawLines.length&&rawLines[i+1].trim()!==""&&/^(?: {2,}|\t)/.test(rawLines[i+1])) i++;
      continue;}
    lines.push(line);
  }
  return lines;
}
/* ======================= ENTRY ======================= */
export const mdNodes=(text: unknown,options?: MdOptions): unknown[]=>{
  const opts: MdOptions=options||{};
  try{
    const refs: Refs=Object.assign(Object.create(null),opts.refs);
    const ctx: Ctx={opts,refs,idPrefix:opts.idPrefix||""};
    const raw=String(text==null?"":text);
    return parseBlocks(extractDefs(raw,refs),ctx);
  }catch(e){
    try{return [el("p",{},String(text==null?"":text))];}catch(e2){return [];}
  }
};
