/*
 * What the caller hands the drawing before it draws: the element builder (the drawing touches no browser global), the
 * interface language, and where a link to a heading or a module leads.
 *
 * Effects: none
 */
export type Attrs = Record<string, unknown> | null | undefined;
export type El = (tag: string, attrs?: Attrs, ...children: any[]) => any;

export interface LinkHooks {
  moduleLink(target: string, kids: unknown): any;
  link(target: string, label?: string): any;
  anchor(slug: string, kids: unknown): any;
}

export let el: El;
export let lang = "en";
export let moduleLinkNode: (target: string, kids: unknown) => any;
export let linkHooks: (scope: string | null) => LinkHooks;

export function setDrawing(with_: {
  el: El;
  lang?: string;
  moduleLinkNode: (target: string, kids: unknown) => any;
  linkHooks: (scope: string | null) => LinkHooks;
}): void {
  el = with_.el;
  lang = with_.lang ?? "en";
  moduleLinkNode = with_.moduleLinkNode;
  linkHooks = with_.linkHooks;
}

export function setLang(tag: string): void {
  lang = tag || "en";
}
