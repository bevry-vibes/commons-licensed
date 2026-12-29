// SPDX-License-Identifier: RPL-1.5

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createTextIndex, analyzeClauses, normalizeLicenceText } from "../src/verify.mjs";
import { classifySpdxExpr, verifyTarget } from "../src/resolve.mjs";

const entries = JSON.parse(readFileSync(new URL("../data/licenses.json", import.meta.url), "utf8"));
const texts = JSON.parse(readFileSync(new URL("../data/texts.json", import.meta.url), "utf8"));
const index = createTextIndex(texts, entries);
const ctx = { entries, textIndex: index, fetchImpl: async () => { throw new Error("Network disabled in offline test"); } };

test("clause rules have zero false positives on OSI-approved licences", () => {
	const byId = new Map(entries.map((e) => [e.id, e]));
	for (const [id, normText] of Object.entries(texts)) {
		const e = byId.get(id);
		if (!e || !e.osi_approved || e.spdx === false) continue;
		const res = analyzeClauses(normText);
		assert.equal(res.pedestrianRules.length, 0, "false pedestrian on OSI licence " + id + ": " + JSON.stringify(res.pedestrianRules));
		assert.equal(res.nonCommonsSignals.length, 0, "false non-commons on OSI licence " + id);
	}
});

test("SPDX identifiers and expressions resolve deterministically", async () => {
	const mit = await verifyTarget("MIT", ctx);
	assert.deepEqual([mit.commons_licensed, mit.plebeian_licensed, mit.pedestrian_licensed], [true, true, false]);

	const ppl = await verifyTarget("PPL", ctx);
	assert.deepEqual([ppl.commons_licensed, ppl.plebeian_licensed, ppl.pedestrian_licensed], [true, false, true]);

	const orExpr = await verifyTarget("MIT OR JSON", ctx);
	assert.deepEqual([orExpr.commons_licensed, orExpr.plebeian_licensed, orExpr.pedestrian_licensed], [true, true, false], "OR elects plebeian branch");

	const andExpr = await verifyTarget("MIT AND JSON", ctx);
	assert.deepEqual([andExpr.commons_licensed, andExpr.plebeian_licensed, andExpr.pedestrian_licensed], [true, false, true], "AND applies all mandatory terms");

	const custom = await verifyTarget("MITNC-1.1", ctx);
	assert.equal(custom.commons_licensed, true);
	assert.equal(custom.pedestrian_licensed, true);
});

test("text fingerprinting matches canonical texts including deprecated-style variants", () => {
	for (const id of ["MIT", "GPL-3.0-only", "RPL-1.5", "PPL", "ACSL-1.4", "MITNC-1.1"]) {
		const res = index.identify(texts[id]);
		assert.equal(res.matched_id, id, "expected match " + id + " got " + res.matched_id);
		assert.ok(res.score >= 0.99, "high score for " + id);
	}
});

test("modified permissive licence with appended moral clause is flagged pedestrian", () => {
	const tampered = texts["MIT"] + " the software shall be used for good not evil.";
	const res = index.identify(tampered);
	assert.equal(res.matched_id, "MIT");
	assert.equal(res.flags.commons_licensed, true);
	assert.equal(res.flags.pedestrian_licensed, true);
	assert.equal(res.flags.plebeian_licensed, false);
});

test("all-rights-reserved text is non-commons", () => {
	const res = index.identify("Copyright 2024 Someone. All rights are reserved. Permission is not granted to copy or distribute this work.");
	assert.equal(res.flags.commons_licensed, false);
	assert.equal(res.flags.plebeian_licensed, false);
	assert.equal(res.flags.pedestrian_licensed, false);
});

test("GitHub repo resolution uses licence text over Licensee NOASSERTION (mock fetch)", async () => {
	const rplText = texts["RPL-1.5"];
	const fetchMock = async (url) => {
		const u = String(url);
		const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
		if (u.includes("repos.ecosyste.ms/api/v1/hosts/GitHub/repositories/")) {
			return json({ full_name: "test/repo", default_branch: "main", license: "other", metadata: { files: { license: "LICENSE.md" } } });
		}
		if (u === "https://api.github.com/repos/test/repo") {
			return json({ full_name: "test/repo", default_branch: "main", license: { key: "other", spdx_id: "NOASSERTION" } });
		}
		if (u.startsWith("https://api.github.com/repos/test/repo/contents")) {
			return json([{ type: "file", name: "LICENSE.md" }, { type: "file", name: "package.json" }]);
		}
		if (u.endsWith("/LICENSE.md")) return new Response(rplText, { status: 200 });
		if (u.endsWith("/package.json")) return json({ name: "repo", license: "RPL-1.5" });
		return new Response("not found", { status: 404 });
	};

	const res = await verifyTarget("test/repo", { ...ctx, fetchImpl: fetchMock });
	assert.equal(res.kind, "github-repo");
	assert.equal(res.commons_licensed, true);
	assert.equal(res.plebeian_licensed, true);
	assert.equal(res.pedestrian_licensed, false);
	assert.equal(res.licences[0].id, "RPL-1.5");
});

test("GitHub repo with root MIT and package.json PPL reports conflict via metadata or text", async () => {
	const fetchMock = async (url) => {
		const u = String(url);
		const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });
		if (u.includes("repos.ecosyste.ms")) return json({ default_branch: "main", license: "mit", metadata: { files: { license: "LICENSE" } } });
		if (u === "https://api.github.com/repos/test/conflict") return json({ default_branch: "main", license: { spdx_id: "MIT" } });
		if (u.startsWith("https://api.github.com/repos/test/conflict/contents")) return json([{ type: "file", name: "LICENSE" }]);
		if (u.endsWith("/LICENSE")) return new Response(texts["MIT"], { status: 200 });
		if (u.endsWith("/package.json")) return json({ name: "conflict", license: "JSON" });
		return new Response("not found", { status: 404 });
	};
	const res = await verifyTarget("https://github.com/test/conflict", { ...ctx, fetchImpl: fetchMock });
	assert.equal(res.plebeian_licensed, true);
	assert.ok(res.conflicts.some((c) => c.includes("package.json")));
});

test("ecosystem package resolution handles license_expression and UNLICENSED (mock fetch)", async () => {
	const makePkgFetch = (payload) => async (url) => {
		if (String(url).includes("packages.ecosyste.ms")) return new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } });
		return new Response("nope", { status: 404 });
	};

	const react = await verifyTarget("npm:react", { ...ctx, fetchImpl: makePkgFetch({ name: "react", licenses: "MIT", normalized_licenses: ["MIT"], license_expression: "MIT" }) });
	assert.deepEqual([react.commons_licensed, react.plebeian_licensed, react.pedestrian_licensed], [true, true, false]);

	const rail = await verifyTarget("npm:example-rail", { ...ctx, fetchImpl: makePkgFetch({ name: "example-rail", licenses: "other", normalized_licenses: ["NOASSERTION"], license_expression: "NOASSERTION" }) });
	assert.equal(rail.commons_licensed, false);

	const expr = await verifyTarget("npm:dual", { ...ctx, fetchImpl: makePkgFetch({ name: "dual", license_expression: "MIT OR GPL-3.0-only" }) });
	assert.equal(expr.commons_licensed, true);

	const purl = await verifyTarget("pkg:pypi/django", { ...ctx, fetchImpl: makePkgFetch({ name: "django", license_expression: "BSD-3-Clause" }) });
	assert.equal(purl.licences[0].id, "BSD-3-Clause");
});