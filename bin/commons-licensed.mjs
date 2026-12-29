#!/usr/bin/env node
// SPDX-License-Identifier: RPL-1.5

import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { filterLicenses, lookupOne, summarize, toMarkdownTable } from "../src/api.mjs";
import { createTextIndex } from "../src/verify.mjs";
import { verifyTarget } from "../src/resolve.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
	return `Usage: commons-licensed [command] [options]

Database query (default when no command given):
  commons-licensed [ids...] [filter flags] [--json | --minimal | --list]

Deterministic verification (no AI):
  commons-licensed verify <targets...> [flags]
  commons-licensed verify --file LICENSE.md [--file another.txt]
  commons-licensed verify --stdin
  commons-licensed verify --text "licence text ..."

Targets accepted by verify:
  - SPDX IDs and expressions: MIT, GPL-3.0-only, "MIT OR JSON", "AGPL-3.0-only WITH ...", MITNC-1.1
  - GitHub repos: owner/repo, https://github.com/owner/repo, repo tree URLs (including subdirectory URLs)
  - GitHub licence files: https://github.com/owner/repo/blob/branch/LICENSE.md
  - Raw licence URLs: https://raw.githubusercontent.com/.../LICENSE.md, ecosyste.ms URLs
  - ecosyste.ms packages: npm:react, pypi:django, cargo:serde, gem:rails, pkg:npm/react

Flags:
  --json            Output JSON array (or full JSON object)
  --minimal         Output only minimal compliance fields (id/input + three booleans)
  --fields <name>   Set fields mode ("minimal" or full)
  --plebeian        Filter database results to plebeian_licensed=true (also filters verify results)
  --pedestrian      Filter to pedestrian_licensed=true
  --commons         Filter to commons_licensed=true
  --no-commons      Filter to commons_licensed=false
  --copyleft        Filter to copyleft licences
  --copyfarleft     Filter to copyfarleft licences
  --commercial      Filter to commercial_use=allowed
  --non-commercial  Filter to commercial_use=prohibited
  --osi             Filter to OSI-approved licences
  --search <text>   Search database
  --list            Print Markdown table
  --summary         Print dataset summary
  --remote          Use https://commons.bevry.me API instead of local data/logic

Examples:
  commons-licensed verify MIT PPL MITNC-1.1 --minimal
  commons-licensed verify bevry/base bevry-vibes/impact npm:react pypi:django
  commons-licensed verify "MIT OR JSON" --json
  cat LICENSE.md | commons-licensed verify --stdin --minimal
`;
}

async function readStdin() {
	const chunks = [];
	for await (const chunk of process.stdin) chunks.push(chunk);
	return Buffer.concat(chunks).toString("utf8");
}

function minimalProject(res) {
	return {
		input: res.input,
		kind: res.kind,
		commons_licensed: res.commons_licensed,
		plebeian_licensed: res.plebeian_licensed,
		pedestrian_licensed: res.pedestrian_licensed,
		method: res.method,
		...(res.licences && res.licences.length ? { licence_ids: res.licences.map((l) => l.id) } : {}),
		...(res.conflicts && res.conflicts.length ? { conflicts: res.conflicts } : {}),
		...(res.error ? { error: res.error } : {}),
	};
}

function formatVerifyText(res) {
	const lines = [];
	const flags = `commons=${res.commons_licensed} plebeian=${res.plebeian_licensed} pedestrian=${res.pedestrian_licensed}`;
	lines.push(`${res.input}  [${res.kind}]  ${flags}`);
	lines.push(`  method: ${res.method || "unknown"}`);
	if (res.licences && res.licences.length) {
		lines.push(`  licences: ${res.licences.map((l) => l.id + (l.match_score !== undefined ? ` (${l.match_score})` : "")).join(", ")}`);
	}
	if (res.conflicts && res.conflicts.length) {
		for (const c of res.conflicts) lines.push(`  CONFLICT: ${c}`);
	}
	if (res.notes && res.notes.length) {
		for (const n of res.notes.slice(0, 3)) lines.push(`  note: ${n}`);
	}
	if (res.error) lines.push(`  error: ${res.error}`);
	return lines.join("\n");
}

async function runVerify(args) {
	const opts = { files: [], filters: {}, filterFields: {} };
	const targets = [];
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		switch (a) {
			case "--json": opts.json = true; break;
			case "--minimal": opts.minimal = true; break;
			case "--fields": opts.fields = args[++i]; break;
			case "--file": opts.files.push(args[++i]); break;
			case "--stdin": opts.stdin = true; break;
			case "--text": opts.files.push({ inline: args[++i] }); break;
			case "--remote": opts.remote = true; break;
			case "--branch": opts.branch = args[++i]; break;
			case "--plebeian": opts.filters.plebeian = true; break;
			case "--pedestrian": opts.filters.pedestrian = true; break;
			case "--commons": opts.filters.commons = true; break;
			case "--no-commons": opts.filters.commons = false; break;
			default:
				if (a.startsWith("--")) { console.error("Unknown verify flag: " + a); process.exit(2); }
				targets.push(a);
		}
	}

	const items = targets.map((t) => ({ kind: "target", value: t }));
	for (const f of opts.files) items.push({ kind: "text", value: typeof f === "string" ? readFileSync(f, "utf8") : f.inline, label: typeof f === "string" ? path.resolve(f) : "inline-text" });
	if (opts.stdin) items.push({ kind: "text", value: await readStdin(), label: "stdin" });

	if (!items.length) { console.error("verify requires at least one target, --file, --stdin, or --text.\n\n" + usage()); process.exit(2); }

	const remotePost = async (payload) => {
		const res = await fetch("https://commons.bevry.me/api/v1/verify", {
			method: "POST",
			headers: { "Content-Type": "application/json", "User-Agent": "commons-licensed-cli" },
			body: JSON.stringify(payload),
		});
		return res.json();
	};

	let results = [];
	if (opts.remote) {
		const textItems = items.filter((x) => x.kind === "text");
		const targetItems = items.filter((x) => x.kind === "target").map((x) => x.value);
		if (targetItems.length) {
			const r = await remotePost({ inputs: targetItems, fields: opts.minimal || opts.fields === "minimal" ? "minimal" : "full" });
			if (Array.isArray(r)) results.push(...r);
			else if (r.results) results.push(...r.results);
			else results.push(r);
		}
		for (const t of textItems) {
			const r = await remotePost({ text: t.value, origin: t.label, fields: opts.minimal || opts.fields === "minimal" ? "minimal" : "full" });
			results.push(r);
		}
	} else {
		let textIndex = null;
		const getIndex = () => {
			if (!textIndex) {
				const texts = JSON.parse(readFileSync(path.join(root, "data", "texts.json"), "utf8"));
				const entries = JSON.parse(readFileSync(path.join(root, "data", "licenses.json"), "utf8"));
				textIndex = createTextIndex(texts, entries);
			}
			return textIndex;
		};
		const entries = JSON.parse(readFileSync(path.join(root, "data", "licenses.json"), "utf8"));
		for (const item of items) {
			if (item.kind === "text") {
				results.push(await verifyTarget({ text: item.value, origin: item.label }, { entries, textIndex: getIndex() }));
			} else {
				const res = await verifyTarget(item.value, { entries, textIndex: getIndex(), fetchImpl: globalThis.fetch, githubToken: process.env.GITHUB_TOKEN }, { branch: opts.branch });
				results.push(res);
			}
		}
		if (opts.minimal || opts.fields === "minimal") results = results.map(minimalProject);
	}

	if (Object.keys(opts.filters).length) {
		results = results.filter((r) => {
			if (opts.filters.plebeian && !r.plebeian_licensed) return false;
			if (opts.filters.pedestrian && !r.pedestrian_licensed) return false;
			if (opts.filters.commons && !r.commons_licensed) return false;
			if (opts.filters.commons === false && r.commons_licensed !== false) return false;
			return true;
		});
	}

	if (opts.json || opts.minimal || opts.fields === "minimal") {
		if (opts.minimal || opts.fields === "minimal") results = results.map(minimalProject);
		console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
	} else {
		console.log(results.map(formatVerifyText).join("\n\n"));
	}
}

async function main() {
	const args = process.argv.slice(2);
	if (args[0] === "verify") {
		await runVerify(args.slice(1));
		return;
	}

	const opts = { filter: {} };
	const ids = [];
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		switch (a) {
			case "--json": opts.json = true; break;
			case "--minimal": opts.minimal = true; break;
			case "--commons": opts.filter.commons = true; break;
			case "--no-commons": opts.filter.commons = false; break;
			case "--plebeian": opts.filter.plebeian = true; break;
			case "--pedestrian": opts.filter.pedestrian = true; break;
			case "--copyleft": opts.filter.copyleft = true; break;
			case "--copyfarleft": opts.filter.copyfarleft = true; break;
			case "--commercial": opts.filter.commercial_use = "allowed"; break;
			case "--non-commercial": opts.filter.commercial_use = "prohibited"; break;
			case "--osi": opts.filter.osi = true; break;
			case "--search": opts.filter.q = args[++i] || ""; break;
			case "--list": opts.list = true; break;
			case "--summary": opts.summary = true; break;
			case "--remote": opts.remote = true; break;
			case "--help": case "-h": console.log(usage()); return;
			default:
				if (a.startsWith("--")) { console.error("Unknown option: " + a); process.exit(2); }
				ids.push(a);
		}
	}

	let entries;
	if (opts.remote) {
		const qs = new URLSearchParams(opts.filter);
		const res = await fetch("https://commons.bevry.me/api/v1/licenses.json" + (qs.toString() ? "?" + qs : ""));
		if (!res.ok) { console.error("Remote fetch failed: HTTP " + res.status); process.exit(1); }
		entries = await res.json();
	} else {
		entries = JSON.parse(readFileSync(path.join(root, "data", "licenses.json"), "utf8"));
	}

	if (opts.summary) { console.log(JSON.stringify(summarize(entries), null, 2)); return; }

	let out;
	if (ids.length) {
		out = [];
		const missing = [];
		for (const id of ids) {
			const { entry, suggestions } = lookupOne(entries, id);
			if (entry) out.push(entry);
			else missing.push({ id, suggestions });
		}
		if (Object.keys(opts.filter).length) out = filterLicenses(out, opts.filter);
		if (missing.length) {
			console.error("Not found: " + missing.map((m) => m.id + (m.suggestions.length ? " (did you mean: " + m.suggestions.join(", ") + ")" : "")).join("; "));
			if (!out.length) process.exit(1);
		}
	} else {
		out = filterLicenses(entries, opts.filter);
	}

	if (opts.minimal) out = out.map(({ id, commons_licensed, plebeian_licensed, pedestrian_licensed }) => ({ id, commons_licensed, plebeian_licensed, pedestrian_licensed }));
	if (opts.json || opts.minimal) {
		console.log(JSON.stringify(out.length === 1 ? out[0] : out, null, 2));
	} else {
		console.log(toMarkdownTable(out, { columns: ["id", "name", "commons_licensed", "plebeian_licensed", "pedestrian_licensed"] }).trimEnd());
	}
}

main().catch((err) => { console.error(err.message || err); process.exit(1); });