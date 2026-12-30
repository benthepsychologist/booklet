/*
 * compile/renderer.js: what the drawing asks of the format and of the look, from the engine, web/ and design.js.
 *
 * draw.js, views.js, diagrams.js and compile.js are handed the object load() returns: `R`, the engine's names, the drawing's
 * (web/) and the lookups over the model being drawn (design.js), with `R.linkHooks`, `R.registries` and `R.figureHooks`
 * reading the design last given to setBook; `M`, the Markdown drawing; the formula library; the icons; the query pipeline;
 * the theme; and the fonts.
 *
 * Effects:
 *   - reads: build/, art/icons/ and web/fonts/
 */
"use strict";
const fs=require("fs"),path=require("path");
const B=require("./built.js");
B.check();
const E=require("../build/engine.js"),W=require("../build/web.js"),temml=require("../build/temml.js");
const H=require("./html.js"),D=require("./design.js"),READ=require("./read.js");

const ROOT=path.join(__dirname,"..");

/* the line icons, by name: each drawing in art/icons/ */
function icons(){const out=Object.create(null),dir=path.join(ROOT,"art","icons");
  for(const f of fs.readdirSync(dir).sort()) if(f.endsWith(".svg")) out[f.slice(0,-4)]=W.iconBody(fs.readFileSync(path.join(dir,f),"utf8"));
  return out;}
/* the font faces, with their bytes, and the licence text that goes beside them */
function fonts(){const dir=path.join(ROOT,"web","fonts");
  return {faces:W.FONT_FACES.map(f=>({...f,bytes:fs.readFileSync(path.join(dir,f.name))})),
    licence:"The two font families beside this file are the Booklet renderer's own faces, as the Booklet compiler carries them,\n"
      +"unmodified.\n\n"+fs.readFileSync(path.join(dir,"LICENSE.txt"),"utf8").replace(/\n+$/,"")+"\n"};}

function load(){
  let book=null,tag="en";
  W.setDrawing({el:H.el,linkHooks:scope=>D.linkHooks(book,scope),moduleLinkNode:(target,kids)=>({__module:{target,kids}})});
  const R={...E,...W,...D,
    linkHooks:scope=>D.linkHooks(book,scope),
    registries:mod=>D.registries(book,mod),
    figureHooks:scope=>({embed:t=>{const f=D.figureNamed(book,scope,t);return f?{__figure:f}:null;}})};
  return {R,M:{mdNodes:W.mdNodes,renderInline:W.renderInline,textOf:W.textOf,isModuleLink:W.isModuleLink},temml,icons:icons(),
    setBook:d=>{book=d;},
    setLang:l=>{tag=String(l||"en");W.setLang(tag);},
    /* a data block's query: null when it draws no rows, else {as, set, groups, roles, cols, tree, lead, ask}. `asks`: the activity's
       questions asked for each row of the block */
    queryView:(b,scope,asks)=>W.viewData(W.dataSet(b.data),{...(b.view||{}),fields:b.fields},String(scope||""),asks||[]),
    /* a booklet's own look: what the drawing works out of its theme block over the four base tables, as plain data */
    themeOf:spec=>JSON.parse(JSON.stringify(W.themeDerive(spec,name=>W.BASE_THEMES[name]||null))),
    fonts,
    parse:(text,opts)=>READ.parse(text,opts)};}

module.exports={load};
