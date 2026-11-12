#!/usr/bin/env node
// tools/check-sources.js: goes out to the network and tests every site on the renderer's vetted list (VETTED_SOURCES in booklet.html).
//
// THIS IS NOT PART OF THE RENDERER. The renderer never fetches anything for this list and never contains code that does; the list only
// changes the words of a card (design note 2026-11-12, decision 4; Ben: "make sure something goes out and checks them"). This is a tool a
// person or CI runs: `node tools/check-sources.js`. It uses node's own https and nothing else.
//
// For each entry's sample addresses it checks, over https and with no cookies:
//   reachable      the sample answers 200 (redirects are followed by hand, at most 5 hops, https only)
//   same host      the address it ends at is on the entry's own host. A redirect to another host fails, because the card names one
//                  site and the browser would follow the redirect to another that the reader was never asked about
//   content type   the type it serves matches the sample's kind (image/*, audio/* or video/*; text/html for a player)
//   framing        for a player page: no X-Frame-Options of DENY or SAMEORIGIN, and no frame-ancestors that leaves out every site
//   coverage       every kind the entry names (image, audio, video, embed) has a sample of that kind
// It prints a table and exits 1 if anything fails (2 if it could not read the list).
//
// WHAT IT DOES NOT DO: a person still judges a site's terms of use, its tracking and whether it is fit for the people who open
// a booklet. A passing run says the address answers as the list claims, on the day it ran, and nothing more. A site can change that
// tomorrow, so run it before a release and now and then.
//
// Options: --file <booklet.html>  read the list from this renderer (default: ../booklet.html)
//          --list <list.json>     read the list from a JSON file instead (the same objects: site, kinds, why, sample)
//          --allow-http           let a sample be http://, for a stand-in server on this machine (test/check-sources.test.js); never needed for a real run
//          --timeout <ms>         per request (default 15000)
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm");
const EXT={png:"image",jpg:"image",jpeg:"image",gif:"image",webp:"image",svg:"image",mp3:"audio",m4a:"audio",ogg:"audio",opus:"audio",wav:"audio",flac:"audio","3gp":"audio",mp4:"video",webm:"video",mov:"video",mkv:"video",ogv:"video"};
/* the vetted list, read out of the renderer's own text: the one copy */
function readList(file){
  const t=fs.readFileSync(file,"utf8"),a=t.indexOf("const VETTED_SOURCES=["),b=a<0?-1:t.indexOf("];\nconst vettedFor",a);
  if(a<0||b<0) throw new Error("no VETTED_SOURCES list found in "+file);
  return vm.runInNewContext("("+t.slice(a+"const VETTED_SOURCES=".length,b+1)+")",{},{timeout:1000});}
const kindOf=u=>{const p=new URL(u),e=/\.([A-Za-z0-9]+)$/.exec(p.pathname.split("/").pop());
  if(e&&EXT[e[1].toLowerCase()]) return EXT[e[1].toLowerCase()];
  if(/^(www\.youtube(-nocookie)?\.com|player\.vimeo\.com)$/.test(p.hostname)&&/^\/(embed|video)\//.test(p.pathname)) return "embed";
  return null;};
/* one request: status, headers, no body kept. Injected in tests as opts.get. */
function getOnce(url,opts){return new Promise((resolve,reject)=>{
  const u=new URL(url),mod=u.protocol==="https:"?require("https"):u.protocol==="http:"&&opts.allowHttp?require("http"):null;
  if(!mod) return reject(new Error("not an https address: "+url));
  const req=mod.request(u,{method:"GET",headers:{"user-agent":"booklet-check-sources/1","accept":"*/*"},timeout:opts.timeout||15000},res=>{
    res.destroy();resolve({status:res.statusCode,headers:res.headers});});
  req.on("timeout",()=>req.destroy(new Error("timed out")));req.on("error",reject);req.end();});}
/* follow redirects by hand: where it ends, and every host it passed */
async function follow(url,opts){const get=opts.get||getOnce,hosts=[new URL(url).hostname];let cur=url;
  for(let i=0;i<6;i++){
    const r=await get(cur,opts);
    if(r.status>=300&&r.status<400&&r.headers.location){cur=new URL(r.headers.location,cur).href;hosts.push(new URL(cur).hostname);continue;}
    return {status:r.status,headers:r.headers,final:cur,hosts};}
  throw new Error("more than 5 redirects");}
const typeOk=(kind,type)=>{type=String(type||"").split(";")[0].trim().toLowerCase();
  if(kind==="image") return /^image\//.test(type);
  if(kind==="audio") return /^audio\//.test(type)||type==="application/ogg"||type==="video/ogg"||type==="application/octet-stream";
  if(kind==="video") return /^video\//.test(type)||type==="application/octet-stream";
  if(kind==="embed") return type==="text/html";
  return false;};
/* does the page allow itself to be framed by an unnamed site? */
function framing(h){const xfo=String(h["x-frame-options"]||"").toLowerCase().trim(),csp=String(h["content-security-policy"]||"");
  if(/^(deny|sameorigin)/.test(xfo)) return "X-Frame-Options: "+xfo;
  const m=/frame-ancestors([^;]*)/i.exec(csp);
  if(m){const v=m[1].trim().toLowerCase();if(v==="'none'"||v==="'self'"||(!/\*|https:/.test(v)&&!/\s/.test(v)&&v!=="")) return "frame-ancestors "+v;}
  return "";}
/* the whole check: rows of {site, sample, kind, status, host, type, frame, problems[]} and a list of entry-level problems */
async function check(list,opts){opts=opts||{};const rows=[],entry=[];
  for(const e of list){
    const kinds=new Set();
    for(const x of [].concat(e.sample||[])){
      /* a sample is an address, whose kind the address says (an extension, or a player's path), or {url, kind} for one that cannot say */
      const s=typeof x==="string"?x:x.url,row={site:e.site,sample:s,kind:typeof x==="string"?kindOf(s):x.kind,status:"",host:"",type:"",frame:"",problems:[]};rows.push(row);
      if(row.kind===null){row.problems.push("the address names no kind (no extension the renderer reads, no player path), so a booklet could not use an address like it");continue;}
      kinds.add(row.kind);
      if(!(e.kinds||[]).includes(row.kind)) row.problems.push("kind "+row.kind+" is not one the entry names");
      let r;try{r=await follow(s,opts);}catch(x){row.problems.push("not reachable: "+x.message);continue;}
      row.status=r.status;row.host=new URL(r.final).hostname;row.type=String(r.headers["content-type"]||"").split(";")[0].trim();
      if(r.status!==200) row.problems.push("answered "+r.status);
      if(row.host!==e.site) row.problems.push("ends at another host: "+r.hosts.join(" -> "));
      else if(r.hosts.some(h=>h!==e.site)) row.problems.push("passes through another host: "+r.hosts.join(" -> "));
      if(r.status===200&&!typeOk(row.kind,row.type)) row.problems.push("serves "+(row.type||"no type")+", not "+row.kind);
      if(row.kind==="embed"){row.frame=framing(r.headers);if(row.frame) row.problems.push("will not be framed: "+row.frame);}}
    for(const k of e.kinds||[]) if(!kinds.has(k)) entry.push(e.site+": no sample of kind "+k);}
  return {rows,entry};}
function table(res){const cols=["site","kind","status","host","type","result"],w=cols.map(c=>c.length);
  const cells=res.rows.map(r=>[r.site,r.kind||"?",String(r.status||"-"),r.host||"-",r.type||"-",r.problems.length?"FAIL":"ok"]);
  cells.forEach(r=>r.forEach((c,i)=>{w[i]=Math.max(w[i],Math.min(c.length,40));}));
  const line=r=>r.map((c,i)=>(c.length>40?c.slice(0,39)+"…":c).padEnd(w[i])).join("  ").trimEnd();
  const out=[line(cols),line(w.map(n=>"-".repeat(n)))].concat(cells.map(line));
  res.rows.forEach(r=>r.problems.forEach(p=>out.push("  FAIL "+r.site+" "+r.sample+"\n       "+p)));
  res.entry.forEach(p=>out.push("  FAIL "+p));
  return out.join("\n");}
module.exports={readList,check,table,follow,framing,typeOk,kindOf};
if(require.main===module){
  const a=process.argv.slice(2),arg=n=>{const i=a.indexOf(n);return i>=0?a[i+1]:null;};
  const opts={allowHttp:a.includes("--allow-http"),timeout:+arg("--timeout")||15000};
  let list;try{list=arg("--list")?JSON.parse(fs.readFileSync(arg("--list"),"utf8")):readList(arg("--file")||path.join(__dirname,"..","booklet.html"));}
  catch(e){console.error("could not read the list: "+e.message);process.exit(2);}
  check(list,opts).then(res=>{console.log(table(res));
    const bad=res.rows.filter(r=>r.problems.length).length+res.entry.length;
    console.log("\n"+res.rows.length+" sample(s) over "+list.length+" site(s): "+(bad?bad+" problem(s)":"all ok")+". A person still judges each site's terms and tracking.");
    process.exit(bad?1:0);}).catch(e=>{console.error(e&&e.stack||e);process.exit(2);});}
