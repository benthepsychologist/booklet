/*
 * A theme block's look: the colours and settings derived from a base theme.
 *
 * Effects: none
 */
import { THEME_BASES, THEME_COLOURS, THEME_DENSITIES, THEME_FONTS, THEME_STYLES, type ThemeSpec } from "../engine/core/theme-block";
/* A colour in widget data is a colour name (warm, green, amber, slate, teal, blue, purple), drawn in the active
   theme's own tone tokens with the theme's ink on it, so a cell looks right in every theme. A name
   this list does not hold is no colour. (A "tone" is `good`, `warn` or `bad`, in a view.) */
export const COLOUR_NAMES=["warm","green","amber","slate","teal","blue","purple"];
export const TH_NIGHT="night";
/* the names a theme block may give (the engine's) */
export const TH_BASES: string[]=[...THEME_BASES];
export const TH_COLOURS: string[]=[...THEME_COLOURS];
export const TH_FONTS: string[]=[...THEME_FONTS];
export const TH_DENSITIES: string[]=[...THEME_DENSITIES];
export const TH_STYLES: string[]=[...THEME_STYLES];
export const TH_HEX=/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
/* How a callout is drawn, by kind: its hue (one of HUES, the hue-* rule it takes) and its Lucide icon (art/icons/). The kinds are
   Obsidian's, with the aliases it and GitHub write; each alias is drawn as its first name and says that name. A kind this does not
   know is drawn as `note` is, as Obsidian does. `hint` and `solution` (kind "") are the question kinds and have their own drawing. */
export const HUES=["sky","rose","sage","sun","lilac","petrol","slate"];
type Rgb=number[];
type Tokens=Record<string,string>;
export const thRgb=(hex: unknown): Rgb=>{let h=String(hex).replace("#","");if(h.length===3) h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];const n=parseInt(h,16);return [(n>>16)&255,(n>>8)&255,n&255];};
export const thHex=(c: Rgb)=>"#"+c.map(v=>("0"+Math.max(0,Math.min(255,Math.round(v))).toString(16)).slice(-2)).join("");
export const thLum=(c: Rgb)=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*r+.7152*g+.0722*b;};
export const thRatio=(a: Rgb,b: Rgb)=>{const x=thLum(a),y=thLum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
export const thMix=(a: Rgb,b: Rgb,t: number)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
/* a tint of paper toward `tgt`, as strong as t0, eased back until every colour in `fgs` reads on it (at worst, paper itself) */
export const thTint=(P: Rgb,tgt: Rgb,t0: number,fgs: Rgb[],gfx?: Rgb[])=>{for(const k of [1,.7,.4,0]){const c=thMix(P,tgt,t0*k);if(fgs.every(f=>thRatio(f,c)>=4.5)&&(gfx||[]).every(f=>thRatio(f,c)>=3)) return c;}return P;};
/* the pairs drawn in (the same list as test/themes.test.js): text on its ground at 4.5 to 1, and a third item, 3, is a picture
   (graphics need 3 to 1) */
export const TH_PAIRS: [string,string,number?][]=[["ink","paper"],["ink","paper-deep"],["muted","paper"],["accent","paper"],["on-accent","accent"],["ink","field"],
  ["reader","field"],["ink","surface"],["accent","surface"],["muted","surface"],["warn","paper"],["on-ink","ink"],["on-ink","muted"],
  ["ink","accent-soft"],["ink","mark"],["warn","warn-soft"]];
/* each tone's deep colour on its wash, and ink on the wash (the bar's save status is drawn on the first: Saved on green, Saving…
   on amber, Unsaved on warm, the good, warn and bad tones) */
COLOUR_NAMES.forEach(t=>{TH_PAIRS.push(["tone-"+t+"-deep","tone-"+t]);TH_PAIRS.push(["ink","tone-"+t]);});
/* the views: a plain pill, a toned value on a card (and a badge pill on a toned card: its deep colour on the surface), a quiet note and a label on a toned tile */
TH_PAIRS.push(["reader","paper-deep"],["muted","paper-deep"]);
["warm","green","amber"].forEach(t=>{TH_PAIRS.push(["tone-"+t+"-deep","surface"],["muted","tone-"+t],["reader","tone-"+t]);});
/* the hues: deep text on its soft wash, on a card and on the page; ink on the wash; the vivid line on the wash and white on the solid fill (pictures) */
HUES.forEach(h=>{TH_PAIRS.push(["h-"+h+"-deep","h-"+h],["h-"+h+"-deep","surface"],["h-"+h+"-deep","paper"],["ink","h-"+h],
  ["h-"+h+"-vivid","h-"+h,3],["on-solid","h-"+h+"-solid",3]);});
/* every token a custom theme sets, from the base's table B and the custom colours in force */
export function thBuild(B: Tokens,use: Tokens): Tokens{
  const g=(n: string)=>thRgb(B["--"+n]),c=(k: string)=>use[k]?thRgb(use[k]):null;
  const P=c("paper")||g("paper"),I=c("ink")||g("ink"),A=c("accent")||g("accent");
  const deep: Record<string,Rgb>={green:c("good")||g("tone-green-deep"),amber:c("warn")||g("tone-amber-deep"),warm:c("bad")||g("tone-warm-deep"),
    slate:g("tone-slate-deep"),teal:g("tone-teal-deep"),blue:g("tone-blue-deep"),purple:g("tone-purple-deep")};
  const dark=thLum(P)<thLum(I),pi=!!(use.paper||use.ink),o: Tokens={};
  const set=(n: string,v: Rgb)=>{o["--"+n]=thHex(v);};
  if(pi){const pd=thMix(P,I,.05),fd=dark?pd:thMix(P,[255,255,255],.7);
    set("paper",P);set("ink",I);set("reader",I);set("paper-deep",pd);set("field",fd);set("surface",fd);set("rule",thMix(P,I,.18));
    let mu=I;for(const t of [.28,.2,.12,0]){const m=thMix(I,P,t);if([P,fd,pd].every(x=>thRatio(m,x)>=4.5)){mu=m;break;}}
    set("muted",mu);set("placeholder",thMix(I,P,.5));set("on-ink",P);set("on-ink-soft",thMix(P,I,.12));set("bar-bg",P);
    set("mark",thTint(P,deep.amber,.3,[I]));
    /* each hue's soft wash is paper tinted with the hue; its vivid, solid and deep stay the base's */
    for(const h of HUES){const d=g("h-"+h+"-deep");set("h-"+h,thTint(P,d,dark?.16:.12,[d,I],[g("h-"+h+"-vivid")]));}}
  if(use.accent||pi){set("accent",A);set("accent-soft",thTint(P,A,dark?.14:.1,[I]));set("rg-on",thMix(P,A,dark?.25:.1));
    let best=g("on-accent");[P,I].forEach(x=>{if(thRatio(x,A)>thRatio(best,A)) best=x;});set("on-accent",best);}
  if(use.bad||pi){set("warn",deep.warm);set("warn-soft",thTint(P,deep.warm,dark?.2:.12,[deep.warm]));}
  for(const t of COLOUR_NAMES){
    const own=(t==="green"&&use.good)||(t==="amber"&&use.warn)||(t==="warm"&&use.bad);
    if(own) set("tone-"+t+"-deep",deep[t]);
    if(own||pi) set("tone-"+t,thTint(P,deep[t],dark?.16:.14,[deep[t],I]));}
  return o;}
/* which custom colours a token owes its value to */
export const TH_OWES: Record<string,string[]>={paper:["paper"],ink:["ink"],reader:["ink"],"on-ink":["paper"],accent:["accent"],warn:["bad"],
  "tone-green-deep":["good"],"tone-amber-deep":["warn"],"tone-warm-deep":["bad"]};
export function thOwes(tok: string,o: Tokens,use: Tokens): string[]{if(!(("--"+tok) in o)) return [];
  let d=TH_OWES[tok];
  if(!d){d=["paper","ink"];
    if(tok==="accent-soft"||tok==="rg-on"||tok==="on-accent") d=d.concat("accent");
    else if(tok==="warn-soft") d=d.concat("bad");
    else if(tok==="mark") d=d.concat("warn");
    else{const m=/^tone-(green|amber|warm)$/.exec(tok);if(m) d=d.concat(({green:"good",amber:"warn",warm:"bad"} as Record<string,string>)[m[1]]);}}
  return d.filter(k=>use[k]);}
/* spec (from readTheme) and baseTable (a base theme's name to its token table) in; out:
   {base, tokens (#rrggbb by token name), font, density, style, colours, dropped: [{key, pair, ratio}]} */
export function themeDerive(spec: ThemeSpec|null|undefined,baseTable: (name: string)=>Tokens|null){
  const s: ThemeSpec=spec||{};
  const named=(list: string[],v: string|undefined,otherwise: string): string=>v!==undefined&&list.includes(v)?v:otherwise;
  const base=named(TH_BASES,s.base,"paper"),B=baseTable(base)||{};
  const font=named(TH_FONTS,s.font,"default"),density=named(TH_DENSITIES,s.density,"comfortable");
  /* the booklet's look (SPEC.md section 7): "" when it names none, and the host's default holds */
  const style=named(TH_STYLES,s.style,"");
  /* A theme block that names no base and no colour leaves the colours to the reader, whatever font, density or style it sets (SPEC.md section 7). */
  const hex=(k: string): string|null=>{const v=s[k];return typeof v==="string"&&TH_HEX.test(v)?v:null;};
  const colours=named(TH_BASES,s.base,"")!==""||TH_COLOURS.some(k=>hex(k)!==null);
  const use: Tokens={},dropped: { key: string; pair: string; ratio: number }[]=[];
  TH_COLOURS.forEach(k=>{const v=hex(k);if(v!==null) use[k]=v;});
  for(let round=0;round<8;round++){
    const o=thBuild(B,use),val=(t: string)=>thRgb(o["--"+t]||B["--"+t]),fails: { f: string; b: string; r: number }[]=[];
    for(const [f,b,min] of TH_PAIRS){const r=thRatio(val(f),val(b));if(r<(min||4.5)) fails.push({f,b,r});}
    if(!fails.length) return {base,tokens:o,font,density,style,colours,dropped};
    const hit=new Map<string,{ f: string; b: string; r: number }>();
    for(const x of fails){const d=[...thOwes(x.f,o,use),...thOwes(x.b,o,use)],pick=d.filter(k=>k!=="paper"&&k!=="ink");
      (pick.length?pick:d).forEach(k=>{if(!hit.has(k)) hit.set(k,x);});}
    if(!hit.size) break;
    hit.forEach((x,k)=>{delete use[k];dropped.push({key:k,pair:x.f+" on "+x.b,ratio:Math.round(x.r*100)/100});});}
  return {base,tokens:{},font,density,style,colours,dropped};}
export const colourOf=(c: { color?: unknown }|null|undefined)=>c&&typeof c.color==="string"&&COLOUR_NAMES.includes(c.color)?c.color:null;
