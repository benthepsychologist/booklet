// Browser check of footnotes in the booklet's opening (SPEC.md section 3, "The booklet's opening"; section 6, "Citations"): a footnote
// mark written in the opening is drawn as a numbered mark, numbered from 1 in the opening's own list, which is drawn at the foot
// of the opening's screen (the home screen), where it prints and is not shown on screen, as a module's notes are. And in a title a mark is left out (section 4).
//  - the marks are numbered 1, 2 in the order they stand in, a repeated mark has its number again, and a mark whose definition is
//    nowhere shows as a broken mark, as in a module;
//  - the notes list holds each cited note once, numbered as its marks are, and is a list of its own (a module's notes are numbered from
//    1 on the module's screen, whatever the opening cites);
//  - a mark pressed opens the citation panel with the note's words;
//  - a definition in the opening is stripped from the prose and drawn nowhere else;
//  - a mark in a title (a callout's title in the opening, an activity's title) is left out, and draws no note;
//  - a booklet whose opening has no mark draws no notes list.
// Invented content. Usage: PLAYWRIGHT=/path/to/node_modules/playwright-core node test/openingnotes-browser.js <booklet.html> <outdir>
const { chromium } = require(process.env.PLAYWRIGHT||'playwright');
const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]),OUT=process.argv[3]||'.';
const CSP=require('./csp.js');
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
const FILE=`---
booklet: "0.21"
title: Notes in the opening
lang: en
---

The opening's first words.[^one] Then more.[^two] Again the first source.[^one] A source nobody wrote.[^lost]

[^two]: *The Harbour Tide Atlas*, 2nd edition (2019), p. 12: "The tide rises and falls twice in each lunar day." Verified 2026-09-20.

[^one]: A plain reference, as written.

> [!note] A note with a title mark[^one]

The note's own words.

[^other]: Never cited anywhere.

> [!module|ma] Module A

Module A's opening cites one source.[^m]

> [!activity|a1] Alpha

Alpha words.

[^m]: Module A's own note.

> [!module|ma end] End

> [!activity|c1] Cee[^one]

Cee words.
`;
const PLAIN=`---
booklet: "0.21"
title: No marks in the opening
lang: en
---

Opening words with no mark at all.

> [!activity|c1] Cee

Cee words.
`;
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const file=path.join(OUT,'openingnotes.booklet.md');fs.writeFileSync(file,FILE);
  const plain=path.join(OUT,'openingnotes-plain.booklet.md');fs.writeFileSync(plain,PLAIN);
  const b=await chromium.launch();
  const open=async f=>{const p=await (await b.newContext({viewport:{width:1100,height:900}})).newPage();
    p.__bad=[];p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))p.__bad.push(m.text());});p.on('pageerror',e=>p.__bad.push(e.message));
    await p.route('https://bookletmd.test/**',r=>r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':CSP}}));
    await p.goto('https://bookletmd.test/app/');await p.waitForTimeout(400);
    await p.getByRole('button',{name:'Add a booklet from a file'}).click();await p.waitForTimeout(300);
    await p.locator('#fileIn').setInputFiles(f);await p.waitForTimeout(500);
    await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p.waitForTimeout(900);return p;};
  let p=await open(file);
  const seen=()=>p.evaluate(()=>({
    marks:[...document.querySelectorAll('#main .rd-mark')].map(x=>x.textContent),
    broken:[...document.querySelectorAll('#main .rd-broken')].map(x=>x.getAttribute('data-broken')),
    notes:[...document.querySelectorAll('#main .rd-nlist')].flatMap(n=>[...n.querySelectorAll('li')].map(x=>x.value+':'+x.textContent)),
    nlists:document.querySelectorAll('#main .rd-notes').length,
    text:document.querySelector('#main').innerText}));

  /* ---- the home screen: the opening and its notes ---- */
  let s=await seen();
  ok(s.marks.join(',')==='1,2,1','opening: the marks are numbered 1, 2 in the order they stand in, and a repeated mark has its number again ('+s.marks.join(',')+')');
  ok(s.broken.join(',')==='lost','opening: a mark whose definition is nowhere is a broken mark, as in a module ('+s.broken.join(',')+')');
  ok(s.nlists===1&&s.notes.join('|')==='1:A plain reference, as written.|2:The Harbour Tide Atlas, 2nd edition (2019). Page 12. \u201cThe tide rises and falls twice in each lunar day.\u201d','opening: one notes list, each cited note once, numbered as its marks are ('+s.notes.join('|')+')');
  const rest=await p.evaluate(()=>{const c=document.querySelector('#main').cloneNode(true);c.querySelectorAll('.rd-notes').forEach(n=>n.remove());return c.textContent;});
  ok(!/\[\^|A plain reference|Harbour Tide Atlas|Never cited anywhere|Module A's own note/.test(rest),'opening: a definition is never drawn as prose: its words are in the notes list only');
  await p.emulateMedia({media:'print'});
  const printed=await p.evaluate(()=>{const n=document.querySelector('#main .rd-notes');return {shown:!!n&&n.offsetParent!==null,items:n?[...n.querySelectorAll('li')].map(x=>x.value).join(','):''};});
  await p.emulateMedia({media:null});
  ok(printed.shown&&printed.items==='1,2','opening: printed, the notes list is drawn at the foot of the home screen, numbered 1, 2 ('+JSON.stringify(printed)+')');
  ok(await p.evaluate(()=>{const n=document.querySelector('#main .rd-notes'),c=document.querySelector('#main .modes');return !!n&&!!c&&!!(c.compareDocumentPosition(n)&Node.DOCUMENT_POSITION_FOLLOWING);}),'opening: the notes list is under the opening\'s screen (after the cards), as a module\'s notes are');
  ok(!(await p.evaluate(()=>document.querySelector('#main .hero').textContent)).includes('[^'),'opening: no raw mark is left in the opening');

  /* ---- a title: the mark is left out ---- */
  const titleMark=await p.evaluate(()=>[...document.querySelectorAll('#main .rd-ctitle')].map(t=>({text:t.textContent,marks:t.querySelectorAll('.rd-mark,.rd-broken').length})));
  ok(titleMark.length===1&&titleMark[0].text==='A note with a title mark'&&titleMark[0].marks===0,'title: a mark in a callout\'s title is left out ('+JSON.stringify(titleMark)+')');

  /* ---- a mark pressed opens the panel ---- */
  await p.locator('#main .rd-mark').nth(1).click({timeout:2000}).catch(()=>{});await p.waitForTimeout(200);
  const panel=await p.evaluate(()=>{const x=document.getElementById('rd-panel');return x&&!x.hasAttribute('hidden')?x.innerText:'';});
  ok(/Harbour Tide Atlas/.test(panel)&&/twice in each lunar day/.test(panel),'opening: pressing a mark opens its citation panel with the note\'s words ('+panel.replace(/\s+/g,' ').slice(0,80)+')');
  await p.keyboard.press('Escape');await p.waitForTimeout(100);

  /* ---- a module's notes are its own, from 1 ---- */
  await p.evaluate(()=>{screen='module:ma';render();});await p.waitForTimeout(300);
  s=await seen();
  ok(s.notes.join('|')==="1:Module A's own note."&&s.marks.join(',')==='1','module: the module\'s screen numbers its own notes from 1, not after the opening\'s ('+s.notes.join('|')+' / '+s.marks.join(',')+')');
  await p.evaluate(()=>{screen='c1';render();});await p.waitForTimeout(300);
  const at=await p.evaluate(()=>({h:document.querySelector('#main h2')?document.querySelector('#main h2').textContent:'',marks:document.querySelectorAll('#main h2 .rd-mark,#main h2 .rd-broken').length}));
  ok(at.h==='Cee'&&at.marks===0,'title: a mark in an activity\'s title is left out ('+JSON.stringify(at)+')');
  await p.evaluate(()=>{screen=HOME_SCREEN;render();});await p.waitForTimeout(300);
  ok((await seen()).marks.join(',')==='1,2,1','title: the card of that activity on the home screen draws no mark either');

  /* ---- an opening with no mark draws no notes ---- */
  const bad=p.__bad.slice();p=await open(plain);
  s=await seen();
  ok(s.nlists===0&&s.marks.length===0,'no mark in the opening: no notes list and no mark ('+s.nlists+' / '+s.marks.length+')');
  ok(bad.length===0&&p.__bad.length===0,'no policy violation or page error '+bad.concat(p.__bad).join(' | '));
  await b.close();
  console.log(fails.length?fails.length+' FAILED':'ALL PASSED');process.exit(fails.length?1:0);
})().catch(e=>{console.log('FAIL the check stopped: '+String((e&&e.stack)||e).split('\n').slice(0,4).join(' | '));process.exit(1);});
