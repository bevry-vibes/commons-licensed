// SPDX-License-Identifier: RPL-1.5

export const FIELDS = [
	"id",
	"name",
	"commons_licensed",
	"plebeian_licensed",
	"pedestrian_licensed",
];

export const TAXONOMY = {
	version: 1,
	terms: {
		"commons-licensed": {
			name: "Commons-licensed",
			summary: "An ordinary member of the public can obtain the source, and reuse it without paying the licensor, under terms that cannot be arbitrarily withdrawn or expire.",
			requirements: [
				"Source is publicly available without paywalling.",
				"Grants use, copy, and redistribute rights to ordinary consumers.",
				"No royalty or licence fee to the licensor for minimum reuse rights (at-cost reproduction charges are allowed).",
				"Irrevocable for the copyright term; termination only on breach or non-compliance with normal cure rules.",
				"Downstream reuse of minimum rights is also royalty-free to the licensor.",
			],
			nonCriterions: [
				"Commercial permission or non-commercial restriction",
				"Share-alike or lack of share-alike",
				"Political or character gating",
				"OSI or FSF approval",
			],
		},
		"pedestrian-licensed": {
			name: "Pedestrian-licensed",
			summary: "A commons-licensed work whose licence contains at least one pedestrian clause: a test of the acceptable, qualified person.",
			requirements: [
				"commons_licensed is true.",
				"At least one pedestrian gate category applies.",
			],
			gateCategories: [
				{ id: "character_class", description: "Tests organisational character or class, such as worker-owned or non-exploitative." },
				{ id: "political_actor", description: "Excludes named entities or political groups." },
				{ id: "conduct_ethical", description: "Tests moral, ethical, or human-rights conduct, such as 'Good, not Evil'." },
				{ id: "political_purpose", description: "Excludes a field or purpose on political or moral grounds, such as military or nuclear use limits." },
			],
			notPedestrian: [
				"Economic non-commercial limits",
				"Firm size or revenue thresholds",
				"Market competition gates",
				"Share-alike and copyleft scope",
				"Attribution and notice retention",
				"Warranty disclaimers and ordinary breach termination",
			],
		},
		"plebeian-licensed": {
			name: "Plebeian-licensed",
			summary: "A commons-licensed work with no pedestrian clause: its conditions apply uniformly to any person of society.",
			requirements: [
				"commons_licensed is true.",
				"No pedestrian gate category applies.",
			],
			allowedConditions: [
				"Attribution and notices",
				"Share-alike and copyleft scope",
				"Deployment or network reciprocity",
				"Non-commercial and market gates",
				"Time-gated conversion to an open licence",
			],
		},
	},
	invariants: [
		"commons_licensed === (plebeian_licensed || pedestrian_licensed)",
		"!(plebeian_licensed && pedestrian_licensed)",
		"commons-licensed is a superset tag; pair it with the underlying licence identifier.",
	],
};

const BOOL_FILTERS = ["commons", "plebeian", "pedestrian", "copyleft", "copyfarleft", "osi", "spdx", "deprecated"];

function parseBool(value) {
	if (value === undefined || value === null || value === "" || value === "all") return null;
	if (value === true || value === "true" || value === "1" || value === "yes") return true;
	if (value === false || value === "false" || value === "0" || value === "no") return false;
	return undefined;
}

export function normalizeFilters(input = {}) {
	const source = input instanceof URLSearchParams ? Object.fromEntries(input.entries()) : { ...input };
	const out = {};
	if (source.q !== undefined) out.q = String(source.q).trim();
	if (source.ids !== undefined) {
		out.ids = String(source.ids).split(",").map((s) => s.trim()).filter(Boolean);
	}
	for (const key of BOOL_FILTERS) {
		if (source[key] !== undefined) {
			const b = parseBool(source[key]);
			if (b !== null) {
				if (b === undefined) throw new Error(`Invalid boolean for ${key}: ${source[key]}`);
				out[key] = b;
			}
		}
	}
	if (source.commercial_use !== undefined && source.commercial_use !== "all") out.commercial_use = String(source.commercial_use);
	return out;
}

export function filterLicenses(entries, input = {}) {
	const f = normalizeFilters(input);
	let list = entries;
	if (f.ids && f.ids.length) {
		const wanted = new Set(f.ids.map((s) => s.toLowerCase()));
		list = list.filter((e) => wanted.has(e.id.toLowerCase()) || (e.spdx_id && wanted.has(e.spdx_id.toLowerCase())));
	}
	if (f.commons !== undefined) list = list.filter((e) => e.commons_licensed === f.commons);
	if (f.plebeian !== undefined) list = list.filter((e) => e.plebeian_licensed === f.plebeian);
	if (f.pedestrian !== undefined) list = list.filter((e) => e.pedestrian_licensed === f.pedestrian);
	if (f.copyleft !== undefined) list = list.filter((e) => e.copyleft === f.copyleft);
	if (f.copyfarleft !== undefined) list = list.filter((e) => e.copyfarleft === f.copyfarleft);
	if (f.osi !== undefined) list = list.filter((e) => e.osi_approved === f.osi);
	if (f.spdx !== undefined) list = list.filter((e) => e.spdx === f.spdx);
	if (f.deprecated !== undefined) list = list.filter((e) => e.deprecated === f.deprecated);
	if (f.commercial_use) list = list.filter((e) => e.commercial_use === f.commercial_use);
	if (f.q) {
		const q = f.q.toLowerCase();
		list = list.filter((e) => {
			return e.id.toLowerCase().includes(q)
				|| e.name.toLowerCase().includes(q)
				|| (e.commons_reason || "").toLowerCase().includes(q)
				|| (e.pedestrian_reason || "").toLowerCase().includes(q)
				|| (e.tags || []).join(" ").toLowerCase().includes(q);
		});
	}
	return list;
}

function lev(a, b) {
	const m = a.length, n = b.length;
	const dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
	for (let j = 0; j <= n; j++) dp[0][j] = j;
	for (let i = 1; i <= m; i++) {
		for (let j = 1; j <= n; j++) {
			dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
		}
	}
	return dp[m][n];
}

export function lookupOne(entries, id) {
	const exact = entries.find((e) => e.id.toLowerCase() === id.toLowerCase() || (e.spdx_id && e.spdx_id.toLowerCase() === id.toLowerCase()));
	if (exact) return { entry: exact, suggestions: [] };
	const byName = entries.find((e) => e.name.toLowerCase() === id.toLowerCase());
	if (byName) return { entry: byName, suggestions: [] };
	const q = id.toLowerCase().replace(/[^a-z0-9]/g, "");
	const scored = entries
		.map((e) => ({ id: e.id, d: lev(q, e.id.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40)) }))
		.sort((a, b) => a.d - b.d);
	return { entry: null, suggestions: scored.slice(0, 5).map((s) => s.id) };
}

export function summarize(entries) {
	const count = (fn) => entries.filter(fn).length;
	return {
		total: entries.length,
		spdx: count((e) => e.spdx),
		nonSpdx: count((e) => !e.spdx),
		commons_licensed: count((e) => e.commons_licensed),
		plebeian_licensed: count((e) => e.plebeian_licensed),
		pedestrian_licensed: count((e) => e.pedestrian_licensed),
		copyleft: count((e) => e.copyleft),
		copyfarleft: count((e) => e.copyfarleft),
	};
}

function mark(b) {
	return b ? "yes" : "no";
}

export function toMarkdownTable(entries, { columns = FIELDS, linkBase = null } = {}) {
	const headers = {
		id: "License ID",
		name: "Name",
		commons_licensed: "Commons",
		plebeian_licensed: "Plebeian",
		pedestrian_licensed: "Pedestrian",
	};
	const head = "| " + columns.map((c) => headers[c] || c).join(" | ") + " |";
	const sep = "| " + columns.map(() => "---").join(" | ") + " |";
	const rows = entries.map((e) => {
		const vals = columns.map((c) => {
			const v = e[c];
			if (c === "id") {
				const url = linkBase ? `${linkBase.replace(/\/$/, "")}/?q=${encodeURIComponent(e.id)}` : e.url;
				return `[${e.id}](${url})`;
			}
			if (typeof v === "boolean") return mark(v);
			return String(v ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
		});
		return "| " + vals.join(" | ") + " |";
	});
	return [head, sep, ...rows].join("\n") + "\n";
}
