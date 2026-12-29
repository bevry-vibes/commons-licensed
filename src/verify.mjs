// SPDX-License-Identifier: RPL-1.5

export function normalizeLicenceText(raw) {
	let s = String(raw || "");
	s = s.replace(/<!--[\s\S]*?-->/g, " ");
	s = s.replace(/<br\s*\/?>/gi, " ");
	s = s.replace(/<[^>]+>/g, " ");
	s = s.replace(/&nbsp;/gi, " ")
		.replace(/&amp;/gi, "&")
		.replace(/&quot;/gi, '"')
		.replace(/&#0*39;|&apos;/gi, "'")
		.replace(/&lt;/gi, " ")
		.replace(/&gt;/gi, " ")
		.replace(/&copy;/gi, " ");
	s = s.replace(/SPDX-License-Identifier:[^\r\n]+/gi, " ");
	s = s.replace(/SPDX-FileCopyrightText:[^\r\n]+/gi, " ");
	s = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
	return s;
}

function tokenize(norm) {
	return norm ? norm.split(" ") : [];
}

function hashStr(s) {
	let h = 0x811c9dc5;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	return h >>> 0;
}

function shingles(tokens, n = 5) {
	const out = new Set();
	if (tokens.length < n) {
		if (tokens.length) out.add(hashStr(tokens.join(" ")));
		return out;
	}
	for (let i = 0; i <= tokens.length - n; i++) {
		out.add(hashStr(tokens.slice(i, i + n).join(" ")));
	}
	return out;
}

export function normalizeSpdxToken(tok) {
	return String(tok || "").trim().replace(/^['"]|['"]$/g, "");
}

// Parses a small SPDX expression grammar: IDs, AND, OR, WITH, parentheses.
export function parseSpdxExpression(input) {
	const tokens = String(input || "").match(/\(|\)|[^\s()]+/g) || [];
	let pos = 0;

	function peek() { return tokens[pos]; }
	function next() { return tokens[pos++]; }

	function parseExpr() {
		let left = parseAnd();
		while (peek() && peek().toUpperCase() === "OR") {
			next();
			left = { op: "OR", left, right: parseAnd() };
		}
		return left;
	}

	function parseAnd() {
		let left = parseUnary();
		while (peek() && peek().toUpperCase() === "AND") {
			next();
			left = { op: "AND", left, right: parseUnary() };
		}
		return left;
	}

	function parseUnary() {
		const t = peek();
		if (t === "(") {
			next();
			const inner = parseExpr();
			if (peek() !== ")") throw new Error("Unbalanced parentheses in SPDX expression");
			next();
			return inner;
		}
		if (!t || t === ")" || t.toUpperCase() === "AND" || t.toUpperCase() === "OR") {
			throw new Error("Unexpected token in SPDX expression: " + (t ?? "end"));
		}
		next();
		if (peek() && peek().toUpperCase() === "WITH") {
			next();
			const exc = next();
			if (!exc) throw new Error("Missing exception after WITH");
			return { op: "WITH", id: t, exception: exc };
		}
		return { op: "ID", id: t };
	}

	if (!tokens.length) throw new Error("Empty SPDX expression");
	const ast = parseExpr();
	if (pos !== tokens.length) throw new Error("Unexpected trailing token in SPDX expression: " + tokens[pos]);
	return ast;
}

export function isValidSpdxShape(input, isKnownId) {
	try {
		const ast = parseSpdxExpression(input);
		let ok = true;
		const walk = (n) => {
			if (!ok) return;
			if (n.op === "ID") { if (!isKnownId(n.id)) ok = false; return; }
			if (n.op === "WITH") { if (!isKnownId(n.id)) ok = false; return; }
			walk(n.left); walk(n.right);
		};
		walk(ast);
		return ok;
	} catch {
		return false;
	}
}

export function combineFlags(branches, operator) {
	if (!branches.length) return { commons_licensed: false, plebeian_licensed: false, pedestrian_licensed: false };
	if (operator === "OR") {
		// Licensee election: prefer plebeian branch, then pedestrian branch, then non-commons branch.
		const rank = (b) => (b.plebeian_licensed ? 0 : b.pedestrian_licensed ? 1 : 2);
		const best = [...branches].sort((a, b) => rank(a) - rank(b))[0];
		return {
			commons_licensed: Boolean(best.commons_licensed),
			plebeian_licensed: Boolean(best.plebeian_licensed),
			pedestrian_licensed: Boolean(best.pedestrian_licensed),
		};
	}
	// AND / simultaneous terms: consumer must satisfy every branch.
	const commons = branches.every((b) => Boolean(b.commons_licensed));
	const pedestrian = commons && branches.some((b) => Boolean(b.pedestrian_licensed));
	return {
		commons_licensed: commons,
		plebeian_licensed: commons && !pedestrian,
		pedestrian_licensed: pedestrian,
	};
}

// Deterministic clause rules. Pure function of text, zero AI calls.
export function analyzeClauses(rawText) {
	const t = String(rawText || "");
	// Collapse whitespace for easier matching across line breaks
	const flat = t.replace(/\s+/g, " ");
	const pedestrianRules = [
		{ cat: "conduct_ethical", re: /shall be used for good, not evil|used for good,? not evil|good,? not evil/i, label: 'Good, not Evil moral clause' },
		{ cat: "conduct_ethical", re: /human rights (?:principles|laws|standards)|universal declaration of human rights/i, cond: (s) => /shall|must|agree|licen[cs]e|prohibit|consistent with|in a manner|comply/i.test(s), label: "Human-rights licence condition" },
		{ cat: "conduct_ethical", re: /illegal, immoral or improper|immoral or (?:un)?lawful purposes|unethical (?:use|purpose|application)/i, label: "Moral conduct purpose clause" },
		{ cat: "political_purpose", re: /NOT DESIGNED, LICENSED OR INTENDED FOR USE[^.]{0,120}(?:MILITARY|NUCLEAR)|not licensed for use[^.]{0,80}(?:military|nuclear)|may not be used for (?:any )?(?:military|warfare)|shall not be used for military|no military use/i, label: "Military or nuclear use prohibition in licence text" },
		{ cat: "character_class", re: /worker-owned (?:business|collective)|operate by capitalist principles|capitalist (?:organisations|organizations)|social and solidarity economy|shared profit for all of its members/i, label: "Organisational class membership condition" },
		{ cat: "political_actor", re: /EXCEPT\s+(?:any\s+)?Excluded Party|EXCLUDING[^.]{0,60}(?:Anthropic|OpenAI)|excluded party.{0,200}Anthropic|not licensed to[^.]{0,60}(?:Anthropic|OpenAI)/i, label: "Named or defined excluded entity" },
	];

	const pedestrian = [];
	for (const r of pedestrianRules) {
		const m = r.re.exec(flat);
		if (m && (!r.cond || r.cond(m[0].length > 40 ? m[0] : flat))) {
			if (!pedestrian.some((p) => p.cat === r.cat)) pedestrian.push({ cat: r.cat, rule: r.label });
		}
	}

	const nonCommonsSignals = [];
	const ncRules = [
		{ code: "no-grant-all-rights-reserved", re: /All rights (?:are|reserved)\.?[\s\S]{0,80}without (?:any )?warranty[\s\S]{0,160}Don't come complaining/i },
		{ code: "explicitly-no-license", re: /There is no license associated with the code/i },
		{ code: "unilateral-amendment-at-any-time", re: /shall have the right to modify this (?:Agreement|Licence|License) at any time/i },
		{ code: "revocable-at-will", re: /may revoke this (?:license|licence) (?:at any time|in its sole discretion)|terminable at will/i },
		{ code: "royalty-payable-to-licensor", re: /(?:Licensee|You) shall pay (?:to Licensor|Licensor|a royalty of)|Licensor shall receive a royalty of/i },
	];
	for (const r of ncRules) {
		if (r.re.test(flat)) nonCommonsSignals.push(r.code);
	}

	// Non-commercial economic signal (NOT pedestrian)
	let commercialUse = "allowed";
	if (/non-commercial purposes only|Noncommercial Purposes|commercial advantage or monetary compensation|NonCommercial means not primarily/i.test(flat)) {
		commercialUse = "prohibited";
	} else if (/competing use|Competing Use|commercial license from the Licensor|production use of the Licensed Work/i.test(flat)) {
		commercialUse = "conditional";
	}

	return { pedestrianRules: pedestrian, nonCommonsSignals, commercialUse };
}

export function applyClauseRules(base, clauses, options = {}) {
	const gates = new Set((base.pedestrian_gates || []).map((g) => (typeof g === "string" ? g : g.cat)));
	for (const p of clauses.pedestrianRules) gates.add(p.cat);
	const finalCommons = base.commons_licensed !== false && clauses.nonCommonsSignals.length === 0;
	const pedestrian = finalCommons && gates.size > 0;
	const notes = [];
	if (clauses.pedestrianRules.length) notes.push("Deterministic clause rules found: " + clauses.pedestrianRules.map((p) => p.rule).join("; "));
	if (clauses.nonCommonsSignals.length) notes.push("Non-commons signals: " + clauses.nonCommonsSignals.join(", "));
	if (clauses.commercialUse !== "allowed") notes.push("Commercial-use clause signal: " + clauses.commercialUse);
	return {
		commons_licensed: finalCommons,
		plebeian_licensed: finalCommons && !pedestrian,
		pedestrian_licensed: pedestrian,
		extra_gates: Array.from(gates).filter((g) => !(base.pedestrian_gates || []).includes(g)),
		notes,
	};
}

function round3(n) { return Math.round(n * 1000) / 1000; }

export function createTextIndex(textsMap, entries) {
	const byId = new Map(entries.map((e) => [e.id, e]));
	const exactMap = new Map();
	const candSets = new Map();
	const shingleIndex = new Map();
	const idShingles = new Map();

	for (const [id, normText] of Object.entries(textsMap)) {
		if (!byId.has(id) || !normText) continue;
		const tokens = tokenize(normText);
		const set = new Set(tokens);
		candSets.set(id, set);
		if (!exactMap.has(normText)) exactMap.set(normText, []);
		exactMap.get(normText).push(id);
		const sh = shingles(tokens, 5);
		idShingles.set(id, sh);
		for (const h of sh) {
			if (!shingleIndex.has(h)) shingleIndex.set(h, []);
			shingleIndex.get(h).push(id);
		}
	}

	function flagsOf(entry) {
		return {
			commons_licensed: entry.commons_licensed,
			plebeian_licensed: entry.plebeian_licensed,
			pedestrian_licensed: entry.pedestrian_licensed,
		};
	}

	function identify(rawText) {
		const norm = normalizeLicenceText(rawText);
		if (!norm || norm.length < 20) {
			return {
				method: "too-short",
				confidence: "low",
				matched_id: null,
				score: 0,
				flags: { commons_licensed: false, plebeian_licensed: false, pedestrian_licensed: false },
				reasons: ["Text too short to contain a licence grant."],
			};
		}

		const headerMatch = /SPDX-License-Identifier:\s*([^\r\n*]+)/i.exec(String(rawText || ""));
		const headerExpr = headerMatch ? headerMatch[1].trim().replace(/<!--.*$/, "").trim() : null;

		const exactIds = exactMap.get(norm);
		if (exactIds && exactIds.length) {
			const sortedExact = [...exactIds].sort((a, b) => (byId.get(a).deprecated ? 1 : 0) - (byId.get(b).deprecated ? 1 : 0));
			const id = sortedExact.find((x) => byId.get(x).spdx) || sortedExact[0];
			const e = byId.get(id);
			return {
				method: headerExpr ? "exact-text+spdx-header" : "exact-text",
				confidence: "high",
				matched_id: id,
				score: 1,
				modified: false,
				header_expression: headerExpr,
				header_match: headerExpr ? isValidSpdxShape(headerExpr, (x) => byId.has(x) || [...byId.values()].some((r) => r.spdx_id === x)) : null,
				flags: flagsOf(e),
				gates: e.pedestrian_gates || [],
				reasons: ["Normalized licence text matches canonical text exactly."],
			};
		}

		const qTokens = tokenize(norm);
		const qSet = new Set(qTokens);
		const qShingles = shingles(qTokens, 5);
		const hitCounts = new Map();
		for (const h of qShingles) {
			const ids = shingleIndex.get(h);
			if (!ids) continue;
			for (const id of ids) hitCounts.set(id, (hitCounts.get(id) || 0) + 1);
		}

		const top = Array.from(hitCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id);
		const scored = top.map((id) => {
			const cSet = candSets.get(id);
			let inter = 0;
			for (const t of qSet) if (cSet.has(t)) inter++;
			const queryRecall = inter / Math.max(1, qSet.size);
			const candRecall = inter / Math.max(1, cSet.size);
			const dice = (2 * inter) / (qSet.size + cSet.size);
			return { id, inter, queryRecall, candRecall, dice };
		}).sort((a, b) => {
			const diff = (b.queryRecall + b.candRecall) - (a.queryRecall + a.candRecall);
			if (Math.abs(diff) > 1e-9) return diff;
			const da = byId.get(a.id)?.deprecated ? 1 : 0;
			const db = byId.get(b.id)?.deprecated ? 1 : 0;
			return da - db;
		});

		const best = scored[0];
		const clauses = analyzeClauses(rawText);

		if (best && best.queryRecall >= 0.86 && best.candRecall >= 0.86) {
			const e = byId.get(best.id);
			const adj = applyClauseRules({ ...flagsOf(e), pedestrian_gates: e.pedestrian_gates }, clauses);
			const mergedGates = Array.from(new Set([...(e.pedestrian_gates || []), ...(adj.extra_gates || [])]));
			const flags = {
				commons_licensed: adj.commons_licensed,
				plebeian_licensed: adj.plebeian_licensed,
				pedestrian_licensed: adj.pedestrian_licensed,
			};
			const modified = mergedGates.length > (e.pedestrian_gates || []).length || best.dice < 0.94;
			let hdrConflict = false;
			if (headerExpr && best.id && !headerExpr.includes(best.id)) {
				if (!/\s+(AND|OR|WITH)\s+|[()]/.test(headerExpr)) hdrConflict = headerExpr !== best.id;
			}
			return {
				method: modified ? "fuzzy-text-match-with-clause-check" : (headerExpr ? "text-match+spdx-header" : "fuzzy-text-match"),
				confidence: best.dice >= 0.9 ? "high" : "medium",
				matched_id: best.id,
				score: round3(best.dice),
				query_recall: round3(best.queryRecall),
				cand_recall: round3(best.candRecall),
				modified,
				header_expression: headerExpr,
				header_conflict: hdrConflict,
				flags,
				gates: mergedGates,
				reasons: [
					"Token match to " + best.id + " (Dice " + round3(best.dice) + ").",
					hdrConflict ? "SPDX header (" + headerExpr + ") differs from licence body match (" + best.id + ")." : null,
					...adj.notes,
				].filter(Boolean),
			};
		}

		if (best && (best.candRecall >= 0.55 || best.queryRecall >= 0.45) && clauses.pedestrianRules.length) {
			const e = byId.get(best.id);
			const adj = applyClauseRules({ ...flagsOf(e), pedestrian_gates: e.pedestrian_gates }, clauses);
			return {
				method: "modified-base-plus-clauses",
				confidence: "medium",
				matched_id: best.id,
				score: round3(best.dice),
				query_recall: round3(best.queryRecall),
				cand_recall: round3(best.candRecall),
				modified: true,
				header_expression: headerExpr,
				flags: { commons_licensed: adj.commons_licensed, plebeian_licensed: adj.plebeian_licensed, pedestrian_licensed: adj.pedestrian_licensed },
				gates: Array.from(new Set([...(e.pedestrian_gates || []), ...adj.extra_gates])),
				reasons: [
					"Closest canonical licence is " + best.id + " with modifications (cand recall " + round3(best.candRecall) + ").",
					...adj.notes,
				],
			};
		}

		// Pure clause-heuristic classification for custom or unrecognised text (still 100% deterministic)
		const hasPermissiveGrant = /permission is hereby granted|hereby grants? (?:you|to you)|hereby grant you/i.test(String(rawText));
		const commons = clauses.nonCommonsSignals.length === 0 && hasPermissiveGrant;
		const gates = Array.from(new Set(clauses.pedestrianRules.map((p) => p.cat)));
		const pedestrian = commons && gates.length > 0;
		return {
			method: "clause-heuristic",
			confidence: best ? "low" : "low",
			matched_id: null,
			closest_candidate: best ? best.id : null,
			score: best ? round3(best.dice) : 0,
			modified: null,
			header_expression: headerExpr,
			flags: {
				commons_licensed: commons,
				plebeian_licensed: commons && !pedestrian,
				pedestrian_licensed: pedestrian,
			},
			gates,
			commercial_use: clauses.commercialUse,
			reasons: [
				"Matched no canonical licence text above threshold. Used deterministic clause rules (no AI).",
				hasPermissiveGrant ? "Found a general permission grant phrase." : "Found no general permission grant phrase (conservative commons_licensed=false).",
				...(commons && clauses.nonCommonsSignals.length ? ["Non-commons signals: " + clauses.nonCommonsSignals.join(", ")] : []),
				...(clauses.pedestrianRules.length ? ["Pedestrian rules: " + clauses.pedestrianRules.map((p) => p.rule).join("; ")] : []),
			],
		};
	}

	return { identify, count: candSets.size };
}

export function evaluateSpdxAst(ast, resolveId) {
	switch (ast.op) {
		case "ID": {
			const r = resolveId(ast.id);
			if (!r) return { error: "Unknown licence identifier: " + ast.id, id: ast.id };
			return { ...r, branch_kind: "id" };
		}
		case "WITH": {
			const r = resolveId(ast.id);
			if (!r) return { error: "Unknown licence identifier: " + ast.id, id: ast.id };
			return { ...r, branch_kind: "with", exception: ast.exception };
		}
		case "AND": case "OR": {
			const l = evaluateSpdxAst(ast.left, resolveId);
			const r = evaluateSpdxAst(ast.right, resolveId);
			if (l.error || r.error) return { error: l.error || r.error, branches: [l, r] };
			const flags = combineFlags([l, r], ast.op);
			return { ...flags, branch_kind: ast.op, branches: [l, r] };
		}
		default:
			return { error: "Invalid expression node" };
	}
}
