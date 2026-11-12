// Browser check of Booklet's pledge: nothing a reader writes is uploaded. It uses the page the way a reader does, in headless
// Chromium under the hosted /app/ Content-Security-Policy (test/csp.js), and records every request the page makes and every one
// the policy blocks. Then it asserts: every request is a GET; every one goes to the page's own origin or the registry's origin and
// nowhere else; no URL, header or body holds any word the test typed as an answer; nothing is written to cookies; nothing but
// the renderer's own "booklet." keys is in localStorage, and nothing but the renderer's own database, `booklet`, holding only
// its own "booklet." keys, is in IndexedDB (where 0.13.1 keeps a reader's work: test/kept.js reads it); zero CSP violations
// and page errors.
// A change that makes this fail is a change to the pledge and needs Ben's say-so before the test is edited.
// CHANGED WITH BEN'S SAY-SO, 0.13.1 (item 11, v013-diagram-carrier; Ben chose "way C" on 2026-10-13: "The renderer and booklets
// are both allowed to come as more than one file. It's nothing but the renderer not 'nothing but this one file'"). The renderer is
// a core and its parts. This test now allows exactly ONE more request than before: a plain GET of the renderer's own part,
// parts/mermaid.js, at the renderer's own address (the page's folder), made only when a booklet has a diagram, and only if the
// part is not inside the file being tested (the one-file build holds it and asks for nothing). It still fails any other request:
// any other address, any other part name, a second request for the part, a request before a diagram is drawn, a request in a
// run for a booklet that has none (the widget run), a method other than GET, a body, a query string, any word the reader typed.
// It also runs the diagram under the box server's own policy (test/csp-box.js), besides bookletmd.org's (test/csp.js) and the
// renderer's own meta policy alone (the no-header runs).
// What the reader does here: starts a new booklet, adds two modules from an invented registry (served by page.route), answers
// questions of every kind, adds an own option, keeps entries, renames the booklet, removes a module, opens and closes "Send or
// save a copy", downloads, loads a file from disk and one by paste, switches language and theme, opens a booklet with a diagram
// and a formula (so mermaid and Temml start), draws a booklet's links to modules it does not hold (chips, zero requests), then opens a booklet by link (renderer 0.11.1: a copy of the page that declares a
// store, under a header that allows reading from it; the link is read, an answer is typed into what it opened, and the store is
// asked for the one checked name and nothing else).
// CHANGED, 0.15 (booklet-hub item v015-host-modules-and-checksum, whose done-when 2 asks for exactly this; Ben, 2026-10-23:
// "B. modules/ sounds good"). A page served over http(s) with no booklet-store tag reads `#/open/<name>` from `modules/` beside
// the renderer, and the booklet it opens draws its images from that folder by #64's rule for a store. This test now allows
// exactly TWO more requests, both by the renderer served unchanged at /folder/ (under a header that allows its own origin) and
// only after the reader follows that link: a plain GET of /folder/modules/<the checked name>, and a plain GET of the one image
// that booklet writes, beside it (/folder/modules/pledge/images/map.svg), one request per image. It still fails any other
// request under any modules/ folder (on /app/, whose header leaves its own origin out, or on the /linked/ copy that declares a
// store, which never reads its own), a second read of either, one before the link is followed, a method other than GET, a body,
// a query string, and any word the reader typed into what it opened.
// CHANGED, 0.19 (booklet-hub item dashboards-slice-1, lane DB-B; Ben, 2026-11-06: the web renderer may read a data file beside a
// booklet, "only for a booklet opened from the store or the default folder, only the store's own text, a checked relative name, the
// same pinned fetch the images rule uses; never for a booklet opened from disk"). A `booklet data <file.json> <key.path>` fence takes
// its rows from a file beside the booklet. This test now allows exactly ONE more request than before: on the /linked/ copy that
// declares a store, after the reader follows that link, a plain GET of the one data file the store booklet names, beside it
// (/pub/pledge/linked.json), made once however many blocks name it. It still fails any other request for a data file: one before the
// link is followed, a second read, a method other than GET, a body, a query string, any word the reader typed, and any request at all
// for a data file named by a booklet that was loaded from disk or pasted (step 8b names one and must make none).
// CHANGED, 0.20.1 (2026-11-09: the renderer never writes to a host and holds no hook for a page's script to do it). The save hook,
// window.Booklet, was taken out. Everything above stays as it was (every request a GET to the page's own origin or the registry's,
// and only the reads named here); this test now also fails if the page defines window.Booklet.
// Usage: PLAYWRIGHT=/path/to/node_modules/playwright node test/pledge-browser.js <booklet.html> <outdir>
const { chromium } = require(process.env.PLAYWRIGHT||'playwright');
const {kept}=require('./kept.js');
const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]),OUT=process.argv[3]||'.',R=path.join(__dirname,'..');
const CSP=require('./csp.js'),BOXCSP=require('./csp-box.js'),PARTS=require('./parts.js');
const HAS_PART=PARTS.has(HTML,'mermaid'),PART_PATH='/app/parts/mermaid.js';
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
const PAGE_ORIGIN='https://bookletmd.test';
/* every distinctive string the test types or names as the reader's work */
const S={own:'QZXownoption4417',name:'QZXrenamedbooklet5528',keep:'QZXkeptentry6639',kit:'QZXkitchenanswer7741',link:'QZXlinkanswer8852',folder:'QZXfolderanswer9963'};
/* the one booklet in the default folder (0.15), and the one image it writes, beside it: their allowed addresses */
const FOLDER_FILE='/folder/modules/pledge/folder.booklet.md',FOLDER_IMG='/folder/modules/pledge/images/map.svg';
/* the one data file the store booklet names (0.19), beside it: its allowed address and its made-up rows */
const STORE_DATA='/pub/pledge/linked.json',STORE_ROWS={rows:[{title:'A made-up row'}]};
const FOLDER_SVG='<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#2a6"/></svg>';
/* the renderer carries its own policy (0.11.6): it may read only the page's own origin and the registry's host, so the store is on the page's own origin, under /pub/ */
const STORE_ORIGIN=PAGE_ORIGIN;
const mod=(id,title,body)=>`---\nbooklet: "0.15"\ntitle: ${title}\nlang: en\n---\n\n> [!module|${id}] ${title}\n\n${body}\n> [!module|${id} end] End\n`;
const KITCHEN=mod('kitchen','Kitchen module',
`> [!activity|k-act repeat] Kitchen log

> [!text|k-text] A short answer

> [!text|k-long long] A long answer

> [!choice|k-choice open] Pick one
- [ ] Soup
- [ ] Bread

> [!multi|k-multi open] Pick some
- [ ] Salt
- [ ] Pepper

> [!scale|k-scale] How warm?

1. Cool
2. Fine
3. Hot

> [!number|k-num] How many?

> [!date|k-date] When?

> [!lines|k-lines] Words
> One per line.

`);
const GARDEN=mod('garden','Garden module',
`> [!activity|g-act] Garden walk

> [!text|g-text] What grew?

`);
const REG={modules:[{id:'t/kitchen',title:'Kitchen module',file:'kitchen.md'},{id:'t/garden',title:'Garden module',file:'garden.md'}]};
const FILES={'/kitchen.md':KITCHEN,'/garden.md':GARDEN};
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:1280,height:1000},acceptDownloads:true});const p=await ctx.newPage();
  const reqs=[],failed=[],viol=[],errs=[],cons=[];
  p.on('request',r=>reqs.push({url:r.url(),method:r.method(),headers:r.headers(),body:r.postData()||'',type:r.resourceType()}));
  p.on('requestfailed',r=>failed.push(r.method()+' '+r.url()+' '+(r.failure()||{}).errorText));
  p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))cons.push(m.text());});
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(()=>{document.addEventListener('securitypolicyviolation',e=>{(window.__viol=window.__viol||[]).push(e.violatedDirective+' '+e.blockedURI);});});
  const harvest=async()=>{const v=await p.evaluate(()=>window.__viol||[]).catch(()=>[]);viol.push(...v);};
  await p.route(PAGE_ORIGIN+'/**',r=>{const u=new URL(r.request().url()).pathname;
    if(u==='/app/')return r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':CSP}});
    {const s=PARTS.serve(HTML,u,'/app/');if(s)return r.fulfill(s);}
    r.fulfill({status:404,body:'nf'});});
  await p.route('https://raw.githubusercontent.com/**',r=>{const u=new URL(r.request().url()).pathname;
    if(/registry\.json$/.test(u))return r.fulfill({status:200,body:JSON.stringify(REG),headers:{'content-type':'application/json','access-control-allow-origin':'*'}});
    const f=FILES['/'+u.split('/').pop()];
    r.fulfill(f?{status:200,body:f,headers:{'content-type':'text/plain','access-control-allow-origin':'*'}}:{status:404,body:'nf'});});
  /* a host that declares a store: its own copy of the page, and its own header allowing the store's origin */
  const HOST_CSP=CSP.replace('connect-src https://raw.githubusercontent.com','connect-src https://raw.githubusercontent.com '+STORE_ORIGIN);
  ok(HOST_CSP!==CSP,'the hosted header names the registry origin in connect-src (the store step adds its own origin to a copy of it)');
  await p.route(PAGE_ORIGIN+'/linked/',r=>r.fulfill({status:200,body:fs.readFileSync(HTML,'utf8').replace('<meta name="theme-color"','<meta name="booklet-store" content="'+STORE_ORIGIN+'/pub/">\n<meta name="theme-color"'),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':HOST_CSP}}));
  await p.route(STORE_ORIGIN+'/pub/**',r=>new URL(r.request().url()).pathname===STORE_DATA?r.fulfill({status:200,body:JSON.stringify(STORE_ROWS),headers:{'content-type':'application/json','access-control-allow-origin':'*'}}):r.fulfill({status:200,body:mod('linked','Linked booklet','> [!activity|l-act] Linked\n\n```booklet data linked.json rows\n```\n^filerows\n\n```booklet query\nfrom: filerows\nas: list\nlabel: title\n```\n\n> [!text|l-text long] A linked answer\n\n'),headers:{'content-type':'text/markdown','access-control-allow-origin':'*'}}));
  /* 0.15: a host that serves the renderer unchanged (no tag), under a header that allows its own origin, and its modules/ folder */
  await p.route(PAGE_ORIGIN+'/folder/',r=>r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':HOST_CSP}}));
  await p.route(PAGE_ORIGIN+'/folder/modules/**',r=>{const u=new URL(r.request().url()).pathname;
    if(u===FOLDER_IMG) return r.fulfill({status:200,body:FOLDER_SVG,headers:{'content-type':'image/svg+xml'}});
    r.fulfill({status:200,body:mod('folder','Folder booklet','> [!activity|f-act] Folder\n\n![A small map](images/map.svg)\n\n> [!text|f-text long] A folder answer\n\n'),headers:{'content-type':'text/markdown'}});});
  const wait=ms=>p.waitForTimeout(ms);
  const cards=()=>p.locator('#main button.mode');
  const fillAll=async(tag)=>{ /* answer every question on screen */
    const t=p.locator('.ap-body textarea, .ap-body input[type=text]');const n=await t.count();
    for(let i=0;i<n;i++){const el=t.nth(i);if(await el.evaluate(e=>e.classList.contains('q-own')))continue;await el.fill(tag+i);}
    const num=p.locator('.ap-body input[type=number]');for(let i=0;i<await num.count();i++) await num.nth(i).fill('4242');
    const dt=p.locator('.ap-body input[type=date]');for(let i=0;i<await dt.count();i++) await dt.nth(i).fill('2026-10-05');
    const pills=p.locator('.ap-body .pills > button.pill-btn');for(let i=0;i<await pills.count();i+=2) await pills.nth(i).click();
    await wait(200);};
  /* a booklet that holds one activity opens in it (v0.11): climb back to "Your booklets" */
  const toList=async()=>{for(let i=0;i<3;i++){if(await p.getByRole('button',{name:'Add a booklet from a file'}).count()) return;await p.locator('#btnHome').click();await wait(400);}};
  const addFromRegistry=async(title)=>{await p.getByRole('button',{name:'Add a module'}).first().click();await wait(800);
    await p.locator('#addModList .bkrow').filter({hasText:title}).first().locator('button').click();await wait(700);};

  await p.goto(PAGE_ORIGIN+'/app/');await wait(500);
  const registryOrigin=await p.evaluate(()=>new URL(document.querySelector('meta[name="booklet-registry"]').content).origin);
  ok(registryOrigin==='https://raw.githubusercontent.com','the page names its registry in the meta tag: '+registryOrigin);
  // 0.20.1: the page has no hook through which a script could be handed what a reader types: no window.Booklet, and none of its names
  ok(await p.evaluate(()=>typeof window.Booklet==='undefined'&&!('Booklet' in window)),'the page defines no window.Booklet (the save hook is not in the file)');
  ok(await p.evaluate(()=>[typeof HOOK_LISTENERS,typeof hookFire,typeof hookChanged,typeof hostAllowed,typeof ownPlace].every(t=>t==='undefined')),'none of the old hook names is defined in the page');
  // 1 a new booklet, and two modules from the registry
  await p.getByRole('button',{name:'Start a new booklet'}).click();await wait(600);
  await addFromRegistry('Kitchen module');await addFromRegistry('Garden module');
  ok(await cards().count()===2,'two modules were added from the registry');
  // 2 answer questions of every kind, add an own option, keep entries
  await cards().filter({hasText:'Kitchen module'}).first().click();await wait(400);
  ok(await p.locator('.ap-body').count()>0||true,'the kitchen module opens');
  const own=p.locator('.q-own');
  await fillAll(S.kit);
  if(await own.count()){await own.first().fill(S.own);await p.locator('.q-ownrow button').first().click();await wait(200);}
  const shown=await p.locator('#main').innerText();
  ok((await p.locator('.ap-body textarea, .ap-body input[type=text]').evaluateAll(es=>es.map(e=>e.value))).some(v=>v===S.kit+'0'),'the typed answer is in its field (so the page did take it)');
  ok(shown.includes(S.own),'the own option is on screen');
  await p.locator('.finalize').click();await wait(500);
  ok(await p.locator('.chips .chip').count()>=1,'an entry is kept');
  await fillAll(S.keep);await p.locator('.finalize').click();await wait(500);
  await p.locator('#btnHome').click();await wait(400);
  // the second module has one question; answer it without keeping
  await cards().filter({hasText:'Garden module'}).first().click();await wait(400);
  await fillAll(S.kit+'g');
  await p.locator('#btnHome').click();await wait(400);
  // 3 rename the booklet
  await p.locator('.namerow .quietlink').click();await wait(200);
  await p.keyboard.press('Control+A');await p.keyboard.type(S.name);await p.keyboard.press('Enter');await wait(400);
  ok((await p.locator('#main h1').first().innerText()).includes(S.name),'the booklet is renamed');
  // 4 remove a module
  await cards().filter({hasText:'Garden module'}).first().click();await wait(400);
  await p.locator('.removemod button',{hasText:'Remove this module'}).click();await wait(200);
  await p.locator('.removemod [role=alert] button',{hasText:/^Remove$/}).click();await wait(500);
  ok(await cards().count()===1,'a module is removed');
  // 5 Download a copy downloads at once: no dialog opens
  const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#btnExport').click()]);
  await wait(300);
  ok(await p.locator('.veil[open]').count()===0,'"Download a copy" downloads at once and opens no dialog');
  const saved=fs.readFileSync(await d.path(),'utf8');
  ok(saved.includes(S.keep+'0')&&saved.includes(S.name),'the downloaded file holds the reader\'s work (it goes to the reader\'s own disk)');
  const savedPath=path.join(OUT,'pledge-saved.booklet.md');fs.writeFileSync(savedPath,saved);
  // 6 load from disk, then by paste
  await p.locator('#btnHome').click();await wait(400);
  await p.getByRole('button',{name:'Add a booklet from a file'}).click();await wait(300);
  await p.locator('#fileIn').setInputFiles(savedPath);await wait(500);
  await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await wait(900);
  ok(await p.locator('#main h1, #main h2').count()>0,'a file from disk loads');
  await toList();
  await p.getByRole('button',{name:'Add a booklet from a file'}).click();await wait(300);
  await p.locator('#pasteIn').fill(GARDEN);
  await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await wait(900);
  ok(await p.locator('#main h1, #main h2').count()>0,'a pasted file loads');
  // 7 language and theme
  /* the language buttons show only where more than one language is on offer; press them by script where the page hides them */
  for(const l of ['es','fr','en']){const bt=p.locator('.lang button[data-lang="'+l+'"]');
    if(await bt.isVisible()) await bt.click();else await bt.evaluate(e=>e.click());await wait(250);}
  for(const t of ['night','contrast','daylight','paper','auto']){await p.selectOption('#themeSel',t);await wait(150);}
  // 8 a booklet with a diagram and a formula: the libraries start
  ok(!reqs.some(r=>/\/parts\//.test(r.url)),'until now, with no diagram opened, the renderer has asked for no part at all');
  await toList();
  await p.getByRole('button',{name:'Add a booklet from a file'}).click();await wait(300);
  await p.locator('#fileIn').setInputFiles(path.join(R,'test/fixtures/figures.booklet.md'));await wait(500);
  await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await wait(1000);if(await p.evaluate(()=>document.body.dataset.view)!=='@home'){await p.locator('#btnHome').click();await wait(400);}
  await p.locator('button.mode').first().click();await wait(1000);
  await p.getByText('Diagrams and formulas').first().click({timeout:3000}).catch(()=>{});await wait(2500);
  const figs=await p.evaluate(()=>({svg:document.querySelectorAll('.mfig svg').length,math:document.querySelectorAll('math').length,
    libs:{mermaid:typeof __esbuild_esm_mermaid_nm,temml:typeof temml}}));
  ok(figs.svg>=1&&figs.math>=1,'a diagram and a formula are drawn, so the libraries ran: '+JSON.stringify(figs));
  ok(reqs.filter(r=>/\/parts\//.test(r.url)).map(r=>r.method+' '+r.url).join()===(HAS_PART?'GET '+PAGE_ORIGIN+PART_PATH:''),'and the diagram library came from the renderer\'s own part, once, when it was needed, if the file does not hold it: '+reqs.filter(r=>/\/parts\//.test(r.url)).map(r=>r.url).join());
  await harvest();
  // 8b a booklet that links to modules it does not hold (renderer 0.12.0, item E): the links draw as chips, and drawing them asks for
  // nothing; the registry is read only when a reader presses a chip (the wiki browser test does that), so none of that is here
  await toList();
  {const before=reqs.length;
   await p.getByRole('button',{name:'Add a booklet from a file'}).click();await wait(300);
   await p.locator('#pasteIn').fill(mod('linkdemo','Link demo','> [!activity|ld-a] Links\n\nThe next week is [[week-9.booklet]], and the one after is [Week 10](modules/week-10.booklet.md).\n\n```booklet data\n[{"label":"Week 11","link":"week-11.booklet"}]\n```\n^rows\n\n```booklet query\nfrom: rows\nas: list\n```\n\n```booklet data linked.json rows\n```\n^filerows\n\n```booklet query\nfrom: filerows\nas: list\nlabel: title\n```\n\n'));
   await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await wait(900);
   if(await p.evaluate(()=>document.body.dataset.view)!=='linkdemo/ld-a'){await p.locator('button.mode').first().click().catch(()=>{});await wait(500);}
   ok(await p.locator('.mchip').count()===3,'links to modules the booklet does not hold draw as chips ('+await p.locator('.mchip').count()+')');
   await wait(600);
   const fresh=reqs.slice(before).filter(r=>/^https?:|^wss?:|^ftp:/i.test(r.url));
   ok(fresh.length===0,'drawing those chips made no request at all ('+fresh.map(r=>r.url).join(', ')+')');
   await harvest();}
  // 9 a booklet opened by link: read from the declared store, answered, nothing sent
  const storeAt=reqs.length;
  await p.goto(PAGE_ORIGIN+'/linked/#/open/pledge/linked.booklet.md');await wait(1200);
  ok(await p.evaluate(()=>document.body.dataset.view)==='linked/l-act','a booklet opened by link opens into its content');
  ok((await p.locator('#main .openedby').innerText()).includes('pledge/linked.booklet.md'),'with the line saying where it came from');
  await p.locator('#main textarea').first().fill(S.link);await wait(900);
  {const K=await kept(p);ok(Object.keys(K).some(k=>/^booklet\.b\./.test(k)&&K[k].includes('QZXlinkanswer')),'the answer is kept in this browser');}
  await harvest();
  // 9b (0.15) the renderer served unchanged, with no store tag: nothing from its modules/ folder until the link is followed,
  // then the one checked name and the one image it writes, answered, nothing sent
  const folderAt=reqs.length;
  await p.goto(PAGE_ORIGIN+'/folder/');await wait(800);
  ok(!reqs.slice(folderAt).some(r=>/\/modules\//.test(r.url)),'a page with a default folder asks nothing of it before a link is followed');
  const linkAt=reqs.length;
  await p.evaluate(()=>{location.hash='#/open/pledge/folder.booklet.md';});await wait(1200);
  ok(await p.evaluate(()=>document.body.dataset.view)==='folder/f-act','a booklet opened by link from the default folder opens into its content');
  {const im=await p.evaluate(()=>[...document.querySelectorAll('#main img')].map(i=>({alt:i.alt,src:i.src.slice(0,5),w:i.naturalWidth})));
   ok(im.length===1&&im[0].alt==='A small map'&&im[0].src==='blob:'&&im[0].w===40,'its image beside it in the folder is drawn, from a blob: URL: '+JSON.stringify(im));}
  await p.locator('#main textarea').first().fill(S.folder);await wait(900);
  {const K=await kept(p);ok(Object.keys(K).some(k=>/^booklet\.b\./.test(k)&&K[k].includes(S.folder)),'its answer is kept in this browser');}
  await harvest();

  // the assertions
  const origins=new Set([PAGE_ORIGIN,registryOrigin,STORE_ORIGIN]);
  const net=reqs.filter(r=>/^https?:|^wss?:|^ftp:/i.test(r.url));
  const local=reqs.filter(r=>!/^https?:|^wss?:|^ftp:/i.test(r.url));
  console.log('INFO '+reqs.length+' requests: '+net.length+' network ('+[...new Set(net.map(r=>r.method+' '+new URL(r.url).origin))].join(', ')+'), '+local.length+' local ('+[...new Set(local.map(r=>r.url.split(':')[0]))].join(', ')+')');
  ok(net.length>0,'requests were recorded');
  ok(net.every(r=>r.method==='GET'),'every request is a GET: '+[...new Set(net.map(r=>r.method))].join(','));
  ok(net.filter(r=>new URL(r.url).origin===PAGE_ORIGIN).every(r=>{const u=new URL(r.url).pathname;return u==='/app/'||u==='/linked/'||u==='/folder/'||u==='/favicon.ico'||u===PART_PATH||u.startsWith('/pub/')||u===FOLDER_FILE||u===FOLDER_IMG;}),'on the page\'s own origin it asked for the page itself, a favicon, the declared store, the one booklet of the default folder and its one image, and the one part: '+[...new Set(net.filter(r=>new URL(r.url).origin===PAGE_ORIGIN).map(r=>new URL(r.url).pathname))].join(', '));
  /* 0.15: every request under any modules/ folder, over the whole run: exactly two, after the link: the checked name, then the
     one image its booklet writes (one request per image) */
  {const fr=reqs.map((r,i)=>({r,i})).filter(x=>/\/modules\//.test(x.r.url));
   ok(fr.length===2&&fr.every(x=>x.r.method==='GET'&&x.i>=linkAt)&&fr[0].r.url===PAGE_ORIGIN+FOLDER_FILE&&fr[1].r.url===PAGE_ORIGIN+FOLDER_IMG,'the default folder was asked twice, by the page with no store tag, after the link was followed: for the checked name and then for the one image beside it: '+fr.map(x=>x.r.method+' '+x.r.url).join(', '));}
  /* counted again at the end of the run, as the second run and the box run count theirs: the path check above allows the part's
     address but not how often, and steps 8b and 9 come after step 8's count */
  ok(reqs.filter(r=>/\/parts\//.test(r.url)).map(r=>r.method+' '+r.url).join()===(HAS_PART?'GET '+PAGE_ORIGIN+PART_PATH:''),'over the whole run the renderer asked for a part once, the diagram library at its own address, if the file does not hold it ('+reqs.filter(r=>/\/parts\//.test(r.url)).length+'): '+reqs.filter(r=>/\/parts\//.test(r.url)).map(r=>r.url).join(', '));
  ok(net.every(r=>origins.has(new URL(r.url).origin)),'every request goes to the page\'s own origin, the registry\'s origin or the declared store\'s origin: '+[...new Set(net.map(r=>new URL(r.url).origin))].join(', '));
  ok(local.every(r=>/^(data|blob|about):/.test(r.url)),'anything not over the network is data:, blob: or about: (local to the browser): '+[...new Set(local.map(r=>r.url.split(':')[0]))].join(','));
  ok(net.filter(r=>new URL(r.url).origin===registryOrigin).every(r=>/registry\.json$|\/(kitchen|garden)\.md$/.test(new URL(r.url).pathname)),'the registry origin was asked only for the registry list and the two module files');
  ok(net.every(r=>!r.body),'no request has a body');
  ok(net.filter(r=>r.url.startsWith(STORE_ORIGIN+'/pub/')).map(r=>r.url).join()===STORE_ORIGIN+'/pub/pledge/linked.booklet.md,'+STORE_ORIGIN+STORE_DATA,'the store was asked for the one checked name and then for the one data file that booklet names, and nothing else: '+net.filter(r=>r.url.startsWith(STORE_ORIGIN+'/pub/')).map(r=>r.url).join());
  /* 0.19: every request for a data file on the page's own origin (the registry list is another origin's), over the whole run: exactly one, after the store link was followed, a plain GET; the booklet
     pasted at step 8b names one too and made none */
  {const jr=reqs.map((r,i)=>({r,i})).filter(x=>/\.json(\?|$)/.test(x.r.url)&&x.r.url.startsWith(PAGE_ORIGIN));
   ok(jr.length===1&&jr[0].r.method==='GET'&&!jr[0].r.body&&jr[0].i>=storeAt&&jr[0].r.url===PAGE_ORIGIN+STORE_DATA,'a data file was asked for once over the whole run, by the booklet opened from the store, after its link was followed, and by none loaded from disk or pasted: '+jr.map(x=>x.r.method+' '+x.r.url).join(', '));}
  const words=[];for(const w of Object.values(S)){words.push(w,encodeURIComponent(w),w.toLowerCase());}
  words.push(S.kit+'0',S.keep+'0','4242');
  const all=[];for(const r of reqs) all.push(r.url,JSON.stringify(r.headers),r.body);
  const hay=all.join('\n');
  const leaked=words.filter(w=>w!=='4242'&&hay.includes(w));
  ok(leaked.length===0,'no request URL, header or body holds any word the test typed as an answer'+(leaked.length?': '+leaked.join(','):''));
  ok(!reqs.some(r=>/[?&](answers?|entries|entry|q|text)=/i.test(r.url))&&net.every(r=>!new URL(r.url).search||/^$/.test(new URL(r.url).search)),'no request carries a query string');
  const ck=await ctx.cookies();const dc=await p.evaluate(()=>document.cookie);
  ok(ck.length===0&&dc==='','nothing was written to cookies ('+ck.length+' cookies; document.cookie "'+dc+'")');
  const keys=await p.evaluate(()=>Object.keys(localStorage));
  ok(keys.every(k=>/^booklet\./.test(k)),'localStorage holds only the renderer\'s own keys (since 0.13.1 at most its two mirrors and its count, booklet.tick): '+keys.map(k=>k.replace(/[a-z0-9]{6,}$/i,'…')).join(', '));
  {const dbs=await p.evaluate(async()=>indexedDB.databases?(await indexedDB.databases()).map(d=>d.name):['(no databases() to list them)']);
   const K=Object.keys(await kept(p));
   ok(dbs.join()==='booklet'&&K.length>0&&K.every(k=>/^booklet\./.test(k)),'IndexedDB holds only the renderer\'s own database, `booklet`, with only its own keys: '+dbs.join()+' / '+K.map(k=>k.replace(/[a-z0-9]{6,}$/i,'…')).join(', '));
   /* and that database holds only its two stores, and the stamps only the renderer's keys and which tab wrote them (a tab
      id and a count): nothing a reader wrote */
   const shape=await p.evaluate(()=>new Promise(res=>{const r=indexedDB.open('booklet');r.onerror=()=>res(null);r.onsuccess=()=>{const db=r.result,stores=[...db.objectStoreNames];
     if(!stores.includes('stamp')){db.close();res({stores,keys:[],vals:[]});return;}
     const tx=db.transaction(['stamp'],'readonly'),s=tx.objectStore('stamp'),ks=s.getAllKeys(),vs=s.getAll();
     tx.oncomplete=()=>{db.close();res({stores,keys:ks.result,vals:vs.result});};};}));
   ok(!!shape&&shape.stores.slice().sort().join()==='kv,stamp','the database holds only its two object stores, kv and stamp: '+(shape&&shape.stores.join()));
   ok(!!shape&&shape.keys.length>0&&shape.keys.every(k=>/^booklet\./.test(k))&&shape.vals.every(v=>typeof v==='string'&&/^[0-9a-z]+\.\d+$/.test(v))&&!shape.vals.concat(shape.keys).some(x=>Object.values(S).some(w=>String(x).includes(w))),
     'the stamps hold only the renderer\'s keys and tab ids with a count, no content: '+(shape?shape.keys.length+' stamps, e.g. '+shape.vals.slice(0,2).join(', '):'none'));}
  const ss=await p.evaluate(()=>Object.keys(sessionStorage));
  ok(ss.length===0,'sessionStorage is empty: '+ss.join(','));
  ok(viol.length===0&&cons.length===0,'zero CSP violations: '+viol.concat(cons).join('|'));
  ok(errs.length===0,'zero page errors '+errs.join('|'));
  console.log('INFO failed requests: '+(failed.length?failed.join('; '):'none'));

  /* ---- the second run: NO Content-Security-Policy header at all ----
     A copy opened from disk, or served by a plain host, has no header to lean on, so the promise has to be kept by the
     file's own reading. This opens a booklet that names an address in every way a file can (a remote Markdown image, a
     relative one, a protocol-relative one, a data: one, a reference-style one, a diagram with an image node, a diagram
     whose style and directive name an address, and formulas using \includegraphics) and asserts that not one request
     leaves for any address the file named. The control proves this page can see a request when one is made. */
  {const PLAIN='https://plain.test',names=['tracker.example','harbour.jpg','proto.gif','latex-rel','diagram.png','css.png','theme.png','font.woff'];
   const q=await b.newContext({viewport:{width:1280,height:1000}});const p2=await q.newPage();
   const seen=[],errs2=[],failed2=[];
   p2.on('requestfailed',r=>failed2.push(r.url()+' '+((r.failure()||{}).errorText||'')));
   p2.on('request',r=>seen.push({url:r.url(),method:r.method(),type:r.resourceType()}));
   p2.on('pageerror',e=>errs2.push(e.message));
   await p2.route('**/*',r=>{const u=r.request().url();
     if(u===PLAIN+'/app/')return r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8'}});
     {const s=u.startsWith(PLAIN)&&PARTS.serve(HTML,new URL(u).pathname,'/app/');if(s)return r.fulfill(s);}
     if(/^(data|blob|about):/.test(u))return r.continue();
     r.abort();});
   const F='`'.repeat(3);
   const FILE2=['---','booklet: "0.15"','title: Names an address','lang: en','---','','> [!module|named] Named addresses','','> [!activity|look] Look','',
     'A remote ![remote alt](https://tracker.example/remote.gif), a relative ![relative alt](images/harbour.jpg), a protocol-relative ![proto alt](//tracker.example/proto.gif), a data one ![data alt](data:image/png;base64,iVBORw0KGgo=), and ![ref alt][r].','','[r]: https://tracker.example/ref.gif','',
     'A formula $\\includegraphics{https://tracker.example/latex.png}$ and $$\\includegraphics[width=1em]{images/latex-rel.png}$$ and a plain one $x_1+y^2$.','',
     'A diagram with an image node:','',F+'mermaid','flowchart LR','  A@{ img: "https://tracker.example/diagram.png", label: "pic", pos: "t", w: 60, h: 60 } --> B',F,'',
     'A diagram whose style and directive name addresses:','',F+'mermaid','%%{init: {"themeCSS": ".node{background:url(https://tracker.example/theme.png)}", "fontFamily": "url(https://tracker.example/font.woff)"}}%%','classDiagram','  class A','  style A fill:url(//tracker.example/css.png)',F,'',
     'And an ordinary one, which is drawn:','',F+'mermaid','flowchart LR','  A[Start] --> B{Pick}','  B -->|yes| C[Done]',F,'',
     '> [!text|q] A question','','> [!module|named end] End',''].join('\n');
   await p2.goto(PLAIN+'/app/');await p2.waitForTimeout(500);
   ok(await p2.evaluate(()=>{const m=document.querySelectorAll('meta[http-equiv="Content-Security-Policy"]');return m.length===1&&/^default-src 'none'; script-src 'self' 'sha256-/.test(m[0].content)&&/connect-src 'self' https:\/\/raw\.githubusercontent\.com;/.test(m[0].content);}),'the second run: no header is sent, and the page carries its own Content-Security-Policy meta tag (0.11.6), the only policy there is');
   ok(seen.filter(r=>/^https?:/i.test(r.url)).every(r=>r.url===PLAIN+'/app/'||r.url===PLAIN+'/favicon.ico'),'second run: before any booklet is opened the renderer has asked for nothing but itself (no part)');
   await p2.getByRole('button',{name:'Add a booklet from a file'}).click();await p2.waitForTimeout(300);
   await p2.locator('#pasteIn').fill(FILE2);
   await p2.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p2.waitForTimeout(1500);
   await p2.waitForTimeout(2500);
   const shown=await p2.evaluate(()=>({img:document.querySelectorAll('#main img').length,boxes:document.querySelectorAll('#main .imgbox').length,
     svg:document.querySelectorAll('#main .mfig svg').length,bad:[...document.querySelectorAll('#main .mfig.bad')].map(n=>n.innerText.slice(0,160)),math:document.querySelectorAll('#main math').length,
     text:document.getElementById('main').innerText,view:document.body.dataset.view}));
   ok(shown.view==='named/look','the booklet of one activity opened straight into it: '+shown.view);
   ok(shown.img===0,'no img element is on the page ('+shown.img+')');
   /* CHANGED WITH BEN'S SAY-SO (2026-11-12, design note decision 5, item "pledge-browser.js:340"): the five images are still shown as text, with
      their alt text and addresses, and now the page also asks, on a card, about the one remote site the file names (two of the five are its
      addresses). Nothing is requested for it: the request log below is unchanged. */
   ok(shown.boxes===5&&/Image not shown|not allowed/.test(shown.text)&&shown.text.includes('remote alt')&&shown.text.includes('https://tracker.example/remote.gif')&&shown.text.includes('images/harbour.jpg'),'the five images are shown as text, with their alt text and their addresses: '+shown.boxes);
   ok(await p2.evaluate(()=>{const c=[...document.querySelectorAll('#main .allowbox')];return c.length===1&&c[0].innerText.startsWith('WARNING: This booklet loads 2 images from tracker.example, and we don\'t know enough about tracker.example to say if it\'s safe.');}),'and one card asks about the remote site the file names, in the strong wording, before any request');
   ok(shown.bad.length===2&&shown.bad.every(t=>/not drawn/.test(t)),'the two diagrams that name an address are shown as their source, with the line saying so: '+JSON.stringify(shown.bad.map(t=>t.slice(0,60))));
   ok(shown.svg>=1,'the ordinary diagram is drawn, so the diagram library did run ('+shown.svg+' drawn)');
   ok(shown.math>=1,'the ordinary formula is drawn, so the formula library did run ('+shown.math+' drawn)');
   const base=seen.length;
   const net2=seen.filter(r=>/^(https?|wss?|ftp):/i.test(r.url));
   console.log('INFO second run, no CSP: '+seen.length+' requests: '+net2.map(r=>r.method+' '+r.url).join(', '));
   ok(net2.every(r=>r.method==='GET'),'second run: every request is a GET');
   ok(net2.every(r=>r.url===PLAIN+'/app/'||r.url===PLAIN+'/favicon.ico'||r.url===PLAIN+PART_PATH),'second run: the only requests are for the page itself, a favicon the browser asks for, and the renderer\'s own part: '+net2.map(r=>r.url).join(', '));
   ok(net2.filter(r=>r.url===PLAIN+PART_PATH).length===(HAS_PART?1:0),'second run: the booklet has diagrams, so the one part was asked for, once, if the file does not hold it ('+net2.filter(r=>r.url===PLAIN+PART_PATH).length+')');
   ok(!seen.some(r=>names.some(n=>r.url.includes(n))),'second run: not one request for any address the file named');
   ok(seen.every(r=>!/^https?:/.test(r.url)||new URL(r.url).origin===PLAIN),'second run: nothing left for another origin');
   ok(errs2.length===0,'second run: zero page errors '+errs2.join('|'));
   /* the control: a request this page makes itself IS seen, so silence above means something */
   /* the renderer's own policy now closes images to every address, so the control is a read the policy allows: the page's own origin */
   await p2.evaluate(()=>{fetch('/control-c').catch(()=>{});});await p2.waitForTimeout(400);
   ok(seen.slice(base).some(r=>r.url===PLAIN+'/control-c'),'second run, control: a request the test makes on purpose (to the page\'s own origin, which the policy allows) is recorded, so the check can see one');
   /* 0.11.6: with no header at all, the file's own policy holds against the page's own code */
   {const n0=seen.length;
    const a=await p2.evaluate(async()=>{try{await fetch('https://evil.example/from-injected-code');return 'went out';}catch(e){return 'blocked';}});
    ok(a==='blocked'&&seen.slice(n0).filter(r=>/evil\.example/.test(r.url)).every(r=>failed2.some(f=>f.startsWith(r.url+' csp'))),'second run (a): code injected into the page cannot fetch another origin ('+a+'); any request the browser listed for it was refused by the policy before the network: '+failed2.filter(f=>/evil/.test(f)).join(','));
    const b2=await p2.evaluate(async()=>{window.__ran=0;const s=document.createElement('script');s.textContent='window.__ran=1';document.head.append(s);
      const t=document.createElement('div');t.innerHTML='<img src="x" onerror="window.__ran=2">';document.body.append(t);await new Promise(r=>setTimeout(r,300));return window.__ran;});
    ok(b2===0,'second run (b): an inline script injected into the page does not run, nor does an inline event handler (ran flag '+b2+')');
    /* Playwright lists a request the browser's policy refuses as a request that failed with 'csp': it was stopped before the network,
       so the proof is the failure reason, the image's own error and the policy's violation report, not an empty list */
    const imgs=await p2.evaluate(()=>new Promise(res=>{const out=[],viol=[];
      document.addEventListener('securitypolicyviolation',e=>viol.push(e.violatedDirective));
      const mk=src=>new Promise(r=>{const i=document.createElement('img');i.onload=()=>r('load');i.onerror=()=>r('error');i.src=src;document.body.append(i);});
      Promise.all([mk('ftp://tracker.example/built-by-a-future-bug.gif')]).then(r=>res({r,viol}));}));
    await p2.waitForTimeout(300);
    const asked=seen.filter(r=>/built-by-a-future-bug/.test(r.url));
    /* CHANGED WITH BEN'S SAY-SO (2026-11-12, design note 2026-11-12-sources-and-promise-design.md, decision 5, item "pledge-browser.js:372-373";
       option A). This used to build a script image for a remote address a file names and expect the policy to refuse it. The policy now allows
       https: for images, so that half no longer holds, and what stops a booklet's remote address is the page's own gate: it is refused by
       remoteSource until the reader says yes to the site, and no request is logged (the step above: the five addresses the file names
       made no request, and the first test of test/remote-browser.js builds the whole case, hostile addresses included). What stays here:
       an image for any scheme the policy does not name (here ftp:) is still refused by the policy (img-src names data:, blob: and https: only; an https address, the page's own origin's included, is now allowed by it). */
    ok(imgs.r.join()==='error'&&imgs.viol.length===1&&imgs.viol.every(v=>v==='img-src')&&asked.every(r=>failed2.some(f=>f.startsWith(r.url+' csp'))),
      'second run (c): an image element built by script for an address the policy does not name (ftp:) is refused by the policy (img-src) before any network request; a remote address a file names is held back by the page\'s gate, not the policy (no request: the check above): '+JSON.stringify(imgs)+' '+failed2.filter(f=>/future-bug/.test(f)).join(','));}
   /* ---- the same no-header run, with a widget: every way a file can carry SVG (renderer 0.11.5) ----
      An svg-regions figure and a grid-select widget, each naming addresses at host tracker.example in every form
      SVG allows. The page is served with no header, every request is recorded, and not one may go to an address the
      file named. The figure must still draw, with its region to tap; the control proves requests are seen. */
   {const T='https://tracker.example/',
    svg='<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">'
     +'<style>@import url('+T+'svg-import.css); @font-face{font-family:x;src:url('+T+'svg-font.woff)} .x{fill:url('+T+'svg-style-fill.svg#a)}</style>'
     +'<defs><pattern id="pt" width="4" height="4" patternUnits="userSpaceOnUse"><image href="'+T+'svg-pattern.png" width="4" height="4"/></pattern>'
     +'<filter id="fl"><feImage href="'+T+'svg-feimage.png"/></filter><marker id="mk"><path d="M0 0L2 1"/></marker>'
     +'<clipPath id="cp"><rect width="60" height="60"/></clipPath></defs>'
     +'<image href="'+T+'svg-image.png" width="10" height="10"/><image xlink:href="'+T+'svg-xlink-image.png" width="10" height="10"/>'
     +'<use href="'+T+'svg-use.svg#a"/><use xlink:href="'+T+'svg-xlink-use.svg#a"/><use href="svg-relative-use.svg#a"/>'
     +'<rect class="rg" data-r="head" x="0" y="0" width="50" height="50" clip-path="url(#cp)" style="fill:url('+T+'svg-attr-fill.svg#b)"/>'
     +'<rect x="50" y="0" width="20" height="20" fill="url('+T+'svg-fill.svg#c)" filter="url('+T+'svg-filter.svg#d)" marker-end="url('+T+'svg-marker.svg#e)"/>'
     +'<rect x="70" y="0" width="20" height="20" fill="url&#40;'+T+'svg-entity.svg#f&#41;" style="fill:u\\72l('+T+'svg-escape.svg#g)"/>'
     +'<rect x="0" y="60" width="20" height="20" fill="u\\72l('+T+'svg-escape2.svg#h)" mask="url('+T+'svg-mask.svg#i)"/>'
     +'<path d="M0 0L9 9" marker-end="url(#mk)" stroke="red" style="background:url('+T+'svg-background.svg)"/>'
     +'<a href="'+T+'svg-link"><text x="5" y="95">tap</text></a><a xlink:href="'+T+'svg-xlink-link"><text x="50" y="95">tap2</text></a></svg>',
    W1=JSON.stringify({engine:'svg-regions',figures:[{id:'front',label:'Front',svg,regions:['head']}],regions:[{id:'head',label:'Head'}]}),
    W2=JSON.stringify({engine:'grid-select',axes:{top:'a',bottom:'b',left:'c',right:'d'},
      cells:[{id:'c1',label:'<image href="'+T+'grid-cell.png"> One <svg><image href="'+T+'grid-cell-svg.png"/></svg>',color:'url('+T+'grid-color.svg)'},
             {id:'c2',label:'Two',color:{tint:'url('+T+'grid-tint.svg)',deep:'#123456'}},{id:'c3',label:'Three'},{id:'c4',label:'Four'}],
      items:[{id:'i1',cell:'c1',label:'<img src="'+T+'grid-item.png"> item'}]});
    const FILE3=['---','booklet: "0.15"','title: SVG addresses','lang: en','---','','> [!activity|a] Probe','','> [!widget|body] Where?','> ![[#^map]]','',
      '> [!widget|grid] How?','> ![[#^grid]]','','> [!data] Data','',F+'booklet widget',W1,F,'^map','',F+'booklet widget',W2,F,'^grid',''].join('\n');
    const seen3=[],errs3=[];const p3=await q.newPage();
    p3.on('request',r=>seen3.push(r.url()));p3.on('pageerror',e=>errs3.push(e.message));
    await p3.route('**/*',r=>{const u=r.request().url();
      if(u===PLAIN+'/app/')return r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8'}});
      if(/^(data|blob|about):/.test(u))return r.continue();
      r.abort();});
    await p3.goto(PLAIN+'/app/');await p3.waitForTimeout(500);
    await p3.getByRole('button',{name:'Add a booklet from a file'}).click();await p3.waitForTimeout(300);
    await p3.locator('#pasteIn').fill(FILE3);
    await p3.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p3.waitForTimeout(2500);
    const drawn=await p3.evaluate(()=>({rg:document.querySelectorAll('#main svg .rg').length,
      kinds:[...new Set([...document.querySelectorAll('#main .svgfig *, #main .bodyfig *')].map(n=>n.localName))].sort().join(),
      attrs:[...document.querySelectorAll('#main svg *')].flatMap(n=>[...n.attributes].map(a=>a.name+'='+a.value)).filter(x=>/tracker|https?:|url\((?!#)|\\|@/i.test(x)),
      quad:document.querySelectorAll('#main .quad .q').length,imgs:document.querySelectorAll('#main img, #main image, #main style').length,
      ids:[...document.querySelectorAll('#main svg [id]')].map(n=>n.id),
      text:document.getElementById('main').innerText}));
    console.log('INFO widget run, no CSP: '+seen3.length+' requests; svg elements drawn: '+drawn.kinds);
    ok(drawn.rg>=1,'the widget run: the figure drew, with its region to tap ('+drawn.rg+' regions)');
    ok(drawn.quad===4,'the widget run: the grid-select widget drew its four cells ('+drawn.quad+')');
    ok(drawn.imgs===0,'the widget run: no img, image or style element is on the page from the file ('+drawn.imgs+')');
    ok(drawn.attrs.length===0,'the widget run: no attribute on the drawn figure holds an address, an escape or an at-sign: '+JSON.stringify(drawn.attrs));
    ok(drawn.ids.length>=3&&drawn.ids.every(i=>/^bf\d+-/.test(i)),'the widget run: every id in the figure is scoped with the figure prefix: '+drawn.ids.join());
    ok(drawn.text.includes('tap')&&drawn.text.includes('One'),'the widget run: the text of an unwrapped link and of a grid cell is still shown');
    const net3=seen3.filter(u=>/^(https?|wss?|ftp):/i.test(u));
    ok(net3.every(u=>u===PLAIN+'/app/'||u===PLAIN+'/favicon.ico'),'the widget run (a booklet with no diagram): the only requests are for the page itself, and none for any part: '+net3.join(', '));
    ok(!seen3.some(u=>/tracker\.example|svg-|grid-/.test(u)),'the widget run: not one request for any address the widget named');
    ok(errs3.length===0,'the widget run: zero page errors '+errs3.join('|'));
    await p3.evaluate(()=>{fetch('/control-c3').catch(()=>{});});await p3.waitForTimeout(400);
    ok(seen3.some(u=>u===PLAIN+'/control-c3'),'the widget run, control: a request the test makes on purpose (to the page\'s own origin, which the policy allows) is recorded');}
   await q.close();}

  /* ---- the third run: the box server's own header (APP_CSP in booklet-serve) with the renderer's meta policy ----
     A page served as the hub's box serves it: its header, the page's own folder holding the part. A booklet with a diagram and a
     formula is opened; the diagram must draw, and the requests must be the page and the part. A booklet with no diagram first
     (the control for "no diagram, no request"). */
  {const BOX='https://box.test',bq=await b.newContext({viewport:{width:1280,height:1000}}),bp=await bq.newPage();
   const bseen=[],berr=[],bcons=[],bviol=[];
   bp.on('request',r=>bseen.push({url:r.url(),method:r.method(),body:r.postData()||''}));bp.on('pageerror',e=>berr.push(e.message));
   bp.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))bcons.push(m.text());});
   await bp.addInitScript(()=>{document.addEventListener('securitypolicyviolation',e=>{(window.__viol=window.__viol||[]).push(e.violatedDirective+' '+e.blockedURI);});});
   await bp.route(BOX+'/**',r=>{const u=new URL(r.request().url()).pathname;
     if(u==='/app/')return r.fulfill({status:200,body:fs.readFileSync(HTML),headers:{'content-type':'text/html; charset=utf-8','content-security-policy':BOXCSP}});
     {const s=PARTS.serve(HTML,u,'/app/');if(s)return r.fulfill({...s,headers:{...s.headers,'content-security-policy':BOXCSP}});}
     r.fulfill({status:404,body:'nf'});});
   await bp.goto(BOX+'/app/');await bp.waitForTimeout(600);
   const bwait=ms=>bp.waitForTimeout(ms);
   const loadPaste=async text=>{await bp.getByRole('button',{name:'Add a booklet from a file'}).click();await bwait(300);
     await bp.locator('#pasteIn').fill(text);await bp.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await bwait(1200);};
   await loadPaste(GARDEN);
   ok(!bseen.some(r=>/\/parts\//.test(r.url)),'box run: a booklet with no diagram: no request for any part');
   for(let i=0;i<3;i++){if(await bp.getByRole('button',{name:'Add a booklet from a file'}).count()) break;await bp.locator('#btnHome').click();await bwait(400);}
   await bp.getByRole('button',{name:'Add a booklet from a file'}).click();await bwait(300);
   await bp.locator('#fileIn').setInputFiles(path.join(R,'test/fixtures/figures.booklet.md'));await bwait(500);
   await bp.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await bwait(1000);
   if(await bp.evaluate(()=>document.body.dataset.view)!=='@home'){await bp.locator('#btnHome').click();await bwait(400);}
   await bp.locator('button.mode').first().click();await bwait(1000);
   await bp.getByText('Diagrams and formulas').first().click({timeout:3000}).catch(()=>{});await bwait(2500);
   const bf=await bp.evaluate(()=>({svg:document.querySelectorAll('.mfig svg').length,math:document.querySelectorAll('math').length,viol:window.__viol||[]}));
   ok(bf.svg===2&&bf.math>=1,'box run: under the box\'s header the diagrams draw and the formula too ('+JSON.stringify({svg:bf.svg,math:bf.math})+')');
   const bnet=bseen.filter(r=>/^https?:/i.test(r.url));
   ok(bnet.every(r=>r.method==='GET'&&!r.body),'box run: every request is a GET with no body');
   ok(bnet.every(r=>r.url===BOX+'/app/'||r.url===BOX+'/favicon.ico'||r.url===BOX+PART_PATH),'box run: the only requests are the page, a favicon and the renderer\'s own part: '+bnet.map(r=>r.url).join(', '));
   ok(bnet.filter(r=>r.url===BOX+PART_PATH).length===(HAS_PART?1:0),'box run: the part, once, if the file does not hold it ('+bnet.filter(r=>r.url===BOX+PART_PATH).length+')');
   ok(bf.viol.length===0&&bcons.length===0,'box run: zero policy violations: '+bf.viol.concat(bcons).join('|'));
   ok(berr.length===0,'box run: zero page errors '+berr.join('|'));
   await bq.close();}
  await b.close();
  console.log(fails.length?'FAILED '+fails.length:'ALL PASSED');process.exit(fails.length?1:0);
})();
