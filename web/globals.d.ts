/*
 * The two globals Node has that the ES library's types leave out. The drawing has no DOM types: it touches no browser global.
 *
 * Effects: none
 */
declare class URL {
	constructor(url: string, base?: string);
	protocol: string;
	hostname: string;
	pathname: string;
	href: string;
	origin: string;
	search: string;
	hash: string;
	username: string;
	password: string;
}
declare class TextDecoder {
	constructor(label?: string);
	decode(bytes: Uint8Array): string;
}
