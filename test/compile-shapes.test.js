// Booklets of less common shapes, compiled: each is drawn as booklet.html draws it, and no saved answer gets out.
//   1. What stands in a module before its first activity: a question or a row starts an activity with no title.
//   2. Screens: which empty ones are kept, and which lines of hyphens break a page.
//   3. Link definitions, a link to a heading in a hidden activity, a file whose modules hold no activity, two activities of one id.
//   4. Comments (`%%`) beside fences, with saved answers in the file.
//   5. A record block outside the records region, wherever it stands.
//   6. What a hint belongs to, and the words of tab and page lines.
//
// Effects: none
// Run: npm run build && node test/compile-shapes.test.js
const C=require("../compile/compile.js"),E=require("../compile/renderer.js");
process.env.PLAYWRIGHT="/nonexistent/playwright-core";
let fails=0;const chk=(n,ok,d)=>{if(!ok)fails++;console.log((ok?"  ok    ":"  FAIL  ")+n+(d!==undefined&&!ok?"   → "+d:""));};
const X=E.load();
const HEAD='---\nbooklet: "0.21"\ntitle: Title\nlang: en\n---\n\n';
const make=(body,form)=>C.compile([{text:HEAD+body,name:"s.booklet.md",dir:null}],{form:form||"site",engine:X}).results[0];
const all=r=>[...r.files.values()].map(String).join("\n");
const count=(t,re)=>(t.match(re)||[]).length;
const inModule=s=>"> [!module|m] M\n\n"+s+"\n\n> [!module|m end]\n";

/* ---- 1. a module's opening ---- */
{const r=make(inModule("> [!text|q] What now?\n\nAfter it."));
  chk("a question in a module's opening is drawn, with what follows it",r.rep.ok&&/What now\?/.test(all(r))&&/After it\./.test(all(r))&&/<fieldset/.test(all(r)),r.rep.refused.join());}
{const r=make(inModule("> [!row]\n\nLeft words.\n\n> [!row end]"));
  chk("a row in a module's opening is drawn as a row",r.rep.ok&&/bk-row/.test(all(r))&&/Left words\./.test(all(r)));}
{const t=all(make("Words.\n\n> [!activity|a] A\n\n> [!listen|l] Hear this\n> The help.\n"));
  chk("a listen line is a callout of a kind the page does not know, with its words",/<aside[^>]*bk-callout/.test(t)&&/Hear this/.test(t)&&/The help\./.test(t)&&!/<fieldset/.test(t));}

/* ---- 2. screens ---- */
const BREAK=/<hr class="bk-next-page">/g,RULE=/<hr>/g;
for(const [what,body,breaks,rules] of [
  ["a screen of comments only is left out","One.\n\n***\n\n<!-- a note -->\n\n***\n\nTwo.",1,0],
  ["hyphens with spaces under text are a rule","One.\n- - -\nTwo.",0,1],
  ["hyphens under a plain quote are a rule","> A quote\n---\nTwo.",0,1],
  ["hyphens under a callout break the page","> [!tip] T\n---\nTwo.",1,0],
  ["hyphens after a blank line break the page","One.\n\n---\n\nTwo.",1,0]]){
  const t=all(make("> [!activity|a] A\n\n"+body+"\n"));
  chk(what,count(t,BREAK)===breaks&&count(t,RULE)===rules,count(t,BREAK)+" breaks, "+count(t,RULE)+" rules");}
{const t=all(make("> [!module|m] M\n---\n\n> [!activity|a] A\n\nWords.\n\n> [!module|m end]\n"));
  chk("hyphens straight under a module's line draw nothing",!/<hr/.test(t)&&/Words\./.test(t));}
{const t=all(make("---\n\n> [!activity|a] A\n\nWords.\n"));chk("hyphens at the top of the text draw nothing",!/<hr/.test(t));}
{const t=all(make("> [!activity|a] A\n\n> [!page|p] P\n\n***\n\nLater.\n"));
  chk("a named page whose first screen is empty keeps it",/Later\./.test(t)&&count(t,/<hr class="bk-/g)===1,count(t,/<hr class="bk-/g));}

/* ---- 3. links, and what is refused ---- */
for(const [where,before] of [["the opening",""],["an activity","> [!activity|a] A\n\n"]]){
  const t=all(make(before+"See [the site][s].\n\n[s]: https://example.org/x\n"));
  chk("a link by a definition lower down, in "+where,/<a href="https:\/\/example\.org\/x"[^>]*>the site<\/a>/.test(t)&&!/\[s\]/.test(t));}
{const r=make("See [[#Kept back]].\n\n> [!activity|a] A\n\nWords.\n\n> [!activity|h hidden] H\n\n## Kept back\n\nNOTSHOWN\n");
  chk("a link to a heading of a hidden activity is its words, marked as leading nowhere",/a link to a heading that is not on this page/.test(all(r))&&!/NOTSHOWN/.test(all(r)));}
{const r=make(inModule("Only words."));chk("a file whose modules hold no activity is refused and writes nothing",!r.rep.ok&&!r.files.size&&/holds an activity/.test(r.rep.refused.join()),r.rep.refused.join());}
{const r=make("> [!activity] Same\n\nOne.\n\n> [!activity] Same\n\nTwo.\n");
  chk("two activities whose titles make one id are refused, by the second's line",!r.rep.ok&&!r.files.size&&/Line 11\b.*“same”.*used twice/.test(r.rep.refused.join()),r.rep.refused.join());}
{const twice=k=>make("> [!activity|a] A\n\n> [!"+k+"|x] One\n\n> [!"+k+"|x] Two\n");
  for(const k of ["text","copy"]){const r=twice(k);chk("an id two "+k+" lines share is refused (SPEC.md section 12)",!r.rep.ok&&!r.files.size&&/used twice/.test(r.rep.refused.join()),r.rep.refused.join());}}
{const t=all(make("> [!activity|a] A\n\n<!--\n> [!text|q] Not asked\n-->\n\nWords.\n"));chk("a question inside an HTML comment is not drawn",!/Not asked|--&gt;/.test(t)&&/Words\./.test(t));}

/* ---- 4. comments beside fences ---- */
const F="```",REC="\n%%\n> [!records] App record\n\n"+F+'booklet answers\n{"q": "SECRETANSWER"}\n'+F+"\n\n"+F+'booklet entries log\n{"items": [{"ts": "2026-09-27T14:02:00Z", "n": "SECRETENTRY"}]}\n'+F+"\n\n"+F+'booklet draft log\n{"n": "SECRETDRAFT"}\n'+F+"\n%%\n";
for(const [what,body,ok] of [
  ["a comment left open, then a tilde fence that holds a mark","%% open\n\n~~~\n%%\n~~~\n",null],
  ["a lone mark in a sentence, then a diagram with a comment","Half %% of it.\n\n"+F+"mermaid\nflowchart LR\n%% note\nA-->B\n"+F+"\n",null],
  ["a comment that hides the line a fence opens on","%%\n"+F+"js\n%%\nlet a = 1;\n"+F+"\n",false],
  ["a comment that hides half of a fence",F+"js\nlet a = 1;\n"+F+"\n%% was:\n"+F+"js\n%%\nlet b = 2;\n"+F+"\n",false],
  ["a fence with a comment mark in it",F+"\n%%\n"+F+"\n",true]])
  for(const form of ["site","standalone"]){
    const r=make("> [!activity|a] A\n\nWords.\n\n"+body+REC,form);
    chk(what+": no saved answer in what is written or said ("+form+")",!/SECRET/.test(all(r)+JSON.stringify(r.rep)));
    if(ok!==null) chk("…and it is "+(ok?"compiled":"refused, and writes nothing")+" ("+form+")",r.rep.ok===ok&&(ok||!r.files.size),r.rep.refused.join());}

/* ---- 5. a record block outside the records region ---- */
const ans=(p,m)=>[(m||F)+"booklet answers",'{ "q": "SECRETANSWER" }',m||F].map(l=>p+l).join("\n"),ACT="> [!activity|a] A\n\n";
for(const [what,body] of [
  ["under a footnote",ACT+"Words.[^n]\n\n[^n]: Source note\n"+ans("  ")],
  ["under a footnote, indented by a tab",ACT+"Words.[^n]\n\n[^n]: Source note\n"+ans("\t")],
  ["indented as code",ACT+"Words.\n\n"+ans("    ")],
  ["in a list item",ACT+"- "+ans("  ").trim()],
  ["in a quote",ACT+ans("> ")],
  ["in a callout",ACT+"> [!note] N\n"+ans("> ")],
  ["in a callout in a callout",ACT+"> [!note] N\n> > [!tip] T\n"+ans("> > ")],
  ["in the words of a page line above the first activity","> [!page|p] P\n"+ans("> ")+"\n\n"+ACT+"Words."],
  ["between comment marks, after a mark in a sentence",ACT+"Text between `%%` marks.\n\n> [!text|q] Q\n\n%%\n"+ans("")+"\n%%"],
  ["after a comment that closes inside a fence","<!--\n"+F+"mermaid\n  A-->B\n"+F+"\n%%\n"+F+"\n%%\n"+ans("")+"\n%%"],
  ["after an HTML comment left open over a fence",ACT+"<!-- redraw\n\n"+F+"mermaid\nA-->B\n"+F+"\n\nWords.\n\n"+ans("")],
  ["the same, with the other mark",ACT+"<!--\n"+F+"mermaid\nA-->B\n"+F+"\n\n"+ans("","~~~")+"\n\n"+F+"js\nx\n"+F]])
  for(const form of ["site","standalone"]){const r=make(body+"\n",form);
    chk("a record block "+what+" is refused, and writes nothing ("+form+")",!r.rep.ok&&!r.files.size&&/record block|code fence that never closes/.test(r.rep.refused.join())&&!/SECRET/.test(JSON.stringify(r.rep)),r.rep.refused.join());}
for(const [what,body] of [["a longer fence",F+"`md\n"+ans("")+"\n"+F+"`"],["a fence of the other mark","~~~md\n"+ans("")+"\n~~~"]]){
  const r=make(ACT+body+"\n");chk("an example of a record block inside "+what+" is that fence's code",r.rep.ok&&/booklet answers/.test(all(r)),r.rep.refused.join());}

/* ---- 6. hints, and the words of tab and page lines ---- */
const inQuestion=(t,word)=>[...t.matchAll(/<fieldset[\s\S]*?<\/fieldset>/g)].some(m=>m[0].includes(word));
const ROW="> [!row]\n\n> [!text|r1] Left?\n\n> [!text|r2] Right?\n\n> [!row|end]\n\n";
for(const [what,between] of [["a row's end line",null],["a figure's source",F+"mermaid\nA-->B\n"+F+"\n\n^fig"],["a shared menu","> [!menu|m]\n- x\n- y"],["a theme",F+"booklet theme\nbase: night\n"+F],["a question with no id","> [!text] No id"]])
  for(const kind of ["hint","solution"]){
    const t=all(make(ACT+(between===null?ROW:"> [!text|q] Say\n\n"+between+"\n\n")+"> [!"+kind+"]- Folded\n> OWNWORDS\n"));
    chk("a folded "+kind+" after "+what+" is the question's own",inQuestion(t,"OWNWORDS"));}
{const t=all(make(ACT+ROW+"> [!hint]- One\n> FIRST\n\n> [!solution]- Two\n> SECOND\n"));chk("a hint and a solution after a row are both the last question's",inQuestion(t,"FIRST")&&inQuestion(t,"SECOND"));}
{const t=all(make(ACT+ROW+"> [!hint] Open\n> OPENWORDS\n"));chk("an open hint after a row is a plain box",/<aside class="bk-callout bk-plain"[^>]*>(?:(?!<\/aside>)[\s\S])*OPENWORDS/.test(t));}
for(const [what,between] of [["words","Words between."],["a footnote","[^n]: A note."],["a page break","***"]]){
  const t=all(make(ACT+"> [!text|q] Say\n\n"+between+"\n\n> [!hint]- Folded\n> LOOSE\n"));chk("a hint after "+what+" is no question's own",/LOOSE/.test(t)&&!inQuestion(t,"LOOSE"));}
for(const line of ["> [!page|p] P","> [!tab|p] P"]){
  chk("the words of "+line+" are a paragraph apart from the line under them",/<p(?: class="bk-lede")?>quoted<\/p>\s*<p>under<\/p>/.test(all(make(ACT+line+"\n> quoted\nunder\n"))));
  const t=all(make(ACT+line+"\n> quoted\n---\nunder\n"));chk("hyphens straight under them make no heading of them",/<p(?: class="bk-lede")?>quoted<\/p>/.test(t)&&!/<h\d id="quoted"/.test(t));}
{const t=all(make("> [!page|p] P\n> DROPPED\n\n"+ACT+"Words.\n"));chk("a page line above the first activity is left out whole",!/DROPPED/.test(t)&&/Words\./.test(t));}
{const two=c=>all(make("> [!activity|a] A\n\n"+c+"> [!page|p] First\n\nPage words.\n\n> [!activity|b] B\n\nx\n"));
  chk("a card's words are the first page's, and none when a comment stands before its line",/<p class="bk-card-blurb">Page words\.<\/p>/.test(two(""))&&!/<p class="bk-card-blurb">Page words/.test(two("<!-- note -->\n\n")));}
{const t=all(make(ACT+"One.\n\n***\n- - -\n\nTwo.\n"));chk("hyphens straight under a page break are another, not a rule",count(t,RULE)===0&&count(t,BREAK)===1,count(t,BREAK)+" breaks, "+count(t,RULE)+" rules");}
{const t=all(make(ACT+"Cited.[^n]\n\n[^n]: Source\n  "+F+"mermaid\n  A-->B\n  "+F+"\n\n^fig\n\nSee:\n\n![[#^fig]]\n"));chk("a figure's source straight under a footnote is the figure's, not the note's",!/Source[^<]*(?:mermaid|A--)/.test(t));}

console.log(fails?"\n"+fails+" FAILURES":"\ncompile shapes passed");process.exit(fails?1:0);
