/*
 * Reads a booklet's design: its front matter and marker, its module fences, the booklet's and each
 * module's opening, its activities, the common question kinds (choice, multi, scale, text, lines,
 * number, date, matrix), the widget questions with the widget blocks they embed, the shared menus a choice
 * or a multi takes its options from, and the queries an activity's prose holds, with what each reads.
 * Everything else is recorded, by kind and title, as not yet supported. Plain TypeScript: nothing here
 * imports Obsidian.
 */
import { LINTER_TABLES } from "./linter-tables";
import {
	ID_PATTERN,
	KIND_SETTINGS,
	calloutWords,
	earlierValue,
	ignoredSettings,
	isBlank,
	splitLines,
	tabIdOf,
	uniqueIds,
	visibleLines,
	type Words,
} from "./lines";
import { asksKind, findRegions, frontMatterOf, isPageBreak, isTextAbove, isThematicBreak, knowsKind, kvLine, markerOf, mediaFromOf, parseNote, regionMask, unquote1, walkBlocks, withoutRegions, type Anchor, type LineBlock, type Option, type Parsed } from "./parse";
import { BOOKLET_ICONS } from "../booklet-icons";
import { looksLikeMistake, shortLine, type Unread } from "./unread";
import { isRowObj, readDataRows, readFields, type DataRows } from "./data";
import { dataFilePath, dataKeyPathOk, type DataFileRef } from "./data-file";
import { type ReferenceDefinition } from "./references";
import { noRecords, readRecords, type RecordsRead } from "./records";
import { shapeIssue } from "./shape";
import { LISTEN_LEFT, leftValue, listenBody } from "./listen";
import { copyTarget, trimBlankLines } from "./copy";
import { rowCells } from "./rows";
import { readThemeBlock, type ThemeBlock } from "./theme-block";

/** A block or a menu by its id, as a module sees it: in its own module first, then a shared one (`module` null), never another module's. */
function inScope<T extends { id: string; module: string | null }>(list: readonly T[], id: string, module: string | null): T | undefined {
	return list.find((x) => x.id === id && x.module === module) ?? list.find((x) => x.id === id && x.module === null);
}

/** The format this view reads: a note marked with it opens with nothing said of its marker (SPEC section 2). */
export const FORMAT_VERSION = LINTER_TABLES.FORMAT_VERSION;

/** The question kinds this plugin draws and answers besides a widget: the seven common ones, a matrix and a listen (SPEC section 5). */
export const COMMON_KINDS = ["choice", "multi", "scale", "text", "lines", "number", "date", "matrix", "listen"] as const;
/** The question kinds this plugin draws and answers: the common ones, and a widget (SPEC section 7). */
export type QuestionKind = (typeof COMMON_KINDS)[number] | "widget";

/**
 * A `booklet widget` block: JSON data, never code (SPEC section 7). It belongs to the module whose fence
 * holds it, or whose data section (`> [!data|module-id]`) it sits in; `module` is null for a shared one
 * (outside every fence, or in the plain data section), as booklet.html reads it.
 */
export interface WidgetBlock {
	id: string;
	module: string | null;
	/** The block's JSON object, as read. */
	data: Record<string, unknown>;
	line: number;
}

/**
 * A `booklet data` block with its block id: `module` as for a widget block. Its rows are read once (data.ts) and drawn by a
 * query that names the block; the block is never written here (a kept edit, an added row or a removed row is written into it by the view: into the vault file by data-files.ts, or into the note's own block by view.ts applyInline; core/apply.ts). A block that cannot be read is reported and is not here.
 */
export interface DataBlock extends DataRows {
	id: string;
	module: string | null;
	line: number;
	/**
	 * For a block whose JSON is written in the note itself (not a file, not inside a callout): the lines between its fences, counted from 0,
	 * `from` the first and `to` the line after the last. An applied add, removal or edit writes only inside them (apply.ts, fenceInner).
	 */
	inner?: { from: number; to: number };
	/**
	 * Set when the fence line names a JSON file beside the note (`booklet data dashboard.json plots`, SPEC section 7, "Rows from a
	 * file"): the rows then come from that file, found by the view (data-files.ts), and `rows` here is empty. `fields` and `edits` are
	 * the fence's own, laid over the file's.
	 */
	file?: DataFileRef;
}

/** A shared menu (`> [!menu|id]` and its bullets): `module` as for a widget block. */
export interface MenuBlock {
	id: string;
	module: string | null;
	/** Each bullet's words, inline Markdown. */
	items: string[];
	line: number;
}

/**
 * The booklet's opening (`module` null) or a module's (SPEC section 3): the prose and reading callouts
 * before the file's first module or activity line, or inside a module's fence before its first activity
 * (its notice and tab lines aside). `title` is what the opening stands under: the booklet's front matter
 * title or the module's title. A leading heading that repeats it is taken out of `markdown`, since the
 * title is drawn once (SPEC section 3).
 */
export interface Opening {
	module: string | null;
	title: string;
	markdown: string;
	line: number;
}

/**
 * A fenced block marked with a block id (`^id` on the line after it), of any language: what a `copy` line's `of:` can name (SPEC section 6, "Copy").
 * `module` is the module whose fence or data section holds it, null for a shared one; `text` is what is written between the fences.
 */
export interface FencedBlock {
	id: string;
	module: string | null;
	line: number;
	text: string;
	/** The fence's language as written after its marks, in lower case: a figure drawn by its language (`mermaid`) names it here. */
	lang: string;
}

export interface Question {
	type: "question";
	kind: QuestionKind;
	id: string;
	title: string;
	/** The `>` lines under the question line, as Markdown. */
	help: string;
	line: number;
	/** A choice's or a multi's options, in order: an answer is a position from 1. */
	options: Option[];
	/** A scale's or a matrix's anchors: an answer is an anchor's number. */
	anchors: Anchor[];
	/** A matrix's items (inline Markdown), the bulleted list under its line: its answer holds one anchor number for each, by position. */
	items: string[];
	/** A text's `long`: a bigger box. */
	long: boolean;
	/** A choice's or a multi's `open`: the reader may add options of their own, stored as their words. */
	open: boolean;
	/** A number's `min:`, `max:` and `step:`, when they are numbers. */
	min: number | null;
	max: number | null;
	step: number | null;
	/** A choice's or a multi's shared menu (`menu:id`) when its options came from it, else null. Its answers are positions in the menu. */
	menu: string | null;
	/** A widget question: the block id its body embeds (`![[#^id]]`). */
	embed: string | null;
	/** The widget block found for the embed, looked up as SPEC section 4 says (its own module, then the shared blocks); null when there is none. */
	widget: WidgetBlock | null;
	/** A widget line's `readonly` (shown, not operated) and `describe` (what each part says about itself). */
	readonly: boolean;
	describe: boolean;
	/**
	 * A question's `each:<id>`, when the setting holds (see readEach): the id of its source, a choice, a multi or a widget
	 * in the same activity. The question, of any kind, is asked once for each pick in the source's answer, and its answer
	 * is a list of `{ "pick", "a" }` pairs, `a` the answer its kind stores (SPEC section 5, "A question asked for each
	 * pick"). Null otherwise.
	 */
	each: string | null;
	/**
	 * `earlier:<n>` on a choice, a multi, a lines or a widget line (SPEC section 5, "Words the reader wrote before"):
	 * how many of the reader's earlier words are offered at each place. Null when the line does not set it
	 * or sets a value that is not digits (reported), and the question offers its default: 12 for own options and a
	 * body widget's places, none for a lines question.
	 */
	earlier: number | null;
	/**
	 * A listen's media (SPEC section 5, "Listen"): the one embed, or else the one link, under its line, as written in the note, ready for
	 * the Markdown renderer. Null when there is neither, and for every other kind. It is not in `help`.
	 */
	media: string | null;
	/** A listen's `left:` in whole seconds (a pause within this long of the end counts as finished): 120 when the line sets none or sets another value (reported). Every kind has it; only a listen uses it. */
	left: number;
	/**
	 * The words of the folded `hint` and the folded `solution` callout straight after the question (the first of each; SPEC section 6, "Hints and
	 * solutions"), with the callout's `>` marks and its title line off ("" for a callout with no body), else null. The view draws them as ordinary callouts; a `copy` callout names
	 * them `id/hint` and `id/solution` and copies these words.
	 */
	hint: string | null;
	solution: string | null;
}

export interface Prose {
	type: "prose";
	/** Raw Markdown, for Obsidian's own renderer. */
	markdown: string;
	line: number;
	/**
	 * The same words as a page draws them, block by block, when they are more than one run of words: each run, and each callout
	 * standing among them. Absent when the Markdown is one run.
	 */
	parts?: ProsePart[];
}

/**
 * A question's `hint` or `solution` callout: its `own` (folded, the first of its kind, straight after it) is drawn inside the
 * question; one `outside` it (not folded, or a second) is drawn where it stands. Null for every other callout.
 */
export type HelpPlace = "own" | "outside" | null;

/** One block of the words a page draws: a run of Markdown, a callout that holds Markdown only, or, in a module's opening, a tab line. */
export type ProsePart =
	| { type: "text"; markdown: string; line: number }
	| { type: "callout"; kind: string; title: string; fold: "" | "-" | "+"; line: number; help: HelpPlace; unknown: boolean; markdown: string }
	| { type: "tab"; title: string; line: number };

/** The booklet's opening (`module` null) or a module's, as a page draws it. */
export interface PageOpening {
	module: string | null;
	parts: ProsePart[];
}

export interface TabHeading {
	type: "tab";
	title: string;
	line: number;
}

/**
 * A named page (SPEC 0.17 section 3, "Pages: a tree inside a tab"): `> [!page|id parent:x icon:name] Title` starts a page of
 * the tab it stands in, which runs to the next page, tab, activity or module line. The tree it makes is built by core/nav.ts.
 */
export interface PageHeading {
	type: "page";
	/** The id written after the bar and valid, else null (the page's id is then made from its title, by nav.ts). */
	id: string | null;
	/** The title as written: inline Markdown, "" when the line has none. */
	title: string;
	/** `parent:`, the id of the page it sits under in the same tab, as written; null when there is none. */
	parent: string | null;
	/** `icon:` as written (a name in Booklet's set is drawn; the view checks). */
	icon: string | null;
	line: number;
}

export interface Unsupported {
	type: "unsupported";
	/** The line's kind: one this plugin does not draw yet, or a question kind written with no id (a group, or a callout that holds a question, is read as a callout and is not this). */
	kind: string;
	id: string | null;
	title: string;
	line: number;
	/** A block (a fenced `booklet` block of a type this view does not define), not a line of a kind it does not draw. */
	block?: boolean;
	/** For a callout of a kind this view does not read: what it holds, drawn as a callout where a page draws it. */
	callout?: { fold: "" | "-" | "+"; markdown: string };
}

/* ---- queries (SPEC section 6, "Queries: showing kept entries and data" and "A span of days, and summaries") ---- */

/** A query's eighteen keys (written as one string, so that no line here reads as an import to test/safety.test.mjs). */
export const QUERY_KEYS: readonly string[] = "from as fields group limit parent empty label value note badge tone link icon summary readonly add delete".split(" ");
/** The six views. */
export const QUERY_VIEWS = ["cards", "table", "list", "tiles", "bars", "line"] as const;
export type ViewName = (typeof QUERY_VIEWS)[number];
/** Does this view draw rows that open or carry a control (an edit, a question, Add, Remove)? Only `table`, `list` and `cards` do. */
export const drawsRowActs = (view: string): boolean => view === "table" || view === "list" || view === "cards";
/** The view a query is drawn as when it names none: a table for rows of a data block or a summary, else cards. */
export const defaultView = (q: Pick<Query, "as" | "summary">, source: { kind: string }): ViewName => q.as ?? (source.kind === "data" || q.summary ? "table" : "cards");
/** The seven roles a field plays in a row, each read from the field of its own name unless the query names another. */
export const ROLE_NAMES = ["label", "value", "note", "badge", "tone", "link", "icon"] as const;
export type Role = (typeof ROLE_NAMES)[number];

/** A `booklet query` block's settings, as read: a key that was ignored (and reported) is not here. */
export interface Query {
	from: string;
	as: ViewName | null;
	/** `fields:`, comma-separated, in order. */
	fields: string[] | null;
	empty: string | null;
	/** `limit: 7`: the first (for kept entries, the newest) that many rows. */
	limit: number | null;
	/** `limit: 7 days`: the entries of today and the 6 dates before it. */
	days: number | null;
	/** `summary: on`. */
	summary: boolean;
	group: string | null;
	parent: string | null;
	/**
	 * `readonly` (SPEC section 6): written bare, every field the view draws is read-only (`true`); written `readonly: title, due`, just
	 * those. Null when the line has none. Read by every view (ask.ts isReadonly).
	 */
	readonly: true | string[] | null;
	/**
	 * `add` and `delete` (written bare, like a bare `readonly`): the view of a data block's rows offers "Add a row" (a top row, and under a
	 * row that opens) and "Remove" on each row. Each needs the activity to keep entries; a bare `readonly` locks both (ask.ts rowActs).
	 */
	add: boolean;
	delete: boolean;
	/** The roles the query points at a field of another name (`label: bucket`). */
	roles: Partial<Record<Role, string>>;
}

/** What a query reads: an activity's kept entries, one question's answers, or a data block's rows. */
export type QuerySource =
	| { kind: "activity"; act: Activity }
	| { kind: "question"; act: Activity; q: Question; id: string; title: string }
	| { kind: "data"; id: string; block: DataBlock };

export interface QuerySegment {
	type: "query";
	line: number;
	query: Query;
	/** Found once the whole file is read; a query whose source cannot be found is reported and not drawn. */
	source: QuerySource | null;
}

/**
 * A callout that holds Booklet lines, opened (SPEC section 6, "A group holds blocks"): a `group` always, and any other
 * reading callout that has a question inside it. The segments of its body follow, up to the matching `CalloutEnd`; a
 * callout inside it opens and closes in the same way. A body is read with one `>` less, as the activity's own text is.
 */
export interface CalloutStart {
	type: "callout";
	kind: string;
	title: string;
	/** The fold marker after the bracket: `-` starts folded, `+` starts open, empty is no fold. */
	fold: "" | "-" | "+";
	line: number;
	help: HelpPlace;
}

export interface CalloutEnd {
	type: "callout-end";
}

/**
 * A row's opening line or its closing line (`> [!row]`, `> [!row|end]`; SPEC section 3, "Rows"): what is between them is
 * laid side by side where there is room.
 */
export interface RowMark {
	type: "row";
	end: boolean;
	line: number;
	/** On a row's opening line: its cells, each as the segments it holds. */
	cells?: Segment[][];
	/** On a row's opening line: how many of the segments after it the cells hold. */
	count?: number;
}

/**
 * A `copy` callout (SPEC section 6, "Copy"): `> [!copy|id of:a,b,c] Button label`, its `>` lines the author's lead-in words. One button
 * that puts the lead-in and then each id named in `of:`, in that order, on the clipboard (core/copy.ts). It writes nothing.
 */
export interface CopySegment {
	type: "copy";
	/** The id written after the bar, else null. A copy button holds no answer, so nothing keeps its id. */
	id: string | null;
	/** The button's words: inline Markdown, "" when the line has none. */
	label: string;
	/** `of:`, the ids to copy, in the order written: a question's id, a block's `^id`, or `id/solution` or `id/hint`. Never empty. */
	of: string[];
	/** The lead-in words, as written in the note (the `>` lines under the line, their `>` off), "" when there are none. */
	prompt: string;
	line: number;
}

export type Segment = Question | Prose | TabHeading | PageHeading | Unsupported | QuerySegment | CopySegment | CalloutStart | CalloutEnd | RowMark;

/**
 * A footnote's definition, `[^id]: …` (SPEC section 6, "Citations"), read where the file puts it and never drawn as
 * prose. `scope` is the module it is in ("" for the bare activities), or null in a plain data section, which every
 * module may use for an id it does not define itself.
 */
export interface Note {
	id: string;
	scope: string | null;
	/** The note's words as written, one paragraph, as inline Markdown. */
	text: string;
	line: number;
	/** What the pattern `*Title*, details, p. N: "quote" Verified YYYY-MM-DD.` read out of it, when the note fits it. */
	source: { title: string; detail: string; page: string; quote: string; verified: string } | null;
}

export interface Activity {
	id: string;
	title: string;
	/** The module the activity is in, or "" for a bare activity (the module with no name). */
	scope: string;
	line: number;
	/** `repeat`: each completion is kept as a dated entry; what is typed is kept as its draft until then. */
	repeat: boolean;
	/** `repeat daily`: one kept entry per day; completing again replaces today's. */
	daily: boolean;
	/** `entries:folded`: the list of kept entries starts folded (SPEC section 3, "Kept entries, folded"); the reader may open it, and nothing is stored. */
	entriesFolded: boolean;
	hidden: boolean;
	/** No title is written for it: `title` is then a stand-in (its id, or "Activity"). */
	untitled?: true;
	/** No activity line opens it: the row or the question on its line does (`ReadOptions.asPage`). */
	unopened?: true;
	segments: Segment[];
	/** The page lines that stand in an open row; absent when there are none. */
	rowPages?: RowPage[];
}

/** Does the activity keep entries an act can be one of: it repeats, and not daily (a daily activity keeps one entry a day, made by its own Finalize)? */
export const keepsActs = (act: Pick<Activity, "repeat" | "daily">): boolean => act.repeat && !act.daily;

export interface Module {
	id: string;
	title: string;
	line: number;
	endLine: number | null;
}

/** A block that is in the note and is not drawn. */
export interface NotDrawn {
	line: number;
	why: string;
	/** A question's id and module, when it is one with an id: its saved answers still belong to it. */
	question?: { id: string; scope: string; activity: string };
}

/** An entry of `problems` or `unread` that says how this view draws something: what it speaks of, by name, and the entry's own words. */
export interface ViewRemark {
	line: number;
	kind: "block" | "kind" | "tag";
	name: string;
	said: string;
}

/**
 * A page line that stands in an open row, which `problems` reports and no screen here draws as a page. A renderer that ends the
 * row there instead has what it needs: the line's words, the segment it stands before, and the row's cells up to it.
 */
export interface RowPage {
	/** The index in the activity's segments that the line stands before. */
	at: number;
	/** The line (counting from 1) of the row's opening marker, or null when a page break has already ended the row. */
	row: number | null;
	cells: Segment[][];
	count: number;
	id: string | null;
	title: string;
	parent: string | null;
	icon: string | null;
	line: number;
}

export interface Booklet {
	/** False when the file is not a booklet for this version, or is refused (SPEC sections 2 and 12). */
	ok: boolean;
	refusal: string | null;
	/** The refusal is the marker's: not a 0.x version, or none. Nothing may be edited in such a note, only its Markdown. */
	refusedMarker?: true;
	/** What is not drawn, with why, by the line (0-based) it starts on; absent when all of the note is. Each is in `problems` too, as "Line N: why". */
	notDrawn?: NotDrawn[];
	marker: string;
	frontMatter: Record<string, string>;
	/** The origins `media-from` declares, normalised (`https://media.example.org`), in the order written, none twice. A declaration is never a permission (SPEC section 2). */
	mediaFrom: string[];
	title: string;
	bodyStart: number;
	modules: Module[];
	activities: Activity[];
	/** What could not be read, apart from `unread`. The note about another 0.x marker is made from `marker` (notice.ts). */
	problems: string[];
	/**
	 * The kinds of line, settings, query keys and blocks this view does not read, one entry for each place, in file order. They stay in the
	 * file as written; the notice at the top of the view lists them (notice.ts).
	 */
	unread: Unread[];
	/**
	 * What a page made from the note reports that `problems` and `unread` do not list: lines, settings and blocks that are
	 * ignored without changing what this view draws.
	 */
	remarks: string[];
	/** The entries of `problems` and `unread` that speak of this view's drawing, and so not of another renderer's. */
	viewRemarks: ViewRemark[];
	/** The booklet's opening and each module's, in file order. */
	openings: Opening[];
	/** The booklet's opening and each module's, block by block, in file order. */
	pageOpenings: PageOpening[];
	/** The booklet's theme block, or null. */
	theme: ThemeBlock | null;
	/** The theme blocks that set nothing, and why: one inside a module, or a second one. */
	themesIgnored: { line: number; why: "in-module" | "second" }[];
	widgets: WidgetBlock[];
	menus: MenuBlock[];
	/** The fenced blocks that carry a block id, in file order (a widget's and a data block's among them). */
	blocks: FencedBlock[];
	/** The data blocks that were read, in file order (a query names one of them; an applied add, removal or edit finds its block here again, in the note's fresh text). */
	data: DataBlock[];
	/** The footnotes' definitions, in file order. */
	notes: Note[];
	references: ReferenceDefinition[];
	records: RecordsRead;
}

/** [major, minor] for a marker like "0.16", else null. 0.10 is later than 0.9. */
export function versionOf(v: string): [number, number] | null {
	const m = /^(\d+)\.(\d+)$/.exec(v.trim());
	return m ? [Number(m[1]), Number(m[2])] : null;
}

/** The note's text with its records region(s) taken out: what the view draws from. */
export function designText(text: string): string {
	const L = splitLines(text);
	const lines = L.map((l) => l.text);
	const mask = regionMask(lines.length, findRegions(lines, frontMatterOf(lines).bodyStart));
	let s = "";
	L.forEach((l, i) => {
		if (!mask[i]) s += l.text + l.eol;
	});
	return s;
}

/**
 * What decides whether the view must draw a note again: its design, with the records region(s) and the
 * blank lines and spaces at its end left out. A first answer adds one blank line between the body and
 * the new records region; that line changes nothing that is drawn, so it is not a change of design.
 */
export const designKey = (text: string): string => designText(text).replace(/\s+$/, "");

/* ---- the design ---- */

/** The callout kinds Obsidian itself draws (and its aliases): a line of one of these is an ordinary callout, never a kind of a newer format. */
const OBSIDIAN_CALLOUTS = new Set([
	"note", "abstract", "summary", "tldr", "info", "todo", "tip", "hint", "important", "success", "check", "done", "question", "help", "faq",
	"warning", "caution", "attention", "failure", "fail", "missing", "danger", "error", "bug", "example", "quote", "cite",
]);

/** Every setting name the format has on any kind of line, and every key a query has, without the colon: what a mistyped one is held against. */
function knownSettings(): ReadonlySet<string> {
	knownNames ??= new Set([...Object.values(KIND_SETTINGS).flat().map((x) => x.replace(/:$/, "")), ...QUERY_KEYS]);
	return knownNames;
}
let knownNames: Set<string> | null = null;

/** A page or a place in a footnote's details: `p. 12`, `pp. 12-14`, `art. 14`. */
const PLACE_WORDS = /^(?:p|pp|art|sec|ch|para)\.[ \t]*\S|^§/i;

/**
 * What a footnote's words read out as a source and a citation, where they fit the pattern
 * `*Title*, details, p. N: "quote" Verified YYYY-MM-DD.` (SPEC section 6, "A footnote's note, read into a citation"; the
 * title and the quote are required, the rest optional); null when they do not, and the note is a plain reference.
 */
export function sourceOfNote(text: string): Note["source"] {
	const m = /^\*([^*]+)\*[ \t]*(?:,[ \t]*([^:]*?))?[ \t]*:[ \t]*["\u201C](.+)["\u201D][ \t]*(?:Verified[ \t]+(\d{4}-\d{2}-\d{2})\.?)?[ \t]*$/.exec(text.trim());
	if (!m) return null;
	const parts = (m[2] ?? "").split(",").map((x) => x.trim()).filter(Boolean);
	const last = parts[parts.length - 1];
	const page = last && PLACE_WORDS.test(last) ? (parts.pop() as string) : "";
	return { title: (m[1] ?? "").trim(), detail: parts.join(", "), page, quote: (m[3] ?? "").trim(), verified: m[4] ?? "" };
}

const isCommon = (k: string): k is QuestionKind => (COMMON_KINDS as readonly string[]).includes(k);

const stripQuote = unquote1;
/** A heading line's words, trailing spaces and marks off (booklet.html HEADING_WORDS). */
export const HEADING_WORDS = /^ {0,3}#{1,6}[ \t]+(.+?)[ \t#]*$/;
/** The scope of the ids of menus shared by every module (outside every fence, or in the plain data section). */
const SHARED = "\u0000shared";

/** Inline Markdown's words without their marks, compared without case or the spaces around them. */
const plainWords = (md: string): string =>
	md
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
		.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
		.replace(/[*_~=`]/g, "")
		.replace(/\\(.)/g, "$1")
		.trim()
		.toLowerCase();

/** An opening's lines as Markdown: the blank lines around it off, and a leading heading that repeats `title` off too. */
export function openingMarkdown(ls: readonly string[], title: string): string {
	let from = 0;
	let to = ls.length;
	while (from < to && isBlank(ls[from])) from++;
	while (to > from && isBlank(ls[to - 1])) to--;
	const h = from < to ? HEADING_WORDS.exec(ls[from] ?? "") : null;
	if (h && title && plainWords(h[1] ?? "") === plainWords(title)) {
		from++;
		while (from < to && isBlank(ls[from])) from++;
	}
	return ls.slice(from, to).join("\n");
}

/** A question line with an `each:` setting, as read: `source` is the id the setting names. */
interface EachUse {
	q: Question;
	act: Activity;
	source: string;
	line: number;
}

/** The kinds a source of `each:` may be: their picks are identities, added and taken away but never edited. */
const SOURCE_KINDS = new Set(["choice", "multi", "widget"]);

/**
 * Takes the segments that are not drawn out of an activity, with every place that is counted in segments: what a row's cells hold and
 * how many they are, and where a page line in an open row stands. A cell left with nothing stays.
 */
function dropSegments(act: Activity, drawn: (s: Segment) => boolean): void {
	const was = act.segments;
	const kept = was.map(drawn);
	if (!kept.includes(false)) return;
	const gone = new Set(was.filter((_, i) => !kept[i]));
	const keptIn = (from: number, count: number): number => kept.slice(from, from + count).filter(Boolean).length;
	const cellsOf = (cells: Segment[][]): Segment[][] => cells.map((c) => c.filter((s) => !gone.has(s)));
	for (const p of act.rowPages ?? []) {
		const at = was.findIndex((s) => s.type === "row" && !s.end && s.line === p.row);
		if (at >= 0) p.count = keptIn(at + 1, p.count);
		p.at = keptIn(0, p.at);
		p.cells = cellsOf(p.cells);
	}
	was.forEach((s, i) => {
		if (s.type !== "row" || !s.cells) return;
		s.count = keptIn(i + 1, s.count ?? 0);
		s.cells = cellsOf(s.cells);
	});
	act.segments = was.filter((_, i) => kept[i]);
}

/**
 * What each copy line's `of:` names (SPEC section 6, "Copy"). A word that names nothing a copy can use is said, with the line, and is left out of the
 * copy; a copy line with no word left is said and not drawn.
 */
function readCopies(activities: readonly Activity[], blocks: readonly FencedBlock[], problems: string[], notDrawn: NotDrawn[]): void {
	for (const act of activities) {
		dropSegments(act, (s) => {
			if (s.type !== "copy") return true;
			const kept = s.of.filter((word) => {
				const t = copyTarget(act, blocks, word, activities);
				if ("why" in t) problems.push(`Line ${s.line}: the copy line's \`${word}\` ${t.why}, so it is left out of what is copied.`);
				return !("why" in t);
			});
			if (!kept.length) {
				problems.push(`Line ${s.line}: a copy line with nothing left to copy is not drawn.`);
				notDrawn.push({ line: s.line - 1, why: "a copy line with nothing left to copy is not drawn." });
			}
			return kept.length > 0;
		});
	}
}

/**
 * `each:<id>` on a question line (SPEC section 5, "A question asked for each pick"): the question is asked
 * once for each pick in its source's answer. The setting holds when it names a choice, a multi or a widget in the
 * same activity, or a data block in reach (a question asked for each row, ask.ts), not the question itself, and one level only: the source has no `each:` of its own (the question
 * that names such a source is the one reported; the source keeps its own). One that does not hold is reported and
 * ignored, and the question is drawn as its kind. A question of any kind follows its source.
 */
function readEach(uses: readonly EachUse[], data: readonly DataBlock[], problems: string[]): void {
	for (const u of uses) {
		const { q, act, source } = u;
		if (!act.segments.includes(q)) continue; // not drawn (its shared menu was not found), already said
		const said = `Line ${u.line}: the ${q.kind} "${q.id}" is to be asked for each pick`;
		const ignored = "so its each: is ignored";
		const src = act.segments.find((x) => (x.type === "question" || x.type === "unsupported") && x.id === source);
		// a data block in reach (the activity's own module, or the shared data section) is a source too: the question is asked for each of its rows
		// (SPEC section 5, "A question asked for each row"; ask.ts)
		const rows = !src && !!source && source !== q.id && !!inScope(data, source, act.scope || null);
		let why: string | null = null;
		if (!source) why = `${said}, and its each: names nothing, ${ignored}.`;
		else if (source === q.id) why = `${said} of itself, ${ignored}.`;
		else if (rows) why = null;
		else if (!src) why = `${said} of "${source}", which is no question or widget in its activity and no data block in reach, ${ignored}.`;
		else if (uses.some((o) => o.act === act && o.q.id === source)) why = `${said} of "${source}", which is itself asked for each pick of another (one level only), ${ignored}.`;
		else if (src.type !== "question" || !SOURCE_KINDS.has(src.kind))
			why = `${said} of "${source}", a ${src.type === "question" || src.type === "unsupported" ? src.kind : "part"}: only a choice, a multi or a widget can be a source, ${ignored}.`;
		if (why) {
			problems.push(why);
			continue;
		}
		q.each = source;
	}
}

/** How a note is read. */
export interface ReadOptions {
	/** False: the records region's contents are never read, so the result holds no saved answer, entry or draft. */
	answers?: boolean;
	/**
	 * True: the note is read as `booklet.html` reads it, for a reader that draws the same page. A row before the first activity, or a
	 * question in a module before its first, starts an activity there, with no title; a link definition (`[a]: address`) stays in the words it is written in; and `listen` is a kind the reading does not know.
	 */
	asPage?: boolean;
}

/** The note with what its records regions hold taken out before anything reads it. */
function withoutRecords(text: string): string {
	const source = splitLines(text);
	const lines = source.map((l) => l.text);
	return withoutRegions(source, findRegions(lines, frontMatterOf(lines).bodyStart));
}

/**
 * Reads a booklet. Never throws on a file's content: what it cannot read goes into `problems`, and a
 * file it must refuse (no marker, a non-0.x marker, broken module fences, an id used twice in a
 * module) comes back with `ok: false` and the reason, still with whatever structure was found.
 */
export function parseBooklet(text: string, options: ReadOptions = {}): Booklet {
	const withAnswers = options.answers !== false;
	const asPage = options.asPage === true;
	const parsed = parseNote(withAnswers ? text : withoutRecords(text), asPage);
	const lines = parsed.lines;
	const fm = { head: parsed.head, bodyStart: parsed.bodyStart };
	const frontMatter: Record<string, string> = Object.create(null) as Record<string, string>;
	/** The index in the file's lines of the front matter's `start:` line, or -1. */
	let startAt = -1;
	(fm.head ?? []).forEach((l, n) => {
		const kv = kvLine(l);
		if (!kv) return;
		frontMatter[kv[0]] = kv[1];
		if (kv[0] === "start") startAt = n + 1;
	});
	const problems: string[] = [];
	const refusals: string[] = [];
	const marker = markerOf(fm.head);
	const media = mediaFromOf(fm.head);
	const ver = versionOf(marker);
	const refusedMarker = !marker || !ver || ver[0] !== 0;
	if (!marker) refusals.push("This note has no booklet: marker in its front matter, so it is not a booklet.");
	else if (!ver || ver[0] !== 0) refusals.push(`This note says booklet: ${marker}, which is not a 0.x version, so it is not a booklet for format ${FORMAT_VERSION}.`);
	// any other 0.x marker, earlier or later, opens as it is; the notice made from the marker says so (notice.ts)

	const { regions, inRegion } = parsed;
	const modules: Module[] = [];
	const activities: Activity[] = [];
	const idsByScope = new Map<string, Set<string>>();
	const notes: Note[] = [];
	const references: ReferenceDefinition[] = [];
	const referenceTokens = parsed.references;
	const widgets: WidgetBlock[] = [];
	const blocks: FencedBlock[] = [];
	const menus: MenuBlock[] = [];
	const dataBlocks: DataBlock[] = [];
	const notDrawn: NotDrawn[] = [];
	let theme: ThemeBlock | null = null;
	const themesIgnored: Booklet["themesIgnored"] = [];
	const menuUses: { q: Question; act: Activity; menu: string; module: string | null }[] = [];
	const eachUses: EachUse[] = [];
	const openingLines = new Map<string | null, { lines: string[]; line: number }>();
	const at = (i: number) => `Line ${i + 1}`;
	/** A block that is not drawn: its reason is kept by its line, and said among the problems. */
	const skip = (b: LineBlock, question?: NotDrawn["question"]) => {
		notDrawn.push({ line: b.from, why: b.why, ...(question ? { question } : {}) });
		if (!b.quiet) problems.push(`${at(b.from)}: ${b.why}`);
	};
	/** Says why the block that starts at a line is not drawn, among the problems and on the block itself. */
	const refuse = (i: number, why: string): void => {
		problems.push(`Line ${i + 1}: ${why}`);
		notDrawn.push({ line: i, why });
	};
	const unread: Unread[] = [];
	const remarks: string[] = [];
	const viewRemarks: ViewRemark[] = [];
	/** The modules that have had their notice. */
	const noticed = new Set<string>();
	const known = knownSettings();
	/** Records that line `i` holds something this view does not read. `newer`: could a later version of the plugin read it? The notice shows the line as written. */
	const noteUnread = (i: number, why: string, newer: boolean) => {
		if (!unread.some((u) => u.line === i + 1 && u.why === why)) unread.push({ line: i + 1, text: shortLine(lines[i] ?? ""), why, newer });
	};
	// a setting with a fixed set of values: any other value is reported and ignored (SPEC sections 2 and 3)
	if (startAt >= 0 && (frontMatter["start"] ?? "").trim() !== "home") noteUnread(startAt, "`start:` takes only the value `home`, so it was ignored", false);
	// `media-from` declares origins and nothing else; a value that is not an origin is a mistake in the file, so a newer plugin would read it no better (SPEC section 2)
	for (const b of media.bad) noteUnread(b.line - 1, `\`media-from\` holds "${b.text}", which is not an origin (https:, a host and a port if it is not the usual one, nothing after it), so it was ignored`, false);
	/** An `icon:` outside Booklet's set draws no picture. A name close to one in the set is a mistake; the set may grow, so another may be a later one. */
	const noteIcon = (i: number, w: Words) => {
		const icon = w.set["icon"];
		if (icon && !BOOKLET_ICONS.has(icon)) noteUnread(i, `\`icon:${icon}\` names no icon in Booklet's set, so it was ignored`, !looksLikeMistake(icon, BOOKLET_ICONS));
	};
	/** The ids of the tabs in the open module's opening, as written or made from the name; an activity's `tab:` names one of them (once made unique). */
	let modTabs: string[] = [];

	let mod: Module | null = null;
	let act: Activity | null = null;
	let buf: string[] = [];
	let bufAt = 0;

	/** The scope of the ids a block here claims: its module's, "" outside every module. */
	const claimId = (id: string | null, i: number, scope: string = mod ? mod.id : "") => {
		if (!id) return;
		const set = idsByScope.get(scope) ?? new Set<string>();
		idsByScope.set(scope, set);
		const where = scope === SHARED ? "the menus every module shares" : scope ? `the module "${scope}"` : "the activities outside every module";
		if (set.has(id)) refusals.push(`${at(i)}: the id "${id}" is used twice in ${where}.`);
		set.add(id);
	};
	/** The block ids of figures and widgets, a set of their own in each scope (SPEC section 12: none is used twice). */
	const blockIdsByScope = new Map<string, Set<string>>();
	const claimBlockId = (id: string, i: number, module: string | null) => {
		const scope = module ?? SHARED;
		const set = blockIdsByScope.get(scope) ?? new Set<string>();
		blockIdsByScope.set(scope, set);
		if (set.has(id)) refusals.push(`${at(i)}: the block id "${id}" is used twice.`);
		set.add(id);
	};
	/** The data blocks claimed so far: two of one module cannot share an id, nor can one share an id with anything else of its module. */
	const dataClaims: { id: string; module: string | null; line: number }[] = [];
	const claimData = (id: string, i: number, module: string | null) => {
		if (dataClaims.some((d) => d.id === id && d.module === module)) refusals.push(`${at(i)}: the data block id "${id}" is used twice.`);
		else dataClaims.push({ id, module, line: i });
	};
	/** The module a block or a menu here belongs to, or null for a shared one (booklet.html scopeMod). */
	const blockModule = (b: LineBlock): string | null => (b.place.section === "content" ? b.place.module : b.place.dataModule);
	const readMenu = (b: LineBlock) => {
		const id = b.words!.id;
		const module = b.menuModule ?? null;
		claimId(id, b.from, module ?? SHARED);
		// a menu with no bullets under it holds nothing a question could take (booklet.html onMenu)
		if (id && b.items!.length) menus.push({ id, module, items: [...b.items!], line: b.from + 1 });
	};
	const readWidget = (b: LineBlock, code: string) => {
		const where = at(b.from);
		let data: unknown;
		try {
			data = JSON.parse(code);
		} catch {
			problems.push(`${where}: a widget block that is not JSON, so nothing can draw it.`);
			return;
		}
		if (!data || typeof data !== "object" || Array.isArray(data)) {
			problems.push(`${where}: a widget block that is not a JSON object, so nothing can draw it.`);
			return;
		}
		if (!b.blockId) {
			problems.push(`${where}: a widget block with no block id (^id) after it, so no widget line can embed it.`);
			return;
		}
		claimBlockId(b.blockId, b.from, blockModule(b));
		widgets.push({ id: b.blockId, module: blockModule(b), data: data as Record<string, unknown>, line: b.from + 1 });
	};
	/** A data block's rows: JSON read as SPEC section 7 says; a block that cannot be read is reported and no query can name it. */
	const readData = (b: LineBlock, code: string, id: string, inner?: { from: number; to: number }) => {
		let json: unknown;
		try {
			json = JSON.parse(code);
		} catch {
			problems.push(`${at(b.from)}: the data block "${id}" is not JSON, so no query can draw it.`);
			return;
		}
		const r = readDataRows(json);
		if ("bad" in r) problems.push(`${at(b.from)}: the data block "${id}" ${r.bad}, so no query can draw it.`);
		else {
			claimData(id, b.from, blockModule(b));
			dataBlocks.push({ id, module: blockModule(b), line: b.from + 1, ...(inner ? { inner } : {}), ...r });
		}
	};
	/**
	 * A data block whose fence line names a file (`booklet data dashboard.json inbox.requests`, SPEC section 7, "Rows from a file"):
	 * the fence is empty or holds only `fields`, and the rows come from the file when the view reads it. A name or a key path that is
	 * never read is said, and the block keeps its place, marked so, so that a query that names it draws the quiet box and not nothing.
	 */
	const readDataFile = (b: LineBlock, body: string, id: string, name: string, keys: string) => {
		const i = b.from;
		let o: Record<string, unknown> = {};
		if (body.trim()) {
			let json: unknown;
			try {
				json = JSON.parse(body);
			} catch {
				problems.push(`${at(i)}: the data block "${id}" is not JSON, so no query can draw it.`);
				return;
			}
			if (!isRowObj(json)) {
				problems.push(`${at(i)}: the data block "${id}" names a file, so its fence may hold only an object with \`fields\`, so no query can draw it.`);
				return;
			}
			o = json;
		}
		let fields: Record<string, string> | null = null;
		let edits: DataRows["edits"] = {};
		if (o["fields"] !== undefined) {
			const f = readFields(o["fields"]);
			if ("bad" in f) {
				problems.push(`${at(i)}: the data block "${id}" ${f.bad}, so no query can draw it.`);
				return;
			}
			fields = f.fields;
			edits = f.edits;
		}
		if (o["rows"] !== undefined) problems.push(`${at(i)}: the data block "${id}" names a file, so its fence may hold only \`fields\`; its rows were not read, since the rows come from the file.`);
		const ids: Pick<DataRows, "idFormat" | "idPattern"> = {};
		if (o["idFormat"] !== undefined) ids.idFormat = o["idFormat"];
		if (o["idPattern"] !== undefined) ids.idPattern = o["idPattern"];
		const badName = dataFilePath(name) === null;
		const badPath = !badName && !dataKeyPathOk(keys);
		if (badName) problems.push(`${at(i)}: the data block "${id}" names the file “${name.slice(0, 80)}”, which is not a plain name of a .json file beside the note (letters, digits, _ . / and -, no part that starts with a dot), so it is never read.`);
		else if (badPath) problems.push(`${at(i)}: the data block "${id}" names the key path “${keys.slice(0, 80)}”, which is not keys of letters, digits, _ and - joined by dots, so it is never read.`);
		claimData(id, i, blockModule(b));
		dataBlocks.push({ id, module: blockModule(b), line: i + 1, rows: [], fields, edits, ...ids, file: { name, path: keys, bad: badName || badPath } });
	};
	/** The question a `hint` or `solution` callout read now would belong to: the one straight above it, nothing else read since. */
	let lastQ: Question | null = null;
	/** The callout being read is a hint or a solution: it belongs to `lastQ` or is reading, and either way what is above it does not end. */
	let helping = false;
	/** The block being read has put words in the text. */
	let worded = false;
	/** The same lines as `buf`, block by block: the run being gathered, and the blocks before it. */
	let run: string[] = [];
	let runAt = 0;
	let parts: ProsePart[] = [];
	const trimmed = (ls: readonly string[]) => ls.join("\n").replace(/^\n+|\n+$/g, "");
	const endRun = () => {
		if (run.some((l) => l.trim())) parts.push({ type: "text", markdown: trimmed(run), line: runAt + 1 });
		run = [];
	};
	const flush = () => {
		lastQ = null;
		endRun();
		if (act && buf.some((l) => l.trim())) {
			const whole = parts.length === 1 && parts[0]!.type === "text";
			act.segments.push({ type: "prose", markdown: trimmed(buf), line: bufAt + 1, ...(whole ? {} : { parts }) });
		}
		buf = [];
		parts = [];
	};
	/** The openings block by block, by their module (null: the booklet's). */
	const openingParts = new Map<string | null, { parts: ProsePart[]; run: string[]; at: number }>();
	const openingPartsOf = (key: string | null) => {
		const o = openingParts.get(key) ?? { parts: [], run: [], at: 0 };
		openingParts.set(key, o);
		return o;
	};
	const endOpeningRun = (o: { parts: ProsePart[]; run: string[]; at: number }) => {
		if (o.run.some((l) => l.trim())) o.parts.push({ type: "text", markdown: trimmed(o.run), line: o.at + 1 });
		o.run = [];
	};
	/** The opening that words read at `b` are part of: a module's, the booklet's (null), or none (undefined). */
	const openingKey = (b: LineBlock): string | null | undefined => (act || b.place.section !== "content" ? undefined : mod ? mod.id : !b.place.started ? null : undefined);
	/** A Booklet line: words before it and words after it are blocks of their own. */
	const cut = (b: LineBlock) => {
		if (act) endRun();
		const key = openingKey(b);
		if (key !== undefined) endOpeningRun(openingPartsOf(key));
	};
	/** On a page the `>` lines of a tab or a page line are a block of their own: what follows them is another paragraph, or a break. */
	const endBody = (b: LineBlock): void => (act ? flush() : cut(b));
	/** A block that is not words, standing where `b` does. */
	const addPart = (b: LineBlock, part: ProsePart) => {
		cut(b);
		const key = openingKey(b);
		if (key !== undefined) openingPartsOf(key).parts.push(part);
		else if (act && b.place.section === "content") {
			if (!buf.length) bufAt = b.from;
			parts.push(part);
		}
	};
	const pushText = (ls: readonly string[], b: LineBlock, i: number = b.from, part?: ProsePart) => {
		if (ls.some((l) => l.trim())) {
			worded = true;
			if (!helping) lastQ = null;
		}
		if (b.place.section !== "content") return;
		if (part) addPart(b, part);
		else {
			const key = openingKey(b);
			const o = key === undefined ? null : openingPartsOf(key);
			const into = o ? o.run : act ? run : null;
			if (into && !into.length) {
				if (o) o.at = i;
				else runAt = i;
			}
			into?.push(...ls);
		}
		if (!act) {
			// before a module's first activity, the module's opening; before the file's first module or activity
			// line, the booklet's; text anywhere else outside every activity belongs to nothing that is drawn
			const key = mod ? mod.id : !b.place.started ? null : undefined;
			if (key === undefined) return;
			const o = openingLines.get(key) ?? { lines: [], line: i + 1 };
			if (!o.lines.some((l) => l.trim())) o.line = i + 1;
			o.lines.push(...ls);
			openingLines.set(key, o);
			return;
		}
		if (!buf.length) bufAt = i;
		buf.push(...ls);
	};
	/** The scope an image definition here is given to: a module, the bare activities (""), the booklet's opening (null), or undefined for none. */
	const definitionScope = (b: LineBlock): string | null | undefined => {
		if (b.place.section === "data") return b.place.dataGhost ? undefined : b.place.dataModule;
		return mod ? mod.id : act ? "" : b.place.started ? undefined : null;
	};
	const addDefinition = (b: LineBlock, words: string): void => {
		const module = definitionScope(b);
		if (module !== undefined) references.push({ text: words, module, section: b.place.section });
	};
	/** Collect definitions inside a Markdown-only callout without exposing its other content twice. */
	const calloutText = (ls: readonly string[], b: LineBlock, end: number): string[] => {
		const kept: string[] = [];
		for (let n = b.from; n < end; n++) {
			const ref = referenceTokens.definitions.get(n);
			if (!ref) { kept.push(ls[n] ?? ""); continue; }
			addDefinition(b, ref.text.replace(/\n(?:>[ \t]?)+/g, "\n"));
			for (let j = n; j <= ref.end; j++) kept.push((ls[j] ?? "").match(/^(?:>[ \t]?)+/)?.[0] ?? "");
			n = ref.end;
		}
		return kept;
	};
	/** A row is open: its `> [!row]` line was read and its `> [!row|end]` line has not been. */
	let rowOpen = false;
	/** The open row's line segment, and where what it holds starts among the activity's segments. */
	let row: { mark: RowMark; from: number } | null = null;
	/** Works out the cells of the open row from what has been read since its line. */
	const endCells = () => {
		if (row && act) {
			flush();
			const held = act.segments.slice(row.from);
			row.mark.cells = rowCells(held);
			row.mark.count = held.length;
		}
		row = null;
	};
	const closeRow = (why: string, i: number) => {
		if (rowOpen) problems.push(`${at(i)}: a row is still open ${why}, so it ends there.`);
		endCells();
		rowOpen = false;
	};
	const endActivity = () => {
		flush();
		act = null;
	};

	// a file with no activity line and no module line is one activity, named by the front matter title (SPEC section 3): its prose, its tab
	// and page lines and its questions are that activity's, and it has no id, so it keeps no entries.
	if (parsed.implicit) {
		act = { id: "", title: frontMatter["title"] || "Activity", scope: "", line: -1, repeat: false, daily: false, entriesFolded: false, hidden: false, segments: [], ...(frontMatter["title"] ? {} : { untitled: true as const }) };
		activities.push(act);
	}

	/** Says which of a notice's lines are not read (SPEC section 3, "A module's notice"): its place, or a line of it. */
	const readNotice = (b: LineBlock, ls: readonly string[]): void => {
		const where = at(b.from);
		if (!mod || act) return void remarks.push(`${where}: a notice belongs inside a module's fence, before its first activity, so it was ignored.`);
		if (noticed.has(mod.id)) return void remarks.push(`${where}: a module has one notice, so this second one was ignored.`);
		noticed.add(mod.id);
		for (const line of ls.slice(b.from + 1, b.bodyEnd!).map((l) => unquote1(l).trim())) {
			if (!line) continue;
			const kv = kvLine(line);
			if (!kv) remarks.push(`${where}: the notice has a line that is not \`key: value\` (${shortLine(line)}), so it was skipped.`);
			else if (!["license", "copyright", "source", "version"].includes(kv[0].toLowerCase()))
				remarks.push(`${where}: a notice has license, copyright, source and version, not “${kv[0]}”, so it was skipped.`);
		}
	};
	/** One block's part of the model. `ls` are the lines it is read from (inside a callout, the file's with the body's `>` off). */
	const readBlock = (b: LineBlock, ls: readonly string[]): void => {
		const i = b.from;
		if (b.kind === "fence") {
			const info = (b.info ?? "").split(/\s+/);
			const code = ls.slice(i + 1, Math.min(b.close!, ls.length)).join("\n");
			if (b.blockId) blocks.push({ id: b.blockId, module: blockModule(b), line: i + 1, text: code, lang: (info[0] ?? "").toLowerCase() });
			// a figure's source: a fence of another language with a block id
			if (b.blockId && !/^booklet$/i.test(info[0] ?? "")) claimBlockId(b.blockId, i, blockModule(b));
			if (/^booklet$/i.test(info[0] ?? "")) {
				flush();
				const what = (info[1] ?? "").toLowerCase();
				// a widget's data is read wherever it sits, and drawn only where a widget line embeds it
				if (what === "widget") readWidget(b, code);
				if (what === "theme") {
					if (blockModule(b) !== null) themesIgnored.push({ line: i + 1, why: "in-module" });
					else if (theme) themesIgnored.push({ line: i + 1, why: "second" });
					else theme = readThemeBlock(code, i + 1);
				}
				if (what === "data" && !b.blockId) remarks.push(`${at(i)}: a data block has no block id (^id) after it, so no query can name it.`);
				if (what === "data" && b.blockId) {
					// `booklet data <file.json> [key.path]`: the rows come from a file beside the note (SPEC section 7)
					if (info[2]) readDataFile(b, code, b.blockId, info[2], info[3] ?? "");
					// the fence's own lines, when the fence stands in the note itself and not in a callout: where an applied add or edit writes (apply.ts, fenceInner)
					else readData(b, code, b.blockId, b.within.length ? undefined : { from: i + 1, to: Math.min(b.close!, ls.length) });
				}
				if (what !== "widget" && what !== "data" && what !== "query") {
					// a block this view does not define: shown where it stands in an activity as not yet supported (a page leaves it out), and kept as written
					const said = `${what ? `"booklet ${what}"` : "a booklet block with no type"} is not a block this view reads, so it is drawn as "not yet supported"`;
					viewRemarks.push({ line: i + 1, kind: "block", name: what, said });
					noteUnread(i, said, true);
					if (!asPage && !b.why && act && b.place.section === "content") act.segments.push({ type: "unsupported", kind: what ? `booklet ${what}` : "booklet", id: null, title: "", line: i + 1, block: true });
				}
				if (b.why) skip(b);
				else if (what === "query" && act) {
					// a query is read where it stands in an activity's prose, and drawn there (booklet.html FENCE_KIND.query)
					const query = readQuery(ls.slice(i + 1, Math.min(b.close!, ls.length)), i + 1, problems, refuse, noteUnread);
					if (query) act.segments.push({ type: "query", line: i + 1, query, source: null });
				}
			} else if (b.why) skip(b);
			else if (b.blockId) {
				flush(); // a figure or data block placed by reference: drawn at its embed, not here
			} else pushText(ls.slice(i, Math.min(b.close! + 1, ls.length)), b);
			return;
		}
		if (b.kind === "footnote") {
			const text = b.noteText ?? "";
			if (asPage && act) lastQ = null; // on a page it is words, which a hint under it does not reach past
			// never drawn as prose; the footnote ids by scope are said once each (the first wins, booklet.html registries)
			notes.push({ id: b.noteId!, scope: b.place.section === "content" ? (mod ? mod.id : "") : b.place.dataModule, text, line: i + 1, source: sourceOfNote(text) });
			return;
		}
		if (b.kind !== "callout") {
			const ln = ls[i] ?? "";
			if (b.hidden && b.to > i + 1) {
				// a commented-out Booklet line (or one in a `%%` comment, a `<pre>` or a `$$` block) starts nothing and draws nothing a reader sees: it stays text
				pushText(ls.slice(i, b.to), b);
				return;
			}
			if (b.kind === "unreadable") problems.push(`${at(i)}: this line starts like a Booklet line but cannot be read, so it is shown as text.`);
			if (b.why) return skip(b);
			// outside every activity a page break is no page, and is not drawn (`---` under a line of text is its heading)
			if (!act && b.place.section === "content" && b.kind === "break" && isThematicBreak(ln, asPage ? i > fm.bodyStart && isTextAbove(ls, i, true) : !isBlank(ls[i - 1]), asPage)) return cut(b);
			// a page break ends the row it stands in: a row cannot run over pages
			if (row && b.kind === "break" && isPageBreak(ls, i, asPage)) {
				remarks.push(`Line ${row.mark.line}: the row opened here runs into a page break, so it was closed there.`);
				endCells();
			}
			pushText([ln], b);
			return;
		}

		cut(b);
		const kind = b.name!;
		const w: Words = { id: b.words!.id, flags: new Set(b.words!.flags), set: { ...b.words!.set } };
		const title = b.title!;
		const hasWords = !!(w.id || w.flags.size || Object.keys(w.set).length);
		// a setting the line's kind does not take is ignored and listed in the notice; whether a newer plugin might read it depends on the name
		for (const sp of ignoredSettings(kind, w)) noteUnread(i, sp.why, !looksLikeMistake(sp.name, known));
		// a line of a kind that is none of the format's nor Obsidian's, with no words after the bar, is drawn as the callout it looks like:
		// a newer format may mean more by it
		if (!hasWords && !knowsKind(kind, asPage) && kind !== "page" && !OBSIDIAN_CALLOUTS.has(kind))
		{
			const said = `"${kind}" is not a kind this view reads, so it is drawn as an ordinary callout`;
			viewRemarks.push({ line: i + 1, kind: "kind", name: kind, said });
			noteUnread(i, said, true);
		}
		// a listen's `left:` is a whole number of seconds in digits only; any other value is ignored and said, and the default holds (SPEC section 4)
		let left = LISTEN_LEFT;
		if (kind === "listen" && w.set["left"] !== undefined) {
			const v = leftValue(w.set["left"]);
			if (v === null) noteUnread(i, `\`left:\` takes a whole number of seconds written in digits only, so \`left:${w.set["left"]}\` was ignored and ${LISTEN_LEFT} is used`, false);
			else left = v;
		}
		const earlier = w.set["earlier"];
		if (earlier !== undefined && earlierValue(earlier) === null) {
			// a whole number in digits only; anything else is ignored and said, and the question keeps its default
			problems.push(`${at(i)}: \`earlier:${earlier}\` is not a whole number written in digits, so it was ignored and the question offers its default.`);
			delete w.set["earlier"];
		}
		const end = b.bodyEnd!;
		const structure = kind === "module" || kind === "activity" || kind === "tab" || kind === "row" || kind === "data" || kind === "records";
		if (b.within.length && (structure || kind === "page")) {
			// a line that makes structure cannot go inside a callout's body: ignored, with its own lines
			if (b.why) skip(b);
			else pushText(ls.slice(i, end), b);
			return;
		}
		if (!act && b.place.activity === i && kind !== "activity") {
			flush();
			act = { id: "", title: "Activity", scope: mod ? mod.id : "", line: i, repeat: false, daily: false, entriesFolded: false, hidden: false, segments: [], untitled: true, unopened: true };
			activities.push(act);
		}
		if (kind === "module") {
			if (w.flags.has("end") && w.set["icon"] !== undefined) remarks.push(`${at(i)}: a module's end line takes no \`icon:\`, so it was ignored.`);
			closeRow("when the module line came", i);
			endActivity();
			if (w.flags.has("end")) {
				if (!mod) refusals.push(`${at(i)}: a module is closed that was never opened.`);
				else if (w.id !== mod.id) refusals.push(`${at(i)}: the module "${mod.id}" is closed by a line naming "${w.id ?? ""}".`);
				else mod.endLine = i;
				mod = null;
				modTabs = [];
			} else {
				if (mod) refusals.push(`${at(i)}: a module opens inside the module "${mod.id}", which is not closed.`);
				const id = w.id ?? "";
				if (!id) problems.push(`${at(i)}: a module line has no id.`);
				if (modules.some((x) => x.id === id && id)) refusals.push(`${at(i)}: the module id "${id}" is used twice in this file.`);
				mod = { id, title: title || id, line: i, endLine: null };
				modules.push(mod);
				modTabs = [];
				noteIcon(i, w);
			}
			return;
		}
		if (kind === "activity") {
			closeRow("when the activity line came", i);
			endActivity();
			if (!w.id) problems.push(`${at(i)}: an activity line has no id, so it cannot keep entries here.`);
			claimId(w.id, i);
			const repeat = w.flags.has("repeat");
			if (w.flags.has("daily") && !repeat) problems.push(`${at(i)}: \`daily\` needs \`repeat\`, so it was ignored.`);
			// `entries:` takes the one value `folded`; any other is reported and ignored (SPEC section 3, "Kept entries, folded")
			const entries = w.set["entries"];
			const status = w.set["status"];
			if (status !== undefined && status.toLowerCase() !== "off") noteUnread(i, `\`status:\` takes only the value \`off\`, so \`status:${status}\` was ignored`, false);
			const tab = w.set["tab"];
			if (tab !== undefined && !uniqueIds(modTabs).includes(tab)) noteUnread(i, `\`tab:${tab}\` names no tab of its module, so it was ignored`, false);
			noteIcon(i, w);
			if (entries !== undefined && entries !== "folded") problems.push(`${at(i)}: \`entries:${entries}\` is not a setting an activity line takes (only \`entries:folded\`, which starts the kept-entries list folded), so it was ignored.`);
			act = {
				id: w.id ?? "",
				title: title || w.id || "Activity",
				scope: mod ? mod.id : "",
				line: i,
				repeat,
				daily: repeat && w.flags.has("daily"),
				entriesFolded: entries === "folded",
				hidden: w.flags.has("hidden"),
				segments: [],
				...(title ? {} : { untitled: true as const }),
			};
			activities.push(act);
			return; // the `>` lines under it are its card's status line, drawn nowhere else
		}
		if (kind === "data") {
			closeRow("when the data section came", i);
			endActivity();
			if (w.id && b.place.dataGhost) problems.push(`${at(i)}: a data section for the module "${w.id}", which this file does not open; its blocks are read as shared.`);
			return;
		}
		if (b.place.section === "data") {
			// in a data section only its blocks are read: a shared menu among them
			if (kind === "menu") readMenu(b);
			if (b.why) skip(b);
			return;
		}
		if (kind === "row") {
			flush();
			if (b.why) return skip(b);
			// a row's two marker lines: what is between them is laid side by side where there is room (SPEC section 3, "Rows")
			if (act) {
				if (w.flags.has("end")) {
					if (!rowOpen) problems.push(`${at(i)}: a row is closed that was never opened, so its line was ignored.`);
					else {
						if (!row) remarks.push(`${at(i)}: this closes a row that had already ended, so it was ignored.`);
						endCells();
						act.segments.push({ type: "row", end: true, line: i + 1 });
					}
					rowOpen = false;
				} else if (rowOpen && (row || !asPage)) problems.push(`${at(i)}: a row opens inside a row (rows do not nest), so its line was ignored.`);
				else {
					const mark: RowMark = { type: "row", end: false, line: i + 1 };
					act.segments.push(mark);
					row = { mark, from: act.segments.length };
					rowOpen = true;
				}
			}
			return;
		}
		if (kind === "notice" || kind === "manifest" || kind === "records") {
			flush();
			if (kind === "notice" && b.place.past === null) readNotice(b, ls);
			// a misplaced notice is the Design view's to show; after a module's end line it is text out of bounds as any other is
			if (b.place.past !== null && b.why) skip(b);
			return;
		}
		if (kind === "tab") {
			flush();
			closeRow("when the tab line came", i);
			if (b.why) return skip(b);
			if (act) act.segments.push({ type: "tab", title: title || w.id || "Tab", line: i + 1 });
			else if (mod) {
				modTabs.push(w.id ?? tabIdOf(title || "Tab", modTabs.length + 1));
				addPart(b, { type: "tab", title: title || w.id || "Tab", line: i + 1 });
			}
			pushText(ls.slice(i + 1, end).map(stripQuote), b, i + 1); // a tab line's `>` lines are the tab's first prose
			if (asPage) endBody(b);
			return;
		}
		if (kind === "page") {
			flush();
			const where = at(i);
			let id = w.id;
			if (id && !ID_PATTERN.test(id)) {
				problems.push(`${where}: the page id "${id}" is not letters, digits and dashes, so the page's id is made from its title.`);
				id = null;
			}
			// a page is never folded: the marker means nothing on a page line
			if (b.fold) problems.push(`${where}: a page is never folded, so the \`${b.fold}\` after its bracket was ignored.`);
			if (b.why) {
				skip(b);
				// in an activity, the one thing that keeps a page line from being read is an open row
				if (act && rowOpen) {
					const held = row ? act.segments.slice(row.from) : [];
					(act.rowPages ??= []).push({ at: act.segments.length, row: row ? row.mark.line : null, cells: rowCells(held), count: held.length, id, title, parent: w.set["parent"] || null, icon: w.set["icon"] || null, line: i + 1 });
				}
			} else if (act) {
				act.segments.push({ type: "page", id, title, parent: w.set["parent"] || null, icon: w.set["icon"] || null, line: i + 1 });
				noteIcon(i, w);
			}
			if (asPage && !act) return; // on a page one outside every activity is dropped whole
			pushText(ls.slice(i + 1, end).map(stripQuote), b, i + 1); // a page line's `>` lines are the page's first prose
			if (asPage) endBody(b);
			return;
		}
		if (kind === "copy") {
			flush();
			const raw = w.set["of"] ?? "";
			const of = raw.split(",").map((x) => x.trim());
			claimId(w.id, i);
			if (b.why) skip(b);
			else if (!raw.trim()) refuse(i, "a copy line has no `of:` ids (`of:a,b`), so it is not drawn.");
			else if (of.some((x) => x === "")) refuse(i, `the copy line's \`of:${raw}\` has an empty place between its commas (\`of:a,b\`), so it is not drawn.`);
			else act?.segments.push({ type: "copy", id: w.id, label: title, of, prompt: trimBlankLines(ls.slice(i + 1, end).map(stripQuote).join("\n")), line: i + 1 });
			return;
		}
		if (kind === "menu" || asksKind(kind, asPage) || (!knowsKind(kind, asPage) && hasWords)) {
			flush();
			if (kind === "menu") {
				readMenu(b); // a shared menu is never drawn: its list is kept for the questions that name it
				return;
			}
			if (asksKind(kind, asPage)) claimId(w.id, i);
			if (!knowsKind(kind, asPage)) {
				const said = `"${kind}" is not a kind this view reads, so it is drawn as "not yet supported"`;
				viewRemarks.push({ line: i + 1, kind: "kind", name: kind, said });
				noteUnread(i, said, true);
			}
			if (b.why) return skip(b, w.id && asksKind(kind, asPage) && act ? { id: w.id, scope: act.scope, activity: act.id } : undefined);
			if (!act) {
				// a module's opening draws a callout of a kind the format does not define as the callout it looks like
				if (!asksKind(kind, asPage))
					addPart(b, { type: "callout", kind, title, fold: b.fold!, line: i + 1, help: null, unknown: true, markdown: ls.slice(i + 1, end).map(stripQuote).join("\n") });
				return;
			}
			if (!asksKind(kind, asPage) || !(isCommon(kind) || kind === "widget") || !w.id) {
				const held = asksKind(kind, asPage) ? {} : { callout: { fold: b.fold!, markdown: ls.slice(i + 1, end).map(stripQuote).join("\n") } };
				act.segments.push({ type: "unsupported", kind, id: w.id, title, line: i + 1, ...held });
				return;
			}
			const body = ls.slice(i + 1, end).map(stripQuote);
			// a listen's `>` lines hold its media (the one embed, or else the one link) and, besides, its help
			const heard = kind === "listen" ? listenBody(body) : null;
			const num = (x: string | undefined) => (x !== undefined && x.trim() !== "" && Number.isFinite(Number(x)) ? Number(x) : null);
			if (kind === "number")
				for (const key of ["min", "max", "step"]) {
					const x = w.set[key];
					if (x !== undefined && num(x) === null) remarks.push(`${at(i)}: \`${key}:${x}\` is not a number, so it was ignored.`);
				}
			if (kind === "scale") {
				const twice = b.anchors!.find((a, n) => b.anchors!.findIndex((o) => o.n === a.n) !== n);
				if (twice) remarks.push(`${at(i)}: this scale uses the anchor number ${twice.n} twice; the number is the stored answer, so give each its own.`);
			}
			const q: Question = {
				type: "question",
				kind: kind,
				id: w.id,
				title,
				// a widget line's embed is not its help (booklet.html helpOf)
				help: heard ? heard.help : (kind === "widget" ? body.filter((l) => !/^\s*!\[\[/.test(l)) : body).join("\n").trim(),
				line: i + 1,
				options: b.options!.map((o) => ({ text: o.text, correct: o.correct, reply: [...o.reply] })),
				anchors: b.anchors!.map((a) => ({ ...a })),
				items: kind === "matrix" ? [...b.items!] : [],
				long: kind === "text" && w.flags.has("long"),
				open: (kind === "choice" || kind === "multi") && w.flags.has("open"),
				min: kind === "number" ? num(w.set["min"]) : null,
				max: kind === "number" ? num(w.set["max"]) : null,
				step: kind === "number" ? num(w.set["step"]) : null,
				menu: null,
				embed: b.embed ?? null,
				widget: null,
				readonly: kind === "widget" && w.flags.has("readonly"),
				describe: kind === "widget" && w.flags.has("describe"),
				each: null,
				earlier: w.set["earlier"] !== undefined ? earlierValue(w.set["earlier"]) : null,
				media: heard ? heard.media : null,
				left,
				hint: null,
				solution: null,
			};
			if (heard) {
				// what the view cannot play or track is kept as written and said (SPEC section 5: one question, one piece of media, answered once)
				if (act.repeat) noteUnread(i, "a `listen` is answered once and cannot be in a `repeat` activity, so it is kept as written and drawn without a tick", false);
				if (heard.embeds > 1) noteUnread(i, `a \`listen\` holds ${heard.embeds} embeds, and only the first is the media that is played and tracked`, false);
				if (!heard.media) noteUnread(i, "a `listen` holds no embed and no link, so there is nothing to play, and the tick is all it has", false);
			}
			if (w.set["each"] !== undefined) eachUses.push({ q, act, source: w.set["each"].trim(), line: i + 1 });
			// options of its own are a choice's options; with none, `menu:` names the shared menu they come from
			// (booklet.html choiceBlock), found once the whole file is read
			if ((kind === "choice" || kind === "multi") && !q.options.length && w.set["menu"]) menuUses.push({ q, act, menu: w.set["menu"], module: mod ? mod.id : null });
			act.segments.push(q);
			lastQ = q;
			return;
		}
		// a reading callout (note, tip, hint, solution, group, diff, law, opinion, …): Obsidian draws it
		if (b.why) return skip(b);
		const helpPlace: HelpPlace = (kind === "hint" || kind === "solution") && lastQ ? (b.fold === "-" && lastQ[kind] === null ? "own" : "outside") : null;
		/** The callout as one block of the words around it, with its link definitions taken out of its lines. */
		const asWords = (): { lines: string[]; part: ProsePart } => {
			const kept = calloutText(ls, b, end);
			return { lines: kept, part: { type: "callout", kind, title, fold: b.fold!, line: i + 1, help: helpPlace, unknown: false, markdown: kept.slice(1).map(stripQuote).join("\n") } };
		};
		if (act && b.place.section === "content") {
			// a callout that holds blocks is opened; its body is read as the activity's own text is
			if (b.inner) {
				flush();
				act.segments.push({ type: "callout", kind, title, fold: b.fold!, line: i + 1, help: helpPlace });
				readBlocks(b.inner.blocks, b.inner.lines);
				flush();
				// a row line cannot go inside a callout, so a row open here was opened outside it and ends at its own end line
				act.segments.push({ type: "callout-end" });
				return;
			}
			helping = kind === "hint" || kind === "solution";
			if (helping && lastQ && b.fold === "-" && lastQ[kind as "hint" | "solution"] === null) {
				// a folded hint or solution straight after a question is that question's own: the first of each kind (SPEC section 6)
				const body = ls.slice(i + 1, end).map(stripQuote).join("\n").trim();
				lastQ[kind as "hint" | "solution"] = body; // an empty body is kept as "": a copy of it is the label alone
			}
			const own = asWords();
			pushText(own.lines, b, i, own.part);
			helping = false;
			return;
		}
		const words = asWords();
		pushText(words.lines, b, i, words.part);
	};
	/**
	 * On a page only what is drawn comes between a question and its hint. True for a block that drew nothing: a row's end line, a
	 * figure's source, a data block, a shared menu, a line that was refused. `drawn` is how many segments there were before it.
	 */
	const drewNothing = (b: LineBlock, drawn: number): boolean =>
		!worded &&
		(b.kind === "fence" || (b.kind === "callout" && !["module", "activity", "tab", "page"].includes(b.name!))) &&
		!act!.segments.slice(drawn).some((s) => s.type !== "prose" && s.type !== "callout-end" && s.line === b.from + 1 && !(s.type === "row" && s.end));
	const readBlocks = (list: readonly LineBlock[], ls: readonly string[]): void => {
		/** The lines up to here belong to a reference definition. */
		let defined = -1;
		for (const b of list) {
			if (b.kind === "front" || b.from <= defined) continue;
			if (b.kind === "records") {
				flush();
				continue;
			}
			const ref = referenceTokens.definitions.get(b.from);
			if (ref) {
				addDefinition(b, b.within.length ? ls.slice(b.from, ref.end + 1).join("\n") : ref.text);
				defined = ref.end;
				continue;
			}
			const above = lastQ;
			const within = act;
			const drawn = act ? act.segments.length : 0;
			worded = false;
			readBlock(b, ls);
			if (asPage && above && !lastQ && within && act === within && drewNothing(b, drawn)) lastQ = above;
		}
	};
	readBlocks(parsed.blocks, lines);
	closeRow("at the end of the file", lines.length);
	endActivity();
	// a data block's id is the module's too: no activity, question, menu or copy line of its module has it (SPEC section 12)
	for (const d of dataClaims) if (idsByScope.get(d.module ?? "")?.has(d.id)) refusals.push(`${at(d.line)}: the data block id "${d.id}" is used twice.`);
	const pageOpenings: PageOpening[] = [];
	if (parsed.structured)
		for (const [module, o] of openingParts) {
			endOpeningRun(o);
			if (o.parts.length) pageOpenings.push({ module, parts: o.parts });
		}
	// (read through a call: the closures above are what set it)
	const leftOpen = ((): Module | null => mod)();
	if (leftOpen) refusals.push(`The module "${leftOpen.id}" is opened and never closed.`);
	for (const tag of rawMediaTags(lines, fm.bodyStart, inRegion)) {
		problems.push(tag.said);
		viewRemarks.push({ line: tag.line, kind: "tag", name: tag.name, said: tag.said });
	}

	// a question that names a shared menu takes its options from it: from its own module's menus first, then
	// from the shared ones, never from another module's (SPEC section 4; booklet.html resolveMenus)
	for (const u of menuUses) {
		const hit = inScope(menus, u.menu, u.module);
		if (!hit) continue; // the parse marks a question whose menu cannot be seen
		u.q.options = hit.items.map((text) => ({ text, correct: false, reply: [] }));
		u.q.menu = hit.id;
	}
	readEach(eachUses, dataBlocks, problems);
	readCopies(activities, blocks, problems, notDrawn);
	// a widget line's block: in its own module first (its fence, then its data section), then a shared one (booklet.html widgetOf)
	for (const a of activities)
		for (const s of a.segments)
			if (s.type === "question" && s.kind === "widget" && s.embed)
				s.widget = inScope(widgets, s.embed, a.scope || null) ?? null;
	linkQueries(activities, dataBlocks, problems, notDrawn);

	// a file with no module and no activity line is one activity, and so has no opening (SPEC section 3)
	const openings: Opening[] = [];
	if (parsed.structured)
		for (const [key, o] of openingLines) {
			const title = key === null ? (frontMatter["title"] ?? "") : (modules.find((x) => x.id === key)?.title ?? "");
			const markdown = openingMarkdown(o.lines, title);
			if (markdown || o.lines.some((l) => l.trim())) openings.push({ module: key, title, markdown, line: o.line });
		}

	const moduleIds = new Set(modules.map((x) => x.id).filter(Boolean));
	const bareActivityIds = new Set(activities.filter((a) => !a.scope && a.id).map((a) => a.id));
	const records = withAnswers ? readRecords(lines, { moduleIds, bareActivityIds }, regions) : noRecords(regions);
	problems.push(...records.problems);
	for (const r of regions.slice(1)) problems.push(`Line ${r.start + 1}: a second records section; its records are read as if they sat in the first.`);
	const afterRegion = regions[0] && regions[0].closed ? lines.slice(regions[0].end + 1).some((l, n) => !inRegion[regions[0]!.end + 1 + n] && l.trim()) : false;
	if (afterRegion) problems.push("There is text after the records section. It is read as design and stays where it is, after the records, when an answer is saved.");
	const wrong = wrongShapes(activities, records);
	if (wrong)
		problems.push(
			wrong === 1
				? "One answer is not in the shape its question keeps, so it is kept as written: shown read-only with a notice, and left out of what views show."
				: `${wrong} answers are not in the shape their questions keep, so they are kept as written: shown read-only with a notice, and left out of what views show.`,
		);
	const refusal = refusals[0] ?? null;
	return {
		ok: !refusal,
		refusal,
		...(refusedMarker ? { refusedMarker } : {}),
		...(notDrawn.length ? { notDrawn: notDrawn.sort((a, b) => a.line - b.line) } : {}),
		marker,
		frontMatter,
		mediaFrom: media.origins,
		title: frontMatter["title"] ?? "",
		bodyStart: fm.bodyStart,
		modules,
		activities,
		problems: [...refusals.slice(1), ...problems],
		unread: unread.sort((a, b) => a.line - b.line),
		openings,
		pageOpenings,
		theme,
		themesIgnored,
		remarks,
		viewRemarks,
		widgets,
		menus,
		blocks,
		data: dataBlocks,
		notes,
		references,
		records,
	};
}

/** A raw tag that frames another page or plays media (SPEC section 6, "Not part of the format"). `<source>` and `<track>` only sit inside one of these. */
const RAW_TAG = /<(iframe|frame|object|embed|audio|video)(?=[\s/>])/gi;

/**
 * Each raw `<iframe>`, `<frame>`, `<object>`, `<embed>`, `<audio>` or `<video>` tag in the note's design, with its line: this view draws one
 * as a link and nothing loads, and says so among the note's problems. Code (a fenced block, a code span), comments (HTML and `%%`) and the records
 * are left alone; one tag name is said once for a line.
 */
function rawMediaTags(lines: readonly string[], from: number, inRegion: readonly boolean[]): { line: number; name: string; said: string }[] {
	// what a reader sees of each line, as `visibleLines` reads it: fenced code, a comment of either kind (HTML or Obsidian's `%%`) and a
	// comment that has no closer are all decided there, so this check cannot disagree with it. Code spans are taken out below.
	const { text } = visibleLines(lines, from, inRegion);
	const out: { line: number; name: string; said: string }[] = [];
	for (let i = from; i < lines.length; i++) {
		const kept = text[i];
		if (inRegion[i] || kept == null) continue;
		const seen = new Set<string>();
		for (const m of kept.replace(/(`+)[^`]*?\1/g, "").matchAll(RAW_TAG)) {
			const tag = (m[1] ?? "").toLowerCase();
			if (seen.has(tag)) continue;
			seen.add(tag);
			out.push({ line: i + 1, name: tag, said: `Line ${i + 1}: a raw \`<${tag}>\` tag is drawn as a link in this view; nothing loads.` });
		}
	}
	return out;
}

/** The questions of an activity this view draws, in its order. */
export const questionsOf = (a: Pick<Activity, "segments">): Question[] => a.segments.filter((s): s is Question => s.type === "question");

/**
 * How many answers are of the wrong shape (SPEC section 8), in the answers, the drafts and the kept entries, for the
 * questions this view draws: said once among the file's problems (booklet.html noteShapes). Each such question also
 * says so where it is drawn.
 */
function wrongShapes(activities: readonly Activity[], records: RecordsRead): number {
	let n = 0;
	for (const a of activities) {
		const qs = questionsOf(a);
		const recs = a.repeat ? [records.drafts[a.scope]?.[a.id], ...(records.entries[a.scope]?.[a.id] ?? [])] : [records.answers[a.scope]];
		for (const r of recs) if (r) for (const q of qs) if (Object.prototype.hasOwnProperty.call(r, q.id) && shapeIssue(q, r[q.id])) n++;
	}
	return n;
}

/* ---- queries ---- */

const LIMIT_RE = /^([1-9]\d*)([ \t]+days?)?$/;

/**
 * A query block's `key: value` lines (booklet.html readQuery). A line that is not one refuses the block; a key a query
 * does not have, a `limit:` that is neither a positive whole number nor a number of days (`7 days`), and a `summary:`
 * that is not `on` are ignored and reported.
 */
function readQuery(body: readonly string[], line: number, problems: string[], refuse: (i: number, why: string) => void, unread: (i: number, why: string, newer: boolean) => void): Query | null {
	const at = `Line ${line}`;
	const o = Object.create(null) as Record<string, string>;
	/** The line (counting from 0) of each key written, for the notice. */
	const where = new Map<string, number>();
	const known = knownSettings();
	for (const [n, raw] of body.entries()) {
		const ln = raw.trim();
		if (!ln) continue;
		// `readonly` alone on its line is a key with no value (SPEC section 6): every field the view draws is read-only
		const kv = /^(?:readonly|add|delete)$/i.test(ln) ? ([ln.toLowerCase(), ""] as [string, string]) : kvLine(ln);
		if (!kv) {
			refuse(line - 1, `the query block has a line that is not \`key: value\` (${ln}), so it was refused.`);
			return null;
		}
		o[kv[0].toLowerCase()] = kv[1];
		if (!where.has(kv[0].toLowerCase())) where.set(kv[0].toLowerCase(), line + n); // `line` counts from 1 and is the fence's: the first body line is index `line`
	}
	for (const [k, n] of where) if (!QUERY_KEYS.includes(k)) unread(n, `a query has no setting "${k}", so it was ignored`, !looksLikeMistake(k, known));
	const lim = o["limit"] === undefined ? null : LIMIT_RE.exec(o["limit"].trim());
	if (o["limit"] !== undefined && !lim) problems.push(`${at}: the query's \`limit: ${o["limit"]}\` is not a positive whole number or a number of days (such as \`7 days\`), so it was ignored.`);
	for (const k of ["add", "delete"])
		if (o[k] !== undefined && o[k] !== "") problems.push(`${at}: the query's \`${k}: ${o[k]}\` has words after the key; ${k} stands alone, so they were ignored.`);
	if (o["summary"] !== undefined && o["summary"] !== "on") problems.push(`${at}: the query's \`summary: ${o["summary"]}\` is not \`on\`, so it was ignored.`);
	const text = (k: string): string | null => (o[k] !== undefined && o[k] !== "" ? o[k] : null);
	const roles: Partial<Record<Role, string>> = {};
	for (const r of ROLE_NAMES) {
		const v = text(r);
		if (v !== null) roles[r] = v;
	}
	const as = text("as");
	return {
		from: o.from ?? "",
		as: as === null ? null : (as.toLowerCase() as ViewName),
		fields:
			text("fields")
				?.split(",")
				.map((x) => x.trim())
				.filter(Boolean) ?? null,
		empty: text("empty"),
		limit: lim && !lim[2] ? Number(lim[1]) : null,
		days: lim && lim[2] ? Number(lim[1]) : null,
		summary: o["summary"] === "on",
		group: text("group"),
		parent: text("parent"),
		readonly:
			o["readonly"] === undefined
				? null
				: o["readonly"] === ""
					? true
					: o["readonly"]
							.split(",")
							.map((x) => x.trim())
							.filter(Boolean),
		add: o["add"] !== undefined,
		delete: o["delete"] !== undefined,
		roles,
	};
}

/** What of an activity a query may name as a question: one drawn here. */
function questionNamed(a: Activity, id: string): { q: Question; title: string } | null {
	for (const s of a.segments) if (s.type === "question" && s.id === id) return { q: s, title: s.title };
	return null;
}

/**
 * Where each query reads (booklet.html linkQueries), within its own module only: an activity or a question of an
 * activity in the query's module (the activities outside every module are one module), else a data block in its
 * module or the shared data section. One that names nothing there, names something in another module, names an
 * activity that keeps no entries, or has an `as:` that is not one of the six views, cannot be drawn: it is reported
 * and taken out, and the note still opens. A span of days and a summary read kept entries: on a data block, or on a
 * question whose activity keeps none, they are ignored and reported; so is `group:` on a summary.
 */
/**
 * A data block whose id is also an activity's or a question's (SPEC section 7 forbids it), or another block's, is said among the
 * note's problems. Which one a query reads is not changed: the activity, then the question, then the first block.
 */
function checkDataIds(activities: readonly Activity[], data: readonly DataBlock[], problems: string[]): void {
	data.forEach((d, i) => {
		const seen = activities.filter((a) => d.module === null || a.scope === d.module);
		const act = seen.find((a) => a.id === d.id);
		const asked = act ? null : seen.find((a) => questionNamed(a, d.id) !== null);
		const clash = act ?? asked;
		if (clash) {
			const what = act ? "an activity" : "a question";
			// a shared block is read by every module, so the activity or question wins only in its own module; the others read the block
			if (d.module === null) problems.push(`Line ${d.line}: the data block "${d.id}" has the same id as ${what} in ${clash.scope ? `the module "${clash.scope}"` : "the activities outside every module"}, so a query there that names it reads that, not the block (a query in any other module reads the block).`);
			else problems.push(`Line ${d.line}: the data block "${d.id}" has the same id as ${what}, so a query that names it reads that, not the block.`);
		}
		else if (data.slice(0, i).some((x) => x.id === d.id && x.module === d.module)) problems.push(`Line ${d.line}: a second data block has the id "${d.id}", so a query that names it reads the first one.`);
	});
}

function linkQueries(activities: readonly Activity[], data: readonly DataBlock[], problems: string[], notDrawn: NotDrawn[]): void {
	checkDataIds(activities, data, problems);
	for (const act of activities)
		dropSegments(act, (s) => {
			if (s.type !== "query") return true;
			const why = linkQuery(s, act, activities, data, problems);
			if (why) {
				const said = `a query in "${act.id || act.title}" ${why}, so it is not drawn.`;
				problems.push(`Line ${s.line}: ${said}`);
				notDrawn.push({ line: s.line - 1, why: said });
			}
			return !why;
		});
}

function linkQuery(s: QuerySegment, act: Activity, activities: readonly Activity[], data: readonly DataBlock[], problems: string[]): string | null {
	const q = s.query;
	if (q.as !== null && !(QUERY_VIEWS as readonly string[]).includes(q.as)) return `has \`as: ${q.as}\`, which is not cards, table, list, tiles, bars or line`;
	if (!q.from) return "has no from:, the activity, question or data block it shows";
	const here = activities.filter((a) => a.scope === act.scope);
	const a = here.find((x) => x.id === q.from);
	let source: QuerySource | null = a ? { kind: "activity", act: a } : null;
	for (const x of here) {
		if (source) break;
		const named = questionNamed(x, q.from);
		if (named) source = { kind: "question", act: x, q: named.q, id: q.from, title: named.title };
	}
	if (!source) {
		const d = inScope(data, q.from, act.scope || null);
		if (d) source = { kind: "data", id: d.id, block: d };
	}
	if (!source) {
		const elsewhere =
			activities.some((x) => x.scope !== act.scope && (x.id === q.from || questionNamed(x, q.from) !== null)) ||
			data.some((z) => z.id === q.from && z.module !== null && z.module !== act.scope);
		return elsewhere ? `names "${q.from}", which is in another module` : `names "${q.from}", which is nothing in this module`;
	}
	if (source.kind === "activity" && !source.act.repeat) return `names "${q.from}", which keeps no entries (only a repeat activity does)`;
	const keeps = source.kind === "activity" || (source.kind === "question" && source.act.repeat);
	if (!keeps && (q.days !== null || q.summary)) {
		const ks = [...(q.days !== null ? [`\`limit: ${q.days} ${q.days === 1 ? "day" : "days"}\``] : []), ...(q.summary ? ["`summary: on`"] : [])];
		problems.push(`Line ${s.line}: the query's ${ks.join(" and ")} ${ks.length > 1 ? "read" : "reads"} kept entries only, so ${ks.length > 1 ? "they were" : "it was"} ignored.`);
		q.days = null;
		q.summary = false;
	}
	if (q.summary && q.group !== null) {
		problems.push(`Line ${s.line}: the query's \`group: ${q.group}\` is ignored: summary rows have nothing to group by.`);
		q.group = null;
	}
	for (const k of [...(q.add ? ["add"] : []), ...(q.delete ? ["delete"] : [])]) {
		const view = defaultView(q, source);
		if (source.kind !== "data") problems.push(`Line ${s.line}: the query's \`${k}\` changes the rows of a data block, and this query reads ${source.kind === "activity" ? "kept entries" : "a question's answers"}, so it does nothing.`);
		else if (!drawsRowActs(view)) problems.push(`Line ${s.line}: the query's \`${k}\` does nothing on ${view}; only table, cards and list draw rows that can be added or removed.`);
		else if (!keepsActs(act)) problems.push(`Line ${s.line}: the query's \`${k}\` needs its activity to keep entries (\`repeat\`, not \`repeat daily\`), so it is not drawn here.`);
	}
	s.source = source;
	return null;
}

