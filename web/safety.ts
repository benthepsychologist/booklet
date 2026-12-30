/*
 * What is safe to draw: the SVG rules, a diagram source, an image path and its bytes.
 *
 * Effects: none
 */
import { bare, hasOwn } from "./query";

export const SVG_KEEP=new Set("svg g defs title desc symbol use path rect circle ellipse line polyline polygon text tspan textpath clippath mask lineargradient radialgradient stop pattern marker".split(" "));
export const SVG_ATTRS=new Set(("viewbox d x y width height cx cy r rx ry fx fy points x1 y1 x2 y2 dx dy rotate transform "
  +"fill stroke opacity class id role focusable preserveaspectratio gradientunits gradienttransform spreadmethod offset "
  +"patternunits patterncontentunits patterntransform clippathunits maskunits maskcontentunits markerunits "
  +"markerwidth markerheight refx refy orient startoffset pathlength xmlns xmlns:xlink href xlink:href style "
  +"clip-path mask text-anchor font-size font-weight font-family font-style letter-spacing dominant-baseline "
  +"display visibility pointer-events shape-rendering vector-effect clip-rule fill-rule color stop-color stop-opacity").split(" "));
/* the properties a style attribute may carry: the presentation ones only (no position, z-index, content ...) */
export const SVG_STYLE_PROPS=new Set(("fill stroke opacity transform clip-path mask text-anchor font-size font-weight font-family "
  +"font-style letter-spacing dominant-baseline display visibility pointer-events shape-rendering vector-effect "
  +"clip-rule fill-rule color stop-color stop-opacity").split(" "));
export const svgFamily=(n: string)=>/^(fill|stroke|marker)-[a-z-]+$/.test(n);
export const svgNameOk=(n: string)=>SVG_ATTRS.has(n)||/^(aria|data)-[a-z0-9_.-]*$/.test(n)||svgFamily(n);
export const SVG_ID=/^[A-Za-z_][A-Za-z0-9_.:-]*$/;
/* the one value rule: plain characters; the only url( is url(#name); none of the words that fetch */
export const svgValueOk=(v: unknown)=>{const rest=String(v).replace(/url\(\s*#[A-Za-z_][A-Za-z0-9_.:-]*\s*\)/gi,"");
  return /^[A-Za-z0-9#%.,\-_()+\s]*$/.test(rest)&&!/url|image|src|expression|element|paint|cross-fade|attr|local|import|var|env/i.test(rest);};
/* the parts this renderer knows, and the global name each defines once it has run: the only names a part address is made from */
export const LIB_GLOBAL={mermaid:"__esbuild_esm_mermaid_nm",temml:"temml"};
/* the sha256 of each part, as an integrity value (base64 of the digest whose hex its notice gives): what an http or https page asks
   the browser to check a part against. test/figures.test.js holds each to its notice and to the part itself. */
export const LIB_SRI={mermaid:"sha256-FDwbk0XEWWP/Qp2kvc2QUTFqQ1Iuqe3XzLeof/lHqAQ=",temml:"sha256-GrGRSK/g28g2t6dPNEBxs/OnCnqCWa5ASedolPzfjZU="};
/* A DIAGRAM THAT COULD MAKE THE PAGE ASK FOR AN ADDRESS IS NOT HANDED TO THE LIBRARY (SPEC.md section 6).
   The renderer fetches nothing a file names, and mermaid, even started securityLevel "strict", will request an
   address its source names (an image node, an icon, a picture in a label, a style that carries url()). So the
   source is read here first, as text, and a diagram that holds any of the following is shown as its source with
   one quiet line, and mermaid never sees it. This is a refusal of a broad class, not a parse of mermaid:
   what cannot be ruled out is refused. Returns "" for a diagram that may be drawn, else a short name for the
   first thing found (the tests name each one).
     directive    a %%{ ... }%% directive: it can set a theme's CSS, a font address or a style
     frontmatter  a line of three or more dashes: mermaid's own front matter, which carries the same settings
     shape-block  an @{ ... } block with a key outside the plain ones below, with an image, icon, address or
                  link inside it, or never closed (this is where img: and icon: live)
     key          the words img, icon, image, src, href, url, link, links, sprite or properties written as a
                  key (followed by : or =), in any diagram type
     line         a line that opens with click, callback, link, links or properties
     markdown-image  ![ in a diagram's text (a label can hold Markdown)
     html         an HTML tag other than the plain ones (br, b, i, u, s, strong, em, sub, sup, small, code,
                  with no attributes); <<stereotype>> marks are not tags and are left alone
     entity       an HTML or mermaid character entity (&lt; or #60;), which mermaid turns back into a tag
     address      ://, which an address needs
     css          a function that fetches (url, src, image, image-set, cross-fade, element, paint, expression,
                  local), an at-rule (@import, @font-face and the rest), or, on a style, classDef or linkStyle
                  line, anything outside letters, digits, spaces and # % . , : ; ( ) - _ ' "
     backslash    a backslash that touches no bracket or slash (CSS reads \75 rl( as url()
   Not done: parsing mermaid. A diagram that passes is still drawn by a library started securityLevel "strict"
   with htmlLabels off, behind the Content-Security-Policy on the hosted page, and test/mermaid-browser.js draws
   a corpus of diagrams and a matrix of probes with a request counter, so a gap shows there. */
export const MM_SAFE_KEYS=new Set(["shape","label","form","pos","w","h","constraint","type","alias","ticket","assigned","priority","class","labeltype"]);
export const MM_PLAIN_TAGS=/<\/?(?:br|b|i|u|s|strong|em|sub|sup|small|code)\s*\/?>/gi;
export const MM_CSS_FNS=new Set(["rgb","rgba","hsl","hsla","hwb","lab","lch","oklab","oklch","calc","min","max","clamp"]);
export function diagramRisk(code: unknown): string{
  const src=String(code==null?"":code),lines=src.split(/\r\n|\r|\n/);
  if(/%%\s*\{/.test(src)) return "directive";
  if(lines.some(l=>/^\s*-{3,}\s*$/.test(l))) return "frontmatter";
  for(let at=src.indexOf("@{");at>=0;at=src.indexOf("@{",at+2)){
    const end=src.indexOf("}",at);if(end<0) return "shape-block";
    const body=src.slice(at+2,end);
    if(/\b(?:img|icon|image|src|url|href|link)/i.test(body)||/:\/\/|\/\//.test(body)) return "shape-block";
    for(const k of body.matchAll(/(?:^|[,\s])["']?([A-Za-z_][\w-]*)["']?\s*:/g)) if(!MM_SAFE_KEYS.has(k[1].toLowerCase())) return "shape-block";}
  if(/(?:^|[\s{,"'(\[$])(?:img|icon|image|images|src|href|url|link|links|sprite|properties)["']?\s*[:=]/i.test(src)) return "key";
  if(lines.some(l=>/(?:^|;)\s*(?:click|callback|link|links|properties)\b/i.test(l))) return "line";
  if(src.includes("![")) return "markdown-image";
  const bare=src.replace(/<<[^<>\n]*>>/g,"").replace(MM_PLAIN_TAGS,"");
  if(/<[A-Za-z!?\/]/.test(bare)) return "html";
  if(/&#?\w*;|#\w+;/.test(lines.map(l=>/^\s*(?:style|classdef|linkstyle)\b/i.test(l)?l.replace(/#(?=[0-9a-f]*[a-f])(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8});/gi,"#;"):l).join("\n"))) return "entity";
  if(src.includes("://")) return "address";
  if(/(?:^|[^\w-])(?:url|src|image|image-set|cross-fade|element|paint|expression|local)\(/i.test(src)||/(?:^|[\s;{}])@[A-Za-z-]/.test(src)) return "css";
  for(const l of lines){if(!/^\s*(?:style|classdef|linkstyle)\b/i.test(l)) continue;
    if(!/^[\w\s#%.,:;()\-'"]*$/.test(l)) return "css";
    for(const f of l.matchAll(/([A-Za-z_-][\w-]*)\(/g)) if(!MM_CSS_FNS.has(f[1].toLowerCase())) return "css";}
  if(/(?<![\[\(\{\/])\\(?![\]\)\}\/])/.test(src)) return "backslash";
  return "";}
/* The kinds of image a booklet may name, by extension. */
export const IMG_EXT={svg:"image/svg+xml",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif"};
export const IMG_PATH_MAX=200;
/* the most bytes a file a booklet names beside it may hold: an image, a data file */
export const LINK_BYTES=5*1024*1024;
/* the checked path an image names, with its extension, or null */
export function imagePath(raw: unknown){const p=String(raw==null?"":raw);
  if(!p||p.length>IMG_PATH_MAX||p.charAt(0)==="/"||!/^[A-Za-z0-9_.\/-]+$/.test(p)) return null;
  if(p.split("/").some(x=>x===""||x.charAt(0)===".")) return null;
  const m=/\.([A-Za-z0-9]+)$/.exec(p),ext=m?m[1].toLowerCase():"";
  return hasOwn(IMG_EXT,ext)?{rel:p,ext}:null;}
/* whether the bytes are the kind of file the extension says. An SVG's start is skipped with indexOf, one step for each thing
   it passes (a BOM, blank space, an xml line, a comment, a DOCTYPE), so the work is linear in the 8 KB it looks at: a
   pattern with a lazy comment inside a repeat takes exponential time on a file of many comments (measured: 3 s for 28). */
export function svgStart(t: string): boolean{let i=0;const n=t.length,ws=(): void=>{while(i<n&&/\s/.test(t.charAt(i))) i++;};
  if(t.charCodeAt(0)===0xFEFF) i=1;
  ws();
  if(t.startsWith("<?xml",i)){const j=t.indexOf("?>",i);if(j<0||t.indexOf(">",i)!==j+1) return false;i=j+2;ws();}
  for(;;){
    if(t.startsWith("<!--",i)){const j=t.indexOf("-->",i+4);if(j<0) return false;i=j+3;ws();}
    else if(t.startsWith("<!DOCTYPE",i)&&/\s/.test(t.charAt(i+9))){
      let j=i+9;while(j<n&&t.charAt(j)!=="["&&t.charAt(j)!==">") j++;
      if(t.charAt(j)==="["){j=t.indexOf("]",j);if(j<0) return false;j++;while(j<n&&/\s/.test(t.charAt(j))) j++;}
      if(t.charAt(j)!==">") return false;
      i=j+1;ws();}
    else break;}
  return t.startsWith("<svg",i)&&/[\s>\/]/.test(t.charAt(i+4));}
export function imageIs(ext: string,b: Uint8Array){const at=(i: number,...v: number[])=>v.every((x,k)=>b[i+k]===x);
  if(ext==="svg") return svgStart(new TextDecoder("utf-8").decode(b.subarray(0,8192)));
  if(ext==="png") return at(0,0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A);
  if(ext==="gif") return at(0,0x47,0x49,0x46,0x38)&&(b[4]===0x37||b[4]===0x39)&&b[5]===0x61;
  if(ext==="webp") return at(0,0x52,0x49,0x46,0x46)&&at(8,0x57,0x45,0x42,0x50);
  return at(0,0xFF,0xD8,0xFF);}
