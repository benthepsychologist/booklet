/*
 * The one parse: a note split into blocks, every line in exactly one of them, and each block placed (in the booklet's or a module's
 * opening, in an activity, in a data section, after a module's end line) with the reason when it cannot be drawn. The reading model
 * (reader.ts), the Design tree (design-tree.ts), the editing panel's scan (editor-scan.ts) and the navigation are all made from these
 * blocks; together with lines.ts this is the only part of the engine that says what a note's lines are. Plain TypeScript: nothing
 * here imports Obsidian.
 *
 * Effects: none
 */
import {
	BLOCK_ID_LINE,
	CALLOUT_ANY,
	CALLOUT_LINE,
	COMMENT,
	FENCE_OPEN,
	ID_PATTERN,
	bodyEnd,
	fencedLines,
	calloutWords,
	fenceEnd,
	isBlank,
	splitLines,
	visibleLines,
	type Line,
	type Words,
} from "./lines";
import { referenceSource, type ReferenceSource } from "./references";

/* ---- front matter ---- */

export interface FrontMatter {
	head: string[] | null;
	bodyStart: number;
}

/** The lines between an opening `---` on line 1 and the next `---` (booklet.html frontMatter). */
export function frontMatterOf(lines: readonly string[]): FrontMatter {
	const first = (lines[0] ?? "").replace(/^\uFEFF/, "");
	if (first.trim() !== "---") return { head: null, bodyStart: 0 };
	let j = 1;
	while (j < lines.length && (lines[j] ?? "").trim() !== "---") j++;
	return { head: lines.slice(1, j), bodyStart: Math.min(j + 1, lines.length) };
}

/** One `key: value` line, quotes off (booklet.html kvLine). */
export function kvLine(ln: string): [string, string] | null {
	const m = /^([A-Za-z][A-Za-z0-9_-]*):[ \t]*(.*)$/.exec(ln);
	if (!m || m[1] === undefined) return null;
	let v = (m[2] ?? "").trim();
	if (/^".*"$/.test(v)) {
		try {
			const parsed: unknown = JSON.parse(v);
			v = typeof parsed === "string" ? parsed : v.slice(1, -1);
		} catch {
			v = v.slice(1, -1);
		}
	} else if (/^'.*'$/.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
	return [m[1], v];
}

/** The marker as text, quotes off, or "" when there is no `booklet:` line. */
export function markerOf(head: readonly string[] | null): string {
	for (const l of head ?? []) {
		const m = /^booklet:[ \t]*(.*?)[ \t]*$/.exec(l);
		if (m) return (m[1] ?? "").replace(/^(["'])(.*)\1$/, "$2");
	}
	return "";
}

/** A front matter value with its quotes off (a YAML string in double or single quotes), as kvLine reads a whole value. */
function unquote(v: string): string {
	const t = v.trim();
	if (/^".*"$/.test(t)) {
		try {
			const parsed: unknown = JSON.parse(t);
			return typeof parsed === "string" ? parsed : t.slice(1, -1);
		} catch {
			return t.slice(1, -1);
		}
	}
	return /^'.*'$/.test(t) ? t.slice(1, -1).replace(/''/g, "'") : t;
}

/**
 * One `media-from` value as an origin (SPEC section 2): `https:`, a host, a port if it is not the usual one, and nothing after it. A
 * trailing slash is taken off. Anything else (`http:`, a user name, a path, a query, a fragment, a wildcard, a space) is null. The origin
 * returned is the browser's own spelling of it (the host in lower case, a name in punycode), which is how the allow list compares.
 */
function originOfValue(v: string): string | null {
	if (!/^https:\/\/(?:\[[0-9a-f:.]+\]|[^/?#@*\s:[\]]+)(?::[0-9]{1,5})?\/?$/i.test(v)) return null;
	try {
		const u = new URL(v);
		return u.protocol === "https:" && u.hostname && !u.username && !u.password ? u.origin : null;
	} catch {
		return null;
	}
}

/**
 * What the front matter's `media-from` declares (SPEC section 2): one origin, several separated by commas, or a YAML list of them
 * (`head` is the lines between the `---` lines; the first is line 2 of the file). Nothing here allows anything: a declaration is only what
 * a reader may ask about when the booklet opens. A value that is not an origin is in `bad`, with the line it stands on (counting from 1)
 * and the value as written, and is left out; the other origins still count. An empty value declares nothing and is not bad.
 */
export function mediaFromOf(head: readonly string[] | null): { origins: string[]; bad: { line: number; text: string }[] } {
	const origins: string[] = [];
	const bad: { line: number; text: string }[] = [];
	const take = (value: string, line: number) => {
		const text = unquote(value);
		if (!text) return;
		const o = originOfValue(text);
		if (o === null) bad.push({ line, text });
		else if (!origins.includes(o)) origins.push(o);
	};
	const lines = head ?? [];
	for (const [n, l] of lines.entries()) {
		const m = /^media-from:[ \t]*(.*?)[ \t]*$/.exec(l);
		if (!m) continue;
		const value = m[1] ?? "";
		if (value && !value.startsWith("#")) {
			// one value, or several in it separated by commas (a quoted value is read whole, then split)
			for (const part of unquote(value.replace(/[ \t]+#.*$/, "")).split(",")) take(part, n + 2);
		} else {
			// a YAML list: the lines under the key that start with a dash, up to the first line that does not (blank lines and comments between are skipped)
			for (let j = n + 1; j < lines.length; j++) {
				const item = /^[ \t]*-(?:[ \t]+(.*?))?[ \t]*$/.exec(lines[j] ?? "");
				if (item) take((item[1] ?? "").replace(/[ \t]+#.*$/, ""), j + 2);
				else if ((lines[j] ?? "").trim() && !(lines[j] ?? "").trim().startsWith("#")) break;
			}
		}
		break; // a key written twice: the first is read
	}
	return { origins, bad };
}

/** A thematic break line: three or more of one of `-`, `*`, `_`, with spaces between allowed. */
export const THEMATIC_BREAK = /^ {0,3}([-*_])([ \t]*\1){2,}[ \t]*$/;

/**
 * Is this line a thematic break, as Markdown reads it? A run of hyphens straight under a line of text is that line's heading
 * underline instead; `- - -` (spaces between the hyphens) is no underline, so it breaks even there.
 */
export function isThematicBreak(line: string, textAbove: boolean): boolean {
	return THEMATIC_BREAK.test(line) && !(textAbove && /^ {0,3}-+[ \t]*$/.test(line));
}

/* ---- the records section and what holds a line ---- */

export interface Region {
	/** First line: the `%%` before the records line, or the records line itself. */
	start: number;
	/** Last line: the closing `%%`, or the file's last line when nothing closes it. */
	end: number;
	openedByPercent: boolean;
	closed: boolean;
	/** The first records line of the region. */
	recordsLine: number;
}

const RECORDS_AFTER_PERCENT = /^>[ \t]?\[!records\b/i;

/**
 * Every records region from line `from` on. Fenced code is skipped first, so a `%%` or a records
 * line inside a fence is never one. A second region (two files pasted together) is found as well.
 */
export function findRegions(lines: readonly string[], from: number): Region[] {
	const regs: Region[] = [];
	let rs: number | null = null;
	let via = false;
	let recAt = -1;
	for (let i = from; i < lines.length; i++) {
		const ln = lines[i] ?? "";
		const f = FENCE_OPEN.exec(ln);
		if (f && f[1]) {
			i = fenceEnd(lines, i, f[1]);
			continue;
		}
		if (ln.trim() === "%%") {
			if (rs !== null) {
				regs.push({ start: rs, end: i, openedByPercent: via, closed: true, recordsLine: recAt });
				rs = null;
			} else {
				let j = i + 1;
				while (j < lines.length && isBlank(lines[j])) j++;
				if (j < lines.length && RECORDS_AFTER_PERCENT.test(lines[j] ?? "")) {
					rs = i;
					via = true;
					recAt = j;
				}
			}
			continue;
		}
		const m = CALLOUT_LINE.exec(ln);
		if (m && m[1] && m[1].toLowerCase() === "records" && rs === null) {
			rs = i;
			via = false;
			recAt = i;
		}
	}
	if (rs !== null) regs.push({ start: rs, end: lines.length - 1, openedByPercent: via, closed: false, recordsLine: recAt });
	return regs;
}

/** Which lines are inside a records region. */
export function regionMask(n: number, regions: readonly Region[]): boolean[] {
	const mask = new Array<boolean>(n).fill(false);
	for (const r of regions) for (let k = r.start; k <= r.end && k < n; k++) mask[k] = true;
	return mask;
}

const at = (lines: readonly string[], i: number): string => lines[i] ?? "";

/** The index of the line after a fence's closing line and the `^id` line that follows it (blank lines between them included), if there is one. */
export function afterFence(lines: readonly string[], close: number): number {
	let m = close + 1;
	while (m < lines.length && isBlank(lines[m])) m++;
	return m < lines.length && BLOCK_ID_LINE.test(at(lines, m).trim()) ? m + 1 : close + 1;
}

/**
 * A run of lines the booklet's own text is not in: the records section (kept data), a code fence with its `^id`, or a comment of any
 * kind (`%%`, `<!-- -->`) or a `$$` or `<pre>` block over several lines. `from` is the first line of it (a comment's opening line has
 * the text before the mark), `inside` the first line that is held, `end` the last. A piece never goes between `from` and `end`.
 */
export interface Holder {
	kind: "records" | "fence" | "comment" | "math" | "pre";
	from: number;
	inside: number;
	end: number;
	/** A fence that never closes: it runs to the end of the note, so nothing can be placed in it or after it. */
	unclosed?: boolean;
}

/**
 * What kind of region the opener line of a hidden run opened: a comment (`<!--` or `%%`), a math block (`$$`) or preformatted text
 * (`<pre>`). The marks closed on the line itself are taken out first; the mark left is the one the run belongs to.
 */
function openerKind(line: string): "comment" | "math" | "pre" {
	let t = line.replace(/`+[^`]*`+/g, "");
	for (let n = 0; n < 8; n++) {
		const next = t.replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%|\$\$[\s\S]*?\$\$|<pre[\s>][\s\S]*?<\/pre>/gi, "");
		if (next === t) break;
		t = next;
	}
	const m = /<!--|%%|<pre[\s>]|\$\$/i.exec(t);
	const mark = (m?.[0] ?? "").toLowerCase();
	return mark === "$$" ? "math" : mark.startsWith("<pre") ? "pre" : "comment";
}

/**
 * The holders of a list of lines, found as the reader finds them: `visibleLines` (lines.ts) says which lines start inside a comment, a
 * `<pre>` or a `$$` block, and knows an inline code span holding `%%`, a mark with no closer after
 * it (which matches nothing) and both kinds of comment. `skip` marks the lines of the records section (see findRegions), which
 * are not scanned. `from` is the first line read (after the front matter).
 */
export function holdersOf(lines: readonly string[], from = 0, regions: readonly Region[] = []): Holder[] {
	const skip = lines.map(() => false);
	for (const r of regions) for (let k = r.start; k <= r.end && k < skip.length; k++) skip[k] = true;
	const { hidden } = visibleLines(lines, from, skip);
	const out: Holder[] = regions.map((r) => ({ kind: "records", from: r.start, inside: r.start, end: Math.min(r.end, lines.length - 1) }));
	let i = from;
	while (i < lines.length) {
		if (skip[i]) {
			i++;
			continue;
		}
		if (hidden[i]) {
			let j = i;
			while (j + 1 < lines.length && hidden[j + 1] && !skip[j + 1]) j++;
			out.push({ kind: openerKind(at(lines, i - 1)), from: Math.max(from, i - 1), inside: i, end: j });
			i = j + 1;
			continue;
		}
		const f = FENCE_OPEN.exec(at(lines, i));
		if (f) {
			const close = fenceEnd(lines, i, f[1] ?? "");
			const end = close >= lines.length ? lines.length - 1 : afterFence(lines, close) - 1;
			out.push({ kind: "fence", from: i, inside: i, end, ...(close >= lines.length ? { unclosed: true } : {}) });
			i = end + 1;
			continue;
		}
		i++;
	}
	return out.sort((a, b) => a.from - b.from);
}

/** Does this text open with front matter that has a `booklet:` line? */
export function isBookletText(text: string): boolean {
	const lines = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
	if (!lines.length || (lines[0] ?? "").replace(/\s+$/, "") !== "---") return false;
	for (const ln of lines.slice(1)) {
		if (ln.replace(/\s+$/, "") === "---") return false;
		if (/^booklet:/.test(ln)) return true;
	}
	return false;
}

/* ---- the line patterns, and what one line is ---- */

/** A line without the `\r` of its ending: callers that split a note on `\n` keep it. */
const bare = (l: string): string => (l.endsWith("\r") ? l.slice(0, -1) : l);

export interface Option {
	text: string;
	/** `[x]`: a correct option in a study booklet. Never an answer given. */
	correct: boolean;
	/** The option's reply: the bullets nested under it, one line each, as inline Markdown. Content, never an answer. */
	reply: string[];
}

export interface Anchor {
	/** The number as written: it is the stored answer. */
	n: number;
	text: string;
}

const OPTION_RE = /^[ \t]*[-*+][ \t]+\[([ xX])\][ \t]+(.*)$/;
const ANCHOR_RE = /^[ \t]*(\d+)[.)][ \t]+(.*)$/;
const BULLET_RE = /^[ \t]*[-*+][ \t]+(?:\[[ xX]\][ \t]+)?(.*)$/;
const NESTED_BULLET_RE = /^[ \t]*[-*+][ \t]+(.*)$/;
const TASK_RE = /^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/;

const colOf = (s: string) => s.replace(/\t/g, "    ").length;
const indentOf = (ln: string) => colOf((/^[ \t]*/.exec(ln) ?? [""])[0]);
const textColOf = (ln: string) => {
	const m = /^([ \t]*[-*+][ \t]+)\[/.exec(ln);
	return m && m[1] !== undefined ? colOf(m[1]) : indentOf(ln) + 2;
};

/** The first line of a list at `i`, after at most one blank line, or null when two blank lines stand there. */
function listStart(lines: readonly string[], i: number): number | null {
	let j = i;
	let blanks = 0;
	while (j < lines.length && isBlank(lines[j])) {
		j++;
		if (++blanks > 1) return null;
	}
	return j;
}

/** The task list under a choice or multi, with nested replies (booklet.html optionsUnder). */
function optionsUnder(lines: readonly string[], i: number): { items: Option[]; next: number } | null {
	let j = listStart(lines, i);
	if (j === null) return null;
	const items: Option[] = [];
	let at = 0;
	let bullet = -1;
	for (; j < lines.length; j++) {
		const ln = bare(lines[j] ?? "");
		const m = OPTION_RE.exec(ln);
		if (m) {
			items.push({ text: (m[2] ?? "").trim(), correct: /[xX]/.test(m[1] ?? ""), reply: [] });
			at = textColOf(ln);
			bullet = -1;
			continue;
		}
		const b = NESTED_BULLET_RE.exec(ln);
		const ind = indentOf(ln);
		if (!items.length || !ln.trim()) break;
		const reply = items[items.length - 1]!.reply;
		if (b && ind >= at) {
			bullet = ind;
			reply.push((b[1] ?? "").trim()); // each nested bullet is one line of the reply
			continue;
		}
		if (!b && bullet >= 0 && ind > bullet) {
			if (reply.length) reply[reply.length - 1] += " " + ln.trim(); // a deeper line goes on with the line above
			continue;
		}
		break;
	}
	return items.length ? { items, next: j } : null;
}

/** A list right under a line, zero or one blank line above it (booklet.html listUnder). */
function listUnder<T>(lines: readonly string[], i: number, re: RegExp, item: (m: RegExpExecArray) => T): { items: T[]; next: number } | null {
	let j = listStart(lines, i);
	if (j === null) return null;
	const items: T[] = [];
	while (j < lines.length) {
		const m = re.exec(bare(lines[j] ?? ""));
		if (!m) break;
		items.push(item(m));
		j++;
	}
	return items.length ? { items, next: j } : null;
}

const anchor = (m: RegExpExecArray): Anchor => ({ n: Number(m[1]), text: (m[2] ?? "").trim() });
const bulletText = (m: RegExpExecArray): string => (m[1] ?? "").trim();

/** What a Booklet line at `i` claims: the index past its `>` body and the list its kind takes under it, and that list. */
export function claim(kind: string, lines: readonly string[], i: number): { end: number; options: Option[]; anchors: Anchor[]; items: string[] } {
	let end = bodyEnd(lines, i);
	let options: Option[] = [];
	let anchors: Anchor[] = [];
	let items: string[] = [];
	if (kind === "choice" || kind === "multi") {
		const r = optionsUnder(lines, end);
		if (r) [options, end] = [r.items, r.next];
	} else if (kind === "scale") {
		const r = listUnder(lines, end, ANCHOR_RE, anchor);
		if (r) [anchors, end] = [r.items, r.next];
	} else if (kind === "menu" || kind === "matrix") {
		const r = listUnder(lines, end, BULLET_RE, bulletText);
		if (r) {
			[items, end] = [r.items, r.next];
			// a matrix takes its numbered list of anchors after its bulleted list of items
			const a = kind === "matrix" ? listUnder(lines, end, ANCHOR_RE, anchor) : null;
			if (a) [anchors, end] = [a.items, a.next];
		}
	}
	return { end, options, anchors, items };
}

/** The index past everything a Booklet line claims: its `>` body and the list a kind takes under it. */
export const claimEnd = (kind: string, lines: readonly string[], i: number): number => claim(kind, lines, i).end;

/** A line of a callout's body with its `>` taken off. */
export const unquote1 = (l: string): string => l.replace(/^>[ \t]?/, "");
/** A line with every `>` of the callouts around it taken off, for a Booklet line at any depth. */
const unquoteAll = (l: string): string => l.replace(/^(?:>[ \t]?)+/, "> ");

/** The Booklet line a line is, at the left edge: its kind (lower case), words, fold marker and title; null for any other line. */
export function calloutHead(line: string): { kind: string; bar: string | undefined; fold: "" | "-" | "+"; title: string } | null {
	const m = CALLOUT_LINE.exec(bare(line));
	return m && m[1] ? { kind: m[1].toLowerCase(), bar: m[2], fold: (m[3] ?? "") as "" | "-" | "+", title: m[4] ?? "" } : null;
}

/** Does this line start like a Booklet line, readable or not? */
export const startsCallout = (line: string): boolean => CALLOUT_ANY.test(line);

/** The `^id` this line is, or null. */
export const blockIdOf = (line: string): string | null => BLOCK_ID_LINE.exec(line.trim())?.[1] ?? null;

/** The line of a fence opened after `from` that never closes, so that anything written after it would be inside it; null when every fence closes. */
export function unclosedFence(lines: readonly string[], from: number): number | null {
	for (let i = from; i < lines.length; i++) {
		const f = FENCE_OPEN.exec(lines[i] ?? "");
		if (!f || !f[1]) continue;
		const k = fenceEnd(lines, i, f[1]);
		if (k >= lines.length) return i;
		i = k;
	}
	return null;
}

/** The patterns that say what a note's lines are, by the linter's names for the same ones (its tables are held to them by the tests). */
export const LINE_PATTERNS: Readonly<Record<string, RegExp>> = {
	CALLOUT_LINE,
	CALLOUT_ANY,
	ID_PATTERN,
	FENCE_LINE: FENCE_OPEN,
	THEMATIC_BREAK,
	BULLET: BULLET_RE,
	TASK: TASK_RE,
	NUMBERED: ANCHOR_RE,
	NESTED_BULLET: NESTED_BULLET_RE,
};

/** The Booklet line a line is, as the pattern matches it: kind, the words after the bar, the fold marker, the title. */
export const calloutMatch = (line: string): RegExpExecArray | null => CALLOUT_LINE.exec(bare(line));

/** What a Booklet line has before its kind (`> [!`), or "". */
export const calloutPrefix = (line: string): string => /^>[ \t]?\[!/.exec(line)?.[0] ?? "";

/** Is this line a list item, bulleted or numbered? */
export const isListLine = (line: string): boolean => BULLET_RE.test(bare(line)) || ANCHOR_RE.test(bare(line));

/** Does this line open or close a fenced block? */
export const isFenceLine = (line: string): boolean => FENCE_OPEN.test(bare(line));

/** The `- [ ]` an option's line starts with, or null. */
export const taskMark = (line: string): string | null => TASK_RE.exec(bare(line))?.[0] ?? null;

/** A numbered line, an anchor: its number and words, or null. */
export function anchorLine(line: string): Anchor | null {
	const m = ANCHOR_RE.exec(bare(line));
	return m ? anchor(m) : null;
}

/** The kinds of every Booklet line of a piece of text, at any depth of callout, each once. */
export function calloutKinds(lines: readonly string[]): string[] {
	const out: string[] = [];
	for (const l of lines) {
		const kind = calloutHead(unquoteAll(l))?.kind;
		if (kind && !out.includes(kind)) out.push(kind);
	}
	return out;
}

/* ---- the records section's own lines, read only when the answers are wanted ---- */

export type RecordsItem =
	| { type: "fence"; start: number; end: number; closed: boolean; info: string; code: string; raw: string }
	| { type: "records"; line: number; words: Words; next: number }
	/** A Booklet line that is not a records line, or one that cannot be read. */
	| { type: "callout"; line: number; next: number }
	| { type: "text"; line: number };

/** What the lines of one records region are: its fences, its records lines and whatever else stands there. Blank lines and its `%%` marks are left out. */
export function recordItems(lines: readonly string[], r: Region): RecordsItem[] {
	const out: RecordsItem[] = [];
	for (let i = r.start; i <= r.end; i++) {
		const ln = lines[i] ?? "";
		if (isBlank(ln)) continue;
		if (ln.trim() === "%%" && ((i === r.start && r.openedByPercent) || (i === r.end && r.closed))) continue;
		const f = FENCE_OPEN.exec(ln);
		if (f && f[1]) {
			const k = fenceEnd(lines, i, f[1]);
			const end = Math.min(k, lines.length - 1);
			out.push({ type: "fence", start: i, end, closed: k < lines.length, info: (f[2] ?? "").trim(), code: lines.slice(i + 1, k).join("\n"), raw: lines.slice(i, end + 1).join("\n") });
			i = end;
			continue;
		}
		const h = calloutHead(ln);
		if (h || CALLOUT_ANY.test(ln)) {
			const next = bodyEnd(lines, i);
			out.push(h?.kind === "records" ? { type: "records", line: i, words: calloutWords("records", h.bar), next } : { type: "callout", line: i, next });
			i = next - 1;
			continue;
		}
		out.push({ type: "text", line: i });
	}
	return out;
}

/* ---- the blocks ---- */

/** The question kinds (SPEC section 5): a line of one is a question. */
export const QUESTION_KINDS: ReadonlySet<string> = new Set(["text", "lines", "widget", "choice", "multi", "scale", "number", "date", "matrix", "listen"]);
/** Every kind the format defines (SPEC section 4's table). */
export const KNOWN_KINDS: ReadonlySet<string> = new Set([
	"module", "activity", "row", "text", "lines", "scale", "matrix", "date", "menu", "hint", "solution", "data",
	"records", "manifest", "notice", "group", "diff", "law", "opinion", "tab", "choice", "multi", "number", "widget", "listen", "copy",
]);
/** The kinds of line that make structure: none can go inside a callout's body (SPEC section 6, "A group holds blocks"). */
const STRUCTURE_KINDS: ReadonlySet<string> = new Set(["module", "activity", "tab", "row", "data", "records"]);

/** The embed in a widget line's body that names its data block (booklet.html's widget question). */
const WIDGET_EMBED = /!\[\[[^\]#|]*#\^([A-Za-z0-9-]+)[^\]]*\]\]/;
/** The footnotes defined in a run of `>` lines, [from, to): the words of each, with the marks before them off, and its lines [line, end). */
function notesInQuote(lines: readonly string[], from: number, to: number): { id: string; text: string; line: number; end: number }[] {
	const out: { id: string; text: string; line: number; end: number }[] = [];
	const depth = (l: string): string => /^(?: {0,3}>[ \t]?)*/.exec(l)?.[0] ?? "";
	for (let i = from; i < to; i++) {
		const ln = lines[i] ?? "";
		const marks = depth(ln);
		if (!marks) continue;
		const inner = ln.slice(marks.length);
		const f = FENCE_OPEN.exec(inner);
		if (f && f[1]) {
			const body = lines.slice(0, to).map((l, k) => (k < i ? "" : l.slice(depth(l).length)));
			i = fenceEnd(body, i, f[1]);
			continue;
		}
		const def = NOTE_DEF.exec(inner);
		if (!def || !def[1]) continue;
		const words = [(def[2] ?? "").trim()];
		let j = i + 1;
		for (; j < to; j++) {
			const more = lines[j] ?? "";
			const at = depth(more);
			const rest = more.slice(at.length);
			// `depth` takes one space after the last mark, so an indented line keeps the rest of its indent
			if (!at || !/^[ \t]+\S/.test(rest)) break;
			words.push(rest.trim());
		}
		out.push({ id: def[1], text: words.filter(Boolean).join(" "), line: i, end: j });
		i = j - 1;
	}
	return out;
}

/** The footnotes defined inside a callout or a quote, and where each stands: a definition may be anywhere in the file (SPEC section 6). */
export function quotedNotes(p: Parsed): { id: string; text: string; line: number; place: Standing }[] {
	const isQuote = (i: number): boolean => i < p.lines.length && !p.inRegion[i] && /^ {0,3}>/.test(p.lines[i] ?? "");
	const out: { id: string; text: string; line: number; place: Standing }[] = [];
	let done = 0;
	for (const b of p.blocks) {
		if (b.from < done || b.hidden || b.place.past !== null || (b.kind !== "callout" && b.kind !== "text") || !isQuote(b.from)) continue;
		done = b.from;
		while (isQuote(done)) done++;
		for (const n of notesInQuote(p.lines, b.from, done)) out.push({ id: n.id, text: n.text, line: n.line, place: b.place });
	}
	return out;
}

/** Words written on `>` lines (their marks off) without the footnotes defined among them, which are drawn with the notes. */
export function withoutNotes(words: string): string {
	const lines = words.split("\n");
	const notes = notesInQuote(lines.map((l) => "> " + l), 0, lines.length);
	return lines.filter((_, i) => !notes.some((n) => i >= n.line && i < n.end)).join("\n");
}

/** A footnote's definition line: `[^id]: words`. */
const NOTE_DEF = /^ {0,3}\[\^([A-Za-z0-9][A-Za-z0-9_.:-]*)\]:[ \t]*(.*)$/;

/** Where a block stands, after its own line has been taken into account. */
export interface Standing {
	section: "content" | "data";
	/** The open module's id as written ("" for a module line with none), or null outside every module. */
	module: string | null;
	/** The module a data section's blocks belong to, null for the plain data section. */
	dataModule: string | null;
	/** The data section names a module this file does not open. */
	dataGhost: boolean;
	/** The open activity: its line, -1 for the one a note with no activity or module line is, null outside every activity. */
	activity: number | null;
	/** A module or an activity line has been met: text outside every activity is no longer the booklet's opening. */
	started: boolean;
	/** The module whose end line was met last, while what follows stands outside every module and activity; else null. */
	past: string | null;
}

export type BlockKind = "front" | "records" | "fence" | "callout" | "footnote" | "break" | "unreadable" | "text" | "blank";

/** A run of lines that is one thing. `from` to `to` (exclusive) are its lines; the blocks of a body cover that body with no gap. */
export interface LineBlock {
	kind: BlockKind;
	from: number;
	to: number;
	/** It starts inside a comment, a `<pre>` or a `$$` block, so it is no Booklet line. */
	hidden: boolean;
	place: Standing;
	/** The callouts around it, outermost first: their kinds. */
	within: readonly string[];
	/** Why it is not drawn, as the problems list and the Design view say it; "" when it is, and for a block that says nothing of its own. */
	why: string;
	/** `why` is said once, on the block that starts the run. */
	quiet?: boolean;
	/** A fence: its info, the line that closes it (the number of lines when none does) and the `^id` after it. */
	info?: string;
	close?: number;
	blockId?: string | null;
	idLine?: number | null;
	/** A Booklet line: its kind (lower case), words, fold marker, title, the end of its `>` lines and the list it takes. */
	name?: string;
	words?: Words;
	fold?: "" | "-" | "+";
	title?: string;
	bodyEnd?: number;
	options?: Option[];
	anchors?: Anchor[];
	items?: string[];
	/** A widget line: the block id its body embeds, or null. */
	embed?: string | null;
	/** A menu line that is read: its items go to its module's questions. */
	menuModule?: string | null;
	/**
	 * A callout that holds blocks (SPEC section 6): a `group` or any other callout with Booklet lines, in an activity. `lines` are
	 * the note's lines down to the body's end with the body's `>` taken off, and `blocks` cover the body.
	 */
	inner?: { lines: readonly string[]; blocks: LineBlock[] };
	/** A footnote's id and words. */
	noteId?: string;
	noteText?: string;
}

export interface Parsed {
	/** The note's lines, with their endings. */
	source: Line[];
	/** The same lines' text. */
	lines: string[];
	/** The front matter's lines, or null when the note has none. */
	head: string[] | null;
	bodyStart: number;
	regions: Region[];
	inRegion: boolean[];
	/** Per line: it starts inside a comment, a `<pre>` or a `$$` block that closes. */
	hidden: boolean[];
	/** What a reader sees of each line (lines.ts visibleLines). */
	seen: (string | null)[];
	/** The note has a module or an activity line. */
	structured: boolean;
	/** No module and no activity line, and something written: the note is one activity. */
	implicit: boolean;
	/** The note's Markdown reference definitions, by the line each starts on. */
	references: ReferenceSource;
	/** The blocks of the whole note, in order: every line is in exactly one. */
	blocks: LineBlock[];
}

/** Every block, each before the blocks it holds. */
export function walkBlocks(blocks: readonly LineBlock[], out: LineBlock[] = []): LineBlock[] {
	for (const b of blocks) {
		out.push(b);
		if (b.inner) walkBlocks(b.inner.blocks, out);
	}
	return out;
}

/** The ids of the question lines written inside callouts, at any depth: ids a reader may draw. */
export function quotedQuestionIds(p: Parsed, kinds: ReadonlySet<string>): string[] {
	const out: string[] = [];
	for (const b of walkBlocks(p.blocks)) {
		if (b.kind !== "callout") continue;
		for (let i = b.from + 1; i < b.bodyEnd!; i++) {
			const h = calloutHead(unquoteAll((b.inner?.lines ?? p.lines)[i] ?? ""));
			const id = h && kinds.has(h.kind) ? calloutWords(h.kind, h.bar).id : null;
			if (id) out.push(id);
		}
	}
	return out;
}

/** Does a callout's body hold anything only a block can be: a callout or another Booklet line, or a `booklet` fence? */
function holdsBlocks(lines: readonly string[], from: number, to: number, hidden: readonly boolean[]): boolean {
	for (let i = from; i < to; i++) {
		if (hidden[i]) continue;
		const l = unquoteAll(lines[i] ?? "");
		if (calloutHead(l)) return true;
		const f = FENCE_OPEN.exec(unquote1(l));
		if (f && /^booklet(?:[ \t]|$)/i.test((f[2] ?? "").trim())) return true;
	}
	return false;
}

/** A module or an activity line a reader sees, outside code and the records. */
function hasStructureLine(lines: readonly string[], from: number, inRegion: readonly boolean[], hidden: readonly boolean[]): boolean {
	for (let i = from; i < lines.length; i++) {
		if (inRegion[i] || hidden[i]) continue;
		const f = FENCE_OPEN.exec(lines[i] ?? "");
		if (f && f[1]) {
			i = fenceEnd(lines, i, f[1]);
			continue;
		}
		const kind = calloutHead(lines[i] ?? "")?.kind;
		if (kind === "activity" || kind === "module") return true;
	}
	return false;
}

const outsideWhy = (module: string): string => `this stands after the end of the module "${module}", outside every module and activity, so it is not drawn.`;

/** The lines a break, a paragraph or anything else that a reader would see is made of: not blank, a comment or a bare `%%`. */
function isSeen(p: Pick<Parsed, "seen">, comments: readonly boolean[], line: string, i: number): boolean {
	if (comments[i]) return !!p.seen[i]?.trim();
	const t = line.replace(COMMENT, "").trim();
	return !!t && t !== "%%";
}

class Walk {
	readonly p: Parsed;
	readonly comments: boolean[];
	place: Standing;
	rowOpen = false;
	readonly modules = new Set<string>();
	/** The modules of this file that have a notice. */
	noticeSeen = false;

	constructor(p: Parsed) {
		this.p = p;
		this.place = { section: "content", module: null, dataModule: null, dataGhost: false, activity: p.implicit ? -1 : null, started: p.implicit, past: null };
		this.comments = p.lines.map(() => false);
		for (const h of holdersOf(p.lines, p.bodyStart, p.regions)) if (h.kind === "comment") for (let k = h.from; k <= h.end; k++) this.comments[k] = true;
	}

	/** The blocks of lines [from, lines.length), `within` the callouts around them. */
	blocks(lines: readonly string[], from: number, within: readonly string[]): LineBlock[] {
		const out: LineBlock[] = [];
		for (let i = from; i < lines.length; ) {
			const b = this.block(lines, i, within);
			// text outside every module and activity is said once for each run of lines
			if (b.why && b.kind !== "callout" && b.kind !== "fence") {
				const above = out[out.length - 1];
				if (above && above.why === b.why && above.kind !== "callout" && above.kind !== "fence" && above.to === b.from) b.quiet = true;
			}
			out.push(b);
			i = b.to;
		}
		return out;
	}

	private made(kind: BlockKind, from: number, to: number, within: readonly string[], more: Partial<LineBlock> = {}): LineBlock {
		return { kind, from, to, hidden: !!this.p.hidden[from], place: this.place, within, why: "", ...more };
	}

	/** Marks a block a reader would see after a module's end line. */
	private outside(b: LineBlock, lines: readonly string[]): LineBlock {
		const past = b.place.past;
		if (past === null) return b;
		for (let k = b.from; k < b.to; k++) {
			if (!this.p.references.definitions.has(k) && isSeen(this.p, this.comments, lines[k] ?? "", k)) {
				b.why = outsideWhy(past);
				break;
			}
		}
		return b;
	}

	private block(lines: readonly string[], i: number, within: readonly string[]): LineBlock {
		const p = this.p;
		const ln = lines[i] ?? "";
		if (p.inRegion[i] && !within.length) {
			let j = i + 1;
			while (j < lines.length && p.inRegion[j] && !p.regions.some((r) => r.start === j)) j++;
			// what follows the records is read as design again
			this.place = { ...this.place, past: null };
			return this.made("records", i, j, within);
		}
		if (isBlank(ln)) return this.made("blank", i, i + 1, within);
		// a fence line that starts inside a comment, a `<pre>` or a `$$` block is part of it, not a fence (inside a callout it is one)
		const f = !within.length && p.hidden[i] ? null : FENCE_OPEN.exec(ln);
		if (f && f[1]) return this.fence(lines, i, f, within);
		const h = calloutHead(ln);
		if (h && p.hidden[i]) return this.made("text", i, bodyEnd(lines, i), within);
		if (h) return this.callout(lines, i, h, within);
		if (CALLOUT_ANY.test(ln) && !p.hidden[i]) return this.outside(this.made("unreadable", i, i + 1, within), lines);
		const def = NOTE_DEF.exec(ln);
		if (def && def[1] && !within.length && !p.hidden[i]) {
			// a footnote's definition: one paragraph, its first line and the indented lines straight after it
			const words = [(def[2] ?? "").trim()];
			let j = i + 1;
			while (j < lines.length && !p.inRegion[j] && /^[ \t]+\S/.test(lines[j] ?? "")) words.push((lines[j++] ?? "").trim());
			return this.made("footnote", i, j, within, { noteId: def[1], noteText: words.filter(Boolean).join(" ") });
		}
		return this.outside(this.made(THEMATIC_BREAK.test(ln) ? "break" : "text", i, i + 1, within), lines);
	}

	/** The fence that opens on line `i`: its info words, its closing line, and the block id under it with that id's line. */
	private fenceAt(lines: readonly string[], i: number, f: RegExpExecArray): { info: string; close: number; blockId: string | null; idLine: number } {
		const close = fenceEnd(lines, i, f[1] ?? "");
		let idLine = close + 1;
		while (idLine < lines.length && isBlank(lines[idLine])) idLine++;
		return { info: (f[2] ?? "").trim(), close, blockId: idLine < lines.length ? blockIdOf(lines[idLine] ?? "") : null, idLine };
	}

	private fence(lines: readonly string[], i: number, f: RegExpExecArray, within: readonly string[]): LineBlock {
		const { info, close: k, blockId, idLine: n } = this.fenceAt(lines, i, f);
		const to = blockId !== null ? n + 1 : Math.min(k, lines.length - 1) + 1;
		const b = this.made("fence", i, to, within, { info, close: k, blockId, idLine: blockId !== null ? n : null });
		const words = info.split(/\s+/);
		const what = /^booklet$/i.test(words[0] ?? "") ? (words[1] ?? "").toLowerCase() : null;
		// a block placed by its id, the theme and the data are used where they stand: they are not text out of bounds
		if (what !== "query" && (blockId !== null || what === "widget" || what === "data" || what === "theme")) return b;
		this.outside(b, lines);
		if (what === "query" && !b.why) {
			if (b.place.section === "data") b.why = "a query belongs in an activity's prose, not in the data section, so it was ignored.";
			else if (b.place.activity === null) b.why = "a query belongs in an activity's prose, so it was refused.";
		}
		return b;
	}

	/** A line that makes structure, or one that stands where it does: what it changes of the place it and what follows stand in. */
	private enter(name: string, w: Words, i: number): void {
		const was = this.place;
		const content: Standing = { ...was, section: "content", dataModule: null, dataGhost: false, activity: null, started: true, past: null };
		if (name === "module") {
			this.rowOpen = false;
			this.noticeSeen = false;
			if (w.flags.has("end")) this.place = { ...content, module: null, past: was.module };
			else {
				const id = w.id ?? "";
				this.modules.add(id);
				this.place = { ...content, module: id };
			}
		} else if (name === "activity") {
			this.rowOpen = false;
			this.place = { ...content, activity: i };
		} else if (name === "data") {
			this.rowOpen = false;
			// the module id on a data line says whose its blocks are; a module this file does not open is said, and its blocks are read as shared
			const known = w.id !== null && this.modules.has(w.id);
			this.place = { ...content, section: "data", started: was.started, dataModule: known ? w.id : null, dataGhost: w.id !== null && !known };
		} else if (name === "tab") this.rowOpen = false; // a row does not cross a tab line
	}

	private callout(lines: readonly string[], i: number, h: { kind: string; bar: string | undefined; fold: "" | "-" | "+"; title: string }, within: readonly string[]): LineBlock {
		const name = h.kind;
		const words = calloutWords(name, h.bar);
		const c = claim(name, lines, i);
		const end = bodyEnd(lines, i);
		const inside = within.length > 0;
		const structure = inside && (STRUCTURE_KINDS.has(name) || name === "page");
		if (!inside) {
			this.enter(name, words, i);
		}
		const b = this.made("callout", i, c.end, within, {
			name,
			words,
			fold: h.fold,
			title: h.title.trim(),
			bodyEnd: end,
			options: c.options,
			anchors: c.anchors,
			items: c.items,
		});
		const at = b.place;
		if (structure) {
			// a page line in another callout than a group is that body's text: a page is a part of a tab, and a callout is a part of a page
			b.to = end;
			if (!(name === "page" && within[within.length - 1] !== "group")) b.why = `a ${name} line cannot go inside ${name === "page" ? "a group" : "a callout"}, so it was ignored.`;
			return b;
		}
		if (name === "module" || name === "activity" || name === "data" || name === "records") return b;
		if (name === "menu") {
			b.menuModule = at.section === "content" ? at.module : at.dataModule;
			return b;
		}
		if (at.section === "data") {
			if (name === "page") b.why = "a page line in a data section, where only blocks are read, so it was ignored.";
			return b;
		}
		if (at.past !== null) {
			b.why = outsideWhy(at.past);
			return b;
		}
		const inActivity = at.activity !== null;
		if (name === "row") {
			if (inActivity && !inside) {
				if (words.flags.has("end")) this.rowOpen = false;
				else this.rowOpen = true;
			}
		} else if (name === "notice") {
			if (at.module === null || inActivity || this.noticeSeen) b.why = "A notice sits inside a module's fence before its first activity, and a module has at most one (SPEC section 3, 'A module's notice').";
			else this.noticeSeen = true;
		} else if (name === "tab") {
			if (!inActivity && at.module === null) b.why = "A tab line belongs inside an activity, or in a module's opening before its first activity (SPEC section 3), so a renderer ignores it.";
		} else if (name === "page") {
			if (!inActivity) b.why = "a page line belongs in an activity, so it was ignored.";
			else if (this.rowOpen) b.why = "a page line inside a row, which cannot hold one, so it was ignored.";
		} else if (name === "copy") {
			if (!inActivity) b.why = "a copy line belongs in an activity, so it is not drawn.";
		} else if (QUESTION_KINDS.has(name)) {
			if (!inActivity) b.why = "a question before the first activity belongs to no activity, so it is not drawn.";
			else if (!words.id) b.why = `a ${name} question has no id, so it cannot hold an answer, and is not drawn.`;
			else if ((name === "choice" || name === "multi") && !c.options.length && !words.set["menu"]) b.why = `the ${name} "${words.id}" has no options under it, so it is not drawn.`;
			else if (name === "scale" && !c.anchors.length) b.why = `the scale "${words.id}" has no anchors under it, so it is not drawn.`;
			else if (name === "matrix" && !c.items.length) b.why = `the matrix "${words.id}" has no items under it (a bulleted list), so it is not drawn.`;
			else if (name === "matrix" && !c.anchors.length) b.why = `the matrix "${words.id}" has no anchors under its items (a numbered list), so it is not drawn.`;
			else if (name === "widget") {
				b.embed = WIDGET_EMBED.exec(lines.slice(i + 1, end).map(unquote1).join("\n"))?.[1] ?? null;
				if (b.embed === null) b.why = `the widget "${words.id}" embeds no widget block (a ![[#^id]] line under it), so it is not drawn.`;
			}
		} else if (inActivity && (name === "group" || holdsBlocks(lines, i + 1, end, this.p.hidden))) {
			// a callout in an activity holds what a group holds: its body is read with one `>` less, as the activity's own text is
			const body = lines.slice(0, end);
			for (let j = i + 1; j < end; j++) body[j] = unquote1(body[j] ?? "");
			b.to = end;
			b.inner = { lines: body, blocks: this.blocks(body, i + 1, [...within, name]) };
		}
		return b;
	}
}

/** An activity with tab lines shows what comes before the first of them above every tab: a page line there belongs to no tab. */
function openingPages(blocks: readonly LineBlock[]): void {
	let pages: LineBlock[] = [];
	let tabbed = false;
	let act: number | null = null;
	for (const b of blocks) {
		if (b.place.activity !== act) {
			act = b.place.activity;
			pages = [];
			tabbed = false;
		}
		if (b.kind !== "callout" || act === null || b.why) continue;
		if (b.name === "page" && !tabbed) pages.push(b);
		if (b.name === "tab" && !tabbed) {
			tabbed = true;
			for (const p of pages) p.why = "a page line in the opening that every tab shows, before the activity's first tab line, belongs to no tab, so it was ignored.";
		}
	}
}

/** A question whose options come from a shared menu that its module cannot see is not drawn. */
function menuQuestions(blocks: readonly LineBlock[]): void {
	const all = walkBlocks(blocks);
	const menus = all.filter((b) => b.name === "menu" && b.words?.id && b.items?.length);
	for (const b of all) {
		if (b.why || (b.name !== "choice" && b.name !== "multi") || b.options?.length || !b.words) continue;
		const want = b.words.set["menu"];
		if (want === undefined) continue;
		const module = b.place.module;
		if (menus.some((m) => m.words?.id === want && (m.menuModule === module || m.menuModule === null))) continue;
		const sees = module ? `the module "${module}"` : "the activities outside every module";
		b.why = `the ${b.name} "${b.words.id}" takes its options from the menu "${want}", which ${sees} cannot see, so it is not drawn.`;
	}
}

/**
 * The note's text with what its records regions hold taken out: each region keeps the lines that say where it is (its first line, its
 * records line, its closing `%%`), and every other line of it is empty. The line numbers stay.
 */
export function withoutRegions(source: readonly Line[], regions: readonly Region[]): string {
	const out = source.map((l) => l.text + l.eol);
	for (const r of regions) {
		for (let i = r.start + 1; i <= r.end && i < out.length; i++) if (i !== r.recordsLine && !(r.closed && i === r.end)) out[i] = source[i]!.eol;
	}
	return out.join("");
}

function parse(text: string): Parsed {
	const source = splitLines(text);
	const lines = source.map((l) => l.text);
	const fm = frontMatterOf(lines);
	const regions = findRegions(lines, fm.bodyStart);
	const inRegion = regionMask(lines.length, regions);
	const { hidden, text: seen } = visibleLines(lines, fm.bodyStart, inRegion);
	// a file with no activity line and no module line is one activity (SPEC section 3)
	const structured = hasStructureLine(lines, fm.bodyStart, inRegion, hidden);
	const implicit = !structured && lines.some((l, n) => n >= fm.bodyStart && !inRegion[n] && l.trim() !== "");
	const p: Parsed = { source, lines, head: fm.head, bodyStart: fm.bodyStart, regions, inRegion, hidden, seen, structured, implicit, references: referenceSource(withoutRegions(source, regions)), blocks: [] };
	const walk = new Walk(p);
	if (fm.bodyStart > 0) p.blocks.push({ kind: "front", from: 0, to: fm.bodyStart, hidden: false, place: walk.place, within: [], why: "" });
	p.blocks.push(...walk.blocks(lines, fm.bodyStart, []));
	openingPages(p.blocks);
	menuQuestions(p.blocks);
	return p;
}

/** The last note read, so that the model, the tree and the scan of one text are made from one reading of it. */
let last: { text: string; parsed: Parsed } | null = null;

/** A note read into blocks. What it returns is shared: a reader of it changes nothing in it. */
export function parseNote(text: string): Parsed {
	if (last?.text !== text) last = { text, parsed: parse(text) };
	return last.parsed;
}

/* ---- what a reader that publishes a note asks ---- */

/** Where an author comment stands: its first and last line (1-based), and whether nothing closes it. */
export interface AuthorComment {
	from: number;
	to: number;
	open: boolean;
}

const MARK = "%%";

/**
 * The note's own text, to publish: without its records region, and with every `%%` … `%%` comment outside fenced code taken out.
 * Every line keeps its number: a line of the region, or wholly inside a comment, is left empty. A comment may run over several
 * lines; one that nothing closes runs to the end, as Obsidian hides it.
 *
 * The region is left out here, by the reading of the note as it is written, and not by a reading of the text that is given back:
 * a comment can take the line that opens a code fence, and the fence's closing line then opens one that would run on over the
 * records and make them words of the booklet.
 */
export function withoutAuthorComments(text: string): { text: string; comments: AuthorComment[] } {
	const parsed = parseNote(text);
	const design = parsed.lines.map((l, i) => (parsed.inRegion[i] ? "" : l));
	const fenced = fencedLines(design);
	const comments: AuthorComment[] = [];
	let open: number | null = null;
	const out = design.map((line, i) => {
		if (open === null && fenced[i]) return line;
		let keep = "";
		let rest = line;
		for (;;) {
			const at = rest.indexOf(MARK);
			if (open === null) {
				if (at < 0) {
					keep += rest;
					break;
				}
				keep += rest.slice(0, at);
				open = i;
			} else {
				if (at < 0) break;
				comments.push({ from: open + 1, to: i + 1, open: false });
				open = null;
			}
			rest = rest.slice(at + MARK.length);
		}
		return keep.trim() ? keep : "";
	});
	if (open !== null) {
		let to = design.length - 1;
		while (to > open && !design[to]!.trim()) to--;
		comments.push({ from: open + 1, to: to + 1, open: true });
	}
	return { text: parsed.source.map((l, i) => out[i]! + l.eol).join(""), comments };
}

/**
 * A place where saved records could be read as the booklet's words: a code fence that never closes (a records section after it
 * would be read as text), a records line in the booklet's own text, or a record block there. It names the line (1-based) and
 * never quotes it, since the words may be a saved answer. A line that opens a record block is one wherever it stands, under a
 * footnote, in a list, indented or quoted, since each of those is drawn; only an example inside another fence is not.
 */
export interface PublishHazard {
	kind: "open-fence" | "records-line" | "record-block";
	line: number;
}

/**
 * What stands in the records section and is no record, and text after the section (SPEC section 8, "The records region"): the line of each
 * (1-based) and nothing of its words, since they may be a saved answer.
 */
export function strayRecords(text: string): { line: number; where: "inside" | "after" }[] {
	const { lines, regions, inRegion } = parseNote(text);
	const out: { line: number; where: "inside" | "after" }[] = [];
	for (const r of regions)
		for (const x of recordItems(lines, r)) {
			if (x.type === "records" || (x.type === "fence" && /^booklet\s+(?:sync|answers|entries|draft)(?!\S)/i.test(x.info))) continue;
			out.push({ line: (x.type === "fence" ? x.start : x.line) + 1, where: "inside" });
		}
	const first = regions[0];
	const after = first?.closed ? lines.findIndex((l, i) => i > first.end && !inRegion[i] && !!l.trim()) : -1;
	if (after >= 0) out.push({ line: after + 1, where: "after" });
	return out;
}

const RECORD_BLOCK = /^(?:[\s>]|[-*+]\s|\d+[.)]\s|\[\^[^\]]*\]:)*(`{3,}|~{3,})\s*booklet\s+(?:answers|entries|draft)(?!\S)/i;

export function publishHazards(text: string): PublishHazard[] {
	const parsed = parseNote(text);
	const design = parsed.lines.map((l, i) => (parsed.inRegion[i] ? "" : l));
	const out: PublishHazard[] = [];
	const open = unclosedFence(design, 0);
	if (open !== null) out.push({ kind: "open-fence", line: open + 1 });
	// a comment that hides the line a fence opens on leaves the fence's closing line to open one, which runs on into the records or to the end
	else if (parsed.regions.length) {
		const b = parsed.blocks.find((x) => x.kind === "fence" && (x.close! >= parsed.lines.length || parsed.inRegion[x.close!]));
		if (b) out.push({ kind: "open-fence", line: b.from + 1 });
	}
	design.forEach((l, i) => {
		if (calloutHead(l)?.kind === "records") out.push({ kind: "records-line", line: i + 1 });
	});
	// an example of a record block is the code of the fence around it, which is a longer one or one of the other mark; inside a fence
	// that its own closing line would end, it is a block that a fence left open above it has run into. `plain`: the lines inside a fence
	// when no comment is minded, since a comment that hides a fence's first line makes its last one open another
	const plain = new Set<number>();
	for (let i = 0; i < design.length; i++) {
		const mark = FENCE_OPEN.exec(design[i]!)?.[1];
		if (!mark) continue;
		const from = i;
		i = fenceEnd(design, i, mark);
		for (let k = from + 1; k < i; k++) plain.add(k);
	}
	const around = new Map<number, string>();
	for (const b of walkBlocks(parsed.blocks)) {
		const mark = b.kind === "fence" ? /`{3,}|~{3,}/.exec(design[b.from]!)?.[0] : undefined;
		if (mark) for (let i = b.from + 1; i < b.close!; i++) if (b.within.length || plain.has(i)) around.set(i, mark);
	}
	design.forEach((l, i) => {
		const mark = RECORD_BLOCK.exec(l)?.[1];
		if (!mark) return;
		const outer = around.get(i);
		if (!outer || (outer[0] === mark[0] && outer.length <= mark.length)) out.push({ kind: "record-block", line: i + 1 });
	});
	return out;
}

/** Is line `i` a page break: a thematic break that is not the underline of a heading over it? A quoted line above is no text to underline. */
export const isPageBreak = (lines: readonly string[], i: number): boolean => isThematicBreak(lines[i] ?? "", !isBlank(lines[i - 1]) && !(lines[i - 1] ?? "").startsWith(">"));
