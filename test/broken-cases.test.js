// Effects:
//   - reads: the shared cases, the fixtures and booklet.html
//
// What booklet.html draws of the shared cases of broken notes (engine/test/broken-cases.json), so that what the file says is drawn
// or refused is what the web page does. A case is held here when it is a fixture file: the other cases are about words out of
// bounds and questions in callouts, which the web page does not do (SPEC section 13).
const fs=require("fs");
const P=require("./page.js");
const assert=require("assert");
const A=P.boot();
const {cases}=JSON.parse(fs.readFileSync(P.R+"/engine/test/broken-cases.json","utf8"));
const held=cases.filter(c=>c.file);
assert.ok(held.length,"no case is a fixture file");
let n=0;
for(const c of held){
  const r=A.parseFile(fs.readFileSync(P.R+"/"+c.file,"utf8"));
  if(c.refused==="marker"){
    assert.strictEqual(r.ok,false,c.name+": the web page refuses it");
    assert.ok(JSON.stringify(r).includes("notBooklet"),c.name+": as not a booklet it reads");
  }else if(c.refused==="id"){
    assert.strictEqual(r.ok,false,c.name+": the web page refuses it");
    assert.ok(r.refused.length,c.name+": and says why");
  }else{
    assert.strictEqual(r.ok,true,c.name+": "+JSON.stringify(r.refused));
    const drawn=r.template.modules.flatMap(m=>m.activities).flatMap(a=>a.pages).flatMap(p=>p.blocks).filter(b=>b.id&&!/^md\d+$/.test(b.id)).map(b=>b.id);
    assert.deepStrictEqual(drawn,c.questions,c.name+": the questions drawn");
    const lines=r.unread.flatMap(u=>u.args).filter(a=>a&&a.code==="line").map(a=>a.args[0]);
    for(const [line] of c.notDrawn) assert.ok(lines.includes(line),c.name+": line "+line+" is reported: "+JSON.stringify(r.unread));
  }
  n++;
}
console.log("broken cases: "+n+" held to booklet.html");
