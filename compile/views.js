"use strict";
/* compile/views.js: a query over a data block, drawn as plain HTML and SVG (SPEC.md sections 6 and 7).

   The query pipeline in web/query.ts decides what a view shows: renderer.js hands a data block's query to it (dataSet,
   viewData: the default view, `limit:`, `group:`, the nested list's tree, the roles each view reads and the fields it
   shows). This file draws that, and decides only the markup.
   Nothing is computed here beyond what a picture needs: a chart's scale comes from the renderer's own niceScale and
   lineDomain, its labels from thinLabels, a number is written as the renderer writes it (fmtNum).

   The markup contract every view keeps, for the script that sorts and filters (the markup contract between views.js and reading-views.js):
     - the view's container carries data-bk-view="table|list|cards|tiles|bars|line";
     - each row inside it carries data-bk-row (a table's <tr>, a list's <li> or, in a nested list, the <summary> of a row
       that has children, a card, a tile, a bar's <li>). A line chart has no row element of its own (it plots its rows in
       order, and the renderer neither sorts nor filters it); its numbers are in a table that is not tagged;
     - each value inside a row carries data-bk-col="<the field's name>", and its text is the value. A table's headings
       carry the same name.
   A view is plain HTML and SVG. Text is always text (html.js escapes it); a value from the data is never read as Markdown
   or HTML. The SVG a chart makes is built here from numbers, never from a booklet's text: the only words in it are its
   labels, written as text. Colours and strokes are the stylesheet's (the bk-ch-* classes), never an attribute. */
const H=require("./html.js");
const {el}=H;

/* A number is drawn only if it is a finite one: data of 1e-300 or 1e300 has no scale a picture can use, and a "NaN" or an
   "Infinity" in an attribute is never written. What cannot be drawn is left out of the picture; the numbers stay in the table. */
const fin=Number.isFinite;
const BIG=1e15;
/* a number as short text: two decimals at most, no exponent */
const n2=v=>String(Math.round(v*100)/100);
const n1=v=>String(Math.round(v*10)/10);
/* a line chart is drawn at one width, and the stylesheet gives it no more than that (max-width); the renderer draws it at the
   width the page has, which a build step does not know */
const LINE_W=460;

/* draw(cap, o): the view `cap` (what renderer.js's queryView returns: {as, set, groups, roles, cols, tree}) as one element.
   o: {R: the renderer's names, T: its "dv" words, icon(name) -> a node or null, lead(set, row, roles, kids) -> nodes,
   ask(question, row) -> a node, askLine(question, row) -> nodes for a line}. */
function draw(cap,o){
  const R=o.R,T=o.T,{set,groups,roles,cols,tree,ask}=cap,text=R.cellText;
  /* A question asked for each row: in the column, extra or card line that `fields:` names it in (a cell of a row it is not asked of is
     empty), else in the row's open part. o.ask(question, row) draws it whole, o.askLine(question, row) as words on the row's line. */
  const placed=k=>ask.placed.has(k)?ask.qById.get(k):null;
  const valueOf=(r,k)=>{const q=placed(k);return !q?[text(r[k])]:ask.of(r,q)?o.askLine(q,r):[];};
  const holds=(r,k)=>{const q=placed(k);return q?ask.of(r,q):text(r[k])!=="";};
  /* A field named constructor, toString or __proto__ is read as r[k] here, and a row lacking it must give nothing, not the Object
     function or a method. The renderer's dataSet and entrySet hand over rows with no prototype, at every depth (a child of a row
     too), so every cell read below is an own read. */
  const grouped=groups.some(g=>g.name!==null);
  const sr=words=>el("span",{class:"bk-sr"},words);
  const toneWords=t=>t?sr(T.tone[t]):null;
  const pill=(x,t)=>el("span",{class:"bk-pill"+(t?" bk-tone-"+t:"")},x);
  const pills=(vals,t)=>vals.flatMap((x,i)=>i?[" ",pill(x,t)]:[pill(x,t)]);
  /* a value, in an element that names its field. A field is named once in a row: when the same field plays two roles, or is
     asked for in fields: as well as playing one, the first place it is drawn names it (newRow starts the count). */
  let named=new Set();
  const newRow=()=>{named=new Set();};
  const nameOf=k=>{if(k==null||named.has(k)) return null;named.add(k);return k;};
  const col=(k,cls,...kids)=>el("span",{class:cls,"data-bk-col":nameOf(k)},...kids);
  const row=(cls,...kids)=>el("li",{class:cls,"data-bk-row":true},...kids);
  /* the fields a row draws as a role (a field asked for in fields: that plays one is not drawn a second time) */
  const roleKeys=new Set([roles.label,roles.value,roles.note,roles.badge].filter(Boolean));
  /* an `icon` role's picture: the sprite's own drawing of that name, else nothing */
  const pic=r=>{const n=roles.icon?text(r[roles.icon]).trim():"",s=n?o.icon(n):null;
    return s?el("span",{class:"bk-dv-i","aria-hidden":"true"},s):null;};
  const lead=(r,kids)=>o.lead(set,r,roles,kids);
  const groupHead=g=>el("div",{class:"bk-dv-group",role:"heading","aria-level":"3"},g.name||"–",el("span",{class:"bk-count"},T.rows(g.rows.length)));
  const box=(cls,...kids)=>el("div",{class:"bk-view"+(cls?" "+cls:""),"data-bk-view":cap.as},...kids);

  /* ---- table: one row per row, one column per field ---- */
  /* worked out once for a column (not for each cell: a table of thousands of rows would take quadratic time) */
  const numCache=new Map();
  const numeric=k=>{if(!numCache.has(k)) numCache.set(k,set.rows.some(r=>typeof r[k]==="number")&&set.rows.every(r=>r[k]==null||typeof r[k]==="number"));
    return numCache.get(k);};
  /* `tag` false draws a chart's table of numbers, which is no view of its own: its rows and values are not tagged.
     `opens`: the rows that have more to show than their line open (a flat table whose rows carry fields the line does not show, with no
     child among them). The table stays a table, with real headings and a real row for each row, as the renderer draws it: the lead
     cell holds a native disclosure whose summary is the lead value, and the rest of the row is a row of its own after it. Each row is
     a <tbody> of its own (it carries data-bk-row, so a sort or a filter moves a row and its rest together), and a group's heading has
     one too. The stylesheet hides the rest while its disclosure is shut; a browser that cannot tell (no :has) shows it always. */
  function tableOf(gs,rl,cs,tag,opens){
    const first=(cs.find(c=>!(rl.badge&&c.key===rl.badge))||{}).key,lead1=tag?cap.lead:first;
    const cell=(r,c)=>{const num=numeric(c.key)?"bk-num":null,a={"data-bk-col":tag?c.key:null,class:num};
      if(rl.badge&&c.key===rl.badge){const t=R.rowTone(r,rl);
        return el("td",{},tag?col(c.key,"bk-dv-b",...pills(R.partsOf(r[c.key]),t)):pills(R.partsOf(r[c.key]),t),toneWords(t));}
      const led=c.key===lead1&&(rl.link||rl.icon),words=led?[pic(r),...lead(r,valueOf(r,c.key))]:valueOf(r,c.key);
      if(opens&&c.key===first&&tree.has(r)){
        return el("td",{class:num},el("details",{open:tree.open(r)},el("summary",{class:"bk-dv-sum"},el("span",{"data-bk-col":c.key},...words))));}
      return el("td",a,...words);};
    const span=String(cs.length);
    const head=g=>el("tr",{class:"bk-grouprow"},el("th",{scope:"rowgroup",colspan:span},g.name||"–",el("span",{class:"bk-count"},T.rows(g.rows.length))));
    const one=r=>{newRow();const tr=el("tr",{"data-bk-row":tag&&!opens?true:null},...cs.map(c=>cell(r,c)));
      if(!opens) return tr;
      const rest=tree.has(r)?openParts(r):[];
      return el("tbody",{"data-bk-row":true},tr,rest.length?el("tr",{class:"bk-dv-trmore"},el("td",{colspan:span},...rest)):null);};
    return el("table",{},
      el("thead",{},el("tr",{},...cs.map(c=>el("th",{scope:"col","data-bk-col":tag?c.key:null,class:numeric(c.key)?"bk-num":null},c.label)))),
      ...(opens?gs.flatMap(g=>[g.name!==null?el("tbody",{class:"bk-grouprow"},head(g)):null,...g.rows.map(one)])
        :gs.map(g=>el("tbody",{},g.name!==null?head(g):null,...g.rows.map(one)))));}

  /* ---- a nested table: the columns as a grid, a row that opens as a disclosure whose summary is the row ----
     A <tr> cannot hold a disclosure, so a table of rows that open is a list of rows laid out on the same grid as its headings
     (the stylesheet): each cell is a span named by its field, the first is indented by the row's depth. */
  function treeCell(r,c,i,d){
    const num=numeric(c.key)?"bk-num":"",lead1=cols.find(x=>!(roles.badge&&x.key===roles.badge));
    if(roles.badge&&c.key===roles.badge){const t=R.rowTone(r,roles);
      return el("span",{class:"bk-dv-c"+(num?" "+num:"")},col(c.key,"bk-dv-b",...pills(R.partsOf(r[c.key]),t)),toneWords(t));}
    const first=lead1&&c.key===lead1.key,depth=first?(d>0?" bk-dv-d"+Math.min(d,8):"")+" bk-dv-first":"";
    const words=c.key===cap.lead&&(roles.link||roles.icon)?[pic(r),...lead(r,valueOf(r,c.key))]:valueOf(r,c.key);
    return el("span",{class:"bk-dv-c"+(num?" "+num:"")+depth,"data-bk-col":nameOf(c.key)},first?null:sr(c.label+": "),...words);}
  const treeCells=(r,d)=>{newRow();return cols.map((c,i)=>treeCell(r,c,i,d));};
  const treeHead=()=>el("div",{class:"bk-dv-thead","aria-hidden":"true"},...cols.map(c=>el("span",{class:"bk-dv-c"+(numeric(c.key)?" bk-num":"")},c.label)));
  const tableV={plain:(r,d)=>el("li",{class:"bk-dv-row bk-dv-trow","data-bk-row":true},...treeCells(r,d)),
    sum:(r,d)=>el("summary",{class:"bk-dv-row bk-dv-trow","data-bk-row":true},...treeCells(r,d)),
    shell:(r,sum,body,d)=>el("li",{class:"bk-dv-node"},el("details",{open:tree.open(r)},sum,el("div",{class:"bk-dv-open"+(d>0?" bk-dv-d"+Math.min(d,8):"")},...body))),
    holder:(rows,d)=>el("ul",{class:"bk-dv-list"},...rows.map(k=>node(tableV,k,d)))};

  /* ---- nested rows (format 0.19; SPEC.md section 6) ----
     A table, a list and a card view draw a tree when the renderer's pipeline hands one over (`tree`, from nestData): the rows
     that are no row's child, each row's children in groups (tree.groups: the rows that name it as their parent first, then one
     group for each field that holds rows, headed by the field's label), and what a row shows when it opens beyond its
     children (tree.more: the fields that play no role and are not on the line, each with its label and its text). A row with
     either (tree.has) is a native disclosure, which opens with no script; a row with neither is a plain row. That is true of a
     flat row too (a row whose line does not show all it has): the pipeline hands over a tree of roots with no children, and
     the groups of a query that groups stay (see treeBlocks). Nothing here decides which rows are whose children or what
     opens: the pipeline does, and the renderer draws the same. */
  const restNode=items=>items.length?el("dl",{class:"bk-dv-rest"},...items.flatMap(x=>[el("dt",{},x.label),el("dd",{class:"bk-dv-text"},x.text)])):null;
  /* what a row shows when it opens, before its children: its other fields, then the questions asked of it */
  const openParts=r=>[restNode(tree.more(r)),...ask.open(r).map(q=>o.ask(q,r))].filter(Boolean);
  const kidHead=g=>el("div",{class:"bk-dv-group",role:"heading","aria-level":"4"},g.label);
  /* A branch more than MAXD levels down is drawn flat: its rows, in order, one after another at that level. The page
     keeps every row, and a file whose list is thousands of levels deep (made by a generator gone wrong) does not take
     the compiler's stack with it. A fold inside a fold is not read below a few levels anyway. */
  const MAXD=40;
  const below=(r,plain)=>{const out=[],todo=[r];
    while(todo.length){const x=todo.pop();out.push(x);const gs=tree.groups.get(x)||[];for(let i=gs.length-1;i>=0;i--) for(let j=gs[i].rows.length-1;j>=0;j--) todo.push(gs[i].rows[j]);}
    return out.map(plain);};
  /* One row of a nested view. `V` says how the view draws it: plain(r), sum(r, d) (what the summary holds), shell(r, summary,
     body) and holder(rows, d) (the element that holds child rows). */
  function node(V,r,d){
    if(!tree.has(r)) return V.plain(r,d);
    const gs=tree.groups.get(r)||[];
    if(d>=MAXD) return below(r,x=>V.plain(x,d));
    const body=[...openParts(r),...gs.map(g=>g.label===null?V.holder(g.rows,d+1):el("div",{class:"bk-dv-kg"},kidHead(g),V.holder(g.rows,d+1)))];
    return V.shell(r,V.sum(r,d),body,d);}
  /* The rows a nested view draws at its top, in the blocks the renderer draws them in: one block holding the roots, or, when the
     query groups (a flat view whose rows open, never a truly nested one: the pipeline leaves `group:` out there), one block for
     each group, headed as a flat view's groups are, each group's rows nested as they are in the tree. */
  const treeBlocks=()=>grouped?groups:[{name:null,rows:tree.roots}];
  const treeOf=(V,rows)=>Array.from(rows,r=>node(V,r,0));

  /* ---- list: one line per row, nested when the rows carry a parent or hold rows ---- */
  function listParts(r){
    newRow();
    const t=R.rowTone(r,roles),badges=roles.badge?R.partsOf(r[roles.badge]):[],extras=cols.filter(c=>!roleKeys.has(c.key)&&holds(r,c.key)),
      val=R.rolePart(r,roles.value),lab=R.rolePart(r,roles.label),note=R.rolePart(r,roles.note);
    return [pic(r),
      badges.length?col(roles.badge,"bk-dv-b",...pills(badges,t)):null,
      lab!==""?col(roles.label,"bk-dv-t",...lead(r,[lab])):null,
      extras.length?el("span",{class:"bk-dv-x"},...extras.map(c=>el("span",{title:c.label},sr(c.label+": "),col(c.key,null,...valueOf(r,c.key))))):null,
      val!==""?col(roles.value,"bk-dv-val"+(t&&!badges.length?" bk-tone-"+t:""),val):null,
      note!==""?col(roles.note,"bk-dv-n",note):null,
      toneWords(t)];}
  const listRow=r=>row("bk-dv-row",...listParts(r));
  const listV={plain:r=>listRow(r),sum:r=>el("summary",{class:"bk-dv-row","data-bk-row":true},...listParts(r)),
    /* a row whose open part is only its children as one list is the 0.18 shape: the summary, then the list */
    shell:(r,sum,body)=>el("li",{class:"bk-dv-node"},el("details",{open:tree.open(r)},sum,
      ...(body.length===1&&body[0].tag==="ul"?body:[el("div",{class:"bk-dv-open"},...body)]))),
    holder:(rows,d)=>el("ul",{class:"bk-dv-list"},...rows.map(k=>node(listV,k,d)))};
  function list(){
    const ul=g=>el("ul",{class:"bk-dv-list"},...g.rows.map(listRow));
    const tul=g=>el("ul",{class:"bk-dv-list bk-dv-tree"},...treeOf(listV,g.rows));
    if(tree&&!grouped) return box("bk-panel",tul(treeBlocks()[0]));
    if(grouped) return box("",el("div",{class:"bk-dv-groups"},...groups.map(g=>el("div",{class:"bk-dv-gcard"},groupHead(g),tree?tul(g):ul(g)))));
    return box("bk-panel",...groups.map(ul));}

  /* ---- tiles: a big value over a label; with no value anywhere, a strip of pills ---- */
  function tiles(){
    const strip=!roles.value||!set.rows.some(r=>text(r[roles.value])!=="");
    const one=g=>el("ul",{class:"bk-dv-tiles"+(strip?" bk-dv-strip":"")},...g.rows.map(r=>{
      newRow();
      const t=R.rowTone(r,roles),note=R.rolePart(r,roles.note),lab=R.rolePart(r,roles.label),val=R.rolePart(r,roles.value),
        linked=!!roles.link&&text(r[roles.link]).trim()!=="";
      const labNode=lab!==""?col(roles.label,"bk-dv-l",...lead(r,[lab])):null,noteNode=note!==""?col(roles.note,"bk-dv-n",note):null;
      if(strip) return row("bk-pill"+(t?" bk-tone-"+t:""),pic(r),labNode,noteNode,toneWords(t));
      return row("bk-dv-tile"+(t?" bk-tone-"+t:"")+(linked?" bk-dv-lead":""),pic(r),
        val!==""?col(roles.value,"bk-dv-v",val):null,labNode,noteNode,toneWords(t));}));
    return box("",...(grouped?groups.flatMap(g=>[groupHead(g),one(g)]):groups.map(one)));}

  /* ---- cards: one per row, led by its label; the fields that play no role are lines; nested when the rows are ---- */
  function cardParts(r){
    newRow();
    const lab=R.rolePart(r,roles.label),note=R.rolePart(r,roles.note),val=R.rolePart(r,roles.value),t=R.rowTone(r,roles),
      badges=roles.badge?R.partsOf(r[roles.badge]):[],lines=cols.filter(c=>!roleKeys.has(c.key)&&holds(r,c.key));
    return {t,kids:[pic(r),
      lab!==""?el("div",{class:"bk-dv-k","data-bk-col":nameOf(roles.label)},...lead(r,[lab])):null,
      note!==""?el("div",{class:"bk-dv-n","data-bk-col":nameOf(roles.note)},note):null,
      badges.length?col(roles.badge,"bk-dv-b",...pills(badges,t)):null,
      val!==""?col(roles.value,"bk-dv-v",val):null,
      lines.length?el("dl",{},...lines.flatMap(c=>[el("dt",{},c.label),el("dd",{"data-bk-col":nameOf(c.key)},...valueOf(r,c.key))])):null,
      toneWords(t)]};}
  const cardCls=t=>"bk-dv-card"+(t?" bk-tone-"+t:"");
  const plainCard=r=>{const c=cardParts(r);return el("div",{class:cardCls(c.t),"data-bk-row":true},...c.kids);};
  const cardV={plain:r=>plainCard(r),
    sum:r=>{const c=cardParts(r);return {t:c.t,node:el("summary",{class:"bk-dv-csum","data-bk-row":true},...c.kids)};},
    shell:(r,sum,body)=>el("details",{class:cardCls(sum.t)+" bk-dv-ncard",open:tree.open(r)},sum.node,el("div",{class:"bk-dv-open"},...body)),
    holder:(rows,d)=>el("div",{class:"bk-dv-cards"},...rows.map(k=>node(cardV,k,d)))};
  function cards(){
    const one=g=>g.rows.map(plainCard);
    if(tree) return box("",el("div",{class:"bk-dv-cards"},...treeBlocks().flatMap(g=>[g.name!==null?groupHead(g):null,...treeOf(cardV,g.rows)])));
    return box("",el("div",{class:"bk-dv-cards"},...(grouped?groups.flatMap(g=>[groupHead(g),...one(g)]):one(groups[0]))));}

  /* ---- charts: the same rows are always offered as a table, so nothing is shown only as a picture ---- */
  const numbers=(keys,rows)=>{const cs=keys.filter(Boolean).map(k=>({key:k,label:set.lab(k)}));
    return cs.length?el("details",{class:"bk-ch-nums"},el("summary",{},T.chart.numbers),el("div",{class:"bk-table"},tableOf([{name:null,rows}],{},cs,false))):null;};
  const range=vals=>{let lo=Infinity,hi=-Infinity;for(const v of vals){if(v<lo) lo=v;if(v>hi) hi=v;}return vals.length?[lo,hi]:[0,0];};
  function bars(){
    const rows=groups[0].rows,lk=roles.label,vk=roles.value,C=T.chart;
    const vals=vk?rows.map(r=>r[vk]).filter(R.isNum):[];
    const [lo0,hi0]=range(vals),sc=R.niceScale(Math.min(0,lo0),Math.max(0,hi0));
    const span=sc.max-sc.min,zero=(0-sc.min)/span*100,geo=fin(span)&&span>0&&fin(zero)&&vals.every(v=>Math.abs(v)<BIG);
    const items=rows.map(r=>{newRow();const x=vk?r[vk]:undefined,tone=R.rowTone(r,roles);
      const track=el("svg",{class:"bk-ch-track",viewBox:"0 0 100 10",preserveAspectRatio:"none","aria-hidden":"true",focusable:"false"},
        geo&&sc.min<0?el("line",{class:"bk-ch-zero",x1:n2(zero),x2:n2(zero),y1:0,y2:10}):null,
        geo&&R.isNum(x)&&x!==0&&fin(zero+x/span*100)?el("rect",{class:"bk-ch-bar"+(tone?" bk-tone-"+tone:""),x:n2(Math.min(zero,zero+x/span*100)),y:1,
          width:n2(Math.max(Math.abs(x)/span*100,.6)),height:8}):null);
      return row("bk-ch-row",col(lk,"bk-ch-l",R.rolePart(r,lk)),track,col(vk,"bk-ch-v",R.isNum(x)?R.fmtNum(x):"–"),toneWords(tone));});
    const lo=vals.length?R.fmtNum(lo0):"–",hi=vals.length?R.fmtNum(hi0):"–";
    return el("div",{class:"bk-view bk-panel","data-bk-view":"bars",role:"group","aria-label":C.bars(rows.length,lo,hi)},
      el("ul",{class:"bk-ch-list"},...items),numbers([lk,vk],rows));}
  /* a marker for series i: a circle, a square, a triangle or a diamond */
  function marker(i,x,y,r){const cls="bk-ch-pt bk-s"+(i%6),X=n1(x),Y=n1(y);
    switch(i%4){
      case 0: return el("circle",{class:cls,cx:X,cy:Y,r});
      case 1: return el("rect",{class:cls,x:n1(x-r),y:n1(y-r),width:2*r,height:2*r});
      case 2: return el("path",{class:cls,d:"M"+X+" "+n1(y-r-1)+"L"+n1(x+r+1)+" "+n1(y+r)+"L"+n1(x-r-1)+" "+n1(y+r)+"Z"});
      default: return el("path",{class:cls,d:"M"+X+" "+n1(y-r-1)+"L"+n1(x+r+1)+" "+Y+"L"+X+" "+n1(y+r+1)+"L"+n1(x-r-1)+" "+Y+"Z"});}}
  function line(){
    const rows=groups[0].rows,lk=roles.label,C=T.chart,keys=cols.map(c=>c.key),series=R.lineSeries(rows,keys),all=[];
    for(const s of series) for(const v of s) if(R.isNum(v)) all.push(v);
    const labels=rows.map(r=>R.rolePart(r,lk)),names=cols.map(c=>c.label),[lo0,hi0]=range(all);
    const lo=all.length?R.fmtNum(lo0):"–",hi=all.length?R.fmtNum(hi0):"–";
    const legend=keys.length>1?el("ul",{class:"bk-ch-legend"},...keys.map((k,i)=>el("li",{},
      el("svg",{class:"bk-ch-sw",viewBox:"0 0 28 12",width:"28",height:"12","aria-hidden":"true",focusable:"false"},
        el("line",{class:"bk-ch-line bk-s"+(i%6),x1:2,x2:26,y1:6,y2:6,"stroke-dasharray":R.CH_DASH[i%6]||null}),marker(i,14,6,3)),
      el("span",{},names[i])))):null;
    const W=LINE_W,Hh=Math.round(Math.min(340,Math.max(200,W*.42))),sc=R.lineDomain(all);
    let widest=0;for(const t of sc.ticks) widest=Math.max(widest,R.fmtNum(t).length);
    let longest=1;for(const l of labels) longest=Math.max(longest,l.length);
    const yw=widest*7+10,lw=Math.min(14,longest)*6.6+10;
    const L=Math.max(yw,10),Rt=Math.max(10,Math.ceil(lw/2)),padTop=12,B=30;
    const x0=Math.max(L+8,Math.ceil(lw/2)),x1=W-Rt,pw=Math.max(x1-x0,1),ph=Hh-padTop-B;
    const n=rows.length,X=i=>n===1?(x0+x1)/2:x0+i*pw/(n-1),Y=t=>padTop+ph-(t-sc.min)/(sc.max-sc.min)*ph;
    const svg=!all.every(v=>Math.abs(v)<BIG)||!fin(sc.min)||!fin(sc.max)||!(sc.max>sc.min)?null:el("svg",{class:"bk-ch-svg",viewBox:"0 0 "+W+" "+Hh,role:"img","aria-label":C.line(n,names.join(", "),lo,hi),focusable:"false"});
    if(svg){
    for(const t of sc.ticks) svg.append(el("line",{class:t===sc.min?"bk-ch-axis":"bk-ch-grid",x1:L,x2:W-Rt+2,y1:n1(Y(t)),y2:n1(Y(t))}),
      el("text",{class:"bk-ch-tick",x:L-6,y:n1(Y(t)+4),"text-anchor":"end"},R.fmtNum(t)));
    for(const i of R.thinLabels(n,pw,lw)) svg.append(el("text",{class:"bk-ch-tick",x:n1(X(i)),y:Hh-B+17,"text-anchor":"middle"},R.chClip(labels[i],14)));
    series.forEach((s,si)=>{let seg=[];
      const flush=()=>{if(seg.length>1) svg.append(el("polyline",{class:"bk-ch-line bk-s"+(si%6),"stroke-dasharray":R.CH_DASH[si%6]||null,
        points:seg.map(p=>n1(p[0])+","+n1(p[1])).join(" ")}));seg=[];};
      s.forEach((val,i)=>{if(val===null){flush();return;}seg.push([X(i),Y(val)]);});flush();
      s.forEach((val,i)=>{if(val===null) return;
        svg.append(marker(si,X(i),Y(val),3.5).append(el("title",{},(keys.length>1?names[si]+" – ":"")+labels[i]+": "+R.fmtNum(val))));});});
    }
    /* a drawing with a number in it that is not finite is not drawn at all: its numbers table is how it is read */
    let bad=!svg;if(svg) H.walk(svg,x=>{if(x&&x.attrs&&Object.values(x.attrs).some(v=>/NaN|Infinity/.test(v))) bad=true;});
    return box("bk-panel",legend,bad?null:el("div",{class:"bk-ch-plot"},svg),numbers([lk,...keys],rows));}

  /* a table whose rows open but none has a child draws as a table (tableOf); one with children is the grid below */
  const flatOpen=!!tree&&tree.roots.every(r=>!(tree.groups.get(r)||[]).length);
  switch(cap.as){
    case "table": return tree&&flatOpen?box("bk-panel",el("div",{class:"bk-table"},tableOf(treeBlocks(),roles,cols,true,true)))
      :tree?box("bk-panel",el("div",{class:"bk-table bk-dv-ttable"},treeHead(),
      ...treeBlocks().flatMap(g=>[g.name!==null?groupHead(g):null,el("ul",{class:"bk-dv-list bk-dv-tree"},...treeOf(tableV,g.rows))])))
      :box("bk-panel",el("div",{class:"bk-table"},tableOf(groups,roles,cols,true)));
    case "list": return list();
    case "tiles": return tiles();
    case "cards": return cards();
    case "bars": return bars();
    case "line": return line();
    default: return null;}}

module.exports={draw};
