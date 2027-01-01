// SPDX-License-Identifier: RPL-1.5

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../worker/index.js";

const textsJson = readFileSync(new URL("../public/texts.json", import.meta.url), "utf8");

function env() {
	return {
		ASSETS: {
			async fetch(req) {
				const u = new URL(req.url || req);
				if (u.pathname === "/texts.json") {
					return new Response(textsJson, { status: 200, headers: { "Content-Type": "application/json" } });
				}
				return new Response("<html>asset</html>", { status: 200, headers: { "Content-Type": "text/html" } });
			},
		},
	};
}

test("worker serves API index and taxonomy", async () => {
	const res = await worker.fetch(new Request("https://commons.bevry.me/api"), env());
	assert.equal(res.status, 200);
	const body = await res.json();
	assert.equal(body.taxonomy.version, 1);
	assert.ok(body.summary.total > 700);
});

test("worker filters by pedestrian and minimal fields", async () => {
	const res = await worker.fetch(new Request("https://commons.bevry.me/api/v1/licenses.json?pedestrian=true&fields=minimal"), env());
	assert.equal(res.status, 200);
	const body = await res.json();
	assert.ok(body.length > 0);
	for (const row of body) {
		assert.deepEqual(Object.keys(row).sort(), ["commons_licensed", "id", "pedestrian_licensed", "plebeian_licensed"]);
		assert.equal(row.pedestrian_licensed, true);
	}
});

test("worker serves copyleft and copyfarleft endpoints", async () => {
	const r1 = await worker.fetch(new Request("https://commons.bevry.me/api/v1/copyleft.json"), env());
	const b1 = await r1.json();
	assert.ok(b1.every((e) => e.copyleft));
	const r2 = await worker.fetch(new Request("https://commons.bevry.me/api/v1/copyleft.json?copyfarleft=true"), env());
	const b2 = await r2.json();
	assert.ok(b2.length > 0 && b2.every((e) => e.copyleft && e.copyfarleft));
	const r3 = await worker.fetch(new Request("https://commons.bevry.me/api/v1/copyfarleft.json"), env());
	const b3 = await r3.json();
	assert.ok(b3.every((e) => e.copyfarleft));
});

test("worker lookup handles found, minimal, missing, and CORS on static", async () => {
	const ok = await worker.fetch(new Request("https://commons.bevry.me/api/v1/license/GPL-3.0-only?fields=minimal"), env());
	assert.equal(ok.status, 200);
	const body = await ok.json();
	assert.equal(body.id, "GPL-3.0-only");
	assert.equal(body.commons_licensed, true);

	const missing = await worker.fetch(new Request("https://commons.bevry.me/api/v1/license/ZZZ-NotReal"), env());
	assert.equal(missing.status, 404);
	const mBody = await missing.json();
	assert.ok(Array.isArray(mBody.suggestions));

	const bad = await worker.fetch(new Request("https://commons.bevry.me/api/v1/licenses.json?commons=maybe"), env());
	assert.equal(bad.status, 400);

	const asset = await worker.fetch(new Request("https://commons.bevry.me/llms.txt"), env());
	assert.equal(asset.status, 200);
	assert.equal(asset.headers.get("Access-Control-Allow-Origin"), "*");
});

test("worker redirects search and serves OpenSearch", async () => {
	const search = await worker.fetch(new Request("https://commons.bevry.me/search?q=GPL"), env());
	assert.equal(search.status, 302);
	assert.equal(search.headers.get("Location"), "https://commons.bevry.me/?q=GPL");

	const os = await worker.fetch(new Request("https://commons.bevry.me/opensearch.xml"), env());
	assert.equal(os.status, 200);
	assert.match(os.headers.get("Content-Type"), /application\/opensearchdescription\+xml/);
});

test("worker answers CORS preflight on API", async () => {
	const res = await worker.fetch(new Request("https://commons.bevry.me/api/v1/licenses.json", { method: "OPTIONS" }), env());
	assert.equal(res.status, 204);
	assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
});

test("worker verify endpoint handles SPDX offline via GET and POST text", async () => {
	const r1 = await worker.fetch(new Request("https://commons.bevry.me/api/v1/verify?input=PPL"), env());
	assert.equal(r1.status, 200);
	const b1 = await r1.json();
	assert.equal(b1.commons_licensed, true);
	assert.equal(b1.pedestrian_licensed, true);

	const r2 = await worker.fetch(new Request("https://commons.bevry.me/api/v1/verify?input=MIT&fields=minimal"), env());
	const b2 = await r2.json();
	assert.equal(b2.commons_licensed, true);
	assert.equal(b2.plebeian_licensed, true);
	assert.ok(!("commercial_use" in b2));

	const r3 = await worker.fetch(new Request("https://commons.bevry.me/api/v1/verify", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ text: "MIT License\n\nPermission is hereby granted, free of charge, to any person obtaining a copy...\n\nThe Software shall be used for Good, not Evil.", fields: "minimal" }),
	}), env());
	const b3 = await r3.json();
	assert.equal(b3.pedestrian_licensed, true);
});