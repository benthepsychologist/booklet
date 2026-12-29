/*
 * How callouts, card pictures and citation lines look.
 *
 * Effects: none
 */
/* How a callout is drawn, by kind: its hue (the hue-* rule it takes) and its Lucide icon. */
export const CALLOUT_LOOK: Record<string, { hue: string; icon: string; label: string }> = {};
[["note","sky","pencil"],["abstract","petrol","clipboard-list","summary","tldr"],["info","sky","info"],["todo","sky","circle-check"],
 ["tip","sage","lightbulb"],["important","lilac","star"],["success","sage","check","check","done"],["question","lilac","circle-help","help","faq"],
 ["warning","sun","triangle-alert","caution","attention"],["failure","rose","x","fail","missing"],["danger","rose","octagon-alert","error"],
 ["bug","rose","bug"],["example","lilac","flask-conical"],["quote","slate","quote","cite"],["diff","petrol","git-compare"],
 ["law","slate","scale"],["opinion","rose","message-circle"]
].forEach(([k,hue,ic,...aka]: string[])=>{[k,...aka].forEach(n=>{CALLOUT_LOOK[n]={hue,icon:ic,label:k};});});
export const calloutLook=(kind: unknown)=>{const k=String(kind==null?"":kind).toLowerCase();return Object.prototype.hasOwnProperty.call(CALLOUT_LOOK,k)?CALLOUT_LOOK[k]:CALLOUT_LOOK.note;};
export const isWhole=(v: unknown)=>typeof v==="number"?Number.isInteger(v)&&v>0:/^\d+$/.test(String(v==null?"":v).trim());
/* like nonEmpty, but for a value that may be a number (a page, 0): anything but null and a blank string */
export const hasVal=(v: unknown)=>v!=null&&String(v).trim()!=="";
export const clip=(s: unknown,n: number)=>{const t=String(s==null?"":s).replace(/\s+/g," ").trim();return t.length>n?t.slice(0,n-1).trimEnd()+"…":t;};
export function pageLine(c: { page?: unknown },Rt: { page: (p: unknown)=>string }){const p=hasVal(c.page)?String(c.page).trim():"";
  /* a page may be a place that is not a number ("art. 14"), shown as written */
  return !p?"":isWhole(p)?Rt.page(p):p;}
/* A footnote that names no source (a reference written as it was given, with no title and quote to read out of it) is a plain
   reference: its text is drawn as it stands, with no quotation marks and no line about a missing source. The red line is for a
   citation that names a source the module does not hold. */
export const plainRef=(c: { source?: unknown },src: unknown)=>!src&&!hasVal(c.source);
export const LEAD_EMOJI=/^(\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)\s*/u;
