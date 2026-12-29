/*
 * compile/read.js: what the compiler asks of the engine about one booklet, and the refusals that keep saved answers out.
 *
 * The engine reads the booklet (engine/core, built by `npm run build`), always without its saved answers. Before it does,
 * the text is checked for the shapes in which a records region would be read as design and so published (publishHazards), and
 * author comments (`%%` … `%%`) are taken out. Neither a refusal nor the list of comments quotes the file: they name lines.
 *
 * The data files a booklet's fences name are read by data.js.
 *
 * Effects: none
 */
"use strict";
const E=require("../build/engine.js");
const DATA=require("./data.js");
const D=require("./design.js");

const REFUSE={
  "open-fence":n=>"the booklet's text ends inside a code fence that never closes (it opens on line "+n+"), so a records region after it would be read as text and published. Close the fence with a line of the same marks that open it, then compile again.",
  "records-line":n=>"a records line stands in the booklet's own text (line "+n+"), outside the records region: inside a code block, or after something that swallowed the region's start. Its records would be read as text and published. Take it out of the text, or put the records region back in its place, then compile again.",
  "record-block":n=>"a record block (answers, kept entries or a draft) stands in the booklet's own text (line "+n+"), outside the records region, so it would be read as text and published. Move it into the records region or take it out, then compile again."};

/* a file whose modules hold no activity has no page */
const NO_ACTIVITY="no module of the booklet holds an activity, so there is nothing to make a page of. Put an activity line under the module's line, then compile again.";

/* the words for a theme's lines that were not taken */
function themeProblems(book){const out=[],t=book.theme;
  if(t){for(const l of t.bad) out.push("Line "+t.line+": the theme line \u201c"+l+"\u201d is not one a theme reads, so it was ignored.");
    for(const k of t.dropped) out.push("Line "+t.line+": the theme's "+k+" has a value it does not take, so it was left out.");}
  for(const x of book.themesIgnored) out.push("Line "+x.line+": "+(x.why==="second"?"a second theme block, so it was ignored.":"a theme block inside a module, so it was ignored."));
  return out;}

/* what is wrong or left out, in this compiler's report: the engine's problems and remarks, with the entries that speak of how
   the plugin draws something said as the compiled page has it */
function problemsOf(book,nav){
  const ofView=new Set(book.viewRemarks.map(v=>v.said)),inRow=new Map();
  for(const a of book.activities) for(const p of a.rowPages||[]) inRow.set("Line "+p.line+": a page line inside a row,",p.row);
  const inRowSaid=p=>[...inRow.keys()].some(k=>p.startsWith(k));
  const loops=nav&&nav.loops||[],ofLoop=p=>loops.some(l=>p.startsWith("Line "+l.line+": the page \""));
  const out=[...book.problems.filter(p=>!ofView.has(p.replace(/^Line \d+: /,""))&&!ofView.has(p)&&!inRowSaid(p)),
    ...book.unread.filter(u=>!ofView.has(u.why)).map(u=>"Line "+u.line+": "+u.why+"."),...(nav?nav.problems.filter(p=>!ofLoop(p)):[]),...themeProblems(book),...book.remarks];
  for(const v of book.viewRemarks){
    if(v.kind==="kind") out.push("Line "+v.line+": this page does not know the kind \u201c"+v.name+"\u201d, so it is shown as a callout.");
    if(v.kind==="block"&&v.name!=="theme") out.push("Line "+v.line+": a \u201cbooklet "+v.name+"\u201d block is not one this page reads.");}
  for(const l of loops) if(l.cut) out.push("Line "+l.line+": this page and the pages above it name each other as parents, so it is at the top.");
  for(const row of inRow.values()) if(row!==null) out.push("Line "+row+": the row opened here runs into a page line, so it was closed there.");
  for(const a of book.activities) for(const p of a.rowPages||[]) if(p.stray) out.push("Line "+p.stray+": a row is closed that was never opened, so its line was ignored.");
  if(!Object.prototype.hasOwnProperty.call(book.frontMatter,"lang")) out.push("The front matter has no `lang:`, so this page took the file to be in English.");
  return [...new Set(out)];}

/* parse(text, {dir}): {ok, refused: [words], problems: [words], lang, id, design, comments, dataFiles}. `lang` is the booklet's
   own language in the spelling a tag takes, English when it declares none. `id` is its front matter's `id` as written, ""
   when it has none. `comments`: the lines of each author comment left out ({from, to, open}). `dir` is the booklet's folder,
   for the data files its fences name. */
function parse(text,opts){
  const t=String(text==null?"":text);
  const refused=why=>({ok:false,refused:why,problems:[],lang:"",id:"",design:null,comments:[],dataFiles:[]});
  const {text:own,comments}=E.withoutAuthorComments(t);
  /* the text as written, then the text that is published: taking a comment out can turn what stood beside it into text. The second
     holds no records region, so a fence left open in it has none to run into */
  const hazard=E.publishHazards(t)[0]||E.publishHazards(own).find(h=>h.kind!=="open-fence");
  if(hazard) return refused([REFUSE[hazard.kind](hazard.line)]);
  const book=E.parseBooklet(own,{answers:false,asPage:true});
  /* a file that is no booklet has nothing more to say; a refused one still reports what else is wrong in it */
  if(!book.ok) return {...refused([book.refusal]),problems:book.refusedMarker?[]:problemsOf(book,null)};
  if(book.modules.length&&!book.activities.length) return {...refused([NO_ACTIVITY]),problems:problemsOf(book,null)};
  D.endRows(book);
  const nav=E.buildNav(book,own,true);
  const files=DATA.files(opts&&opts.dir!=null?opts.dir:null,book.data);
  const design=D.design(book,nav,files.dataOf);
  const problems=problemsOf(book,nav);
  if(design.twice) return {...refused([(design.twice.line>0?"Line "+design.twice.line+": an":"An")+" activity with no id takes “"+design.twice.id+"” from its title, and that id is used twice. Give it an id of its own."]),problems};
  return {ok:true,refused:[],problems,lang:E.languageTag(book.frontMatter.lang||"")||"en",id:String(book.frontMatter.id||"").trim(),
    design,comments,dataFiles:files.list};}

module.exports={parse,REFUSE};
