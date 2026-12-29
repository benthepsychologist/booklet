/*
 * The interface words and dates, in the reader's language.
 *
 * Effects: none
 */
import { lang } from "./context";
import { STRINGS_SRC } from "./strings";

type Table=Record<string,unknown>;
const isObj=(x: unknown): x is Table=>x!==null&&typeof x==="object"&&!Array.isArray(x);
/* `over` laid on top of `base`, without sharing objects with either; only the built-in tables are merged */
function merged(base: Table,over: Table): Table{const out: Table={};
  for(const k of Object.keys(base)){const v=base[k];out[k]=isObj(v)?merged(v,{}):v;}
  for(const k of Object.keys(over)){const v=over[k],was=out[k];out[k]=isObj(v)?merged(isObj(was)?was:{},v):v;}
  return out;}
/* a completed table has every word its base has, so it is the base's shape */
const mergeDeep=<T extends Table>(base: T,over: Table): T=>merged(base,over) as T;
const ES=mergeDeep(STRINGS_SRC.en,STRINGS_SRC.es);
type Words=typeof STRINGS_SRC.en;
export const STRINGS: Record<string,Words>={en:STRINGS_SRC.en,fr:mergeDeep(STRINGS_SRC.en,STRINGS_SRC.fr),es:ES,"es-AR":mergeDeep(ES,STRINGS_SRC["es-AR"])};
/* One group of the interface table, in the reader's language, else English. */
export const strings=<G extends keyof Words>(g: G): Words[G]=>(STRINGS[lang]&&STRINGS[lang][g])||STRINGS.en[g];
/* the words that stand where an image would be (the Markdown engine reads them through this, when it has a page around it) */
export const imgNoteText=()=>strings("ui").imgNotShown;
export const LOCALES: Record<string,string>={en:"en-CA",fr:"fr-CA",es:"es-419"};
export const locale=()=>lang.includes("-")?lang:(LOCALES[lang]||"en-CA");
/* a citation's `YYYY-MM-DD`: "3 March 2026"; anything else is shown as written */
export const longDate=(d: unknown)=>{const m=String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);if(!m) return String(d);
  try{return new Date(+m[1],+m[2]-1,+m[3]).toLocaleDateString(locale(),{day:"numeric",month:"long",year:"numeric"});}
  catch(e){return String(d);}};
/* ---- languages ----
   A booklet's `lang` (its front matter's, kept as raw.lang) is the language of the page around it (SPEC.md section
   9): the interface speaks it where the renderer has strings for it, and English where it has not. The reader's own
   choice (the header's EN / ES / FR) wins over it, whatever a booklet says: see uiLang. */
export const primaryOf=(l: unknown)=>String(l||"").split("-")[0].toLowerCase();
/* es-ar → es-AR, ES → es: the one spelling every table and slot uses */
export const normTag=(x: unknown)=>{const p=String(x||"").trim().split("-");if(!/^[A-Za-z]{2,3}$/.test(p[0])) return "";
  return [p[0].toLowerCase(),...p.slice(1).map(q=>q.length===2?q.toUpperCase():q)].join("-");};
/* the interface table a tag reads from: itself, else its primary language, else none */
export const tableTag=(x: unknown)=>{const t=normTag(x);return STRINGS[t]?t:(STRINGS[primaryOf(t)]?primaryOf(t):"");};
