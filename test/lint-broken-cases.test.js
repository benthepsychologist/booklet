// Effects:
//   - reads: the shared cases
//   - writes: each case as a file in a new temporary folder
//   - runs: the linter
//   - deletes: that temporary folder
//
// The linter on the shared cases about words out of bounds and questions in callouts (engine/test/broken-cases.json), and on the
// checks it makes inside a callout in an activity as inside a group.
const fs=require("fs");
const os=require("os");
const path=require("path");
const assert=require("assert");
const {spawnSync}=require("child_process");
const R=__dirname+"/..";
const {cases}=JSON.parse(fs.readFileSync(R+"/engine/test/broken-cases.json","utf8"));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"lint-cases-"));
const lint=(name,lines)=>{
  const f=path.join(dir,name+".booklet.md");
  fs.writeFileSync(f,lines.join("\n")+"\n");
  const r=spawnSync("python3",[R+"/lint-booklet.py",f],{encoding:"utf8"});
  const said=k=>r.stdout.split("\n").filter(l=>l.startsWith(k)).map(l=>l.slice(l.indexOf(f)+f.length+2));
  return {errors:said("ERROR"),warns:said("warn")};
};
const lineOf=w=>Number((/^line (\d+):/.exec(w)||[])[1]);
let n=0;
for(const c of cases.filter(c=>c.text)){
  const r=lint(c.name,c.text);
  assert.deepStrictEqual(r.errors,[],c.name);
  if(c.name==="a-callout-outside-every-activity-is-markdown"){
    assert.strictEqual(r.warns.length,1,c.name+": "+r.warns);
    assert.ok(/is drawn as text, not read/.test(r.warns[0]),r.warns[0]);
  }else{
    assert.deepStrictEqual(r.warns.map(lineOf),c.notDrawn.map(x=>x[0]),c.name+": a warning at each line that is not drawn, and no other: "+r.warns);
    for(const w of r.warns) assert.ok(/outside every module and activity, so it is not drawn/.test(w),w);
  }
  n++;
}
assert.ok(n,"no case is written out");

const head=["---",'booklet: "0.21"',"title: Cases","lang: en","---","","> [!activity|a] A",""];
for(const kind of ["group","tip","note"]){
  const r=lint("inside-"+kind,[...head,"> [!"+kind+"] Box","> > [!choice|none] No options","","> [!"+kind+"] Box two","> > [!text] No id"]);
  assert.strictEqual(r.errors.length,2,kind+": "+r.errors);
  assert.ok(/no options under it/.test(r.errors[0])&&/has no id/.test(r.errors[1]),kind+": "+r.errors);
  n++;
}
const page=lint("page-in-a-tip",[...head,"> [!tip] Box","> > [!text|q] Q",">","> > [!page|p] P"]);
assert.deepStrictEqual(page.errors,[]);
assert.ok(page.warns.length===1&&/a `\[!page\]` line inside a `\[!tip\]` is drawn as text/.test(page.warns[0]),page.warns.join());
const act=lint("activity-in-a-tip",[...head,"> [!tip] Box","> > [!text|q] Q",">","> > [!activity|b] B"]);
assert.ok(act.errors.length===1&&/cannot go inside a `\[!tip\]`/.test(act.errors[0]),act.errors.join());
fs.rmSync(dir,{recursive:true,force:true});
console.log("linter on the broken cases: "+(n+2)+" checked");
