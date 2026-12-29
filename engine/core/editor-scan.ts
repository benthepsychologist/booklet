/*
 * The editing panel's view of the one parse (parse.ts): the Booklet lines and fences as a list in file order, the ids already used
 * by scope, what a piece inserted at each line would be inside, and what holds a line. Nothing here reads the note's lines for itself:
 * the parse says what each one is, and this file only walks its blocks. It reports no problems (the reader's own list and the linter
 * do that).
 *
 * Line numbers are 0-based, as Obsidian's editor counts them.
 *
 * Scopes, as the linter keys them: a module's id for what is inside its fence; null for the activities outside every fence (one
 * module with no name); SHARED for a menu outside every fence. Block ids and footnote ids are kept for the whole file as well,
 * since two modules sharing one is a linter warning. A tab's id and a page's id are their own (SPEC section 4): neither is among
 * the module's ids, and neither is in `scoped`. Plain TypeScript: nothing here imports Obsidian.
 */
import { LP, LINTER_QUESTIONS } from "./editor-patterns";
import type { Words } from "./lines";
import { holdersOf, isThematicBreak, parseNote, quotedQuestionIds, recordItems, type LineBlock, type Holder, type Region } from "./parse";

export const SHARED = "\0shared";
export type Scope = string | null;

const at = (lines: readonly string[], i: number): string => lines[i] ?? "";

/** id_word: a name as an id, as the renderer makes one (a tab with no id written is named by its title). */
export function idWord(s: string): string {
	let t = (s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "");
	t = t
		.normalize("NFC")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60)
		.replace(/-+$/, "");
	return t.replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
}

// ---------------------------------------------------------------- the scan

/** What a piece inserted at a line would be inside. */
export interface ScanState {
	section: "content" | "data" | "records";
	mod: string | null;
	dataScope: string | null;
	act: string | null;
	inAct: boolean;
	group: number;
	front: boolean;
	tabPlace: string | null;
	/** The id of the last module line met above (open or closed): what a data section placed here is for. */
	lastModule: string | null;
}

export interface ScanItem {
	type: "records" | "fence" | "group" | "ignored" | "data" | "module" | "module-end" | "tab" | "page-named" | "activity" | "question" | "menu" | "callout" | "page";
	line: number;
	end?: number;
	recAt?: number;
	kind?: string;
	id?: string | null;
	words?: Words;
	/** Why the parse says this line is not drawn, "" when it is. */
	why?: string;
	title?: string;
	fold?: string;
	mod?: string | null;
	act?: string | null;
	inGroup?: boolean;
	section?: string;
	reads?: boolean;
	/** A callout whose body holds blocks, so it stands for itself and is no question's hint or solution. */
	holds?: boolean;
	names?: string | null;
	// a tab
	tabId?: string;
	where?: string;
	written?: string | null;
	tabPlace?: string | null;
	// a named page
	pageId?: string;
	// a fence
	info?: string;
	blockId?: string | null;
	blockLine?: number | null;
	scope?: Scope;
}

export interface ScanIds {
	modules: Map<string, number>;
	scoped: Map<string, Map<string, number>>;
	dataBlocks: Map<string, Set<string>>;
	blocks: Map<string, { line: number; scope: Scope; info: string }>;
	footnotes: Map<string, number>;
	labels: Set<string>;
	reserved: Set<string>;
	tabs: Map<string, Set<string>>;
	/** The ids of every named page in the file (a page's id is unique in its tab; the panel gives out ids unique in the file). */
	pages: Set<string>;
}

export interface Scan {
	lines: string[];
	/** The lines as the reader reads them: `lines`, with a group's body unquoted in place (one `>` off each, once per group around it). The same count and numbering as `lines`. */
	read: string[];
	bodyStart: number;
	hasFrontMatter: boolean;
	implicit: boolean;
	items: ScanItem[];
	ids: ScanIds;
	regions: Region[];
	/** What holds lines of the note: the records section, code fences, comments (see `holdersOf`). */
	holders: Holder[];
	stateAt: ScanState[];
	initialState: ScanState;
}

/** The key a scope has in `scoped` and `dataBlocks` (null, the bare activities, is the empty string, which no module id can be). */
export const keyOf = (scope: Scope): string => (scope === null ? "" : scope);

const BEFORE_ALL: ScanState = { section: "content", mod: null, dataScope: null, act: null, inAct: false, group: 0, front: false, tabPlace: null, lastModule: null };

export function scan(text: string): Scan {
	const parsed = parseNote(text);
	const original = parsed.lines;
	// a group's body is unquoted in place below; `original` is kept
	const lines = original.slice();
	const { bodyStart, regions } = parsed;
	const hasFrontMatter = bodyStart > 0;
	const implicit = !parsed.structured;

	const items: ScanItem[] = [];
	const ids: ScanIds = {
		modules: new Map(),
		scoped: new Map(),
		dataBlocks: new Map(),
		blocks: new Map(),
		footnotes: new Map(),
		labels: new Set(),
		reserved: new Set(),
		tabs: new Map(),
		pages: new Set(),
	};
	const claimIn = (scope: Scope, id: string | null, line: number): void => {
		if (!id) return;
		const key = keyOf(scope);
		if (!ids.scoped.has(key)) ids.scoped.set(key, new Map());
		const m = ids.scoped.get(key);
		if (m && !m.has(id)) m.set(id, line);
	};

	// the state after each line: what a piece inserted below that line would be inside
	const stateAt: ScanState[] = new Array<ScanState>(lines.length);
	let st: ScanState = { section: "content", mod: null, dataScope: null, act: null, inAct: false, group: 0, front: hasFrontMatter, tabPlace: null, lastModule: null };
	const set = (patch: Partial<ScanState>): void => {
		st = Object.assign({}, st, patch);
	};
	const mark = (from: number, to: number): void => {
		for (let k = from; k < to && k < lines.length; k++) stateAt[k] = st;
	};
	mark(0, bodyStart);
	set({ front: false });

	// what answers are stored under: records lines' module ids, the activity an entries or draft block names, JSON keys
	for (const r of regions) {
		for (const it of recordItems(original, r)) {
			if (it.type === "records" && it.words.id) ids.reserved.add(it.words.id);
			if (it.type !== "fence") continue;
			const words = it.info.split(/\s+/);
			if (/^booklet$/i.test(words[0] ?? "") && /^(?:entries|draft)$/i.test(words[1] ?? "") && words[2]) ids.reserved.add(words[2]);
			for (const key of it.raw.matchAll(/"([A-Za-z0-9][A-Za-z0-9-]*)"\s*:/g)) if (key[1]) ids.reserved.add(key[1]);
		}
	}
	// a question written inside a callout is an id the reader may draw: a new piece never takes it
	for (const id of quotedQuestionIds(parsed, LINTER_QUESTIONS)) ids.reserved.add(id);

	let curAct: string | null = null;
	let actLine = -1;
	let lastModule: string | null = null;
	let prevProse = false;
	let groups = 0;
	const tabPlaces = new Map<string, number>();
	// where a tab line here would belong, for the linter's rule that tab ids differ there: the activity (its line), or the opening of
	// the open module, or nowhere
	const tabPlace = (): string | null => (st.section !== "content" ? null : st.inAct || implicit ? "act@" + actLine : st.mod ? "module:" + st.mod : null);
	const noteDefs = (ln: string, i: number): void => {
		const nd = LP.FOOTNOTE_DEF.exec(ln);
		if (nd?.[1] && !ids.footnotes.has(nd[1])) ids.footnotes.set(nd[1], i);
		const ld = LP.LINK_DEF.exec(ln.replace(/`[^`]*`/g, ""));
		if (ld?.[1]) ids.labels.add(ld[1].trim().toLowerCase());
	};
	/** The place the parse gives a block, as the state a piece would stand in. */
	const stand = (b: LineBlock): void => {
		const p = b.place;
		const inAct = p.activity !== null && p.activity >= 0;
		set({ section: p.section, mod: p.module || null, dataScope: p.dataModule, inAct, act: curAct, group: groups, lastModule });
		set({ tabPlace: tabPlace() });
	};

	const read = (blocks: readonly LineBlock[], from: readonly string[]): void => {
		for (const b of blocks) {
			const i = b.from;
			const wasProse = prevProse;
			prevProse = false;
			if (b.kind === "front") continue;
			if (b.kind === "records") {
				const r = regions.find((x) => x.start === i);
				if (!r) continue;
				items.push({ type: "records", line: i, end: r.end, recAt: r.recordsLine });
				const saved = st.section;
				set({ section: "records", tabPlace: null, group: groups });
				mark(i, b.to);
				set({ section: r.closed ? saved : "records" });
				set({ tabPlace: tabPlace() });
				continue;
			}
			if (b.kind === "fence") {
				stand(b);
				const info = b.info ?? "";
				const scope: Scope = b.place.section === "content" ? b.place.module || null : b.place.dataModule;
				const bid = b.blockId ?? null;
				if (bid !== null && !ids.blocks.has(bid)) ids.blocks.set(bid, { line: b.idLine!, scope, info });
				if (bid !== null && /^booklet[ \t]+data\b/i.test(info)) {
					const key = keyOf(scope);
					if (!ids.dataBlocks.has(key)) ids.dataBlocks.set(key, new Set());
					ids.dataBlocks.get(key)?.add(bid);
				}
				// a plain code fence is prose to the renderer
				if (!/^booklet(?:[ \t]|$)/i.test(info) && bid === null) prevProse = true;
				items.push({ type: "fence", line: i, end: Math.min(b.close!, lines.length - 1), info, blockId: bid, blockLine: b.idLine ?? null, scope, mod: b.place.module || null, act: curAct, inGroup: groups > 0, why: b.why });
				mark(i, b.to);
				continue;
			}
			if (b.kind !== "callout") {
				stand(b);
				const ln = at(from, i);
				if (b.kind === "blank") {
					mark(i, b.to);
					continue;
				}
				for (let k = i; k < b.to; k++) noteDefs(at(from, k), k);
				if (ln.trim() === "%%") prevProse = wasProse; // a bare `%%` is nothing to the renderer: the line above still counts
				else if (b.kind === "break" && isThematicBreak(ln, wasProse)) {
					// a page break: any thematic break in an activity or a tab, outside a group (`---` straight under text is a heading)
					if (!groups && b.place.section === "content" && b.place.activity !== null) items.push({ type: "page", line: i, mod: st.mod, act: curAct });
				} else prevProse = true;
				mark(i, b.to);
				continue;
			}

			const kind = b.name!;
			const w = b.words!;
			const reads = kind === "group" && b.inner !== undefined;
			const base = { line: i, kind, id: w.id, words: w, title: b.title!, fold: b.fold!, mod: b.place.module || null, act: curAct, inGroup: groups > 0, section: b.place.section, why: b.why };
			if (groups && (kind === "module" || kind === "activity" || kind === "tab" || kind === "page" || kind === "row" || kind === "data" || kind === "records")) {
				// a structure line cannot go inside a group: the linter refuses it and a renderer ignores it
				items.push({ type: "ignored", ...base });
				mark(i, b.to);
				continue;
			}
			if (kind === "activity") {
				actLine = i;
				tabPlaces.set("act", 0);
				curAct = w.id || null;
				base.act = curAct;
			}
			if (kind === "module" && !w.flags.has("end")) {
				lastModule = w.id ?? lastModule;
				if (w.id && !ids.modules.has(w.id)) ids.modules.set(w.id, i);
			}
			stand(b);
			if (kind === "group") items.push({ type: "group", end: b.bodyEnd!, reads, ...base });
			if (kind === "data") items.push({ type: "data", names: w.id, ...base });
			else if (b.place.section === "data") {
				if (kind === "menu") items.push({ type: "menu", ...base });
			} else if (kind === "module") {
				if (w.flags.has("end")) items.push({ type: "module-end", ...base });
				else items.push({ type: "module", ...base, mod: w.id });
			} else if (kind === "tab") {
				const inActivity = b.place.activity !== null;
				const placeKey = inActivity ? "act" : "module:" + st.mod;
				const place = (tabPlaces.get(placeKey) ?? 0) + 1;
				tabPlaces.set(placeKey, place);
				const written = w.id && LP.ID_PATTERN.test(w.id) ? w.id : null;
				const tid = written || idWord(b.title!) || "tab-" + place;
				const where = inActivity ? "activity" : st.mod ? "module" : "none";
				const tp = st.tabPlace;
				if (tp) {
					if (!ids.tabs.has(tp)) ids.tabs.set(tp, new Set());
					ids.tabs.get(tp)?.add(tid);
				}
				items.push({ type: "tab", tabId: tid, where, written, tabPlace: tp, ...base });
			} else if (kind === "page") {
				const written = w.id && LP.ID_PATTERN.test(w.id) ? w.id : null;
				if (written) ids.pages.add(written);
				items.push({ type: "page-named", pageId: written || idWord(b.title!), ...base });
			} else if (kind === "activity") items.push({ type: "activity", ...base });
			else if (LINTER_QUESTIONS.has(kind)) items.push({ type: "question", ...base });
			else if (kind === "menu") items.push({ type: "menu", ...base });
			else if (kind !== "group") items.push({ type: "callout", holds: b.inner !== undefined, ...base });
			// the ids a module's activities, questions, menus and copy lines share (a module line's id is the file's, above)
			if (w.id && (LINTER_QUESTIONS.has(kind) || kind === "activity" || kind === "copy")) claimIn(st.mod, w.id, i);
			if (w.id && kind === "menu") claimIn((st.section === "data" ? st.dataScope : st.mod) ?? SHARED, w.id, i);
			if (reads) {
				for (let k = i + 1; k < b.bodyEnd!; k++) lines[k] = at(b.inner!.lines, k);
				mark(i, i + 1);
				groups++;
				read(b.inner!.blocks, b.inner!.lines);
				groups--;
				prevProse = false;
			} else mark(i, b.to);
		}
	};
	read(parsed.blocks, original);
	return { lines: original, read: lines, bodyStart, hasFrontMatter, implicit, items, ids, regions, holders: holdersOf(original, bodyStart, regions), stateAt, initialState: stateAt[0] ?? st };
}

/** The state a line inserted before line `at` would be in: the state after the line above it. */
export function stateBefore(s: Scan, at: number): ScanState {
	if (at <= 0) return { ...BEFORE_ALL };
	return s.stateAt[Math.min(at, s.stateAt.length) - 1] ?? { ...BEFORE_ALL };
}

// ---------------------------------------------------------------- what holds a line

export type HeldBy = Holder["kind"];

/**
 * What holds this line, when it is not the booklet's own text: the records section (kept data), a code fence (its fence lines and
 * what is inside), a comment, a math block or preformatted text. A Booklet-looking line in any of them is not a line of the booklet.
 */
export function heldBy(s: Scan, line: number): HeldBy | null {
	const h = s.holders.find((x) => line >= x.inside && line <= x.end);
	return h ? h.kind : null;
}

const KIND_WORDS: Record<Exclude<HeldBy, "records">, string> = { fence: "a code block", comment: "a comment", math: "a math block", pre: "preformatted text" };

/** Why the panel offers nothing for a line that something holds, in a sentence. */
export const heldWords = (h: HeldBy): string =>
	h === "records"
		? "This line is in the records section. That section is kept data, and the panel doesn't change it."
		: `This line is inside ${KIND_WORDS[h]}, so the reader does not take it for a line of the booklet. The panel doesn't change it.`;
