/*
 * A query over a data block: its rows, roles, columns, grouping and tree.
 *
 * Effects: none
 */
import { linkHooks, moduleLinkNode } from "./context";
import { WEB_ADDRESS, isModuleLink, mkLink, plainText, textOf, tx } from "./markdown";
import { locale } from "./words";

export const ROLE_NAMES=["label","value","note","badge","tone","link","icon"] as const;
export type RoleName=typeof ROLE_NAMES[number];
export type Roles=Record<RoleName,string|null>;
/* a row of a data block, or a kept entry: its fields by name */
export type Row=Record<string,unknown>;
export interface ChildGroup { key: string; rows: Row[] }
/* what kept entries not yet applied say about a data block's rows */
export interface Pending { removing: Map<string,string>; origin: Map<Row,Row>; adding: Set<Row> }
export interface DataIn { rows: Row[]; fields?: Record<string,string>|null; edits?: unknown }
export interface RowSet {
  kind: "data"|"entries"; rows: Row[]; all?: Row[]; groupsOf?: Map<Row,ChildGroup[]>; kidKeys?: Set<string>; keys: Set<string>;
  own: string[]; first?: string; lab: (k: string)=>string; labw?: (k: string)=>unknown; sortVal: (r: Row,k: string)=>unknown;
  edits?: unknown; pending?: Map<Row,{ data: Row; act: string|null }>; scope?: string;
  expand?: (k: string)=>string[]; qs?: { id: string }[];
}
export type Query=Partial<Record<RoleName,string>>&{ as?: string; fields?: string[]|null; group?: string; limit?: number; parent?: string };
/* the questions a card view places: their ids, and each one's label */
export interface Acts { placed: { has: (k: string)=>boolean }; qById: Map<string,{ label?: unknown }> }
export const VIEW_DRAWS: Record<string,string[]>={cards:["label","value","note","badge","tone","fields","group","limit","parent","link","icon","readonly","add","delete"],table:["fields","group","limit","parent","badge","tone","link","icon","readonly","add","delete"],
  list:["label","value","note","badge","tone","fields","group","limit","parent","link","icon","readonly","add","delete"],
  tiles:["label","value","note","tone","group","limit","link","icon","readonly"],bars:["label","value","tone","limit","readonly"],line:["label","value","fields","limit","readonly"]};
export const isObj=(x: unknown): x is Row=>x!==null&&typeof x==="object"&&!Array.isArray(x);
/* A `booklet data` block: rows a generator wrote. JSON: an object with
   `rows` (and optionally `fields`, each key's label and the default order), or
   the list of rows itself. A value is a string, a number, true, false, null, a list of those, a list of rows
   (objects) or one row (an object): a row that holds rows has children (0.19). A list is all values or all rows; a
   list that mixes them is refused. A field's label in `fields` is a string, or an object `{label, edit, options}`
   (0.19): the label is read, `edit` and `options` are kept for a renderer that edits (this one does not yet).
   Rows are walked with a stack of their own, so a chain thousands deep is a file that opens. Returns {rows,fields,edits} or `bad`. */
export const isRowObj=(v: unknown): v is Row=>!!v&&typeof v==="object"&&!Array.isArray(v);
/* an id is a non-empty string or a finite number, and ids are compared as text: 5 and "5" are one id (SPEC.md section 7) */
export const rowIsPick=(v: unknown)=>(typeof v==="string"&&v!=="")||(typeof v==="number"&&Number.isFinite(v));
export const rowIdKey=(p: unknown)=>String(p);
/* ---- query views: table, list and tiles over a data block's rows, or
   over kept entries. Nothing is computed here: no filter, no expression, no
   aggregate. A view takes the rows in the order it is given, optionally the
   first `limit` of them, optionally gathered under a field's value. A value is
   plain text, never Markdown or HTML (`el` sets text, never markup). */
export const hasOwn=(o: unknown,k: string)=>Object.prototype.hasOwnProperty.call(o||{},k);
/* A row, or a kept entry, as a shallow copy with no prototype, so that reading a field it lacks gives nothing, whatever the field is
   called: `r.constructor`, `r.toString` and `r.__proto__` on an ordinary object are the Object function, a method and the prototype.
   The values are the same ones. A copy is made where rows are taken for a view (dataSet, entrySet, entryFields, entryBody), so every
   read of a cell after it, here and in the compiler, is an own read. */
export const bare=(o: Row): Row=>{if(Object.getPrototypeOf(o)===null) return o;const c: Row=Object.create(null);return Object.assign(c,o);};
export const cellText=(v: unknown): string=>v==null?"":Array.isArray(v)?v.map(x=>x==null?"":String(x)).join(", "):String(v);
/* what a view draws from: {kind, rows, keys:Set, own:[key], first, lab(key), sortVal(row,key)}.
   `own` is the source's own fields in order, and `first` is the first of them,
   whatever the query's `fields:` says. */
export function dataSet(d: DataIn,pend?: Pending|null): RowSet{
  /* every row at every depth (0.19: a field that holds rows, or one row, makes child rows; `kidKeys` are those fields). Walked
     with a stack of its own and in the file's order, so the order of `all` is a row's turn before its children's. */
  /* `pend` (withPending of the data's rows): `pending` says, for each row drawn, the row as the data holds it (`data`) and what the kept entries say of it (`act`: "adding", "removing", "refused" or null) */
  const kidKeys=new Set<string>(),all: Row[]=[],groupsOf=new Map<Row,ChildGroup[]>(),copies=new Map<Row,Row>(),pending=new Map<Row,{ data: Row; act: string|null }>(),
    mine=(r: Row): Row=>{let made=copies.get(r);if(!made){made=bare(r);copies.set(r,made);
      const st=pend&&rowIsPick(r.id)?pend.removing.get(rowIdKey(r.id)):undefined;
      pending.set(made,{data:pend&&pend.origin.get(r)||r,act:pend&&pend.adding.has(r)?"adding":st==="waiting"?"removing":st==="refused"?"refused":null});}
      return made;},
    top=d.rows.map(mine),todo=top.slice().reverse();
  for(let r=todo.pop();r;r=todo.pop()){all.push(r);
    const gs: ChildGroup[]=[];
    for(const [k,v] of Object.entries(r)){
      /* a list whose first value is a row is a list of rows (the reader refuses a mixed one) */
      const rs=Array.isArray(v)?(v.length&&isRowObj(v[0])?v.filter(isRowObj):null):isRowObj(v)?[v]:null;
      if(rs){kidKeys.add(k);gs.push({key:k,rows:rs.map(mine)});}}
    if(gs.length){groupsOf.set(r,gs);for(let i=gs.length-1;i>=0;i--) for(let j=gs[i].rows.length-1;j>=0;j--) todo.push(gs[i].rows[j]);}}
  const keys=new Set<string>(Object.keys(d.fields||{}));all.forEach(r=>Object.keys(r).forEach(k=>keys.add(k)));
  const own=(d.fields?Object.keys(d.fields):Object.keys(d.rows[0]||{})).filter(k=>!kidKeys.has(k));
  const lab=(k: string)=>d.fields&&hasOwn(d.fields,k)?d.fields[k]:k;
  return {kind:"data",rows:top,all,groupsOf,kidKeys,keys,own,first:own[0],lab,edits:d.edits||null,pending,sortVal:(r: Row,k: string)=>r[k]};}
/* A role is the part a field plays in a row. Each query key of that name names the
   field; the default is the field with the role's own name; the label falls back to
   the source's first field when the query gives no `label:` at all. A role this view does not draw, or that no row carries,
   is null. Decided once per query: every view reads its roles from here. */
export function rolesOf(set: RowSet,v: Query,as: string): Roles{
  const drawn=VIEW_DRAWS[as]||[];
  const has=(k: string)=>!!k&&set.keys.has(k)&&set.rows.some(r=>cellText(r[k])!=="");
  const out: Roles={label:null,value:null,note:null,badge:null,tone:null,link:null,icon:null};
  for(const n of ROLE_NAMES){
    if(!drawn.includes(n)){out[n]=null;continue;}
    const want=v[n]||n;
    out[n]=has(want)?want:(n==="label"&&!v.label&&set.first!==undefined&&has(set.first)?set.first:null);}
  return out;}
export const TONES=["good","warn","bad"];
export const rowTone=(r: Row,roles: Roles)=>{const t=roles.tone?cellText(r[roles.tone]).trim():"";return TONES.includes(t)?t:"";};
export const partsOf=(x: unknown)=>(Array.isArray(x)?x:[x]).map(cellText).filter(t=>t!=="");
export const rolePart=(r: Row,k: string|null)=>k?cellText(r[k]):"";
/* A `link` role's value as the words that lead a row: a heading (`#Heading`), a module (`x.booklet`) or a web address leads there, as the same
   target does in prose (linkHooks and mkLink are the prose path); anything else is plain text. The value is a target, never Markdown. */
export function leadNodes(set: { scope?: string },r: Row,roles: Roles,kids: unknown): unknown{
  const t=roles.link?cellText(r[roles.link]).trim():"";
  if(!t) return kids;
  if(isModuleLink(t)) return [moduleLinkNode(t,kids)];
  if(t[0]==="#"&&t[1]!=="^"){const H=linkHooks(set.scope||""),text=textOf(kids);
    let n=H.link(t,text);if(typeof n==="string") n=H.anchor(t.slice(1).trim(),kids);
    return n&&typeof n==="object"?[n]:kids;}
  return WEB_ADDRESS.test(t)?[mkLink(kids,t,undefined,{opts:{},refs:{}})]:kids;}
/* ---- chart views: `as: bars` and `as: line`. Plain SVG from numbers and
   text nodes, coloured only through the theme's tokens (the CSS classes ch-*).
   Nothing is computed from the rows beyond the scale a picture needs: no
   aggregate, no binning, no stacking. A value that is not a number draws
   nothing. The same rows are always offered as a table. */
export const isNum=(v: unknown): v is number=>typeof v==="number"&&Number.isFinite(v);
export const decimalsOf=(s: number)=>{const x=Math.abs(s);return x>=1?0:Math.min(10,Math.ceil(-Math.log10(x)));};
export function niceNum(x: number,round: boolean){const e=Math.floor(Math.log10(x)),f=x/Math.pow(10,e);
  const n=round?(f<1.5?1:f<3?2:f<7?5:10):(f<=1?1:f<=2?2:f<=5?5:10);return n*Math.pow(10,e);}
/* a "nice" scale over [lo,hi]: its ends are multiples of a round step, with 3 to 5 ticks where that can be had */
export interface Scale { min: number; max: number; step: number; ticks: number[] }
export function niceScale(lo: number,hi: number): Scale{
  if(!isNum(lo)||!isNum(hi)){lo=0;hi=1;}
  if(lo>hi){const t=lo;lo=hi;hi=t;}
  if(lo===hi){if(lo===0) hi=1;else if(lo>0) lo=0;else hi=0;}
  let best: Scale={min:lo,max:hi,step:hi-lo,ticks:[lo,hi]};
  for(const want of [4,5,3,6,2]){
    const step=niceNum(niceNum(hi-lo,false)/(want-1),true),d=decimalsOf(step)+1;
    const min=Number((Math.floor(lo/step+1e-9)*step).toFixed(d)),max=Number((Math.ceil(hi/step-1e-9)*step).toFixed(d));
    const ticks: number[]=[];for(let k=0;k<=Math.round((max-min)/step)&&k<50;k++) ticks.push(Number((min+k*step).toFixed(d)));
    best={min,max,step,ticks};
    if(ticks.length>=3&&ticks.length<=5) break;}
  return best;}
/* which of n labels to write along an axis so none overlaps: the first, then every
   `step`th, then the last; each gap is at least labelW pixels over a plot width plotW */
export function thinLabels(n: number,plotW: number,labelW: number): number[]{
  if(n<=0) return [];if(n===1) return [0];
  const per=plotW/(n-1),step=Math.max(1,Math.ceil(labelW/Math.max(per,0.0001)));
  const out: number[]=[];for(let i=0;i<=n-1-step;i+=step) out.push(i);
  if(out[out.length-1]!==n-1) out.push(n-1);
  return out;}
/* the series of a line chart: one per field, each a list of numbers or null (a gap) */
export function lineSeries(rows: Row[],keys: string[]){return keys.map(k=>rows.map(r=>isNum(r[k])?r[k]:null));}
/* where a line's y scale begins: zero when zero is within reach of the data, else a nice value under the minimum */
export function lineDomain(vals: unknown[]){
  const v=vals.filter(isNum);if(!v.length) return niceScale(0,1);
  const lo=Math.min(...v),hi=Math.max(...v);
  return niceScale((lo>=0&&lo<0.6*hi)?0:lo,hi);}
export const fmtNum=(v: number)=>{try{return new Intl.NumberFormat(locale(),{maximumFractionDigits:2}).format(v);}catch(e){return String(Math.round(v*100)/100);}};
/* a tick label cut to n characters, as it stands (clip, below, also collapses whitespace) */
export const chClip=(s: string,n: number)=>s.length>n?s.slice(0,n-1)+"…":s;
export const CH_DASH=["","7 4","2 4","9 3 2 3","","4 2"];
/* A view whose rows carry a parent is nested (0.19: list, table and cards). The tree is built in one pass over a
   Map keyed by the rows' ids (the first row with an id wins). A row whose parent is
   empty or not among the rows is a top row, and so is every row that is its own ancestor (a cycle). Children keep the file's order. `limit` counts top rows.
   `given` (optional): a Map from a row to the row it is nested in as data (a field that holds rows), which wins over the row's `parent`. */
export function nestRows(rows: Row[],pk: string,limit?: number,given?: Map<Row,Row>){
  const idOf=(r: Row)=>cellText(r.id).trim(),byId=new Map<string,Row>();
  rows.forEach(r=>{const i=idOf(r);if(i&&!byId.has(i)) byId.set(i,r);});
  const up=new Map<Row,Row|null|undefined>();
  rows.forEach(r=>{const p=given&&given.has(r)?given.get(r):byId.get(cellText(r[pk]).trim());up.set(r,p&&p!==r?p:null);});
  const done=new Set<Row>();
  rows.forEach(r=>{const path=new Set<Row>();let x: Row|null|undefined=r;
    while(x&&!done.has(x)){if(path.has(x)){let y: Row|null|undefined=x;do{const n: Row|null|undefined=up.get(y);up.set(y,null);y=n;}while(y&&y!==x);break;}path.add(x);x=up.get(x);}
    path.forEach(y=>done.add(y));});
  const kids=new Map<Row,Row[]>(),roots: Row[]=[];
  rows.forEach(r=>{const p=up.get(r);if(p){const k=kids.get(p);if(k) k.push(r);else kids.set(p,[r]);}else roots.push(r);});
  const top=limit?roots.slice(0,limit):roots,flat: Row[]=[];
  /* depth first with a stack of its own: a chain thousands deep is a file that opens, not a stack overflow */
  const walk=(r: Row)=>{const st=[r];for(let x=st.pop();x;x=st.pop()){flat.push(x);const k=kids.get(x);if(k) for(let i=k.length-1;i>=0;i--) st.push(k[i]);}};
  top.forEach(walk);
  return {roots:top,kids,up,rows:flat};}
/* A data block's tree, by the one rule for both ways to nest (a row's `parent`, and a field that holds rows): every row at every depth goes
   through nestRows. The result adds `groups`, a row's children in groups (rows nested by `parent` first, then one group for each field
   that held rows, headed by that field), and `keyOf`, the key that remembers a row is open: its `id`, else its place. */
export function nestData(set: RowSet,pk: string,limit?: number){
  const all=set.all||set.rows,groupsOf=set.groupsOf||new Map<Row,ChildGroup[]>(),given=new Map<Row,Row>(),via=new Map<Row,string>();
  groupsOf.forEach((gs,p)=>gs.forEach(g=>g.rows.forEach(c=>{given.set(c,p);via.set(c,g.key);})));
  const t=nestRows(all,pk,limit,given),groups=new Map<Row,{ key: string|null; rows: Row[] }[]>();
  t.kids.forEach((a,p)=>{const by=new Map<string|null,Row[]>();
    a.forEach(c=>{const k=given.get(c)===p?via.get(c)??null:null,list=by.get(k);if(list) list.push(c);else by.set(k,[c]);});
    const out: { key: string|null; rows: Row[] }[]=[],own=by.get(null);if(own) out.push({key:null,rows:own});
    (groupsOf.get(p)||[]).forEach(g=>{const rs=by.get(g.key);if(rs) out.push({key:g.key,rows:rs});});
    groups.set(p,out);});
  const keyOf=new Map<Row,string>(),used=new Set<string>(),st=t.roots.map((r,i): [Row,string]=>[r,"\u0001"+i]).reverse();
  for(let next=st.pop();next;next=st.pop()){const [r,path]=next,id=cellText(r.id).trim();
    if(id&&!used.has(id)){used.add(id);keyOf.set(r,id);}else keyOf.set(r,path);
    const gs=groups.get(r)||[];
    for(let i=gs.length-1;i>=0;i--) for(let j=gs[i].rows.length-1;j>=0;j--) st.push([gs[i].rows[j],path+"\u0001"+i+"."+j]);}
  return {...t,groups,keyOf};}
export const uniq=<T>(a: T[])=>a.filter((x,i)=>x&&a.indexOf(x)===i);
/* the other fields a view shows: a table's columns, a list row's extras, a chart's series, a card's questions */
export function colsOf(as: string,set: RowSet,v: Query,roles: Roles,acts: Acts|null){
  /* `fields:` naming a question asked for each pick names its every pick's field (entrySet's expand); a card shows the question */
  const named0=VIEW_DRAWS[as].includes("fields")?v.fields:undefined,
    kidKeys=set.kidKeys,named=named0&&kidKeys?named0.filter(k=>!kidKeys.has(k)):named0,   /* a field that holds rows is not a column: its rows are drawn as children */
    fields=named&&as!=="cards"&&set.expand?named.flatMap(set.expand):named,
    /* a name in `fields:` that is a question asked for each row is the question: its column is headed by its title */
    mk=(ks: string[])=>ks.map(k=>{const q=acts&&acts.placed.has(k)?acts.qById.get(k):null;
      return q?{key:k,label:plainText(tx(q.label,k)),raw:tx(q.label,k)}:{key:k,label:set.lab(k),raw:set.labw&&set.labw(k)};}),
    own=acts?set.own.filter(k=>!acts.qById.has(k)):set.own;   /* a field a question names is not drawn again as a column */
  /* the fields that play no role: a list's extras and a data block's card lines (never `id`, the group or the parent) */
  const rest=()=>{const d=VIEW_DRAWS[as],skip=new Set<string|null|undefined>([...ROLE_NAMES.map(n=>roles[n]),d.includes("group")?v.group:null,d.includes("parent")?v.parent||"parent":null,"id"]);return own.filter(k=>!skip.has(k));};
  if(as==="table") return mk(fields||own);
  if(as==="list") return mk(fields||rest());
  if(as==="line") return mk(fields||(roles.value?[roles.value]:[]));
  if(as==="cards") return mk(set.kind!=="entries"?(fields?fields.filter(k=>k!=="id"&&k!==v.group):rest()):fields?fields.filter(k=>(set.qs||[]).some(q=>q.id===k)):(set.qs||[]).map(q=>q.id));
  return [];}

/* The questions asked for each row of a data block (`each:` over it, SPEC.md section 5) in the query's activity, as they lie on its
   rows. A question is asked of the rows that carry a field with its id, or of every row when none does; a field that holds child rows
   is no question's. One that `fields:` names is drawn there (`placed`), any other in the open part of each row (`open`). */
export interface Ask { id: string; label?: unknown }
export function asksOf(set: RowSet,asks: readonly Ask[],fields: string[]|null|undefined){
  const all=set.all||set.rows,held=(r: Row,k: string)=>(set.groupsOf?.get(r)||[]).some(g=>g.key===k);
  const some=new Map(asks.map(q=>[q.id,all.some(r=>hasOwn(r,q.id))]));
  const of=(r: Row,q: Ask)=>(some.get(q.id)?hasOwn(r,q.id):true)&&!held(r,q.id);
  const placed=new Set(asks.filter(q=>(fields||[]).includes(q.id)).map(q=>q.id));
  return {placed,qById:new Map(asks.map(q=>[q.id,q])),of,open:(r: Row)=>asks.filter(q=>!placed.has(q.id)&&of(r,q))};}

/* What a query's view is drawn from: the view's kind, the rows in their groups, the roles and columns, and, where rows nest or
   open, the tree. Null when no row is left to draw. This is the page's pipeline as it stands before a reader has sorted,
   filtered or opened anything. */
export function viewData(data: RowSet, v: Query, scope = "", asks: readonly Ask[] = []) {
  const set: RowSet = { ...data, scope };
  const as = v.as || (set.kind === "entries" ? "cards" : "table"), drawn = VIEW_DRAWS[as];
  let rows = set.rows, tree: ReturnType<typeof nestData> | null = null;
  const pk = v.parent || "parent";
  /* rows that nest: a `parent` or a field that holds rows (a flat view that has such a row is a tree) */
  const nests = drawn.includes("parent") && (!!set.groupsOf && set.groupsOf.size > 0 || rows.some(r => cellText(r[pk]).trim() !== ""));
  if (nests) { tree = nestData(set, pk, v.limit); rows = tree.rows; }
  else if (v.limit && drawn.includes("limit")) rows = set.kind === "entries" && (as === "bars" || as === "line") ? rows.slice(-v.limit) : rows.slice(0, v.limit);
  if (!rows.length) return null;
  const roles = rolesOf({ ...set, rows }, v, as),
    ask = asksOf(set, drawn.includes("parent") ? asks : [], v.fields), cols = colsOf(as, set, v, roles, ask.qById.size ? ask : null);
  if (as === "table" && !(roles.badge && cols.some(c => c.key === roles.badge))) { roles.badge = null; roles.tone = null; }
  const gk = drawn.includes("group") && v.group && !nests ? v.group : null;
  /* what a row shows when it opens (SPEC.md section 6, "What opens"): every field of that row that plays no role, is not one of the
     line's fields, is not `id`, the group or the `parent` field, and does not hold child rows, each under its label. The row's own keys
     count, whether or not `fields` was declared, at every depth; the source's own fields come first, in their order. */
  const lineKeys = new Set(cols.map(c => c.key)), skipKeys = new Set([...ROLE_NAMES.map(n => roles[n]).filter(Boolean), "id", pk, gk]);
  const openKeys = (r: Row): string[] => {
    if (set.kind !== "data") return [];
    /* "does not hold child rows" is the row's own: a field that holds rows in one row is a plain value in a row whose value is not rows */
    const held = new Set((set.groupsOf?.get(r) || []).map(g => g.key));
    const out: string[] = []; for (const k of new Set([...set.own, ...Object.keys(r)])) if (!lineKeys.has(k) && !skipKeys.has(k) && !held.has(k) && !ask.qById.has(k)) out.push(k);
    return out;
  };
  const moreOf = (r: Row) => openKeys(r).map(k => ({ key: k, label: set.lab(k), text: hasOwn(r, k) ? cellText(r[k]) : "" })).filter(f => f.text !== "");   /* an own read: a row without a field named constructor or toString has no such field */
  /* a flat row with more to show than its line opens too: it is drawn by the same tree, with no children */
  if (!nests && drawn.includes("parent") && rows.some(r => moreOf(r).length || ask.open(r).length)) { tree = nestData(set, pk, v.limit); rows = tree.rows; }
  let shape: { roots: Row[]; groups: Map<Row, { key: string | null; label: string | null; rows: Row[] }[]>; kids: Map<Row, Row[]>; more: (r: Row) => { key: string; label: string; text: string }[]; has: (r: Row) => boolean; open: () => boolean; keyOf: (r: Row) => string | undefined } | null = null;
  if (tree) {
    const groups = new Map<Row, { key: string | null; label: string | null; rows: Row[] }[]>();
    tree.groups.forEach((gs, p) => {
      const out = gs.map(g => ({ key: g.key, label: g.key === null ? null : set.lab(g.key), rows: g.rows })).filter(g => g.rows.length);
      if (out.length) groups.set(p, out);
    });
    const more = new Map<Row, ReturnType<typeof moreOf>>(), moreFor = (r: Row) => { let m = more.get(r); if (!m) more.set(r, m = moreOf(r)); return m; };
    /* `kids`: a row's children as one list */
    const kids = new Map<Row, Row[]>(); groups.forEach((gs, p) => kids.set(p, gs.flatMap(g => g.rows)));
    const keys = tree.keyOf;
    shape = { roots: tree.roots, groups, kids, more: moreFor, has: r => groups.has(r) || moreFor(r).length > 0 || ask.open(r).length > 0, open: () => false, keyOf: r => keys.get(r) };
  }
  let groups: { name: string | null; rows: Row[] }[] = [{ name: null, rows }];
  if (gk) {
    groups = []; const at = new Map<string, { name: string | null; rows: Row[] }>();
    rows.forEach(r => { const n = cellText(r[gk]); let g = at.get(n); if (!g) { g = { name: n, rows: [] }; at.set(n, g); groups.push(g); } g.rows.push(r); });
  }
  /* where a row's `link` and `icon` stand in a table: the column of the row's label (the field `label`, else the source's first), else
     the first column that is not the badge */
  const shown = (k: string | undefined) => k !== undefined && k !== roles.badge && lineKeys.has(k) ? k : null;
  const lead = shown("label") ?? shown(set.first) ?? (cols.find(c => c.key !== roles.badge) || { key: null }).key;
  return { as, set, groups, roles, cols, tree: shape, lead, ask };
}
