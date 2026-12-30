/*
 * A row's cells (SPEC section 3, "Rows"): which of what a row holds stands side by side. Plain TypeScript.
 *
 * Effects: none
 */
import { fencedLines, isBlank } from "./lines";
import type { Prose, ProsePart, Segment } from "./reader";

/** A heading line outside code: its level, when it has words. */
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;

function headings(markdown: string): { i: number; level: number }[] {
	const lines = markdown.split("\n");
	const fenced = fencedLines(lines);
	const out: { i: number; level: number }[] = [];
	lines.forEach((l, i) => {
		const m = fenced[i] ? null : HEADING.exec(l);
		if (m && m[2]) out.push({ i, level: m[1]!.length });
	});
	return out;
}

/** One thing a row holds: a run of words, one block, or a callout with all that is in it; `beside` for what stays with the cell before it. */
interface Unit {
	segments: Segment[];
	/** The words, when the unit is a run of them. */
	words: Prose | null;
	/** A question's own hint or solution: part of its question, wherever that stands. */
	own: boolean;
	/** A hint or a solution that is no question's own: it stays in the cell it follows. */
	beside: boolean;
}

function unitOfPart(part: ProsePart): Unit {
	if (part.type === "text") {
		const words: Prose = { type: "prose", markdown: part.markdown, line: part.line };
		return { segments: [words], words, own: false, beside: false };
	}
	const help = part.type === "callout" ? part.help : null;
	return { segments: [{ type: "prose", markdown: "", line: part.line, parts: [part] }], words: null, own: help === "own", beside: help === "outside" };
}

function unitsOf(segments: readonly Segment[]): Unit[] {
	const out: Unit[] = [];
	for (let i = 0; i < segments.length; i++) {
		const s = segments[i]!;
		if (s.type === "prose" && s.parts) out.push(...s.parts.map(unitOfPart));
		else if (s.type === "prose") out.push({ segments: [s], words: s, own: false, beside: false });
		else if (s.type === "callout") {
			let depth = 0;
			let j = i;
			for (; j < segments.length; j++) {
				const t = segments[j]!.type;
				if (t === "callout") depth++;
				else if (t === "callout-end" && --depth === 0) break;
			}
			out.push({ segments: segments.slice(i, j + 1), words: null, own: s.help === "own", beside: s.help === "outside" });
			i = j;
		} else out.push({ segments: [s], words: null, own: false, beside: false });
	}
	return out;
}

/**
 * What a row holds, split into its cells: each heading at the shallowest level the row's words use starts a cell (what comes
 * before the first is a cell of its own); a row whose words have no heading makes a cell of each block and of each paragraph.
 */
export function rowCells(segments: readonly Segment[]): Segment[][] {
	const units = unitsOf(segments);
	let min = 7;
	for (const u of units) for (const h of u.words ? headings(u.words.markdown) : []) min = Math.min(min, h.level);
	const cells: Segment[][] = [];
	let cell: Segment[] | null = null;
	const open = (): Segment[] => {
		cell = [];
		cells.push(cell);
		return cell;
	};
	for (const u of units) {
		if (!u.words) {
			const stays = u.own || (min === 7 ? u.beside : true);
			(stays && cell ? (cell as Segment[]) : open()).push(...u.segments);
			continue;
		}
		const lines = u.words.markdown.split("\n");
		const line = u.words.line;
		const piece = (from: number, to: number): Prose | null => {
			const markdown = lines.slice(from, to).join("\n").replace(/^\n+|\n+$/g, "");
			return markdown.trim() ? { type: "prose", markdown, line: line + from } : null;
		};
		if (min === 7) {
			const fenced = fencedLines(lines);
			let from = 0;
			for (let i = 0; i <= lines.length; i++) {
				if (i < lines.length && (fenced[i] || !isBlank(lines[i]))) continue;
				const p = piece(from, i);
				if (p) open().push(p);
				from = i + 1;
			}
			continue;
		}
		const heads = headings(u.words.markdown)
			.filter((h) => h.level === min)
			.map((h) => h.i);
		const cuts = heads[0] === 0 ? heads : [0, ...heads];
		cuts.forEach((from, n) => {
			const p = piece(from, n + 1 < cuts.length ? cuts[n + 1]! : lines.length);
			if (p) (heads.includes(from) || !cell ? open() : (cell as Segment[])).push(p);
		});
	}
	return cells;
}
