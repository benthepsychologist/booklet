// Effects:
//   - reads: the shared cases, their fixtures and the built engine
//
// The shared cases of broken notes (engine/test/broken-cases.json) through the compiler: what a case draws is on the compiled
// page, what it does not draw is not, the report names each line that is not drawn, and a refused note writes no page. With
// them, the two rules of SPEC.md on text out of bounds (section 3) and on what a callout in an activity holds (section 6).
// A diagram is drawn by a browser, which this test does not rely on: PLAYWRIGHT names nothing.
// Run: node test/compile-cases.test.js      (Needs node and `npm run build`.)
"use strict";
const fs=require("fs"),path=require("path");
process.env.PLAYWRIGHT="";
const C=require("../compile/compile.js");
const E=require("../build/engine.js");
const R=path.join(__dirname,"..");
const {cases}=JSON.parse(fs.readFileSync(path.join(R,"engine","test","broken-cases.json"),"utf8"));
let fails=0,checks=0;
const chk=(name,ok,extra)=>{checks++;if(!ok){fails++;console.log("  FAIL  "+name+(extra?" — "+extra:""));}};

/* The cases where a compiled page and the case differ, by name, for one reason: a page that is published hides from a
   comment mark to its close, or to the end of the text, wherever the mark stands outside fenced code, inline code among
   them. What the compiler draws of each is held here, so that a change either way is seen. Its refusals that keep saved
   answers out override none of the cases.
     hidden: words the case shows that the page does not; drawn: what stands there instead;
     comment: lines the case reports as not drawn that the report names among the comments it left off. */
const BY_COMMENT={
  "marks-in-code-open-no-comment":{hidden:["to hide words"],drawn:["Type ` of the time."],comment:[]},
  "a-lone-mark-hides-nothing-and-is-nothing":{hidden:[],drawn:[],comment:[19]}};

const textOfCase=c=>c.file?fs.readFileSync(path.join(R,c.file),"utf8"):c.text.join("\n")+"\n";
const compile=text=>{const out=C.compile([{text,name:"case"}]).results[0];
  const html=[...out.files].filter(([f])=>f.endsWith(".html")).map(([,b])=>String(b)).join("\n");
  return {rep:out.rep,files:out.files,html,words:html.replace(/<(style|script)\b[\s\S]*?<\/\1>/g," ").replace(/<[^>]*>/g," ")
    .replace(/&quot;/g,"\"").replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&amp;/g,"&")};};
const questionsOn=html=>(html.match(/ data-bk-kind="/g)||[]).length;
const linesNamed=rep=>rep.problems.map(p=>/^Line (\d+)\b/.exec(p)).filter(Boolean).map(m=>Number(m[1]));
const inComment=(rep,line)=>rep.comments.some(c=>line>=c.from&&line<=c.to);
/* the words each question of an id asks */
const asks=text=>{const book=E.parseBooklet(text,{answers:false});
  return new Map(book.activities.flatMap(a=>a.segments).filter(s=>s.type==="question").map(q=>[q.id,q.label]));};

for(const c of cases){
  const text=textOfCase(c),got=compile(text);
  if(c.refused){
    chk(c.name+": refused, and nothing is written",got.rep.ok===false&&got.files.size===0&&got.rep.refused.length>0,JSON.stringify(got.rep.refused));
    if(c.line) chk(c.name+": the refusal names line "+c.line,got.rep.refused.some(w=>w.includes("Line "+c.line+":")),JSON.stringify(got.rep.refused));
    continue;
  }
  chk(c.name+": compiled",got.rep.ok===true,JSON.stringify(got.rep.refused));
  if(!got.rep.ok) continue;
  chk(c.name+": "+c.questions.length+" questions drawn",questionsOn(got.html)===c.questions.length,String(questionsOn(got.html)));
  const label=asks(text);
  for(const id of c.questions){const said=String(label.get(id)||"").replace(/[*_`]/g,"");
    chk(c.name+": question "+id+" is on the page",label.has(id)&&got.words.includes(said),said);}
  const own=BY_COMMENT[c.name]||{hidden:[],drawn:[],comment:[]};
  for(const w of c.shown||[]) if(!own.hidden.includes(w)) chk(c.name+": “"+w+"” is on the page",got.words.includes(w));
  for(const w of own.hidden) chk(c.name+": “"+w+"”, inside what a comment mark hides, is on no page",(c.shown||[]).includes(w)&&!got.words.includes(w));
  for(const w of own.drawn) chk(c.name+": the page draws “"+w+"”",got.words.includes(w));
  for(const w of c.absent||[]) chk(c.name+": “"+w+"” is on no page",!got.words.includes(w));
  for(const [line] of c.notDrawn){
    if(own.comment.includes(line)) chk(c.name+": line "+line+" is named among the comments",inComment(got.rep,line)&&!linesNamed(got.rep).includes(line),JSON.stringify(got.rep.comments));
    else chk(c.name+": the report names line "+line,linesNamed(got.rep).includes(line),JSON.stringify(got.rep.problems));
  }
}
for(const name of Object.keys(BY_COMMENT)) chk(name+" is a shared case",cases.some(c=>c.name===name));

/* a question, a hint and a query over a data block in a tip and in a note of an activity are drawn as in a group */
const held=cases.find(c=>c.name==="callouts-hold-questions");
chk("the case of callouts that hold blocks is there",!!held);
if(held){
  const inside=html=>(html.match(/<fieldset[\s\S]*?<\/fieldset>|<div class="bk-view[\s\S]*?<\/table>/g)||[]);
  const asKinds=inside(compile(textOfCase(held)).html);
  const asGroups=inside(compile(textOfCase(held).replace("> [!tip] A tip","> [!group] A tip").replace("> [!note] A note","> [!group] A note")).html);
  chk("a tip and a note hold two questions and two views",asKinds.length===4,String(asKinds.length));
  chk("they are drawn as a group draws them",JSON.stringify(asKinds)===JSON.stringify(asGroups));
}
/* a callout outside every activity holds Markdown only */
const out=cases.find(c=>c.name==="a-callout-outside-every-activity-is-markdown");
chk("the case of a callout outside every activity is there",!!out);
if(out){const got=compile(textOfCase(out));
  chk("a question line in it is drawn as text, not as a question",got.words.includes("Not a question here")&&questionsOn(got.html)===1);}

console.log(fails?"\n"+fails+" FAILURES":"compiler on the shared cases: all "+checks+" checks passed, "+cases.length+" cases");
process.exit(fails?1:0);
