/*
 * compile/built.js: is what `npm run build` writes there, and newer than the source it is made from?
 *
 * The compiler and the registry's builder run the engine and the drawing from build/. Neither builds or installs anything:
 * with a file missing, or older than a source, they say which command to run and stop.
 *
 * Effects:
 *   - reads: build/ and the times of the sources it is made from
 */
"use strict";
const fs=require("fs"),path=require("path");

const ROOT=path.join(__dirname,"..");
const COMMAND="npm run build";
/* each built file, with the folders its sources are in */
const MADE={"engine.js":["engine/core","engine"],"web.js":["web","engine/core","engine"],"temml.js":["web/lib","web"]};
/* the files of one folder that a build reads: `engine` and `web` hold the build's own files beside their sources */
function sources(root,dir){
  let names;try{names=fs.readdirSync(path.join(root,dir),{withFileTypes:true});}catch(e){return [];}
  return names.filter(f=>f.isFile()&&(dir==="engine"?/\.ts$/:/\.(?:ts|mjs|js|json)$/).test(f.name)).map(f=>path.join(root,dir,f.name));}

/* problem(root): "" when the build is current, else why not, naming the command */
function problem(root){
  const base=root||ROOT;
  for(const [out,dirs] of Object.entries(MADE)){
    let made;try{made=fs.statSync(path.join(base,"build",out)).mtimeMs;}catch(e){return "build/"+out+" is not built: run `"+COMMAND+"` in "+base+" first";}
    for(const dir of dirs) for(const f of sources(base,dir)) if(fs.statSync(f).mtimeMs>made)
      return "build/"+out+" is older than "+path.relative(base,f)+": run `"+COMMAND+"` in "+base+" first";}
  return "";}

/* check(): throws the words of problem() */
function check(root){const why=problem(root);if(why) throw new Error(why);}

module.exports={problem,check,COMMAND};
