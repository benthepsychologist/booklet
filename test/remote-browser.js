// Browser check of the renderer's remote sources (renderer 0.21; booklet-hub item web-sources-and-promise; Ben, 2026-11-12: option A,
// embeds in this block, the card wording in the design note, a vetted list with a checker, the five named pledge-test changes).
//
// WHAT IT PROVES, in the real policy of the real file in headless Chromium, with every request counted:
//   - nothing is requested for a remote image, sound, video or player before the reader's yes, and none for a sound, video or player
//     until a press after it;
//   - the card names one site and what it supplies, in the two wordings, and the strong card has "Not now" focused;
//   - the yes is per site, held for this opening only (a reopened booklet asks again);
//   - every hostile address (javascript:, data:, blob:, file:, //host, http:, user:password@host, an IP address in any spelling,
//     localhost, .local, .internal, a port, a very long host, markup or an address inside the alt text) makes no request and no
//     element, even after the reader has said yes to everything the page asked about;
//   - what is built carries no referrer (the page's own `referrer` meta covers a sound and a video, which ignore the attribute), no
//     crossorigin, controls and preload none, no autoplay; a player frame is sandboxed with the fewest flags and is built from the id
//     the page parsed, never from the booklet's address;
//   - the browser's own policy still refuses every frame but the three player origins (the policy and the gate are tested separately:
//     the gate by the page's own draw, the policy by a frame built by script), and still refuses an http: image built by script;
//   - the folder pick (a stand-in for the browser's picker): read-only, a name that leaves the folder is refused, no picker says why.
// The remote sites are stand-ins: page.route answers every https address (no request ever leaves the machine, and the real https
// sites are never reached). The page itself is served at https://booklet.test/app/ with NO header, so only the file's own meta policy
// applies. A request the policy refuses never reaches page.route, and shows as a failed request; a request the page's own code let
// out is seen by page.route with its headers, Referer included.
// Usage: PLAYWRIGHT=/path/to/node_modules/playwright-core node test/remote-browser.js <booklet.html> <outdir>
const { chromium } = require(process.env.PLAYWRIGHT||'playwright');
const fs=require('fs'),path=require('path');
const HTML=path.resolve(process.argv[2]),OUT=process.argv[3]||'.';
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m);};
const APP='https://booklet.test/app/';
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
const wav=()=>{const n=800,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b;};
const WAV=wav();
const mk=body=>`---\nbooklet: "0.20"\ntitle: Sources\nlang: en\n---\n\n> [!module|m] M\n\n> [!activity|a] A\n\n${body}\n\n> [!module|m end] End\n`;
/* a stand-in for a player's page: it needs its scripts and its own origin's storage to run, and it tries to leave its frame */
const PLAYER=`<!doctype html><title>player</title><script>
window.__r={};try{localStorage.setItem('k','v');window.__r.storage=localStorage.getItem('k')==='v';}catch(e){window.__r.storage=false;}
try{window.top.location='https://escape.test/top';window.__r.top='tried';}catch(e){window.__r.top='blocked';}
try{const w=window.open('https://escape.test/popup');window.__r.popup=w?'opened':'blocked';}catch(e){window.__r.popup='blocked';}
window.__r.ran=true;</script><p>player</p>`;
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const b=await chromium.launch();
  const html=fs.readFileSync(HTML);
  const sec=async f=>{try{await f();}catch(e){ok(false,'a scene stopped on an error: '+String(e&&e.message).split('\n')[0]);}};
  /* a fresh browser context and page for each scene: nothing carries over, as for a reader who closes the tab */
  async function scene(init){
    const ctx=await b.newContext({viewport:{width:1100,height:900}});const p=await ctx.newPage();
    p.setDefaultTimeout(5000);const S={ctx,p,hits:[],all:[],failed:[],viol:[],errs:[]};
    p.on('request',r=>S.all.push(r.url()));
    p.on('requestfailed',r=>S.failed.push(r.url()+' '+((r.failure()||{}).errorText||'')));
    p.on('pageerror',e=>S.errs.push(e.message));
    await p.addInitScript(()=>{document.addEventListener('securitypolicyviolation',e=>{(window.__viol=window.__viol||[]).push(e.violatedDirective+' '+e.blockedURI);});});
    if(init) await p.addInitScript(init);
    await p.route(u=>u.hostname==='booklet.test',r=>{const u=new URL(r.request().url());
      if(u.pathname==='/app/') return r.fulfill({status:200,body:html,headers:{'content-type':'text/html; charset=utf-8'}});
      r.fulfill({status:404,body:'nf'});});
    await p.route(u=>u.hostname!=='booklet.test'&&/^https?:$/.test(u.protocol),r=>{const q=r.request(),u=new URL(q.url());
      S.hits.push({url:q.url(),host:u.hostname,method:q.method(),ref:q.headers()['referer']||null,dest:q.resourceType(),headers:q.headers()});
      const e=u.pathname.toLowerCase();
      if(/\.png$|\.gif$|\.jpe?g$|\.webp$/.test(e)) return r.fulfill({status:200,body:PNG,headers:{'content-type':'image/png'}});
      if(/\.(wav|mp3|ogg|m4a)$/.test(e)) return r.fulfill({status:200,body:WAV,headers:{'content-type':'audio/wav'}});
      if(/\.(mp4|webm)$/.test(e)) return r.fulfill({status:200,body:Buffer.alloc(200),headers:{'content-type':'video/mp4'}});
      if(/^\/(embed|video)\//.test(e)) return r.fulfill({status:200,body:PLAYER,headers:{'content-type':'text/html'}});
      r.fulfill({status:404,body:'nf'});});
    S.open=async(text,url)=>{await p.goto(url||APP);await p.waitForTimeout(400);
      await p.getByRole('button',{name:'Add a booklet from a file'}).click();await p.waitForTimeout(200);
      await p.locator('#pasteIn').fill(text);
      await p.locator('[role=dialog][open] button').filter({hasText:/^Load$/}).first().click();await p.waitForTimeout(900);};
    S.remote=()=>S.hits.filter(h=>h.method==='GET');
    S.viols=async()=>p.evaluate(()=>window.__viol||[]);
    S.cards=()=>p.locator('#main .allowbox');
    S.close=()=>ctx.close();
    return S;}
  const dom=(p,sel)=>p.evaluate(s=>[...document.querySelectorAll(s)].map(n=>({tag:n.tagName.toLowerCase(),src:n.getAttribute('src'),alt:n.getAttribute('alt'),rp:n.getAttribute('referrerpolicy'),co:n.getAttribute('crossorigin'),
    controls:n.hasAttribute('controls'),preload:n.getAttribute('preload'),autoplay:n.hasAttribute('autoplay'),sandbox:n.getAttribute('sandbox'),allow:n.getAttribute('allow'),title:n.getAttribute('title'),text:n.innerText})),sel);

  /* ============ 1. nothing before the yes; the strong card; the quiet boxes ============ */
  await sec(async()=>{const S=await scene();
   await S.open(mk('Three pictures ![first](https://pics.test/a.png) ![second](https://pics.test/b.jpg "cap") ![third][t]\n\nA sound ![The lecture](https://pics.test/lec.mp3) and a video ![The clip](https://pics.test/clip.mp4)\n\n[t]: https://pics.test/c.webp'));
   const p=S.p;
   ok(S.remote().length===0&&S.all.every(u=>/^https:\/\/booklet\.test\//.test(u)||/^(data|blob):/.test(u)),'before the yes: the page asked for nothing but itself ('+S.all.filter(u=>!/booklet\.test/.test(u)).join(' ')+')');
   ok((await S.viols()).length===0,'before the yes: no policy violation (the page drew boxes, it did not try)');
   const el=await dom(p,'#main img, #main audio, #main video, #main iframe');
   ok(el.length===0,'before the yes: no img, audio, video or iframe is on the page ('+el.length+')');
   const nc=await S.cards().count();
   ok(nc===1,'one card for one site ('+nc+')');
   const text=await S.cards().first().innerText();
   ok(text.startsWith('WARNING: This booklet loads 3 images, 1 audio file and 1 video from pics.test, and we don\'t know enough about pics.test to say if it\'s safe. Do you want to allow them? pics.test will see when you open this booklet and from where.'),'the strong card names the site and what it supplies, in Ben\'s wording: '+JSON.stringify(text));
   ok(!/frame/.test(text),'a card with no player in it has no frame sentence');
   const btns=await S.cards().first().locator('button').allInnerTexts();
   ok(btns.join('|')==='Allow|Not now','the card has Allow and Not now: '+btns);
   await p.waitForTimeout(200);
   ok(await p.evaluate(()=>document.activeElement&&document.activeElement.textContent==='Not now'&&!!document.activeElement.closest('.allowbox.strong')),'"Not now" has the focus on the strong card');
   const boxes=await p.evaluate(()=>[...document.querySelectorAll('#main .imgbox')].map(n=>n.innerText));
   ok(boxes.length===5&&boxes.some(t=>t.includes('first')&&t.includes('https://pics.test/a.png'))&&boxes.every(t=>/pics\.test/.test(t)),'until the yes each remote address is the quiet box, alt text and address as text: '+boxes.length);
   await S.close();});

  /* ============ 2. the yes: images load, nothing referrer, per site; a sound and a video wait for a press ============ */
  await sec(async()=>{const S=await scene();
   await S.open(mk('Pics ![first](https://pics.test/a.png) ![second](https://pics.test/b.jpg) and another site ![other](https://other.test/o.png)\n\nA sound ![The lecture](https://pics.test/lec.mp3) and a video ![The clip](https://pics.test/clip.mp4)'));
   const p=S.p;
   ok(await S.cards().count()===2,'two sites, two cards');
   await p.locator('#main .allowbox[data-site="pics.test"] button',{hasText:'Allow'}).click();await p.waitForTimeout(700);
   const im=await dom(p,'#main img');
   ok(im.length===2&&im.every(i=>i.rp==='no-referrer'&&i.co===null&&/^https:\/\/pics\.test\//.test(i.src)),'after the yes to pics.test: its two images are drawn, with referrerpolicy no-referrer and no crossorigin: '+JSON.stringify(im.map(i=>i.src)));
   ok(S.hits.filter(h=>h.host==='pics.test'&&h.dest==='image').length===2,'the two images were requested, once each');
   ok(S.hits.filter(h=>h.host==='other.test').length===0&&await S.cards().count()===1,'the yes is for one site: the other site was not asked of, and still has its card');
   ok(S.hits.every(h=>h.ref===null),'no request carried a Referer: '+JSON.stringify(S.hits.map(h=>h.ref)));
   ok(S.hits.filter(h=>/lec|clip/.test(h.url)).length===0,'after the yes, nothing is requested for the sound or the video until a press ('+S.hits.length+' requests in all)');
   const plays=await p.locator('#main .imgbox button').allInnerTexts();
   ok(plays.includes('Play the audio')&&plays.includes('Play the video'),'the sound and the video wait behind a button each: '+plays);
   ok((await dom(p,'#main audio, #main video, #main iframe')).length===0,'no audio, video or iframe element exists before the press');
   await p.evaluate(()=>{window.__made=[];new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(/^(AUDIO|VIDEO)$/.test(n.tagName)) window.__made.push({tag:n.tagName,src:n.getAttribute('src'),controls:n.hasAttribute('controls'),preload:n.getAttribute('preload'),autoplay:n.hasAttribute('autoplay'),rp:n.getAttribute('referrerpolicy'),co:n.getAttribute('crossorigin')});}))).observe(document.getElementById('main'),{childList:true,subtree:true});});
   await p.getByRole('button',{name:'Play the audio'}).click();await p.waitForTimeout(700);
   const au=await dom(p,'#main audio');
   ok(au.length===1&&au[0].controls&&au[0].preload==='none'&&!au[0].autoplay&&au[0].co===null&&au[0].src==='https://pics.test/lec.mp3','after the press: one audio element, with controls, preload none, no autoplay, no crossorigin, at the address: '+JSON.stringify(au));
   ok(S.hits.some(h=>/lec\.mp3/.test(h.url))&&S.hits.filter(h=>/clip/.test(h.url)).length===0,'the sound was requested on the press and the video was not');
   ok(S.hits.every(h=>h.ref===null),'still no Referer on any request, the sound\'s included (the page\'s referrer meta; the attribute alone does not reach a sound)');
   await p.getByRole('button',{name:'Play the video'}).click();await p.waitForTimeout(500);
   const made=await p.evaluate(()=>window.__made),vi=made.filter(m=>m.tag==='VIDEO');
   ok(vi.length===1&&vi[0].controls&&vi[0].preload==='none'&&!vi[0].autoplay&&vi[0].co===null&&vi[0].rp==='no-referrer'&&vi[0].src==='https://pics.test/clip.mp4','the video, after its own press: built once, with controls, preload none, no autoplay, no crossorigin, no referrer (the stand-in bytes are no real video, so the page then says it could not be played): '+JSON.stringify(vi));
   ok(S.hits.some(h=>/clip\.mp4/.test(h.url))&&(await dom(p,'#main .imgnote')).some(x=>/could not be played/.test(x.text)),'the video was requested on its press, and a file that will not play is said so in the box');
   ok(await p.evaluate(()=>!document.querySelector('[autoplay],[crossorigin],[loop]')),'nothing on the page autoplays, loops or sets crossorigin');
   /* Not now, and the way back */
   await S.close();});

  /* ============ 3. Not now; a way back; the yes is not kept ============ */
  await sec(async()=>{const S=await scene();
   const text=mk('One ![pic](https://pics.test/a.png)');
   await S.open(text);const p=S.p;
   await p.locator('#main .allowbox button',{hasText:'Not now'}).click();await p.waitForTimeout(300);
   ok(await S.cards().count()===0&&S.hits.length===0,'Not now: the card goes and nothing is requested');
   const back=p.locator('#main .imgbox button');
   ok((await back.allInnerTexts()).join('|')==='Ask me about pics.test again','the box offers a way back to the question: '+await back.allInnerTexts());
   await back.click();await p.waitForTimeout(200);
   ok(await S.cards().count()===1,'pressing it brings the card back');
   await p.locator('#main .allowbox button',{hasText:'Allow'}).click();await p.waitForTimeout(600);
   ok(S.hits.length===1&&(await dom(p,'#main img')).length===1&&await S.cards().count()===0,'Allow: the image loads and the card goes');
   /* the yes is for this opening: opening the booklet again asks again, and nothing is requested */
   const n=S.hits.length;
   await S.open(text);
   ok(await S.cards().count()===1&&S.hits.length===n&&(await dom(p,'#main img')).length===0,'opened again: the card asks again, the image is a box, nothing new is requested');
   await p.reload();await p.waitForTimeout(600);
   const stored=await p.evaluate(()=>JSON.stringify([Object.keys(localStorage),Object.keys(sessionStorage)]).toLowerCase());
   ok(!/allow|site|yes/.test(stored.replace(/booklet\./g,'')),'nothing about a yes is in localStorage or sessionStorage: '+stored.slice(0,200));
   await S.close();});

  /* ============ 4. a site on the list gets the light card ============ */
  await sec(async()=>{const S=await scene();
   await S.open(mk('![a map](https://upload.wikimedia.org/wikipedia/commons/a/a9/Map.png) ![a sound](https://upload.wikimedia.org/wikipedia/commons/c/c8/Example.ogg)\n\nAnd ![x](https://i.imgur.com/x.mp3)'));
   const t=await S.cards().allInnerTexts();
   ok(t.length===2,'two sites: two cards ('+t.length+')');
   ok(t[0].startsWith('Note: This booklet loads 1 image and 1 audio file from upload.wikimedia.org, which is on our list of reliable sources. Do you want to allow them? upload.wikimedia.org will see when you open this booklet and from where.'),'a listed site, for kinds it is listed for: the light wording: '+JSON.stringify(t[0]));
   ok(t[1].startsWith('WARNING: This booklet loads 1 audio file from i.imgur.com,'),'a listed site for a kind it is not listed for (audio on an images-only site) gets the strong wording: '+JSON.stringify(t[1]));
   ok(S.hits.length===0,'the list changed the words and allowed nothing: no request');
   await S.close();});

  /* ============ 5. hostile addresses: no request, no element, even after the yes to everything ============ */
  await sec(async()=>{const hostile=[['js','javascript:alert(1)'],['data','data:image/png;base64,iVBORw0KGgo='],['blob','blob:https://evil.test/0000-1111'],['file','file:///etc/passwd.png'],
     ['proto','//evil.test/proto.png'],['http','http://evil.test/http.png'],['upper','HTTPS://EVIL.TEST/upper.png'],['user','https://user:pass@evil.test/user.png'],['user2','https://evil.test%2F@good.test/u.png'],
     ['user3','https://good.test@evil.test/u2.png'],['ip4','https://127.0.0.1/ip.png'],['ip4b','https://2130706433/ip2.png'],['ip4c','https://0x7f.0.0.1/ip3.png'],['ip4d','https://10.0.0.5/ip4.png'],
     ['ip6','https://[::1]/ip6.png'],['localhost','https://localhost/l.png'],['localhost2','https://app.localhost/l2.png'],['local','https://printer.local/loc.png'],['internal','https://db.internal/int.png'],
     ['port','https://evil.test:8443/port.png'],['port2','https://evil.test:443/port2.png'],['long','https://'+'a'.repeat(64)+'.test/long.png'],['long2','https://'+Array(40).fill('abcdefg').join('.')+'.test/long2.png'],
     ['dot','https://evil.test./dot.png'],['label','https://-evil.test/hy.png'],['under','https://ev_il.test/us.png'],['nonmedia','https://evil.test/page'],['nonmedia2','https://evil.test/page.html'],
     ['yt','https://www.youtube.com/watch?v=short'],['ytlist','https://www.youtube.com/playlist?list=PLabcdefghijk'],['vim','https://vimeo.com/channels/staffpicks/123'],['bslash','https://evil.test\\@good.test/bs.png']];
   const S=await scene();
   const lines=hostile.map(([k,u])=>`- ${k}: ![alt ${k}](${u})`).join('\n');
   await S.open(mk(lines+'\n\nMarkup in the alt text: ![<img src=https://evil.test/alt-markup.png onerror=alert(1)>](https://good.test/ok1.png) and an address in it: ![https://evil.test/in-alt.png](https://good.test/ok2.png)\n\nThe one good one: ![fine](https://good.test/fine.png)'));
   const p=S.p;
   /* say yes to everything the page asks about */
   for(let i=0;i<8&&await S.cards().count();i++){await S.cards().first().locator('button',{hasText:'Allow'}).click();await p.waitForTimeout(250);}
   await p.waitForTimeout(700);
   const hosts=[...new Set(S.hits.map(h=>h.host))];
   ok(hosts.join(',')==='good.test','after the yes to everything asked, the only site any request went to is the good one: '+hosts.join(','));
   ok(S.hits.length===3&&S.hits.every(h=>/^https:\/\/good\.test\/(ok1|ok2|fine)\.png$/.test(h.url)),'and it was asked for exactly its three images (the control: this check can see a request): '+S.hits.map(h=>h.url).join(' '));
   const bad=S.all.filter(u=>!/^https:\/\/(booklet|good)\.test\//.test(u)&&!/^(data|blob):/.test(u));
   ok(bad.length===0,'no request of any kind, failed or not, went to any other address: '+bad.join(' '));
   const im=await dom(p,'#main img');
   ok(im.length===3&&im.every(i=>/^https:\/\/good\.test\//.test(i.src)),'only the three good images became elements: '+im.length);
   ok(im.some(i=>i.alt==='<img src=https://evil.test/alt-markup.png onerror=alert(1)>')&&im.some(i=>i.alt==='https://evil.test/in-alt.png'),'markup and an address in the alt text are kept as the alt attribute\'s own text, nothing more');
   ok(await p.evaluate(()=>document.querySelectorAll('#main img[src*="evil"],#main [onerror]').length===0),'no element made from the alt text: none has evil.test in its src or an onerror attribute');
   ok(await p.evaluate(()=>document.querySelectorAll('#main audio,#main video,#main iframe,#main a[href*="evil"]').length===0),'no media, frame or link was made from a hostile address');
   const boxes=await p.evaluate(()=>[...document.querySelectorAll('#main .imgbox')].map(n=>n.innerText));
   ok(boxes.length>=hostile.length&&hostile.every(([k])=>boxes.some(t=>t.includes('alt '+k))),'every hostile address stays the quiet box, alt text and address as text ('+boxes.length+' boxes)');
   ok((await S.viols()).filter(v=>!/good\.test/.test(v)).length===0&&S.errs.length===0,'no policy violation and no page error: '+(await S.viols()).join('|')+S.errs.join('|'));
   await S.close();});

  /* ============ 6. the gate, address by address (the page's own function) ============ */
  await sec(async()=>{const S=await scene();await S.open(mk('x'));
   const g=a=>S.p.evaluate(a=>{const r=remoteSource(a);return r&&{url:r.url,site:r.site,kind:r.kind,src:r.embed&&r.embed.src,id:r.embed&&r.embed.id,ref:r.embed&&r.embed.referrer};},a);
   const yt='jNQXAC9IVRw',YT='https://www.youtube-nocookie.com/embed/'+yt,VM='https://player.vimeo.com/video/76979871';
   const want=[['https://www.youtube.com/watch?v='+yt,YT],['https://youtube.com/watch?v='+yt+'&t=30s&list=PLabc',YT],['https://www.youtube.com/watch?feature=share&v='+yt,YT],['https://youtu.be/'+yt+'?si=tracker',YT],
     ['https://www.youtube.com/embed/'+yt,YT],['https://www.youtube-nocookie.com/embed/'+yt+'?autoplay=1',YT],['https://m.youtube.com/watch?v='+yt,YT],['https://vimeo.com/76979871',VM],['https://player.vimeo.com/video/76979871?autoplay=1&h=abc',VM],['https://www.vimeo.com/76979871',VM]];
   for(const [a,w] of want){const r=await g(a);ok(!!r&&r.kind==='embed'&&r.src===w&&r.url===w,'the player address is built from the parsed id, nothing of the booklet\'s own: '+a+' -> '+(r&&r.src));}
   for(const a of ['https://www.youtube.com/watch?v=short','https://www.youtube.com/watch?v='+yt+'x','https://www.youtube.com/watch','https://www.youtube.com/watch?v=%20'+yt.slice(2),'https://youtu.be/'+yt+'/extra','https://www.youtube.com/embed/'+yt+'/x','https://www.youtube.com/@channel','https://vimeo.com/abc','https://vimeo.com/1234567890123','https://vimeo.com/channels/x/123','https://player.vimeo.com/video/12/3','https://www.youtube.com.evil.test/watch?v='+yt,'https://evil.test/embed/'+yt])
     ok(await g(a)===null,'not a player address, so a quiet box: '+a);
   const r=await g('https://i.imgur.com/Ab1.PNG?x=1#frag');ok(r&&r.kind==='image'&&r.site==='i.imgur.com','an image address is read by its extension in any case, the site is the host as written: '+JSON.stringify(r));
   ok((await g('https://cdn.example.org/a/b.OGG')).kind==='audio'&&(await g('https://cdn.example.org/a/b.webm')).kind==='video'&&(await g('https://CDN.Example.org/a.png')).site==='cdn.example.org','audio and video by extension; the host is lower-cased');
   ok(await g('https://cdn.example.org/a/b.mp3')!==null&&await g('https://xn--n3h.example/a.png')!==null,'a plain host name, and a punycode one, pass');
   await S.close();});

  /* ============ 7. the browser's policy, apart from the gate: frames ============ */
  await sec(async()=>{const S=await scene();await S.open(mk('x'));const p=S.p;
   const r=await p.evaluate(()=>new Promise(res=>{const v=[];document.addEventListener('securitypolicyviolation',e=>v.push(e.violatedDirective+' '+e.blockedURI));
     const f=(src)=>{const x=document.createElement('iframe');x.src=src;document.body.append(x);return x;};
     f('https://evil.test/embed/x');f('https://www.youtube-nocookie.com/embed/aaaaaaaaaaa');f('https://player.vimeo.com/video/1');f('https://www.youtube.com.evil.test/embed/x');f('http://www.youtube.com/embed/x');
     const o=document.createElement('img');o.src='https://tracker.test/built-by-script.gif';document.body.append(o);
     setTimeout(()=>res(v),1000);}));
   ok(r.filter(x=>/^frame-src/.test(x)).length===3&&r.some(x=>/frame-src https:\/\/evil\.test/.test(x))&&r.some(x=>/frame-src https:\/\/www\.youtube\.com\.evil\.test/.test(x))&&r.some(x=>/frame-src http:\/\/www\.youtube\.com/.test(x)),'the browser itself refuses a frame to any other site, a look-alike host and an http: player: '+JSON.stringify(r));
   ok(S.hits.filter(h=>/evil/.test(h.host)).length===0,'no request reached an unlisted frame address, a look-alike host or an http: player');
   ok(S.hits.some(h=>h.host==='www.youtube-nocookie.com')&&S.hits.some(h=>h.host==='player.vimeo.com'),'the named player origins are allowed by the policy (the stand-in player pages were asked for)');
   ok(S.hits.some(h=>h.host==='tracker.test'&&h.dest==='image'),'THE COST OF OPTION A, said plainly: an https image built by script is no longer stopped by the policy (it was requested). Only the renderer\'s own hashed scripts can run, and remoteSource is the one door for a booklet\'s address; the browser is no longer the backstop for images and media');
   await S.close();});

  /* ============ 8. embeds, end to end ============ */
  await sec(async()=>{const S=await scene();
   await S.open(mk('Watch: ![A talk](https://www.youtube.com/watch?v=jNQXAC9IVRw&t=30s) and ![Another](https://vimeo.com/76979871) and a link that is no player: ![no](https://www.youtube.com/channel/x)'));
   const p=S.p;
   const text=await S.cards().allInnerTexts();
   ok(text.length===2&&text[0].startsWith('Note: This booklet loads 1 video player from www.youtube-nocookie.com, which is on our list of reliable sources. Do you want to allow them? www.youtube-nocookie.com will see when you open this booklet and from where.')&&text[0].includes('and from where. The player runs inside a frame on this page.')&&text[1].includes('1 video player from player.vimeo.com')&&text[1].includes('and from where. The player runs inside a frame on this page.'),
     'the embed card is the card, naming the player\'s own host, plus the one new sentence about the frame: '+JSON.stringify(text));
   ok((await dom(p,'#main iframe')).length===0&&S.hits.length===0,'before the yes: no frame, no request');
   await p.locator('#main .allowbox[data-site="www.youtube-nocookie.com"] button',{hasText:'Allow'}).click();await p.waitForTimeout(500);
   ok((await dom(p,'#main iframe')).length===0&&S.hits.length===0,'after the yes, before the press: still no frame and no request');
   await p.getByRole('button',{name:'Load the player'}).first().click();await p.waitForTimeout(900);
   const fr=await dom(p,'#main iframe');
   ok(fr.length===1&&fr[0].src==='https://www.youtube-nocookie.com/embed/jNQXAC9IVRw'&&fr[0].sandbox==='allow-scripts allow-same-origin'&&fr[0].rp==='strict-origin-when-cross-origin'&&fr[0].allow===null&&fr[0].title==='A talk','after the press: one frame, at the address the page built from the id, sandboxed with allow-scripts allow-same-origin and nothing else, no allow attribute, titled by the alt text: '+JSON.stringify(fr));
   ok(S.hits.length===1&&S.hits[0].host==='www.youtube-nocookie.com'&&S.hits[0].url==='https://www.youtube-nocookie.com/embed/jNQXAC9IVRw','exactly one request, to the built address (no start time, no tracking part)');
   ok(S.hits[0].ref==='https://booklet.test/','YouTube\'s frame is sent the origin only (its player is reported to refuse no referrer; see EMBED_PLAYERS): '+S.hits[0].ref);
   const inner=await p.frames().find(f=>/youtube-nocookie/.test(f.url()));
   const rr=inner?await inner.evaluate(()=>window.__r):null;
   ok(rr&&rr.ran===true&&rr.storage===true,'the stand-in player, which needs scripts and its own storage, runs under that sandbox: '+JSON.stringify(rr));
   ok(rr&&rr.top==='blocked'&&rr.popup==='blocked'&&S.hits.filter(h=>/escape/.test(h.host)).length===0&&p.url()===APP,'and cannot navigate the page, nor open a window: '+JSON.stringify(rr)+' '+p.url());
   await p.locator('#main .allowbox[data-site="player.vimeo.com"] button',{hasText:'Allow'}).click();await p.waitForTimeout(300);
   await p.getByRole('button',{name:'Load the player'}).click();await p.waitForTimeout(700);
   const vm=S.hits.find(h=>h.host==='player.vimeo.com');
   ok(vm&&vm.url==='https://player.vimeo.com/video/76979871'&&vm.ref===null,'Vimeo\'s frame, built from the id: no referrer');
   ok(await S.p.evaluate(()=>document.querySelectorAll('#main iframe').length)===2,'two frames in all: the channel address, which is no player, stayed a box');
   ok((await S.viols()).length===0&&S.errs.length===0,'no policy violation, no page error');
   await S.close();});
  /* the sandbox set is the fewest that runs the stand-in: take a flag away and it stops (so the test sees what each flag does) */
  await sec(async()=>{const S=await scene();await S.open(mk('x'));const p=S.p;
   await p.evaluate(async()=>{
     for(const [name,sb] of [['both','allow-scripts allow-same-origin'],['scriptsonly','allow-scripts'],['noscripts','allow-same-origin']]){
       const f=document.createElement('iframe');f.setAttribute('sandbox',sb);f.src='https://www.youtube-nocookie.com/embed/'+name;document.body.append(f);
       await new Promise(r=>f.addEventListener('load',r));}
     await new Promise(r=>setTimeout(r,300));});
   const got={};
   for(const f of p.frames().filter(f=>/youtube-nocookie/.test(f.url()))) got[f.url().split('/').pop()]=await f.evaluate(()=>JSON.stringify(window.__r)).catch(()=>'err');
   ok(/"ran":true/.test(got.both)&&/"storage":true/.test(got.both),'with both flags the stand-in player runs and keeps its own storage: '+got.both);
   ok(/"ran":true/.test(got.scriptsonly)&&/"storage":false/.test(got.scriptsonly),'without allow-same-origin it runs but loses its storage (a real player needs it): '+got.scriptsonly);
   ok(got.noscripts===undefined||got.noscripts==='undefined'||got.noscripts==='err','without allow-scripts it does not run at all: '+got.noscripts);
   await S.close();});

  /* ============ 9. the folder pick ============ */
  const PICKER=()=>{
    const files={'images/a.png':[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,248,15,4,0,9,251,3,253,227,85,242,156,0,0,0,0,73,69,78,68,174,66,96,130],
      'images/sub/b.png':[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,248,15,4,0,9,251,3,253,227,85,242,156,0,0,0,0,73,69,78,68,174,66,96,130],
      'images/fake.png':[1,2,3,4,5,6,7,8,9,10],'secret.png':[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,13,73,68,65,84,120,156,99,248,15,4,0,9,251,3,253,227,85,242,156,0,0,0,0,73,69,78,68,174,66,96,130]};
    const log=window.__pick={opts:null,calls:[]};
    const dir=(prefix)=>({kind:'directory',name:prefix||'root',
      async getDirectoryHandle(n,o){log.calls.push('dir '+prefix+n+(o&&o.create?' CREATE':''));if(o&&o.create) throw new Error('write');
        if(!Object.keys(files).some(k=>k.startsWith(prefix+n+'/'))){const e=new Error('nf');e.name='NotFoundError';throw e;}return dir(prefix+n+'/');},
      async getFileHandle(n,o){log.calls.push('file '+prefix+n+(o&&o.create?' CREATE':''));if(o&&o.create) throw new Error('write');
        if(!(prefix+n in files)){const e=new Error('nf');e.name='NotFoundError';throw e;}
        return {kind:'file',async getFile(){log.calls.push('read '+prefix+n);return new File([new Uint8Array(files[prefix+n])],n);},async createWritable(){log.calls.push('WRITE');throw new Error('write');}};},
      async removeEntry(){log.calls.push('REMOVE');}});
    window.showDirectoryPicker=async(o)=>{log.opts=JSON.stringify(o);return dir('');};};
  await sec(async()=>{const S=await scene(PICKER);
   await S.open(mk('Here ![in the folder](images/a.png) and ![deeper](images/sub/b.png) and ![gone](images/none.png) and ![not a picture](images/fake.png) and ![out](../secret.png) and ![out2](images/../secret.png) and ![abs](/etc/x.png)'));
   const p=S.p;
   let boxes=await p.evaluate(()=>[...document.querySelectorAll('#main .imgbox')].map(n=>n.innerText));
   ok((await dom(p,'#main img')).length===0&&boxes.length===7,'before the pick: seven boxes, no image ('+boxes.length+')');
   const asks=await p.locator('#main .imgbox button').allInnerTexts();
   ok(asks.length===4&&asks.every(t=>t==='Choose the booklet\'s folder'),'four names the page reads each offer the pick; the three it never reads (.., a leading /) offer none: '+asks.length);
   ok(boxes.filter(t=>/Choose the folder the booklet is in/.test(t)).length===4,'and say why the image is not shown');
   const n0=S.all.length;
   await p.locator('#main .imgbox button').first().click();await p.waitForTimeout(1200);
   const im=await dom(p,'#main img');
   ok(im.length===2&&im.every(i=>/^blob:/.test(i.src)),'after the pick: the two images in the folder are drawn, from blob: addresses: '+JSON.stringify(im.map(i=>(i.src||'').slice(0,40))));
   ok(await p.evaluate(()=>[...document.querySelectorAll('#main img')].every(i=>i.complete&&i.naturalWidth===1)),'and they decode');
   boxes=await p.evaluate(()=>[...document.querySelectorAll('#main .imgbox')].map(n=>n.innerText));
   ok(boxes.length===5&&boxes.some(t=>/none\.png/.test(t)&&/not found/.test(t))&&boxes.some(t=>/fake\.png/.test(t)&&/not the kind of image/.test(t)),'a name not in the folder says so; bytes that are no image say so');
   ok(boxes.some(t=>/\.\.\/secret\.png/.test(t))&&boxes.some(t=>/images\/\.\.\/secret\.png/.test(t))&&boxes.some(t=>/\/etc\/x\.png/.test(t)),'a name that leaves the folder stays a box');
   const pk=await p.evaluate(()=>window.__pick);
   ok(pk.opts==='{"mode":"read"}','the picker was asked for read mode: '+pk.opts);
   ok(!pk.calls.some(c=>/CREATE|WRITE|REMOVE/.test(c))&&pk.calls.every(c=>/^(dir|file|read) /.test(c)),'the page only looked up names and read: '+pk.calls.join(', '));
   ok(!pk.calls.some(c=>/secret|\.\./.test(c)),'no name that leaves the folder was asked of the folder: '+pk.calls.join(', '));
   ok(S.all.slice(n0).filter(u=>!/^(blob|data):/.test(u)).length===0&&S.hits.length===0,'no network request for any of it');
   await S.open(mk('Here ![in the folder](images/a.png)'));
   ok((await dom(p,'#main img')).length===0&&(await p.locator('#main .imgbox button').count())===1,'the folder is for this opening: opened again, the page asks for it again');
   await S.close();});
  await sec(async()=>{const S=await scene(()=>{try{delete window.showDirectoryPicker;}catch(e){}window.showDirectoryPicker=undefined;});
   await S.open(mk('Here ![in the folder](images/a.png)'));
   const t=await S.p.evaluate(()=>document.querySelector('#main .imgbox').innerText);
   ok(/this browser cannot give a page a folder to read/.test(t)&&(await S.p.locator('#main .imgbox button').count())===0,'with no picker the box stays and says why: '+JSON.stringify(t));
   await S.close();});

  /* ============ 10. a booklet file opened from disk ============ */
  await sec(async()=>{const S=await scene();
   await S.open(mk('![pic](https://pics.test/a.png)'),'file://'+HTML);
   ok(await S.cards().count()===1&&S.hits.length===0,'from a file on disk: the card is there and nothing was requested');
   await S.p.locator('#main .allowbox button',{hasText:'Allow'}).click();await S.p.waitForTimeout(600);
   ok(S.hits.length===1&&S.hits[0].ref===null&&(await dom(S.p,'#main img')).length===1,'after the yes the image loads, and no referrer is sent');
   await S.close();});

  await b.close();
  console.log(fails.length?('\n'+fails.length+' FAILED'):'\nremote source checks passed');
  process.exit(fails.length?1:0);
})().catch(e=>{console.log('FAIL crashed: '+(e&&e.stack||e));process.exit(1);});
