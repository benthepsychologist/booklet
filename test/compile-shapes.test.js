// Booklets of less common shapes, compiled: each is drawn as SPEC.md says, and no saved answer gets out.
//   1. What stands in a module before its first activity, a `listen` question, and audio and video.
//   2. Screens: which empty ones are kept, and which lines of hyphens break a page.
//   3. Link definitions, a link to a heading in a hidden activity, a file whose modules hold no activity, two activities of one id.
//   4. Comments (`%%`) beside fences, with saved answers in the file.
//   5. A record block outside the records region, wherever it stands.
//   6. What a hint belongs to, and the words of tab and page lines.
//   7. A page's id, and a page line in a row that is still open.
//   8. The licence of a file that holds next to nothing.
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
{const r=make(inModule("Before it.\n\n> [!text|q] What now?\n\nAfter it.\n\n> [!activity|a] A\n\nWords."));
  chk("a question in a module's opening is not drawn and is reported; the words round it stay",r.rep.ok&&!/What now\?|<fieldset/.test(all(r))&&/Before it\./.test(all(r))&&/After it\./.test(all(r))&&/question before the first activity/.test(r.rep.problems.join()),r.rep.problems.join());}
{const r=make(inModule("> [!row]\n\nLeft words.\n\n> [!row|end]\n\n> [!activity|a] A\n\nWords."));
  chk("a row in a module's opening is no row, and its words stay",r.rep.ok&&!/class="bk-row"/.test(all(r))&&/Left words\./.test(all(r)));}
for(const [what,media,link] of [["an embed","![Episode 1](https://media.example.org/e1.m4a)",/<a class="bk-link" href="https:\/\/media\.example\.org\/e1\.m4a"/],["a link","[Watch it](https://video.example.org/w)",/<a href="https:\/\/video\.example\.org\/w"[^>]*>Watch it<\/a>/]]){
  const t=all(make("Words.\n\n> [!activity|a] A\n\n> [!listen|l left:60] Hear this\n> The help.\n> "+media+"\n"));
  chk("a listen with "+what+" is a question with its prompt, its help and its media's address (SPEC.md section 5)",/<fieldset[^>]*bk-q-listen[\s\S]*Hear this[\s\S]*The help\.[\s\S]*<\/fieldset>/.test(t)&&link.test(t)&&!/<audio|<video|<iframe|<source/.test(t));}
{const t=all(make("> [!activity|a] A\n\n![Talk](media/a.mp3)\n\n![[b.webm]]\n\n![[c.png|300]]\n"));
  chk("audio, video and a file embed are their name and address, and nothing plays (SPEC.md section 6)",/Talk<\/span>\s*<code class="bk-imgsrc">media\/a\.mp3/.test(t)&&/bk-imgsrc">b\.webm</.test(t)&&/bk-imgsrc">c\.png</.test(t)&&!/!\[\[|<audio|<video/.test(t));}

/* ---- 2. screens ---- */
const BREAK=/<hr class="bk-next-page">/g,RULE=/<hr>/g;
for(const [what,body,breaks,rules] of [
  ["a screen of comments only is left out","One.\n\n***\n\n<!-- a note -->\n\n***\n\nTwo.",1,0],
  ["hyphens with spaces under text break the page","One.\n- - -\nTwo.",1,0],
  ["hyphens under a plain quote break the page","> A quote\n---\nTwo.",1,0],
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
{const t=all(make("> [!activity|a] A\n\nSee [x][s] and [y][own].\n\n> [!text|q] Ask [x][s]\n\n[own]: https://own.example\n[own]: https://later.example\n\n> [!data] Data\n\n[s]: https://data.example\n[own]: https://shared.example\n"));
  chk("an address among the data is found from words and from a question, and the first of a label nearest the words holds",count(t,/<a href="https:\/\/data\.example"/g)===2&&/<a href="https:\/\/own\.example"/.test(t)&&!/later\.example|shared\.example/.test(t));}
{const t=all(make("> [!module|m] M\n\nSee [x][s].\n\n> [!activity|a] A\n\nWords.\n\n[t]: https://m.example\n\n> [!module|m end]\n\n> [!module|n] N\n\n> [!activity|b] B\n\nNot [here][t].\n\n> [!module|n end]\n\n> [!data|m] Data\n\n[s]: https://md.example\n"));
  chk("a module's own data is its own: its opening and its card take it, and another module does not",/<a href="https:\/\/md\.example"/.test(t)&&/<p class="bk-card-blurb">See x\.<\/p>/.test(t)&&/\[here\]\[t\]/.test(t));}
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
for(const kind of ["hint","solution"]){const t=all(make(ACT+"> [!text|q] Say\n\n> [!"+kind+"]- Folded\n> OWNWORDS\n"));chk("a folded "+kind+" directly after a question is the question's own",inQuestion(t,"OWNWORDS"));}
{const t=all(make(ACT+"> [!text|q] Say\n\n> [!hint]- One\n> FIRST\n\n> [!solution]- Two\n> SECOND\n"));chk("a hint and a solution after a question are both its own",inQuestion(t,"FIRST")&&inQuestion(t,"SECOND"));}
{const t=all(make(ACT+ROW+"> [!hint] Open\n> OPENWORDS\n"));chk("a hint after a row's end line is a plain box",/<aside class="bk-callout bk-plain"[^>]*>(?:(?!<\/aside>)[\s\S])*OPENWORDS/.test(t)&&!inQuestion(t,"OPENWORDS"));}
for(const [what,between] of [["words","Words between."],["a page break","***"]]){
  const t=all(make(ACT+"> [!text|q] Say\n\n"+between+"\n\n> [!hint]- Folded\n> LOOSE\n"));chk("a hint after "+what+" is no question's own",/LOOSE/.test(t)&&!inQuestion(t,"LOOSE"));}
for(const line of ["> [!page|p] P","> [!tab|p] P"]){
  chk("the words of "+line+" are a paragraph apart from the line under them",/<p(?: class="bk-lede")?>quoted<\/p>\s*<p>under<\/p>/.test(all(make(ACT+line+"\n> quoted\nunder\n"))));
  const t=all(make(ACT+line+"\n> quoted\n---\nunder\n"));chk("hyphens straight under them make no heading of them",/<p(?: class="bk-lede")?>quoted<\/p>/.test(t)&&!/<h\d id="quoted"/.test(t));}
{const t=all(make("> [!page|p] P\n> DROPPED\n\n"+ACT+"Words.\n"));chk("a page line above the first activity is left out whole",!/DROPPED/.test(t)&&/Words\./.test(t));}
{const two=c=>all(make("> [!activity|a] A\n\n"+c+"> [!page|p] First\n\nPage words.\n\n> [!activity|b] B\n\nx\n"));
  chk("a card's words are the first page's, whether or not a comment stands before its line",["","<!-- note -->\n\n"].every(c=>/<p class="bk-card-blurb">Page words\.<\/p>/.test(two(c))));}
{const t=all(make(ACT+"One.\n\n***\n- - -\n\nTwo.\n"));chk("hyphens straight under a page break are another, not a rule",count(t,RULE)===0&&count(t,BREAK)===1,count(t,BREAK)+" breaks, "+count(t,RULE)+" rules");}
{const t=all(make(ACT+"Cited.[^n]\n\n[^n]: Source\n  more of it\n***\n\nAfter.\n"));chk("a footnote is its first line and the indented lines under it",/Source more of it/.test(t)&&count(t,BREAK)===1&&/After\./.test(t));}

/* ---- 7. page ids, and a page line in an open row ---- */
const pagesOf=t=>[...t.replace(/\n\s*/g,"").matchAll(/<section class="bk-page"><h\d class="bk-page-title" id="([^"]*)">([^<]*?) ?</g)].map(m=>m[1]+"="+m[2]).join(" ");
const pg=(line,words)=>"> [!page"+line+"\n\n"+words+"\n\n";
for(const [what,body,want] of [
  ["the page that writes an id keeps it before one whose title makes it",pg("] Map","One.")+pg("|map] Other","Two."),"map-2=Map map=Other"],
  ["of two that write an id the first keeps it",pg("|map] A","One.")+pg("|map] B","Two."),"map=A map-2=B"],
  ["a repeated id that ends in a number takes the next free number",pg("|g-2] A","One.")+pg("|g-2] B","Two."),"g-2=A g-3=B"]]){
  const t=all(make(ACT+body));chk(what,pagesOf(t)===want,pagesOf(t));}
{const t=all(make(ACT+pg("] Map","One.")+pg("|map] Other","Two.")+pg("|kid parent:map] Kid","Three.")));
  chk("a parent: names the page that writes the id",/<p>Two\.<\/p><section class="bk-page"><h\d[^>]*id="kid"/.test(t.replace(/\n\s*/g,"")));}
const GONE=F+"booklet query\nfrom: nothing\n"+F+"\n\n";
for(const [what,body] of [["a query",GONE],["a copy line","> [!copy|c of:nothing] Copy\n\n"]])
  for(const [where,shape] of [["before",body+"> [!row]\n\nIn.\n\n"],["in","> [!row]\n\n"+body+"In.\n\n"]]){
    const t=all(make(ACT+shape+pg("|p] Page","PAGEWORDS")+"> [!text|t] Say\n\nLast.\n")).replace(/\n\s*/g,"");
    chk("with "+what+" that is not drawn "+where+" an open row, a page keeps its own words",/id="p">Page[\s\S]*<p>PAGEWORDS<\/p><fieldset/.test(t)&&count(t,/PAGEWORDS/g)>=1&&!/PAGEWORDS[\s\S]*id="p"/.test(t));}
{const t=all(make(ACT+"> [!row]\n\n"+GONE+GONE+"> [!row|end]\n\nAFTERWORDS\n"));chk("words after a row whose queries are not drawn stay",/AFTERWORDS/.test(t));}
{const t=all(make(ACT+"> [!row]\n\n> [!copy|c of:nothing] Copy\n\n> [!row|end]\n"));chk("a copy line with nothing to copy leaves its cell empty",/<div class="bk-rowcell"><\/div>/.test(t),t.match(/<div class="bk-row">[\s\S]{0,120}/)?.[0]);}
{const t=all(make(ACT+"> [!row]\n\nIn.\n\n***\n\n> [!row]\n\nLater.\n\n> [!row|end]\n"));chk("a row opens after a page break that ended the one before it",count(t,/<div class="bk-row">/g)===2,count(t,/<div class="bk-row">/g));}
{const t=all(make(ACT+"> [!row]\n\n> [!tab] One\n\n"+pg("|p] Page","Words.")));chk("a tab line ends an open row, so a page line after it starts a page",/id="p">Page/.test(t));}
{const t=all(make(ACT+"> [!page parent:map] The map\n---\n\nMore.\n"));chk("hyphens under a callout line that cannot be read break the page",count(t,RULE)===0&&count(t,BREAK)===1,count(t,BREAK)+" breaks, "+count(t,RULE)+" rules");}
{const t=all(make(F+"booklet query\nfrom: d\n"+F+"\n\n"+F+'booklet data\n{"rows":[{"id":"a","name":"ROWNAME"}]}\n'+F+"\n^d\n"));chk("a query in a file with no activity line is drawn (SPEC.md section 3)",/ROWNAME/.test(t));}

/* ---- 8. a file with no activity line is one activity, whatever it holds ---- */
for(const [what,body] of [["a footnote","[^n]: a note"],["a page break","***"],["a data line","> [!data] Data"]]){
  const t=all(C.compile([{text:HEAD.replace("lang: en","lang: en\nlicense: CC-BY-4.0")+body+"\n",name:"s.booklet.md",dir:null}],{form:"site",engine:X}).results[0]);chk("a file that holds only "+what+" shows its licence (SPEC.md section 3)",count(t,/bk-about-h/g)>0&&/CC-BY-4\.0/.test(t));}

console.log(fails?"\n"+fails+" FAILURES":"\ncompile shapes passed");process.exit(fails?1:0);
