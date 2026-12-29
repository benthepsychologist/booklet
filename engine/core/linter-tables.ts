/*
 * The format's tables as the engine reads them: the format version, each kind and the settings it takes, the kinds that take no id, the
 * question kinds, the number settings, the query views, the icon names, and the source of the line patterns. They mirror
 * lint-booklet.py: a change to the format is made in both, and test/editor-tables.test.mjs fails when the two differ.
 * KIND_SETTINGS keeps the linter's order; a flag is a bare word and `key:` a setting written key:value. Each pattern is the
 * linter's own regular expression source, compiled by editor-patterns.ts.
 */
export interface LinterTables {
	FORMAT_VERSION: string;
	KIND_SETTINGS: [string, string[]][];
	NO_ID_KINDS: string[];
	QUESTION_KINDS: string[];
	NUMBER_SETTINGS: string[];
	QUERY_VIEWS: string[];
	ICON_NAMES: string[];
	patterns: Record<string, { source: string; flags: string }>;
}

export const LINTER_TABLES: LinterTables = {
	"FORMAT_VERSION": "0.21",
	"KIND_SETTINGS": [
		[
			"module",
			[
				"end",
				"icon:"
			]
		],
		[
			"activity",
			[
				"repeat",
				"daily",
				"hidden",
				"icon:",
				"status:",
				"tab:",
				"entries:"
			]
		],
		[
			"row",
			[
				"end"
			]
		],
		[
			"text",
			[
				"long",
				"each:"
			]
		],
		[
			"lines",
			[
				"each:",
				"earlier:"
			]
		],
		[
			"scale",
			[
				"each:"
			]
		],
		[
			"matrix",
			[
				"each:"
			]
		],
		[
			"date",
			[
				"each:"
			]
		],
		[
			"menu",
			[]
		],
		[
			"hint",
			[]
		],
		[
			"solution",
			[]
		],
		[
			"data",
			[]
		],
		[
			"records",
			[]
		],
		[
			"manifest",
			[]
		],
		[
			"notice",
			[]
		],
		[
			"group",
			[]
		],
		[
			"diff",
			[]
		],
		[
			"law",
			[]
		],
		[
			"opinion",
			[]
		],
		[
			"tab",
			[]
		],
		[
			"page",
			[
				"icon:",
				"parent:"
			]
		],
		[
			"choice",
			[
				"open",
				"menu:",
				"each:",
				"earlier:"
			]
		],
		[
			"multi",
			[
				"open",
				"menu:",
				"each:",
				"earlier:"
			]
		],
		[
			"number",
			[
				"min:",
				"max:",
				"step:",
				"each:"
			]
		],
		[
			"widget",
			[
				"readonly",
				"describe",
				"each:",
				"earlier:"
			]
		],
		[
			"listen",
			[
				"left:"
			]
		],
		[
			"copy",
			[
				"of:"
			]
		]
	],
	"NO_ID_KINDS": [
		"row",
		"notice",
		"manifest",
		"hint",
		"solution",
		"group",
		"diff",
		"law",
		"opinion"
	],
	"QUESTION_KINDS": [
		"choice",
		"date",
		"lines",
		"listen",
		"matrix",
		"multi",
		"number",
		"scale",
		"text",
		"widget"
	],
	"NUMBER_SETTINGS": [
		"min",
		"max",
		"step"
	],
	"QUERY_VIEWS": [
		"cards",
		"table",
		"list",
		"tiles",
		"bars",
		"line"
	],
	"ICON_NAMES": [
		"activity",
		"anchor",
		"archive",
		"arrow-left",
		"arrow-right",
		"award",
		"badge-check",
		"bed",
		"book",
		"book-open",
		"bookmark",
		"box",
		"brain",
		"briefcase",
		"bug",
		"calendar",
		"calendar-clock",
		"camera",
		"chart-column",
		"chart-line",
		"chart-pie",
		"check",
		"chevron-down",
		"chevron-left",
		"chevron-right",
		"chevron-up",
		"circle",
		"circle-alert",
		"circle-check",
		"circle-dashed",
		"circle-dot",
		"circle-help",
		"clipboard-list",
		"clock",
		"cloud",
		"code",
		"coffee",
		"cog",
		"coins",
		"compass",
		"contrast",
		"database",
		"download",
		"droplet",
		"ear",
		"ellipsis",
		"external-link",
		"eye",
		"feather",
		"fence",
		"file-text",
		"flag",
		"flame",
		"flask-conical",
		"folder",
		"folder-open",
		"footprints",
		"gauge",
		"gavel",
		"gift",
		"git-compare",
		"glasses",
		"globe",
		"graduation-cap",
		"hammer",
		"hand",
		"hand-heart",
		"handshake",
		"hash",
		"heart",
		"hourglass",
		"house",
		"image",
		"inbox",
		"info",
		"key",
		"landmark",
		"layers",
		"layout-grid",
		"leaf",
		"life-buoy",
		"lightbulb",
		"link",
		"list",
		"list-checks",
		"list-ordered",
		"list-tree",
		"lock",
		"mail",
		"map",
		"map-pin",
		"menu",
		"message-circle",
		"messages-square",
		"mic",
		"microscope",
		"milestone",
		"minus",
		"moon",
		"mountain",
		"music",
		"notebook",
		"notebook-pen",
		"octagon-alert",
		"package",
		"package-plus",
		"palette",
		"pause",
		"pen-line",
		"pencil",
		"phone",
		"piggy-bank",
		"play",
		"plus",
		"puzzle",
		"quote",
		"refresh-cw",
		"repeat",
		"rocket",
		"rotate-ccw",
		"route",
		"ruler",
		"scale",
		"scissors",
		"search",
		"send",
		"settings",
		"shapes",
		"shield",
		"ship-wheel",
		"shuffle",
		"signpost",
		"sliders-horizontal",
		"smile",
		"sparkles",
		"sprout",
		"square-check",
		"star",
		"stethoscope",
		"sticky-note",
		"sun",
		"sunrise",
		"table",
		"target",
		"telescope",
		"tent",
		"thumbs-up",
		"timer",
		"traffic-cone",
		"trees",
		"triangle-alert",
		"trophy",
		"umbrella",
		"user",
		"users",
		"wallet",
		"waves",
		"wind",
		"wrench",
		"x",
		"zap"
	],
	"patterns": {
		"CALLOUT_LINE": {
			"source": "^>[ \\t]?\\[!([A-Za-z0-9][A-Za-z0-9-]*)(?:\\|([^\\]]*))?\\]([+-]?)[ \\t]*([^\\n\\r\\u2028\\u2029]*)$",
			"flags": ""
		},
		"CALLOUT_ANY": {
			"source": "^>[ \\t]?\\[!",
			"flags": ""
		},
		"ID_PATTERN": {
			"source": "^[A-Za-z0-9][A-Za-z0-9-]*$",
			"flags": ""
		},
		"FENCE_LINE": {
			"source": "^ {0,3}(`{3,}|~{3,})(.*)$",
			"flags": ""
		},
		"THEMATIC_BREAK": {
			"source": "^ {0,3}([-*_])([ \\t]*\\1){2,}[ \\t]*$",
			"flags": ""
		},
		"BULLET": {
			"source": "^[ \\t]*[-*+][ \\t]+(?:\\[[ xX]\\][ \\t]+)?(.*)$",
			"flags": ""
		},
		"TASK": {
			"source": "^[ \\t]*[-*+][ \\t]+\\[[ xX]\\][ \\t]+",
			"flags": ""
		},
		"NUMBERED": {
			"source": "^[ \\t]*([0-9]+)[.)][ \\t]+(.*)$",
			"flags": ""
		},
		"NESTED_BULLET": {
			"source": "^[ \\t]*[-*+][ \\t]+(.*)$",
			"flags": ""
		}
	}
};
