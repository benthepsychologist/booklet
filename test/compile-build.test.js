// Effects:
//   - reads: compile/, engine/, web/, art/ and build/
//   - writes: a copy of them and a made-up booklet in a new temporary folder, and what the compiler makes there
//   - runs: the compiler
//   - deletes: that temporary folder
//
// The compiler with no build, or one older than its source: it exits with an error that names the command and writes
// nothing; with the build back it compiles. Run on a copy of what the command reads, so the repo's own build is left alone.
// Run: node test/compile-build.test.js      (Needs node and `npm run build`.)
"use strict";
const fs=require("fs"),path=require("path"),os=require("os"),cp=require("child_process");
const R=path.join(__dirname,"..");
let fails=0;const chk=(name,ok,extra)=>{if(ok) console.log("  ok    "+name);else{fails++;console.log("  FAIL  "+name+(extra?" — "+extra:""));}};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"compile-build-"));
try{
  for(const d of ["compile","engine/core","web","art","build"]) fs.cpSync(path.join(R,d),path.join(tmp,d),{recursive:true,preserveTimestamps:true});
  for(const f of fs.readdirSync(path.join(R,"engine"),{withFileTypes:true}).filter(f=>f.isFile()))
    fs.cpSync(path.join(R,"engine",f.name),path.join(tmp,"engine",f.name),{preserveTimestamps:true});
  const note=path.join(tmp,"note.booklet.md");
  fs.writeFileSync(note,"---\nbooklet: \"0.21\"\ntitle: A note\nlang: en\n---\n\n> [!activity|a] A\n\nWords.\n");
  const run=out=>cp.spawnSync(process.execPath,[path.join(tmp,"compile","compile.js"),"--no-browser","--out",path.join(tmp,out),note],{encoding:"utf8"});
  const refuses=(name,out,why)=>{const r=run(out),said=r.stdout+r.stderr;
    chk(name+": it exits with an error that says what is wrong and names the command",r.status!==0&&why.test(said)&&said.includes("`npm run build`"),r.status+" "+said.slice(0,400));
    chk(name+": nothing is written",!fs.existsSync(path.join(tmp,out)));};

  chk("with the build it compiles",run("out-first").status===0);
  const built=path.join(tmp,"build");
  fs.renameSync(built,built+"-aside");
  refuses("with no build","out-none",/is not built/);
  fs.renameSync(built+"-aside",built);
  for(const source of ["web/theme.ts","engine/core/reader.ts"]){
    const file=path.join(tmp,source),was=fs.statSync(file),later=new Date(Date.now()+60000);
    fs.utimesSync(file,later,later);
    refuses("with "+source+" newer than the build","out-stale",/is older than/);
    fs.utimesSync(file,was.atime,was.mtime);
  }
  chk("with the build current again it compiles",run("out-after").status===0&&fs.existsSync(path.join(tmp,"out-after","note","index.html")));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log(fails?"\n"+fails+" FAILURES":"compiler build checks passed");
process.exit(fails?1:0);
