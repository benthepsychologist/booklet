/*
 * The line icons are Lucide's, one SVG file each in art/icons/. What a drawn page needs of a file is the drawing inside it.
 *
 * Effects: none
 */
/** The elements inside the file's <svg>, on one line, with no comment and no space between or before a close. */
export const iconBody = (svg: string): string => {
	const m = /<svg\b[^>]*>([\s\S]*)<\/svg>/.exec(svg);
	return (m?.[1] ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><").replace(/\s*\n\s*/g, " ").replace(/\s*\/>/g, "/>").trim();
};
