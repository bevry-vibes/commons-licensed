// SPDX-License-Identifier: RPL-1.5

import entries from "../data/licenses.json" with { type: "json" };
import { TAXONOMY, filterLicenses, lookupOne, summarize } from "../src/api.mjs";
import { createTextIndex } from "../src/verify.mjs";
import { verifyTarget } from "../src/resolve.mjs";

const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Cross-Origin-Resource-Policy": "cross-origin",
	"X-Content-Type-Options": "nosniff",
};

const CACHE = "public, max-age=300, s-maxage=3600";

let cachedIndex = null;
let cachedTextsPromise = null;

function json(data, status = 200) {
	return new Response(JSON.stringify(data, null, 2) + "\n", {
		status,
		headers: {
			"Content-Type": "application/json; charset=utf-8",
			"Cache-Control": status === 200 ? CACHE : "no-store",
			...CORS_HEADERS,
		},
	});
}

function projectMinimal(res) {
	const out = {
		input: res.input,
		kind: res.kind,
		commons_licensed: res.commons_licensed,
		plebeian_licensed: res.plebeian_licensed,
		pedestrian_licensed: res.pedestrian_licensed,
		method: res.method,
	};
	if (res.error) out.error = res.error;
	if (res.licences && res.licences.length) out.licence_ids = res.licences.map((l) => l.id);
	if (res.conflicts && res.conflicts.length) out.conflicts = res.conflicts;
	return out;
}

async function getTextIndex(request, env) {
	if (cachedIndex) return cachedIndex;
	if (!cachedTextsPromise) {
		const origin = new URL(request.url).origin;
		cachedTextsPromise = env.ASSETS.fetch(new Request(origin + "/texts.json", { headers: { Accept: "application/json" } }))
			.then((r) => {
				if (!r.ok) throw new Error("Failed to load /texts.json from assets: HTTP " + r.status);
				return r.json();
			})
			.then((map) => {
				const idx = createTextIndex(map, entries);
				cachedIndex = idx;
				return idx;
			})
			.catch((err) => {
				cachedTextsPromise = null;
				throw err;
			});
	}
	return cachedTextsPromise;
}

async function handleVerify(request, searchParams, env) {
	const wantsMinimal = searchParams.get("fields") === "minimal";
	const body = request.method === "POST" ? await request.json().catch(() => null) : null;
	const fetchCtx = { entries, fetchImpl: globalThis.fetch, githubToken: env.GITHUB_TOKEN || undefined };

	// Direct licence text in body
	if (body && typeof body.text === "string") {
		const textIndex = await getTextIndex(request, env);
		const res = await verifyTarget({ text: body.text, origin: body.origin || "posted-text" }, { ...fetchCtx, textIndex });
		return json(wantsMinimal || body.fields === "minimal" ? projectMinimal(res) : res);
	}

	let targets = [];
	if (body && Array.isArray(body.inputs)) targets = body.inputs.map(String);
	else if (body && typeof body.input === "string") targets = [body.input];
	else {
		const multi = searchParams.get("inputs");
		if (multi) targets = multi.split(",").map((s) => s.trim()).filter(Boolean);
		else targets = searchParams.getAll("input").map((s) => s.trim()).filter(Boolean);
	}
	if (!targets.length) {
		return json({
			error: "Provide input=<target> (or repeated input params, or inputs=a,b, or POST {input} / {inputs} / {text}).",
			examples: [
				"/api/v1/verify?input=bevry/base",
				"/api/v1/verify?input=npm:react",
				"/api/v1/verify?input=pypi:django",
				"/api/v1/verify?input=PPL",
				"/api/v1/verify?input=MIT%20OR%20MITNC-1.1",
				"/api/v1/verify?input=https://github.com/bevry/ansi",
				"POST /api/v1/verify with JSON {\"text\": \"<licence text>\", \"fields\": \"minimal\"}",
			],
		}, 400);
	}
	if (targets.length > 25) return json({ error: "Maximum 25 targets per verify request" }, 400);

	const textIndex = await getTextIndex(request, env);
	const opts = { githubToken: env.GITHUB_TOKEN || undefined };
	const results = [];
	for (const t of targets) {
		try {
			const res = await verifyTarget(t, { ...fetchCtx, textIndex }, opts);
			results.push(wantsMinimal || (body && body.fields === "minimal") ? projectMinimal(res) : res);
		} catch (err) {
			results.push({ input: t, error: err.message || String(err), commons_licensed: false, plebeian_licensed: false, pedestrian_licensed: false });
		}
	}
	return json(results.length === 1 ? results[0] : { count: results.length, results });
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const { pathname, searchParams } = url;

		if (request.method === "OPTIONS" && pathname.startsWith("/api")) {
			return new Response(null, {
				status: 204,
				headers: {
					...CORS_HEADERS,
					"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
					"Access-Control-Allow-Headers": "Content-Type",
				},
			});
		}

		// Browser search engine support: /search?q=... redirects to the filtered lookup page.
		if (pathname === "/search" || pathname === "/search/") {
			const target = new URL("/", "https://commons.bevry.me");
			const q = searchParams.get("q");
			if (q !== null) target.searchParams.set("q", q);
			return Response.redirect(target.toString(), 302);
		}

		if (pathname === "/opensearch.xml") {
			const asset = await env.ASSETS.fetch(new Request(`${url.origin}/opensearch.xml`, { headers: { Accept: "application/xml" } }));
			const headers = new Headers(asset.headers);
			headers.set("Content-Type", "application/opensearchdescription+xml; charset=utf-8");
			headers.set("Access-Control-Allow-Origin", "*");
			headers.set("X-Content-Type-Options", "nosniff");
			return new Response(asset.body, { status: asset.status, headers });
		}

		if (pathname === "/api" || pathname === "/api/v1" || pathname === "/api/v1/") {
			return json({
				name: "commons-licensed",
				description: "Commons-licensed, pedestrian-licensed, and plebeian-licensed lookup and deterministic verification API (no AI).",
				summary: summarize(entries),
				taxonomy: TAXONOMY,
				endpoints: {
					all: "/api/v1/licenses.json",
					copyleft: "/api/v1/copyleft.json",
					copyfarleft: "/api/v1/copyfarleft.json",
					lookup: "/api/v1/license/{id}",
					verify: "/api/v1/verify?input={target}",
					verifyPost: "POST /api/v1/verify with JSON {text} or {input} or {inputs}",
				},
				filters: ["q", "ids", "commons", "plebeian", "pedestrian", "copyleft", "copyfarleft", "osi", "spdx", "deprecated", "commercial_use"],
			});
		}

		if (pathname === "/api/v1/verify" || pathname === "/api/v1/verify/" || pathname === "/verify") {
			try {
				return await handleVerify(request, searchParams, env);
			} catch (err) {
				return json({ error: err.message || String(err) }, 500);
			}
		}

		const listMatch = pathname.match(/^\/api\/v1\/(licenses|copyleft|copyfarleft)(?:\.json)?\/?$/);
		if (listMatch) {
			const kind = listMatch[1];
			let list = kind === "copyleft" ? entries.filter((e) => e.copyleft) : kind === "copyfarleft" ? entries.filter((e) => e.copyfarleft) : entries;
			try {
				list = filterLicenses(list, searchParams);
			} catch (err) {
				return json({ error: err.message }, 400);
			}
			if (searchParams.get("fields") === "minimal") {
				return json(list.map(({ id, commons_licensed, plebeian_licensed, pedestrian_licensed }) => ({ id, commons_licensed, plebeian_licensed, pedestrian_licensed })));
			}
			return json(list);
		}

		const lookupMatch = pathname.match(/^\/api\/v1\/license\/([^/]+)\/?$/);
		if (lookupMatch) {
			const id = decodeURIComponent(lookupMatch[1]);
			const { entry, suggestions } = lookupOne(entries, id);
			if (!entry) {
				return json({ error: "Licence not found", id, suggestions, hint: "Try exact SPDX identifiers or custom identifiers such as MITNC-1.1 or ACSL-1.4." }, 404);
			}
			if (searchParams.get("fields") === "minimal") {
				return json({
					id: entry.id,
					commons_licensed: entry.commons_licensed,
					plebeian_licensed: entry.plebeian_licensed,
					pedestrian_licensed: entry.pedestrian_licensed,
				});
			}
			return json(entry);
		}

		const res = await env.ASSETS.fetch(request);
		const headers = new Headers(res.headers);
		headers.set("Access-Control-Allow-Origin", "*");
		headers.set("X-Content-Type-Options", "nosniff");
		return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
	},
};