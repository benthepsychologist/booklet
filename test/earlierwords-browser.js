// Browser check of "Words the reader wrote before" for the two places that offered none before (SPEC.md section 5): a `lines` question's
// earlier lines (only when its line sets `earlier:<n>`), and a body widget's (`svg-regions`) earlier words at a place.
//  - Lines: a group named "Earlier words" under the lines, one unpressed button per earlier line, newest first, each once (compared as
//    an own option is: lower case, white space at the ends off), none that holds only white space, at most n; a line with no `earlier:` and
//    one with `earlier:0` offer none; a tap fills the empty line at the end (the words typed before stay), and the button goes; words
//    typed that equal an earlier line take its button away.
//  - Body widget: the words written for any place, offered at every place after the widget's own words, newest first (the answer being
//    written, then the kept entries), within one answer in the widget's order of places (a place it no longer lists after the rest);
//    never a word the widget lists, one with a comma, one already at the place, or a repeat; at most n; a tap adds the word to the place's row.
// Invented content. Usage: PLAYWRIGHT=/path/to/node_modules/playwright-core node test/earlierwords-browser.js <booklet.html> <outdir>
const { chromium } = require(process.env.PLAYWRIGHT||'playwright');
const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]),OUT=process.argv[3]||'.';
const CSP=require('./csp.js');
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
const FIG='<svg viewBox="0 0 100 100"><circle class="rg" data-r="head" cx="50" cy="20" r="14"/><rect class="rg" data-r="chest" x="30" y="40" width="40" height="30"/></svg>';
const WIDGET=JSON.stringify({engine:'svg-regions',figures:[{id:'front',label:'Front',svg:FIG,regions:['head','chest']}],
  regions:[{id:'head',label:'Head'},{id:'chest',label:'Chest'}],
  senses:[{id:'feel',label:'Feels',words:[{id:'warm',label:'Warm'},{id:'tight',label:'Tight'}]}],chips:['head','chest'],copy:{h:'',p:'',none:'Pick a place.',pick:'Pick words.',clear:'Clear'}});
const FILE=`---
booklet: "0.21"
title: Earlier words
lang: en
---

> [!activity|log repeat] Log

> [!lines|ideas earlier:3] Ideas

> [!lines|plain] Plain lines

> [!lines|zero earlier:0] No earlier lines

> [!multi|tools] Tools
- [ ] Hammer
- [ ] Saw

> [!lines|use each:tools earlier:2] Uses

> [!widget|body earlier:3] Body
> ![[#^body-data]]

\`\`\`booklet widget
${WIDGET}
\`\`\`
^body-data

%%
> [!records] App record

\`\`\`booklet entries log
{"items": [
{"ts":"2026-03-01T10:00:00Z","ideas":["Write","Cook"],"plain":["Alpha"],"body":[{"id":"gone","s":["old word"]}]},
{"ts":"2026-03-03T10:00:00Z","ideas":["Walk","   ","Read"],"plain":["Zeta"],"body":[{"id":"chest","s":["tight","heavy"]},{"id":"head","s":["warm","itchy","hot, dry"]}],"tools":[1],"use":[{"pick":1,"a":["nail","  ","hang","screw"]},{"pick":2,"a":["cut"]}]},
{"ts":"2026-03-02T10:00:00Z","ideas":["walk ","Swim"],"body":[{"id":"chest","s":["ITCHY","fluttery"]}]}
]}
\`\`\`
%%
`;
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const file=path.join(OUT,'earlier.booklet.md');fs.writeFileSync(file,FILE);
  const b=await chromium.launch();
  const p=await (await b.newContext({viewport:{width:1100,height:1000}})).newPage();
  p.__bad=[];p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))p.__bad.push(m.text());});p.on('pageerror',e=>p.__bad.push(e.message));
  await p.route('https://bookletmd.test/**',r=>r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':CSP}}));
  await p.goto('https://bookletmd.test/app/');await p.waitForTimeout(400);
  await p.getByRole('button',{name:'Add a booklet from a file'}).click();await p.waitForTimeout(300);
  await p.locator('#fileIn').setInputFiles(file);await p.waitForTimeout(500);
  await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p.waitForTimeout(900);
  await p.evaluate(()=>{screen="log";render();});await p.waitForTimeout(400);
  const shown=()=>p.evaluate(()=>[...document.querySelectorAll('#main .q-earlier:not([hidden])')].map(g=>({label:g.getAttribute('aria-label'),pressed:[...g.querySelectorAll('button')].map(x=>x.getAttribute('aria-pressed')).join(),words:[...g.querySelectorAll('button')].map(x=>x.textContent)})));
  const groups=()=>p.evaluate(()=>document.querySelectorAll('#main .q-earlier').length);

  /* ---- lines ---- */
  let g=await shown();
  ok(g.length===1&&g[0].label==='Earlier words','lines: one group named "Earlier words" is drawn, for the one lines question that sets earlier:3 ('+JSON.stringify(g)+')');
  ok(await groups()===1,'lines: a lines question with no earlier: and one with earlier:0 draw no group');
  ok(g.length&&g[0].words.join('|')==='Walk|Read|Swim','lines: the earlier lines, newest entry first, each once (Walk twice, a blank, and Write and Cook past the three) ('+(g[0]&&g[0].words.join('|'))+')');
  ok(g.length&&/^(false,?)+$/.test(g[0].pressed),'lines: every button is unpressed');
  const first=p.locator('#main .oneline input').first();
  await first.fill('My own line');await p.waitForTimeout(100);
  g=await shown();
  ok(g[0].words.join('|')==='Walk|Read|Swim','lines: what the reader typed does not change the offer ('+g[0].words.join('|')+')');
  await p.locator('#main .q-earlier button',{hasText:'Read'}).click();await p.waitForTimeout(150);
  let vals=await p.locator('#main .oneline input').evaluateAll(l=>l.slice(0,3).map(x=>x.value));
  ok(vals.join('|')==='My own line|Read|','lines: a tap fills the empty line at the end and leaves one to type in; the typed line stays ('+vals.join('|')+')');
  g=await shown();
  ok(g[0].words.join('|')==='Walk|Swim|Write','lines: the taken line leaves the offer, and the next one takes its place ('+g[0].words.join('|')+')');
  await p.locator('#main .oneline input').nth(2).fill('  SWIM');await p.waitForTimeout(100);
  g=await shown();
  ok(g[0].words.join('|')==='Walk|Write|Cook','lines: words typed that equal an earlier line (case and spaces aside) take its button away ('+g[0].words.join('|')+')');
  await p.locator('#main .q-earlier button',{hasText:'Walk'}).click();await p.waitForTimeout(150);
  vals=await p.locator('#main .oneline input').evaluateAll(l=>l.slice(0,5).map(x=>x.value));
  ok(vals.slice(0,3).join('|')==='My own line|Read|  SWIM'&&vals[3]==='Walk','lines: a tap when the last line has words adds a line ('+vals.join('|')+')');

  /* ---- a lines question asked for each pick: the lines of that pick's pairs in the kept entries ---- */
  await p.locator('#main button.pill-btn',{hasText:'Hammer'}).click();await p.waitForTimeout(200);
  const each=await p.evaluate(()=>[...document.querySelectorAll('#main .q-each .q-earlier:not([hidden])')].map(g=>[...g.querySelectorAll('button')].map(x=>x.textContent).join('|')));
  ok(each.join()==='nail|hang','lines for each pick: under the pick, the earlier lines of that pick\'s pairs (not another pick\'s), at most 2 ('+each.join()+')');

  /* ---- the body widget ---- */
  await p.locator('#main .bodychips button',{hasText:'Head'}).click();await p.waitForTimeout(200);
  g=await shown();
  const body=g.find(x=>x.words.includes('itchy'));
  ok(!!body&&body.words.join('|')==='itchy|heavy|fluttery','widget: at a place, the words written for any place, in the widget\'s order of places, newest first, at most 3, none the widget lists, with a comma or repeated ('+(body&&body.words.join('|'))+')');
  await p.locator('#main .q-earlier button',{hasText:'itchy'}).click();await p.waitForTimeout(200);
  const row=await p.evaluate(()=>{const a=answersFor("log").body;return JSON.stringify(a);});
  ok(row==='[{"id":"head","s":["itchy"]}]','widget: a tap adds the word to the place\'s row as typed words are ('+row+')');
  g=await shown();
  const body2=g.find(x=>x.words.includes('heavy'));
  ok(!!body2&&body2.words.join('|')==='heavy|fluttery|old word','widget: the word taken is gone from this place\'s offer, and the next takes its place ('+(body2&&body2.words.join('|'))+')');
  await p.locator('#main .bodychips button',{hasText:'Chest'}).click();await p.waitForTimeout(200);
  g=await shown();
  const body3=g.find(x=>x.words.includes('heavy'));
  ok(!!body3&&body3.words.join('|')==='itchy|heavy|fluttery','widget: at another place the answer being written comes first, and the word taken at the first place is offered here ('+(body3&&body3.words.join('|'))+')');
  ok(p.__bad.length===0,'no policy violation or page error '+p.__bad.join(' | '));
  await b.close();
  console.log(fails.length?fails.length+' FAILED':'ALL PASSED');process.exit(fails.length?1:0);
})().catch(e=>{console.log('FAIL the check stopped: '+String((e&&e.stack)||e).split('\n').slice(0,4).join(' | '));process.exit(1);});
