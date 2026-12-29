// Effects:
//   - reads: booklet.html
//
// booklet.html's main script, woken in a Node context of its own, for the tests that hold web/ and the compiler to the page.
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm");
const PAGE=path.join(__dirname,"..","booklet.html");

// what the main script touches as it loads, and nothing that reaches outside
function stub(ids){
  const mk=tag=>({tagName:tag,children:[],attrs:{},style:{},value:"",_text:"",dataset:{},
    classList:{add(){},remove(){},toggle(){},contains(){return false;}},
    setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},hasAttribute(k){return k in this.attrs;},
    getAttribute(k){return k in this.attrs?this.attrs[k]:null;},addEventListener(){},removeEventListener(){},
    append(...k){this.children.push(...k);},prepend(){},remove(){},removeChild(x){return x;},insertBefore(x){return x;},
    querySelector(){return null;},querySelectorAll(){return [];},focus(){},click(){},
    get textContent(){return this._text;},set textContent(v){this._text=String(v);},get innerHTML(){return "";},set innerHTML(v){this.children=[];}});
  const held={},mem={};
  const document={createElement:mk,createElementNS:(ns,t)=>mk(t),createTextNode:t=>({nodeType:3,textContent:String(t)}),
    getElementById:id=>ids.has(id)?(held[id]||(held[id]=mk("div"))):null,
    querySelector:()=>null,
    querySelectorAll:sel=>sel==='symbol[id^="bi-"]'?[...ids].filter(i=>i.startsWith("bi-")).map(id=>({id})):[],
    addEventListener(){},removeEventListener(){},body:mk("body"),head:mk("head"),documentElement:mk("html"),readyState:"complete",title:""};
  const localStorage={getItem:k=>k in mem?mem[k]:null,setItem:(k,v)=>{mem[k]=String(v);},removeItem:k=>{delete mem[k];},
    clear:()=>{for(const k in mem) delete mem[k];},get length(){return Object.keys(mem).length;},key:i=>Object.keys(mem)[i]||null};
  const noop=()=>0;
  const window={addEventListener(){},removeEventListener(){},scrollTo(){},matchMedia:()=>({matches:false,addEventListener(){},addListener(){}}),
    location:{href:"about:blank",protocol:"about:",hostname:"",origin:"null",hash:"",search:""},innerWidth:1280,innerHeight:800};
  return {document,window,localStorage,navigator:{language:"en",languages:["en"]},
    setTimeout:noop,clearTimeout:noop,setInterval:noop,clearInterval:noop,requestAnimationFrame:noop,queueMicrotask:noop,
    TextDecoder,TextEncoder,URL,console:{log(){},warn(){},error(){},info(){}},
    Blob:class{},FileReader:class{readAsText(){}}};}

/* load(file): {html, run(source), set(name, value)}. `run` evaluates source in the page's context; `set` puts a value there. */
function load(file=PAGE){
  const html=fs.readFileSync(file,"utf8");
  const main=html.split("<script>\n")[1].split("\n</script>")[0];
  const body=html.slice(html.indexOf("<body>"),html.indexOf("<script>\n"));
  const ctx=vm.createContext(stub(new Set([...body.matchAll(/id="([^"]+)"/g)].map(m=>m[1]))));
  ctx.globalThis=ctx;ctx.self=ctx;
  vm.runInContext(main,ctx,{filename:"booklet.html (main script)"});
  return {html,run:source=>vm.runInContext(source,ctx),set:(name,value)=>{ctx.__value=value;vm.runInContext(name+"=__value",ctx);}};}

module.exports={load};
