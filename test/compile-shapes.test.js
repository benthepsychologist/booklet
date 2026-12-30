// Booklets of less common shapes, compiled: each is drawn as SPEC.md says, and no saved answer gets out.
//   1. What stands in a module before its first activity, a `listen` question, and audio and video.
//   2. Screens: which empty ones are kept, and which lines of hyphens break a page.
//   3. Link definitions, a link to a heading in a hidden activity, a file whose modules hold no activity, two activities of one id.
//   4. Comments (`%%`) beside fences, with saved answers in the file.
//   5. A record block outside the records region, wherever it stands.
//   6. What a hint belongs to, and the words of tab and page lines.
//   7. A page's id, and a page line in a row that is still open.
//   8. The licence of a file that holds next to nothing.
//   9. Views over a data block, and what is said where a view, a widget or a file cannot be drawn.
//   10. The booklet's opening, notices, tabs, titles and links.
//   11. Emphasis, pictures, embeds, and callouts of other kinds.
//   12. Footnotes and the marks that name them.
//   13. What stands in the records region and is no record.
//
// Effects:
//   - writes: one picture, in a new temporary folder
//   - deletes: that temporary folder
//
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

/* ---- 9. views over a data block (SPEC.md section 7) ---- */
const block=rows=>F+"booklet data\n"+JSON.stringify({rows})+"\n"+F+"\n^d\n",query=(q,rows,before)=>ACT+(before||"")+F+"booklet query\nfrom: d\n"+q+"\n"+F+"\n\n"+block(rows);
const EACH="> [!choice|decision each:d] Your *call*\n- [ ] Yes\n- [ ] No\n\n";
{const t=all(make(query("as: list\nlabel: title",[{id:1,title:"One",decision:"yes"},{id:2,title:"Two"}],EACH)));
  chk("a question asked for each row is drawn in the row's open part, holding the answer the row carries, and only on rows that carry its field",
    count(t,/<fieldset class="bk-q bk-q-choice"/g)===1&&/class="bk-dv-open">\s*<fieldset[\s\S]*? checked>/.test(t)&&/Your <em>call<\/em>/.test(t));}
{const t=all(make(query("as: table\nfields: title, decision",[{id:1,title:"One"},{id:2,title:"Two"}],EACH)));
  chk("a question asked for each row that fields: names is a column, headed by its words",/<th scope="col" data-bk-col="decision">Your call</.test(t)&&count(t,/<td data-bk-col="decision">[\s\S]*?Yes[\s\S]*?No/g)===2&&!/<fieldset/.test(t));}
{const r=make(ACT+"> [!text|w each:d] ASKED\n\n"+block([{id:1}]));chk("a question asked for each row that no view draws is said in the report",r.rep.marked.some(m=>m.kind==="eachRow"&&/ASKED/.test(m.what)));}
{const t=all(make(query("as: table\nfields: id, label",[{id:1,label:"Top\n\nBottom",link:"https://example.org"}])));
  chk("a table's label column carries the row's link, and a value keeps its blank line",/data-bk-col="label"><a href="https:\/\/example\.org"[^>]*>Top\n\nBottom</.test(t),t.match(/<td data-bk-col="label">[\s\S]{0,120}/)?.[0]);}
{const t=all(make(query("as: list",[{id:"a",parent:"b",label:"AA"},{id:"b",parent:"a",label:"BB"},{id:"c",parent:"b",label:"CC"}])));
  chk("every row of a cycle is drawn once, at the top",/<ul class="bk-dv-list bk-dv-tree">\s*<li class="bk-dv-row"[^>]*><span[^>]*>AA<[\s\S]*<li class="bk-dv-node">[\s\S]*BB<[\s\S]*CC</.test(t)&&count(t,/>AA</g)===1&&count(t,/>BB</g)===1);}
{const t=all(make(query("as: cards\ngroup: kind\nfields: id, kind, x",[{id:"a",kind:"k",label:"A",x:"1"}])));chk("a card never has its id or its group as a line",/<dt>x</.test(t)&&!/<dt>(id|kind)</.test(t));}
{const t=all(make(ACT+"> [!widget|w] Try *it*\n> ![[#^z]]\n\n"+F+'booklet widget\n{"engine":"nope","copy":{}}\n'+F+"\n^z\n"));chk("a widget of an unknown engine shows its title and says so",/Try <em>it<\/em>/.test(t)&&/cannot draw a widget of the engine “nope”/.test(t));}
{const t=all(make("> [!activity|k repeat] K\n\n> [!text|t] T\n\n"+F+"booklet query\nfrom: k\n"+F+"\n"));chk("a query over kept entries with no empty: says there is nothing to show",/<p class="bk-hint">Nothing to show here\.</.test(t));}
{const t=all(make(ACT+F+"booklet query\nfrom: d\n"+F+"\n\n"+F+"booklet data x.json\n"+F+"\n^d\n"));chk("a data file that cannot be read is named where its rows would be, with the reason",/<p class="bk-hint">The data file “x\.json” could not be read\. The page was built with no folder/.test(t));}

{const t=all(make("> [!activity|k repeat] K\n\n> [!text|t] T\n\n> [!activity|l] L\n\n"+F+"booklet query\nfrom: k\n"+F+"\n\nTHEWORDS\n"));
  chk("a line that says there is nothing to show is neither a page's first paragraph nor its description",/<p class="bk-hint">Nothing to show here\.</.test(t)&&/description: "THEWORDS"/.test(t)&&!/description: "Nothing/.test(t));}
/* ---- 10. the booklet's opening, notices, tabs and links ---- */
{const r=make("Opens here.[^n] See [[#Deep]]. Broken.[^zz]\n\n"+inModule(ACT+"## Deep\n\nCited.[^k]\n\n[^k]: Kay\n")+"\n[^n]: Note *en*\n"),t=all(r);
  chk("the opening numbers its own footnotes from 1 and lists them apart from the module's (SPEC.md section 3)",
    count(t,/class="bk-notes-h">/g)===2&&/Opens here\.<sup[^>]*><a[^>]*>1<\/a>/.test(t)&&/Cited\.<sup[^>]*><a[^>]*>1<\/a>/.test(t)&&/Note \*en\*/.test(t)&&/\[\?zz\]/.test(t));
  const ids=[...t.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);chk("…every id on the page is its own, and each link to a note finds it",new Set(ids).size===ids.length&&[...t.matchAll(/href="#([^"]+)"/g)].every(m=>ids.includes(m[1])));
  chk("a link in the opening reaches a heading of a module",/<a class="bk-link" href="#deep">Deep</.test(t));}
{const t=all(make(inModule("> [!notice]\n> license: CC-BY-4.0\n\n> [!activity|a] A\n> *Do* it <!-- PRIVATE -->\n\nW.\n\n> [!activity|bee]\n\nX.")));
  chk("a module's notice is a closed fold at the end of its part of the contents page",/<details class="bk-about">\s*<summary[^>]*>About this module<[\s\S]*?CC-BY-4\.0[\s\S]*?<\/details>\s*<\/section>/.test(t));
  chk("a card's status line is drawn with its Markdown, and never its comment",/bk-card-status"><em>Do<\/em> it/.test(t)&&!/PRIVATE/.test(t));
  chk("an activity line with no title has its id for one",/class="bk-card-title"[^>]*>bee</.test(t));}
{const r=make(ACT+"> [!tab] Plan\n\nOne.\n\n> [!tab] Plan\n\nTwo.\n");chk("two tabs of one id are both drawn and reported",/id="plan"/.test(all(r))&&/id="plan-2"/.test(all(r))&&/the tab id "plan" is used twice/.test(r.rep.problems.join("\n")));}
{const t=all(make(ACT+"[Week two](week-2.booklet.md)\n"));chk("a link to a booklet that is not here says so",/Week two<span class="bk-away-n"> \(not in this booklet\)/.test(t));}
{const t=all(make(ACT+"See [[#Rain]].\n\n## 🌧 Rain\n\nWet.\n"));chk("a link finds a title without its leading emoji",/<a class="bk-link" href="#[^"]*rain"/.test(t),t.match(/See[\s\S]{0,90}/)?.[0]);}

/* ---- 11. Markdown ---- */
for(const [md,html] of [["***both***","<em><strong>both</strong></em>"],["*a **b** c*","<em>a <strong>b</strong> c</em>"],["_a __b__ c_","<em>a <strong>b</strong> c</em>"],["**x*y*z**","<strong>x<em>y</em>z</strong>"],
  ["2 * 3 * 4 a_b_c","2 * 3 * 4 a_b_c"],["**open","**open"],["\\*no\\* `*c*`","*no* <code>*c*</code>"]])
  chk("emphasis: "+md,all(make(ACT+"S "+md+" E\n")).includes("S "+html+" E"));
{const r=make(ACT+'[![Alt](https://example.org/a.png)](https://example.org/p) ![Talk](https://v.example.org/watch) ![x](https://example.org/b.png "Its title")\n\n![[#^nope]]\n'),t=all(r);
  chk("a picture in a link is inside that link, with no link inside a link",/<a href="https:\/\/example\.org\/p"[^>]*>[\s\S]*?Alt[\s\S]*?<\/a>/.test(t)&&!/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*<a\b/.test(t));
  chk("a web address with no extension written as a picture is a link",/<a href="https:\/\/v\.example\.org\/watch"[^>]*>Talk</.test(t));
  chk("a picture's title is its caption",/<span class="bk-caption">Its title</.test(t));
  chk("an embed of a block that is not there draws nothing and is reported",!/nope\]\]<|!\[\[/.test(t.replace(/<!--[\s\S]*?-->/g,""))&&r.rep.marked.some(m=>m.kind==="figure"));}
{const r=make("> [!activity|k] K\n\n![[#^nope]]\n\nSee [Week two](week-2.booklet.md) now.\n\n> [!activity|l] L\n\nX.\n"),t=all(r);
  chk("an embed that draws nothing leaves no empty paragraph, and a description has the booklet's own words only",!/<p[^>]*>\s*(?:<!--[^>]*-->)?\s*<\/p>/.test(t)&&/description: "See Week two now\."/.test(t),t.match(/description: .*/)?.[0]);}
{const r=make(ACT+"> [!zzz] Own kind\n> Body.\n");chk("a callout of the author's own kind is a plain callout, and nothing is reported",/Own kind/.test(all(r))&&r.rep.problems.length===0,r.rep.problems.join("|"));}
{const r=make(ACT+"> [!note] N\n> before\n> > [!tab|t] TABLINE\n>\n> after\n");chk("a line of structure inside a callout is ignored and reported",/before/.test(all(r))&&/after/.test(all(r))&&!/TABLINE/.test(all(r))&&/a tab line cannot go inside a callout/.test(r.rep.problems.join("\n")));}

/* ---- 12. footnotes ---- */
{const t=all(make(ACT+'A[^1] b[^2] c[^3] d[^4]\n\n> [!note] N\n> text\n> [^4]: *Four*, ed, p. 12: "q4"\n\n[^1]: *One*, art. 14: "q1"\n[^2]: *Two*, pp. 12–14: "q2"\n[^3]: plain\n'));
  chk("a footnote defined in a callout is a footnote, and no text of the callout",/<li [\s\S]*Four/.test(t)&&!/\[\^4\]/.test(t));
  chk("a place in a source is as written; a page by its number is said in the page's language",/art\. 14/.test(t)&&/pp\. 12–14/.test(t)&&/Page 12\b/.test(t),t.match(/bk-notes-list[\s\S]*/)?.[0].slice(0,900));}
{const t=all(make(ACT+"> [!choice|c] Title[^1]\n> Help[^1]\n- [ ] Opt[^1]\n\n[^1]: n\n"));
  chk("a mark in help and in an option is its number (no link in an option), and one in a title is left out",/bk-q-help">Help<sup/.test(t)&&/<label[^>]*>Opt<sup[^>]*>1<\/sup><\/label>/.test(t)&&/bk-q-ask"[^>]*>Title</.test(t));}
{const t=all(make(ACT+"> [!matrix|m] How\n- one\n- two\n\n1. Never\n2. Always\n"));
  chk("a matrix carries its anchors beside each choice too, for a narrow column",count(t,/<span class="bk-mx-a" hidden> (?:Never|Always)<\/span>/g)===4&&/class="bk-mx bk-mx-s"/.test(t));}

/* ---- pictures and callouts in a booklet line's words and in callouts (SPEC.md sections 4 and 6) ---- */
{const FIG="\n\n```mermaid\ngraph TD; A-->B\n```\n^fig\n";
  const r=make(ACT+"> [!choice|c] Which ![asked](a.png)?\n> Look:[^1] ![[b.png]] KEEPME\n>\n> [^1]: The note.\n>     Its second line.\n- [ ] ![[c.png]] Sad\n- [x] ![[d.png]]\n  - ![reply](e.png)\n"),t=all(r);
  chk("a picture in a question, its help, an option or a reply is shown, by its words and address where the file is not there",
    ["a.png","b.png","c.png","d.png","e.png"].every(x=>t.includes('bk-imgsrc">'+x+"<"))&&/asked</.test(t)&&/KEEPME/.test(t)&&/ Sad</.test(t),t.match(/<fieldset[\s\S]*?<\/fieldset>/)?.[0]);
  chk("a footnote defined in help is a note, and no text of the help",count(t,/The note\. Its second line\./g)===1&&!/\[\^1\]/.test(t));
  chk("a right option that is a picture alone is named by its file",/The answer is d\.png\./.test(t));
  const h=make(ACT+"> [!text|h] ![[#^fig]] Asked\n> Before ![[#^fig]] after"+FIG),u=all(h);
  chk("a figure in help is drawn, and one in a title is left off and reported",count(u,/class="bk-figure-src"/g)===1&&count(u,/<p class="bk-q-help">(?:Before|after)<\/p>/g)===2&&h.rep.marked.some(m=>m.kind==="figureInWords"),u.match(/<fieldset[\s\S]*?<\/fieldset>/)?.[0]);}
/* a picture and a formula inside a link, where a line's words hold no link; the picture's file is there */
{const os=require("os"),fs=require("fs"),path=require("path"),dir=fs.mkdtempSync(path.join(os.tmpdir(),"bk-shapes-"));
  try{fs.writeFileSync(path.join(dir,"p.svg"),'<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"></svg>');
    const pic=w=>"[![P"+w+"](p.svg)](https://example.org/x)",tex="[$x$](https://example.org/x)";
    const of=body=>all(C.compile([{text:HEAD+body,name:"s.booklet.md",dir}],{form:"standalone",engine:X}).results[0]);
    const t=of("> [!activity|a] "+pic("act")+"\n\n> [!tab|t] "+pic("tab")+"\n\n[[#Ptab]] and [![Pbad](p.svg)](javascript:x)\n\n> [!choice|c] Which?\n- [x] "+pic("right")+"\n- [ ] LEFT "+pic("wrong")+" RIGHT\n- [ ] "+tex
      +"\n\n> [!note]- "+pic("fold")+"\n> body\n\n> [!note]- "+tex+"\n> body\n\n> [!page|p] "+pic("page")+"\n\nWords.\n\n> [!tab|u] Second\n\nMore.\n\n> [!activity|b] ![[p.svg]]\n\nEnd.\n");
    const has=w=>new RegExp('<img src="[^"]*p\\.svg" alt="P'+w+'"').test(t);
    chk("a picture in a link is drawn in an option, a fold's title and the title of an activity, a tab and a page",["act","tab","right","wrong","fold","page"].every(has),["act","tab","right","wrong","fold","page"].filter(w=>!has(w)).join(" "));
    chk("a picture in a link that leads nowhere is drawn",has("bad"));
    chk("the words beside it stay, with no link in an option or a fold's title",/<label[^>]*>LEFT <img[^>]*> RIGHT<\/label>/.test(t)&&!/<(label|summary)\b(?:(?!<\/\1>)[\s\S])*<a\b/.test(t));
    chk("a formula in a link is drawn in an option and a fold's title",/<label[^>]*><span class="bk-math"><math>/.test(t)&&/bk-ftitle"><span class="bk-math"><math>/.test(t));
    chk("a tab whose name is a picture has its alt text in the contents and in its address, and a link finds it",/<a href="#ptab">Ptab<\/a>/.test(t)&&/<a class="bk-link" href="#ptab">Ptab<\/a>/.test(t));
    chk("the right answer is named by its picture's alt text",/The answer is Pright\./.test(t));
    chk("an activity whose title is a picture's file is named by the file on its card",/<a class="bk-card-title" href="b\/">p\.svg<\/a>/.test(t)&&/aria-label="Next: p\.svg">p\.svg /.test(t));
    const u=of("> [!activity|a] [![Pone](p.svg)][ref]\n\nOne.\n\n[ref]: https://example.org/ref\n\n> [!activity|b] Two\n\nWords.\n");
    chk("a reference link in an activity's title is read wherever the title is drawn",!/\]\[ref\]/.test(u)&&/<h1[^>]*><a href="https:\/\/example\.org\/ref"[^>]*><img/.test(u)&&/<a class="bk-card-title" href="a\/">Pone<\/a>/.test(u)&&/← Pone</.test(u));
    const v=of("> [!activity|a] A\n\n> [!text|q] [![Talk](https://v.example.org/watch)](https://example.org/p)\n");
    chk("a link inside a question's link is its words",/<p class="bk-q-ask"[^>]*><a href="https:\/\/example\.org\/p"[^>]*>Talk<\/a><\/p>/.test(v));
    /* "draw the title once": only a heading that repeats the title is left out, and what the title does not draw is no repeat */
    const under=(title,head)=>of("> [!activity|a] "+title+"\n\n## "+head+"\n\nBody.\n\n> [!activity|b] Two\n\nWords.\n").split("</article>").find(x=>/Body\./.test(x)&&!/bk-cards/.test(x));
    const PIC=/<h2[^>]*>(?:(?!<\/h2>)[\s\S])*<img/,TEX=/<h2[^>]*>(?:(?!<\/h2>)[\s\S])*<math>/;
    for(const [title,head,re] of [["Tides","![Tides](p.svg)",PIC],["Tides","[![Tides](p.svg)](https://example.org/x)",PIC],["The water cycle","The water ![cycle](p.svg)",PIC],["p.svg","![[p.svg]]",PIC],["x^2","$x^2$",TEX],["Rate $k$ and q","Rate $k$ and $q$",TEX]])
      chk("a heading with a picture or a formula stays under a title of the same words: "+head,re.test(under(title,head)));
    for(const [title,head] of [["Tides","Tides"],["![Tides](p.svg)","![Tides](p.svg)"],["$x^2$","$x^2$"],["![Tides](p.svg)","Tides"]])
      chk("a heading that repeats the title is left out: "+title+" / "+head,!/<h2/.test(under(title,head)));
    const op=of("# ![Title](p.svg)\n\nOpening.\n\n> [!module|m] Moon\n\n## ![Moon](p.svg)\n\nMore.\n\n> [!activity|a] A\n\nW\n\n> [!module|m end]\n\n> [!activity|b] B\n\nW\n");
    chk("a picture that begins an opening is drawn under a title of the same words",/<img[^>]*alt="Title"/.test(op)&&/<img[^>]*alt="Moon"/.test(op),op.match(/<article[\s\S]{0,900}/)?.[0]);
    const li=of("> [!activity|a] A\n\n## One\n\nw\n\n## ![](p.svg)\n\nw\n\n## Three\n\nw\n\n> [!activity|b] B\n\nw\n");
    chk("a heading with no words has no line in the contents list",count(li,/<li><a href="#/g)===2&&!/<li><a[^>]*><\/a>/.test(li));
    const mo=of("> [!module|m] ![Title](p.svg)\n\n> [!activity|a] A\n\nW\n\n> [!activity|b] B\n\nW\n\n> [!module|m end]\n");
    chk("a module's title that is a picture is drawn under a booklet title of the same words",/<img[^>]*alt="Title"/.test(mo));
    chk("a module's title that says and draws what the booklet's does is not drawn again",count(C.compile([{text:HEAD.replace(/^title:.*$/m,'title: "![T](p.svg)"')+"> [!module|m] [![T](p.svg)](https://example.org/x)\n\n> [!activity|a] A\n\nW\n\n> [!module|m end]\n",name:"s.booklet.md",dir}],{form:"standalone",engine:X}).results[0].files.values().next().value,/<img/g)===1);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}}
for(const kind of ["tip","note","group","hint"]){const t=all(make(ACT+"> [!"+kind+"] OUTER\n> before\n>\n> > [!law]- INNER\n> > held\n>\n> after\n"));
  chk("a callout in a "+kind+" is drawn as a callout",/OUTER[\s\S]*before[\s\S]*<details[^>]*bk-k-law[\s\S]*INNER[\s\S]*held[\s\S]*<\/details>[\s\S]*after/.test(t)&&!/\[!law/.test(t),t.match(/OUTER[\s\S]{0,300}/)?.[0]);}
{const t=all(make(ACT+"> [!tab|only] Lone tab\n\nSee [[#Lone tab]].\n"));chk("a link to the name of an activity's only tab goes to the activity",/<a class="bk-link" href="#[^"]+">Lone tab</.test(t),t.match(/See[\s\S]{0,90}/)?.[0]);}

/* a line that writes no title (SPEC.md section 3, "A card's parts" and "A tab's id") */
{const page=text=>C.compile([{text,name:"s.booklet.md",dir:null}],{form:"standalone",engine:X}).results[0];
  const M="> [!module|m]\n\n> [!activity|a] Rise\n\nBody.\n\n> [!module|m end]\n",N="\n> [!module|n]\n\n> [!activity|b] B\n\nW\n\n> [!activity|c] C\n\nW\n\n> [!module|n end]\n";
  const two=all(page(HEAD+M+N)),one=all(page(HEAD+M)),bare=all(page(HEAD.replace(/^title:.*\n/m,"")+M+N));
  chk("a module line with no title takes the booklet's title, on its card and its page",/<a class="bk-card-title" href="a\/">Title<\/a>/.test(two)&&!/>Rise</.test(two)&&!/>n </.test(two));
  chk("a page of one such module has the booklet's title, once",/<h1[^>]*>Title</.test(one)&&!/<h2/.test(one));
  chk("with no booklet title it takes its id",/<a class="bk-card-title" href="a\/">m<\/a>/.test(bare)&&/<h2[^>]*>n </.test(bare));
  const x=all(page(HEAD.replace(/^title:.*\n/m,"")+"> [!module|m] $x^2$\n\n> [!activity|a] A\n\nW\n\n> [!module|m end]\n"));
  chk("a booklet with no title draws the formula of the title it takes",/<h1[^>]*>\s*<math/.test(x)||/<h1[^>]*><span[^>]*><math/.test(x),x.match(/<h1[\s\S]{0,200}/)?.[0]);
  const r=page(HEAD.replace(/^title:.*$/m,"title: Tides")+"> [!module|m] [[#Zed|Tides]]\n\n> [!activity|a] A\n\n## Zed\n\nW\n\n> [!module|m end]\n");
  chk("a title that is not drawn adds no link to the report",r.rep.counts.links===0,JSON.stringify(r.rep.counts));
  const t=all(page(HEAD+"> [!module|m] M\n\n> [!tab] One\n\n1\n\n> [!tab]\n\n2\n\n> [!activity|a] A\n\nW\n\n> [!activity|b tab:tab-2] B\n\nW\n\n> [!module|m end]\n"));
  chk("a tab line with no name and no id is named by its place, and an activity can be put on it",/<h[23] id="tab-2">tab-2 [\s\S]*href="b\/">B</.test(t),t.match(/id="tab[\s\S]{0,300}/)?.[0]);
  const k=all(page(HEAD+"> [!module|m] M\n\n> [!tab|tab-3] Tab\n\n1\n\n> [!tab] Other\n\n2\n\n> [!activity|a] A\n\n> [!tab|tab-4] Tab\n\n3\n\n> [!tab] More\n\n4\n\n> [!activity|b] B\n\nW\n\n> [!module|m end]\n"));
  chk("a tab whose name is Tab keeps it, whatever its id",count(k,/<h[23] id="tab(?:-2)?">Tab </g)===2&&!/>tab-[34] </.test(k),k.match(/id="tab[\s\S]{0,300}/)?.[0]);}

/* ---- 13. the records region ---- */
{const r=make(ACT+'Words.\n\n%%\n> [!records]\n\nSTRAYWORDS\n\n'+F+'booklet answers\n{"a":"ANSWERWORDS"}\n'+F+"\n%%\n\nAfter it.\n"),t=all(r)+C.reportText({results:[r]});
  chk("text in the records section, and after it, is reported by its line and never quoted (SPEC.md section 8)",/Line \d+: this stands in the records section and is no record/.test(r.rep.problems.join("\n"))&&/there is text after the records section/.test(r.rep.problems.join("\n"))&&!/STRAYWORDS|ANSWERWORDS/.test(t)&&/After it\./.test(t));}

console.log(fails?"\n"+fails+" FAILURES":"\ncompile shapes passed");process.exit(fails?1:0);
