// Browser check of printing a module's own screen whole (SPEC.md section 7, "Printing": "An activity prints whole", for a module's
// tabs of section 3): a module with two or more tabs prints every tab, each under its name, with the tab's prose and its activities,
// the module's heading and opening once, and the notes of all of it at the foot, numbered as the marks are; the tab on show is
// printed once; and after the print the screen is as it was (same tab, same markup, nothing left behind).
//  - The print is read from the page under print media after `beforeprint`, as test/print-browser.js reads an activity's.
//  - A module with one tab and no tab line prints as the screen shows it: nothing is added.
// Invented content. Usage: PLAYWRIGHT=/path/to/node_modules/playwright-core node test/printmodule-browser.js <booklet.html> <outdir>
const { chromium } = require(process.env.PLAYWRIGHT||'playwright');
const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]),OUT=process.argv[3]||'.';
const CSP=require('./csp.js');
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
const FILE=`---
booklet: "0.21"
title: Print a module
lang: en
---

> [!module|pm] Printing a module

The module's opening words.[^a]

> [!tab|now] This month

Prose of the first tab.[^b]

> [!tab|learn] Learn more

Prose of the second tab.[^c]

> [!activity|plan tab:now] Plan the month

Plan words.

> [!activity|budget tab:now] Budget

Budget words.

> [!activity|read tab:learn] Read about money

Reading words.

[^a]: Source A, p. 1

[^b]: Source B, p. 2

[^c]: Source C, p. 3

> [!module|pm end] End

> [!module|one] One tab only

The opening of the single-tab module.

> [!activity|x1] First

First words.

> [!activity|x2] Second

Second words.

> [!module|one end] End
`;
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const file=path.join(OUT,'printmodule.booklet.md');fs.writeFileSync(file,FILE);
  const b=await chromium.launch();
  const p=await (await b.newContext({viewport:{width:1100,height:900}})).newPage();
  p.__bad=[];p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))p.__bad.push(m.text());});p.on('pageerror',e=>p.__bad.push(e.message));
  await p.route('https://bookletmd.test/**',r=>r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':CSP}}));
  await p.goto('https://bookletmd.test/app/');await p.waitForTimeout(400);
  await p.getByRole('button',{name:'Add a booklet from a file'}).click();await p.waitForTimeout(300);
  await p.locator('#fileIn').setInputFiles(file);await p.waitForTimeout(500);
  await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p.waitForTimeout(900);
  const go=async id=>{await p.evaluate(i=>{screen=i;render();},id);await p.waitForTimeout(300);};
  const printed=async()=>{await p.emulateMedia({media:'print'});
    const r=await p.evaluate(()=>{window.dispatchEvent(new Event('beforeprint'));
      const text=document.querySelector('#main').innerText;
      const ids=[...document.querySelectorAll('[id]')].map(n=>n.id),dup=ids.filter((x,i)=>ids.indexOf(x)!==i);
      const marks=[...document.querySelectorAll('#main .rd-mark')].filter(m=>m.offsetParent!==null).map(x=>x.textContent);
      const copies=document.querySelectorAll('#main .print-whole').length;
      const notes=[...document.querySelectorAll('#main .rd-nlist')].filter(n=>n.offsetParent!==null).flatMap(n=>[...n.querySelectorAll('li')].map(x=>x.value+':'+x.textContent));
      window.dispatchEvent(new Event('afterprint'));return {text,dup,marks,copies,notes,left:document.querySelectorAll('.print-whole,.pr-skip').length};});
    await p.emulateMedia({media:null});return r;};
  const inOrder=(t,list)=>{let at=-1;return list.every(x=>{const i=t.indexOf(x,at+1);if(i<0) return false;at=i;return true;});};
  const once=(t,s)=>t.split(s).length===2;

  /* ---- a module with two tabs, on its second tab ---- */
  await go('module:pm');
  await p.locator('#main .tabbar button').nth(1).click();await p.waitForTimeout(200);
  const onShow=await p.evaluate(()=>({tab:document.querySelector('#main .tabbar [aria-selected=true]').textContent,text:document.querySelector('#main').innerText}));
  ok(onShow.tab==='Learn more'&&/Prose of the second tab/.test(onShow.text)&&!/Prose of the first tab/.test(onShow.text),'set up: the module\'s screen shows its second tab only ('+onShow.tab+')');
  const before=await p.evaluate(()=>document.querySelector('#main').outerHTML);
  const pr=await printed();
  ok(inOrder(pr.text,["The module's opening words.",'This month','Prose of the first tab.','Plan the month','Budget','Learn more','Prose of the second tab.','Read about money']),
    'module print: the opening, then each tab under its name with its prose and its activities, in order');
  ok(once(pr.text,"The module's opening words."),'module print: the opening is printed once');
  ok(once(pr.text,'Prose of the second tab.')&&once(pr.text,'Read about money'),'module print: the tab on show is printed once, not again beside the copy');
  ok(once(pr.text,'This month')&&once(pr.text,'Learn more'),'module print: each tab name stands once (the bar itself is not printed)');
  ok(pr.copies===1,'module print: one copy is drawn for the print ('+pr.copies+')');
  ok(pr.notes.join('|')==='1:Source A, p. 1|2:Source B, p. 2|3:Source C, p. 3','module print: the notes of the opening and of both tabs, numbered as the marks are, once ('+pr.notes.join('|')+')');
  ok(pr.dup.length===0,'module print: no id is used twice while the copy is in the page ('+pr.dup.join()+')');
  ok(pr.left===0,'module print: after the print neither the copy nor the print-only class is left');
  ok(await p.evaluate(()=>document.querySelector('#main').outerHTML)===before,'module print: after the print the screen\'s markup is exactly as it was');
  ok(await p.evaluate(()=>document.querySelector('#main .tabbar [aria-selected=true]').textContent)==='Learn more','module print: and the tab on show is still the second one');

  /* ---- a module of one tab is printed as the screen shows it ---- */
  await go('module:one');
  const oneBefore=await p.evaluate(()=>document.querySelector('#main').outerHTML);
  const one=await printed();
  ok(one.copies===0&&one.left===0,'one tab: nothing is added to a module with no tab line');
  ok(await p.evaluate(()=>document.querySelector('#main').outerHTML)===oneBefore,'one tab: and the screen is as it was');
  ok(p.__bad.length===0,'no policy violation or page error '+p.__bad.join(' | '));
  await b.close();
  console.log(fails.length?fails.length+' FAILED':'ALL PASSED');process.exit(fails.length?1:0);
})().catch(e=>{console.log('FAIL the check stopped: '+String((e&&e.stack)||e).split('\n').slice(0,4).join(' | '));process.exit(1);});
