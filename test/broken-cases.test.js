// Effects:
//   - reads: the shared cases, the fixtures and booklet.html
//
// What booklet.html draws of the shared cases of broken notes (engine/test/broken-cases.json), so that what the file says is drawn
// or refused is what the web page does. A case is held here when it is a fixture file: the other cases are about words out of
// bounds and questions in callouts, which the web page does not do (SPEC section 13). Two cases of a repeated id are written out
// here by name: the web page reads them the older way.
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
/* a callout of any kind in an activity holds what a group holds, so the second id is claimed and the note is refused; in the web
   page a note or a tip holds Markdown only, so there is no second id and it opens the note (SPEC section 13) */
for(const name of ["data-id-in-a-note","question-id-in-a-tip"]){
  const c=cases.find(x=>x.name===name);
  assert.ok(c&&c.refused==="id",name+" is a shared case of a refused id");
  assert.strictEqual(A.parseFile(c.text.join("\n")+"\n").ok,true,name+": the web page reads it the older way, and opens it");
}
console.log("broken cases: "+n+" held to booklet.html");
