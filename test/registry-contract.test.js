// booklet-registry's build (build-registry.js) reads every module through this repo's own reader, so there is one reader,
// not two. It calls the built engine (parseBooklet, buildNav) and the compiler's modules (compile/design.js: endRows,
// design), and reads the front matter, the widget blocks and the widget lines off the engine's model. A registry that
// borrows the page instead calls test/harness.js's parseFile. This fails if either way stops reading a module.
// Run: node test/registry-contract.test.js      (Needs node and `npm run build`.)
const fs=require("fs"),path=require("path");
const A=require("./harness.js");
let fails=0;const chk=(name,ok,extra)=>{if(ok) console.log("  ok    "+name);else{fails++;console.log("  FAIL  "+name+(extra?" — "+extra:""));}};
const text=fs.readFileSync(path.join(__dirname,"fixtures","module-daily-journal.md"),"utf8");

chk("the harness exports parseFile",typeof A.parseFile==="function");
const R=typeof A.parseFile==="function"?A.parseFile(text):{};
chk("parseFile reads a registry-shaped module as one clean module",R.ok===true&&R.template&&(R.template.modules||[]).length===1,JSON.stringify(R.unread||null));

const unbuilt=require("../compile/built.js").problem();
chk("the build the registry's builder loads is there",!unbuilt,unbuilt);
if(!unbuilt){
  const E=require("../build/engine.js"),D=require("../compile/design.js");
  const book=E.parseBooklet(text,{answers:false});D.endRows(book);
  const design=D.design(book,E.buildNav(book,text),()=>null),mod=design.modules[0]||{};
  chk("the engine reads it as one clean module",book.ok===true&&design.modules.length===1,JSON.stringify(book.problems));
  chk("the module has the words a registry entry carries",["id","title","blurb"].every(k=>typeof mod[k]==="string"&&mod[k]!=="")&&typeof design.version==="string",JSON.stringify(mod).slice(0,200));
  chk("the engine hands over the front matter",typeof book.frontMatter.lang==="string"&&typeof book.frontMatter.version==="string",JSON.stringify(book.frontMatter));
  chk("the engine hands over widget blocks and each activity's segments",Array.isArray(book.widgets)&&book.activities.every(a=>Array.isArray(a.segments)));
}
console.log(fails?"\n"+fails+" FAILURES":"\nregistry contract checks passed");
process.exit(fails?1:0);
