/*
 * The `booklet theme` block (SPEC section 7, "A theme"): the look a booklet would like, read key by key. It only says what
 * the file asks for; working out the colours from it is the drawing's. Plain TypeScript.
 *
 * Effects: none
 */
import { kvLine } from "./parse";

export const THEME_BASES = ["paper", "daylight", "night", "contrast"] as const;
export const THEME_COLOURS = ["paper", "ink", "accent", "good", "warn", "bad"] as const;
export const THEME_FONTS = ["default", "serif", "sans", "mono", "readable"] as const;
export const THEME_DENSITIES = ["compact", "comfortable", "roomy"] as const;
export const THEME_STYLES = ["teaching", "briefing"] as const;
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export type ThemeSpec = Partial<Record<string, string>>;

export interface ThemeBlock {
	/** The keys that hold a value they take; a colour in lower case. */
	spec: ThemeSpec;
	/** The lines that are no `key: value` of a theme, as written. */
	bad: string[];
	/** The keys whose value the key does not take. */
	dropped: string[];
	/** The line the block's fence opens on (1-based). */
	line: number;
}

const LISTS: Readonly<Record<string, readonly string[]>> = { base: THEME_BASES, font: THEME_FONTS, density: THEME_DENSITIES, style: THEME_STYLES };

export function readThemeBlock(code: string, line: number): ThemeBlock {
	const spec: Record<string, string> = {};
	const bad: string[] = [];
	const dropped: string[] = [];
	for (const raw of code.split("\n")) {
		const ln = raw.trim();
		if (!ln) continue;
		const kv = kvLine(ln);
		if (!kv) {
			bad.push(ln);
			continue;
		}
		const key = kv[0].toLowerCase();
		const value = kv[1];
		if (Object.prototype.hasOwnProperty.call(LISTS, key)) {
			if (LISTS[key]!.includes(value)) spec[key] = value;
			else dropped.push(key);
		} else if ((THEME_COLOURS as readonly string[]).includes(key)) {
			if (HEX.test(value)) spec[key] = value.toLowerCase();
			else dropped.push(key);
		} else bad.push(ln);
	}
	return { spec, bad, dropped, line };
}
