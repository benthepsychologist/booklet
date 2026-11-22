// Browser check of a heading link written in the booklet's opening (SPEC.md section 3, "Links between activities"): the opening
// belongs to no module, so a `[[#Heading]]` or `[Heading](#heading)` link there goes to the FIRST place in the whole booklet, in file
// order, whose heading or title reads those words, in whichever module it is, and opens it as the same link written inside that
// module would. Inside a module a link is still looked for in its own module only.
//  - the opening's links are drawn as links (they were plain words), for a heading in a module, for the first of two modules that
//    both have it, for a heading among the activities outside every module, for a module's tab name, and for a link written as
//    `[words](#slug)`;
//  - a link to words nowhere in the booklet stays plain words;
//  - pressed, a link opens the activity (on the page and tab holding it) or the module's screen on that tab;
//  - a link inside a module to words only another module has is still plain words, and one to words both have is its own module's.
// Invented content. Usage: PLAYWRIGHT=/path/to/node_modules/playwright-core node test/openinglinks-browser.js <booklet.html> <outdir>
const { chromium } = require(process.env.PLAYWRIGHT||'playwright');
const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]),OUT=process.argv[3]||'.';
const CSP=require('./csp.js');
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
const FILE=`---
booklet: "0.20"
title: Links from the opening
lang: en
---

Go to [[#Deep heading]], to [[#Both modules]], to [[#Bare heading]], to [[#Second tab]], to [a slug link](#deep-heading) or to [[#Nowhere at all]].

> [!module|ma] Module A

> [!activity|a1] Alpha

## Both modules

Alpha words. A link to [[#Deep heading]] here stays plain words, and so does this one to [[#Bare heading]].

> [!module|ma end] End

> [!module|mb] Module B

> [!tab|t1] First tab

> [!tab|t2] Second tab

> [!activity|b1 tab:t1] Bravo

## Both modules

## Deep heading

Bravo words. This link to [[#Both modules]] is Bravo's own.

> [!activity|b2 tab:t2] Charlie

Charlie words.

> [!module|mb end] End

> [!activity|c1] Cee

## Bare heading

Cee words.
`;
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const file=path.join(OUT,'openinglinks.booklet.md');fs.writeFileSync(file,FILE);
  const b=await chromium.launch();
  const p=await (await b.newContext({viewport:{width:1100,height:900}})).newPage();
  p.__bad=[];p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))p.__bad.push(m.text());});p.on('pageerror',e=>p.__bad.push(e.message));
  await p.route('https://bookletmd.test/**',r=>r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':CSP}}));
  await p.goto('https://bookletmd.test/app/');await p.waitForTimeout(400);
  await p.getByRole('button',{name:'Add a booklet from a file'}).click();await p.waitForTimeout(300);
  await p.locator('#fileIn').setInputFiles(file);await p.waitForTimeout(500);
  await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p.waitForTimeout(900);
  const home=async()=>{await p.evaluate(()=>{screen=HOME_SCREEN;render();});await p.waitForTimeout(250);};
  const linksIn=sel=>p.evaluate(s=>[...document.querySelectorAll(s+' a.alink')].map(a=>a.textContent),sel);
  const where=()=>p.evaluate(()=>({screen,h:(document.querySelector('#main h2')||{}).textContent||'',tab:(document.querySelector('#main [role=tab][aria-selected=true]')||{}).textContent||''}));

  /* ---- the opening's links ---- */
  const ls=await linksIn('#main .hero');
  ok(ls.join('|')==='Deep heading|Both modules|Bare heading|Second tab|a slug link','opening: every link whose words are somewhere in the booklet is a link, the one to words nowhere is not ('+ls.join('|')+')');
  ok(await p.evaluate(()=>/to Nowhere at all\./.test(document.querySelector('#main .hero').textContent)),'opening: a link to words that are nowhere is plain words');

  const press=async name=>{await home();try{await p.locator('#main .hero a.alink',{hasText:name}).first().click({timeout:2000});}catch(e){return {screen:'(no link to press)',h:'',tab:''};}await p.waitForTimeout(350);return where();};
  let w=await press('Deep heading');
  ok(/b1$/.test(w.screen)&&/Bravo/.test(w.h),'a heading in a module: opens that module\'s activity, Bravo ('+JSON.stringify(w)+')');
  w=await press('Both modules');
  ok(/^ma\/a1$/.test(w.screen),'words two modules have: the first in file order, Module A\'s Alpha, not Module B\'s Bravo ('+JSON.stringify(w)+')');
  w=await press('Bare heading');
  ok(/c1$/.test(w.screen)&&/Cee/.test(w.h),'a heading among the activities outside every module: opens it ('+JSON.stringify(w)+')');
  w=await press('Second tab');
  ok(w.screen==='module:mb'&&w.tab==='Second tab','a module\'s tab name: opens the module\'s screen on that tab ('+JSON.stringify(w)+')');
  w=await press('a slug link');
  ok(/b1$/.test(w.screen),'a link written [words](#slug): goes the same way ('+JSON.stringify(w)+')');

  /* ---- inside a module nothing changes ---- */
  await p.evaluate(()=>{const m=allModules().find(x=>x.id==='ma');screen=m.activities[0].id;render();});await p.waitForTimeout(300);
  const inA=await p.evaluate(()=>{const t=document.querySelector('#main').textContent;return {links:[...document.querySelectorAll('#main a.alink')].map(a=>a.textContent),plain:/A link to Deep heading here stays plain words, and so does this one to Bare heading\./.test(t)};});
  ok(inA.plain&&inA.links.join('|')==='','inside Module A: links to words only another module (or the bare activities) has stay plain words ('+JSON.stringify(inA)+')');
  await p.evaluate(()=>{const m=allModules().find(x=>x.id==='mb');screen=m.activities[0].id;render();});await p.waitForTimeout(300);
  const inB=await p.evaluate(()=>[...document.querySelectorAll('#main a.alink')].map(a=>a.textContent));
  ok(inB.join('|')==='Both modules','inside Module B: a link to words both modules have is its own ('+inB.join('|')+')');
  await p.locator('#main a.alink',{hasText:'Both modules'}).first().click();await p.waitForTimeout(300);
  w=await where();
  ok(/b1$/.test(w.screen),'inside Module B: pressed, it stays in Module B ('+JSON.stringify(w)+')');
  ok(p.__bad.length===0,'no policy violation or page error '+p.__bad.join(' | '));
  await b.close();
  console.log(fails.length?fails.length+' FAILED':'ALL PASSED');process.exit(fails.length?1:0);
})().catch(e=>{console.log('FAIL the check stopped: '+String((e&&e.stack)||e).split('\n').slice(0,4).join(' | '));process.exit(1);});
