// tools/check-sources.js, the vetted-list checker (renderer 0.21). The checker is not part of the renderer; this test runs it against a stand-in
// server on this machine (plain http, which the tool takes only with --allow-http), never against the real internet. The stand-in serves a good
// image, a redirect to another host, a wrong type, a 404, a player page that allows framing, one with X-Frame-Options: DENY and one whose
// frame-ancestors is 'self'. It also checks the list is read out of booklet.html, and that the real list has a sample of every kind each entry names.
// Run: node test/check-sources.test.js      (Needs node; nothing to install.)
const http=require("http"),fs=require("fs"),path=require("path"),cp=require("child_process");
const C=require("../tools/check-sources.js");
let fails=0;const chk=(n,ok,d)=>{if(!ok)fails++;console.log((ok?"  ok    ":"  FAIL  ")+n+(d!==undefined&&!ok?"   → "+d:""));};
const FILE=path.join(__dirname,"..","booklet.html"),TOOL=path.join(__dirname,"..","tools","check-sources.js");
/* the list, as the renderer carries it */
const list=C.readList(FILE);
chk("the list is read out of booklet.html: the five entries Ben settled on (2026-11-12), each with a site, kinds, a reason and a sample",list.length===5&&list.every(e=>e.site&&Array.isArray(e.kinds)&&e.why&&[].concat(e.sample).length>0),JSON.stringify(list.map(e=>e.site)));
chk("it names the two file hosts and the three player hosts, and not archive.org or Unsplash (dropped 2026-11-12: the checker found their addresses unusable)",["upload.wikimedia.org","i.imgur.com","www.youtube-nocookie.com","www.youtube.com","player.vimeo.com"].every(s=>list.some(e=>e.site===s))&&!list.some(e=>e.site==="archive.org"||e.site==="images.unsplash.com"));
chk("every address in it is https and on its entry's own host",list.every(e=>[].concat(e.sample).every(s=>{const u=new URL(typeof s==="string"?s:s.url);return u.protocol==="https:"&&u.hostname===e.site;})));
chk("every kind an entry names has a sample of that kind that the checker can place (the real list is not fetched here)",list.every(e=>e.kinds.every(k=>[].concat(e.sample).some(s=>(typeof s==="string"?C.kindOf(s):s.kind)===k))),"the real list is not fetched here");
chk("the checker never ships in the renderer: booklet.html does not mention it, and holds no fetch of its own for the list",!/check-sources/.test(fs.readFileSync(FILE,"utf8").replace(/\/\*[\s\S]*?\*\//g,"")));
(async()=>{
  const srv=http.createServer((q,r)=>{
    const u=q.url,h={"content-type":"text/html"};
    if(u==="/ok.png"){r.writeHead(200,{"content-type":"image/png"});return r.end("x");}
    if(u==="/redir.png"){r.writeHead(302,{location:"http://localhost:"+srv.address().port+"/ok.png"});return r.end();}
    if(u==="/wrong.png"){r.writeHead(200,h);return r.end("<p>no</p>");}
    if(u==="/embed/ok"){r.writeHead(200,h);return r.end("<p>player</p>");}
    if(u==="/embed/deny"){r.writeHead(200,{...h,"x-frame-options":"DENY"});return r.end("p");}
    if(u==="/embed/same"){r.writeHead(200,{...h,"x-frame-options":"SAMEORIGIN"});return r.end("p");}
    if(u==="/embed/anc"){r.writeHead(200,{...h,"content-security-policy":"default-src 'none'; frame-ancestors 'self'"});return r.end("p");}
    if(u==="/embed/anc-ok"){r.writeHead(200,{...h,"content-security-policy":"frame-ancestors https:"});return r.end("p");}
    r.writeHead(404,h);r.end("nf");});
  await new Promise(r=>srv.listen(0,"127.0.0.1",r));
  const B="http://127.0.0.1:"+srv.address().port,site="127.0.0.1";
  const run=async(entries,extra)=>C.check(entries,{allowHttp:true,...(extra||{})});
  const E=(s,kinds)=>({site,kinds:kinds||["image"],why:"t",sample:s});
  let r=await run([E([B+"/ok.png"])]);
  chk("a good image: reachable, same host, right type: no problem",r.rows.length===1&&r.rows[0].problems.length===0&&r.rows[0].status===200&&r.rows[0].type==="image/png"&&r.entry.length===0,JSON.stringify(r));
  r=await run([E([B+"/redir.png"])]);
  chk("a redirect to another host fails, naming the hosts it passed",r.rows[0].problems.some(p=>/ends at another host: 127\.0\.0\.1 -> localhost/.test(p)),JSON.stringify(r.rows[0].problems));
  r=await run([E([B+"/wrong.png"])]);
  chk("a file served as text/html when it is an image fails",r.rows[0].problems.some(p=>/serves text\/html, not image/.test(p)),JSON.stringify(r.rows[0].problems));
  r=await run([E([B+"/gone.png"])]);
  chk("a 404 fails",r.rows[0].problems.some(p=>/answered 404/.test(p)),JSON.stringify(r.rows[0].problems));
  r=await run([E(["http://127.0.0.1:1/x.png"])]);
  chk("an address that does not answer fails as not reachable",r.rows[0].problems.some(p=>/not reachable/.test(p)),JSON.stringify(r.rows[0].problems));
  r=await run([E([B+"/ok.png"])],{});
  const rr=await C.check([E([B+"/ok.png"])],{});
  chk("without --allow-http an http address is refused, not fetched",rr.rows[0].problems.some(p=>/not reachable: not an https address/.test(p)),JSON.stringify(rr.rows[0].problems));
  r=await run([E([{url:B+"/embed/ok",kind:"embed"}],["embed"])]);
  chk("a player page that allows framing passes",r.rows[0].problems.length===0&&r.rows[0].kind==="embed",JSON.stringify(r.rows[0].problems));
  for(const [p,w] of [["/embed/deny",/X-Frame-Options: deny/],["/embed/same",/X-Frame-Options: sameorigin/],["/embed/anc",/frame-ancestors 'self'/]]){
    r=await run([E([{url:B+p,kind:"embed"}],["embed"])]);
    chk("a player page with "+p.slice(7)+" will not be framed, and fails",r.rows[0].problems.some(x=>w.test(x)),JSON.stringify(r.rows[0].problems));}
  r=await run([E([{url:B+"/embed/anc-ok",kind:"embed"}],["embed"])]);
  chk("frame-ancestors https: allows it",r.rows[0].problems.length===0,JSON.stringify(r.rows[0].problems));
  r=await run([E([B+"/ok.png"],["image","audio"])]);
  chk("an entry that names a kind it has no sample of fails",r.entry.some(p=>/no sample of kind audio/.test(p)),JSON.stringify(r.entry));
  r=await run([E([B+"/ok.png"],["audio"])]);
  chk("a sample of a kind the entry does not name fails",r.rows[0].problems.some(p=>/kind image is not one the entry names/.test(p)),JSON.stringify(r.rows[0].problems));
  /* the command: reads a list from a file, prints a table, exits 1 on a failure and 0 when all is well */
  const tmp=fs.mkdtempSync(path.join(require("os").tmpdir(),"chk-")),good=path.join(tmp,"good.json"),bad=path.join(tmp,"bad.json");
  fs.writeFileSync(good,JSON.stringify([E([B+"/ok.png"])]));fs.writeFileSync(bad,JSON.stringify([E([B+"/ok.png",B+"/wrong.png"])]));
  const run2=f=>new Promise(res=>cp.execFile(process.execPath,[TOOL,"--list",f,"--allow-http"],(e,out)=>res({code:e?e.code:0,out})));
  const g=await run2(good),b=await run2(bad);
  chk("the command exits 0 and prints a table when every sample passes",g.code===0&&/site\s+kind\s+status\s+host\s+type\s+result/.test(g.out)&&/all ok/.test(g.out)&&/A person still judges/.test(g.out),g.out);
  chk("and exits 1, naming the failure, when one does not",b.code===1&&/FAIL/.test(b.out)&&/serves text\/html/.test(b.out),b.out);
  const m=await new Promise(res=>cp.execFile(process.execPath,[TOOL,"--list",path.join(tmp,"none.json")],(e)=>res(e?e.code:0)));
  chk("and exits 2 when it cannot read the list",m===2,m);
  fs.rmSync(tmp,{recursive:true,force:true});srv.close();
  console.log(fails?"\n"+fails+" FAILURES":"\nsource checker checks passed");process.exit(fails?1:0);
})();
