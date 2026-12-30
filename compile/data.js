"use strict";
/* compile/data.js: the data files a booklet's fences name, read at build time (SPEC.md section 7).

   A fence `booklet data <file.json> [key.path]` takes its rows from a JSON file beside the booklet. The engine reads the
   fence; this file reads the JSON, once, when the page is built, and hands it to the engine's rules for what is found at the
   key path and how the fence's own labels lie over the file's.

   The file is read by the rules images are read by: a name of letters, digits, _ . / and - (at most 200 characters, no part
   empty or starting with a dot, ending .json), a real path that stays inside the booklet's own folder, a plain file of at
   most LINK_BYTES. A file that cannot be read, or whose rows are not rows, leaves a block with no rows: the page says so
   where the block is drawn, and the build goes on. A booklet given as text with no folder reads no data file at all: the
   process's own folder is never a booklet's.

   Effects: reads */
const fs=require("fs"),path=require("path");
const E=require("../build/engine.js"),W=require("../build/web.js");

const NAME_MAX=200;

/* a name beside the booklet: the relative path, or null when the rule refuses it */
function fileName(raw){
  const p=String(raw==null?"":raw);
  if(!p||p.length>NAME_MAX||p.charAt(0)==="/"||!/^[A-Za-z0-9_.\/-]+$/.test(p)||!p.endsWith(".json")) return null;
  if(p.split("/").some(x=>x===""||x.charAt(0)===".")) return null;
  return p;}

/* a key path's keys, as the renderer reads them (dataKeyPathOk): letters, digits, _ and - */
const keyOk=k=>/^[A-Za-z0-9_-]+$/.test(k);

/* the value at a path of keys: {ok, value} or {ok:false, why}. A key names a member of an object, never an item of a list. */
function at(root,keyPath){
  let v=root;
  for(const k of keyPath){
    if(!v||typeof v!=="object"||Array.isArray(v)||!own(v,k)) return {ok:false,why:"nothing at “"+keyPath.join(".")+"” in it"};
    v=v[k];}
  return {ok:true,value:v};}

/* One file, read once for the whole booklet (cached by name): {ok, json} or {ok:false, why}. */
function reader(dir,maxBytes){
  let root=null;try{if(dir!=null) root=fs.realpathSync(dir);}catch(e){root=null;}
  const cache=new Map();
  return rel=>{
    if(cache.has(rel)) return cache.get(rel);
    const got=(()=>{
      if(dir==null) return {ok:false,why:"no folder was given for the booklet, so no file beside it is read",code:"closed"};
      if(!root) return {ok:false,why:"the booklet's folder could not be read",code:"closed"};
      let real;try{real=fs.realpathSync(path.join(root,rel));}catch(e){return {ok:false,why:"no such file beside the booklet",code:"missing"};}
      if(!real.startsWith(root+path.sep)) return {ok:false,why:"the path leads outside the booklet's folder",code:"name"};
      let size;try{const s=fs.statSync(real);if(!s.isFile()) return {ok:false,why:"not a file",code:"missing"};size=s.size;}catch(e){return {ok:false,why:"no such file",code:"missing"};}
      if(size>maxBytes) return {ok:false,why:"larger than "+maxBytes+" bytes",code:"big"};
      try{return {ok:true,json:JSON.parse(fs.readFileSync(real,"utf8").replace(/^﻿/,""))};}catch(e){return {ok:false,why:"not JSON",code:"json"};}})();
    cache.set(rel,got);
    return got;};}

/* files(dir, blocks): the rows of each data block that names a file, by the engine's rules (dataRead, dataMerge), and what
   happened to each. Returns {list: [{src, key, id, ok, why?, rows?}], dataOf(block)}: `dataOf` is the block as a query takes it,
   its rows the file's where it names one and could be read, none where it could not. */
function files(dir,blocks){
  const read=reader(dir,W.LINK_BYTES),list=[],merged=new Map();
  for(const b of blocks){
    if(!b.file) continue;
    const src=b.file.name,key=b.file.path,rec={src,key,id:b.id,ok:false};
    const rel=fileName(src);
    if(!rel) rec.code="name",rec.why="the name is not one the renderer reads: letters, digits, _ . / and -, at most "+NAME_MAX+" characters, no part starting with a dot, ending .json";
    else{
      const f=read(rel);
      if(!f.ok){rec.why=f.why;rec.code=f.code;}
      else if(!E.dataKeyPathOk(key)) rec.code="path",rec.why="the key path “"+key+"” is not keys of letters, digits, _ and - joined by dots";
      else{
        const found=E.dataRead(b.file,f.json),got=E.dataMerge(found,{fields:b.fields,edits:b.edits,idFormat:b.idFormat,idPattern:b.idPattern});
        if("note" in got) rec.code=found.nopath?"path":"rows",rec.why=found.nopath?"nothing at “"+key+"” in it":found.bad?"what it finds there "+found.bad:got.note;
        else{
          /* a list nested past what the serializer holds is a block with no rows */
          try{JSON.stringify(got.data.rows);rec.ok=true;rec.rows=got.data.rows.length;merged.set(b,got.data);}
          catch(e){rec.code="rows";rec.why="it is nested too deeply to be written into the booklet";}}}}
    list.push(rec);}
  const dataOf=b=>{const d=merged.get(b)||b;
    return {rows:d.rows,fields:d.fields||undefined,edits:d.edits,...(b.file&&!merged.has(b)?{file:{name:b.file.name,path:b.file.path}}:{}),id:b.id,mod:b.module};};
  return {list,dataOf};}

module.exports={files,fileName,NAME_MAX};
