// SPDX-License-Identifier: RPL-1.5

import { lookupOne } from "./api.mjs";
import { parseSpdxExpression, isValidSpdxShape, evaluateSpdxAst, combineFlags } from "./verify.mjs";

export const USER_AGENT = "commons-licensed/0.1.0 (+https://commons.bevry.me; https://github.com/bevry-vibes/commons-licensed)";

export const REGISTRY_MAP = {
	npm: "npmjs.org",
	npmjs: "npmjs.org",
	"npmjs.org": "npmjs.org",
	pypi: "pypi.org",
	python: "pypi.org",
	"pypi.org": "pypi.org",
	cargo: "crates.io",
	crates: "crates.io",
	"crates.io": "crates.io",
	gem: "rubygems.org",
	rubygems: "rubygems.org",
	go: "proxy.golang.org",
	golang: "proxy.golang.org",
	"proxy.golang.org": "proxy.golang.org",
	composer: "packagist.org",
	packagist: "packagist.org",
	"packagist.org": "packagist.org",
	nuget: "nuget.org",
	"nuget.org": "nuget.org",
	maven: "repo1.maven.org",
	"repo1.maven.org": "repo1.maven.org",
	hex: "hex.pm",
	"hex.pm": "hex.pm",
	pub: "pub.dev",
	"pub.dev": "pub.dev",
	huggingface: "huggingface.co",
	hf: "huggingface.co",
	"huggingface.co": "huggingface.co",
};

const PLACEHOLDER_LICENSE_VALUES = new Set(["", "NOASSERTION", "other", "OTHER", "Other", "none", "None", "UNLICENSED", "Unlicense", "__placeholder__"]);
// Note: "Unlicense" IS a real licence ID! Do not treat it as placeholder.
PLACEHOLDER_LICENSE_VALUES.delete("Unlicense");

function minimalFlags(obj) {
	const commons = Boolean(obj.commons_licensed);
	const pedestrian = commons && Boolean(obj.pedestrian_licensed);
	const plebeian = commons && !pedestrian;
	return { commons_licensed: commons, plebeian_licensed: plebeian, pedestrian_licensed: pedestrian };
}

function entryToSummary(entry) {
	return {
		id: entry.id,
		spdx_id: entry.spdx_id ?? null,
		name: entry.name,
		...minimalFlags(entry),
		commercial_use: entry.commercial_use,
		share_alike: entry.share_alike,
		pedestrian_gates: entry.pedestrian_gates || [],
	};
}

function envelope(input, kind, flags, extra = {}) {
	return {
		input,
		kind,
		deterministic: true,
		...minimalFlags(flags),
		...extra,
	};
}

async function fetchRaw(fetchImpl, url, { headers = {}, timeoutMs = 12000 } = {}) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetchImpl(url, { headers: { "User-Agent": USER_AGENT, ...headers }, signal: controller.signal });
		const text = await res.text();
		return { ok: res.ok, status: res.status, text, headers: res.headers };
	} catch (err) {
		return { ok: false, status: 0, text: "", error: err.message || String(err) };
	} finally {
		clearTimeout(timer);
	}
}

async function fetchJson(fetchImpl, url, { headers = {}, timeoutMs = 12000 } = {}) {
	const r = await fetchRaw(fetchImpl, url, { headers: { Accept: "application/json", ...headers }, timeoutMs });
	if (!r.ok) {
		return { ok: false, status: r.status, data: null, error: r.error || ("HTTP " + r.status) };
	}
	try {
		return { ok: true, status: r.status, data: JSON.parse(r.text), error: null };
	} catch (e) {
		return { ok: false, status: r.status, data: null, error: "Invalid JSON: " + e.message };
	}
}

function createIdResolver(entries) {
	const map = new Map();
	for (const e of entries) {
		map.set(e.id.toLowerCase(), e);
		if (e.spdx_id) map.set(e.spdx_id.toLowerCase(), e);
	}
	return (tok) => {
		const e = map.get(String(tok || "").toLowerCase());
		return e ? entryToSummary(e) : null;
	};
}

function isKnownFactory(entries) {
	const map = createIdResolver(entries);
	return (tok) => map(tok) !== null;
}

export function classifySpdxExpr(expr, entries) {
	const clean = String(expr || "").trim();
	const isKnown = isKnownFactory(entries);
	if (!isValidSpdxShape(clean, isKnown)) {
		// Try single non-SPDX entry by exact name or ID
		const byName = entries.find((e) => e.name.toLowerCase() === clean.toLowerCase());
		if (byName) {
			return { resolved: true, input: clean, licenses: [entryToSummary(byName)], ...entryToSummary(byName), method: "licence-name-match" };
		}
		return { resolved: false, input: clean, error: "Not a valid SPDX expression or known licence identifier", id: clean };
	}
	const ast = parseSpdxExpression(clean);
	const result = evaluateSpdxAst(ast, createIdResolver(entries));
	if (result.error) return { resolved: false, input: clean, ...result };
	const flat = collectLeaves(result);
	return {
		resolved: true,
		input: clean,
		method: result.branch_kind === "id" || result.branch_kind === "with" ? "spdx-identifier" : "spdx-expression",
		commons_licensed: result.commons_licensed,
		plebeian_licensed: result.plebeian_licensed,
		pedestrian_licensed: result.pedestrian_licensed,
		licenses: flat,
		details: result,
	};
}

function collectLeaves(node) {
	if (node.id && node.commons_licensed !== undefined) {
		return [{
			id: node.id,
			commons_licensed: node.commons_licensed,
			plebeian_licensed: node.plebeian_licensed,
			pedestrian_licensed: node.pedestrian_licensed,
			...(node.exception ? { exception: node.exception } : {}),
		}];
	}
	return (node.branches || []).flatMap(collectLeaves);
}

export function classifyLicenceText(text, textIndex, entries, originLabel) {
	const match = textIndex.identify(text);
	let flags = { ...match.flags };
	let licences = [];
	if (match.matched_id) {
		const e = entries.find((x) => x.id === match.matched_id);
		if (e) {
			licences = [{ ...entryToSummary(e), ...flags, match_method: match.method, match_score: match.score, modified: Boolean(match.modified) }];
		} else {
			licences = [{ id: match.matched_id, name: match.matched_id, ...flags, match_method: match.method, match_score: match.score }];
		}
	} else {
		licences = [{ id: "LicenseRef-Unmatched", name: "Custom or unrecognised licence text", ...flags, match_method: match.method }];
	}
	const notes = [...(match.reasons || [])];
	return envelope(originLabel || "licence-text", "license-text", flags, {
		method: match.method,
		confidence: match.confidence || "medium",
		licences,
		primary: licences[0],
		matched_spdx_id: match.matched_id,
		match_score: match.score,
		modified: match.modified ?? null,
		notes,
	});
}

function normalizeLicenseFieldString(raw) {
	if (!raw) return null;
	let s = String(raw).trim();
	if (/^\{\s*"type"\s*:/.test(s)) {
		try { s = JSON.parse(s).type; } catch {}
	}
	if (/\s*[/]\s*/.test(s) && !/\s+(OR|AND)\s+/.test(s)) {
		const parts = s.split(/\s*\/\s*/).filter(Boolean);
		if (parts.length > 1) s = parts.map((p) => "(" + p + ")").join(" OR ");
	}
	return s;
}

export async function classifyEcosystemPackage(registry, pkgName, ctx, options = {}) {
	const { entries, fetchImpl } = ctx;
	const url = "https://packages.ecosyste.ms/api/v1/registries/" + encodeURIComponent(registry) + "/packages/" + encodeURIComponent(pkgName);
	const res = await fetchJson(fetchImpl, url);
	if (!res.ok) {
		return envelope(registry + ":" + pkgName, "ecosystem-package", { commons_licensed: false }, {
			error: "Package lookup failed on ecosyste.ms: " + (res.error || res.status),
			http_status: res.status,
			method: "ecosystems-package-api",
			licences: [],
		});
	}
	const pkg = res.data;
	const rawLicenses = pkg.licenses ?? null;
	const normalized = Array.isArray(pkg.normalized_licenses) ? pkg.normalized_licenses : [];
	const expr = pkg.license_expression || (normalized.length === 1 ? normalized[0] : null);

	let licenses = [];
	let flags = { commons_licensed: false, plebeian_licensed: false, pedestrian_licensed: false };
	let method = "package-license-field";

	if (expr && !PLACEHOLDER_LICENSE_VALUES.has(String(expr).trim())) {
		const r = classifySpdxExpr(normalizeLicenseFieldString(expr), entries);
		if (r.resolved) {
			licenses = r.licenses;
			flags = minimalFlags(r);
			method = "ecosystems-license-expression";
		}
	}

	if (!licenses.length && normalized.length && !normalized.every((x) => PLACEHOLDER_LICENSE_VALUES.has(String(x).trim()))) {
		const parts = [];
		for (const n of normalized) {
			const r = classifySpdxExpr(String(n), entries);
			if (r.resolved) parts.push(...r.licenses);
		}
		if (parts.length) {
			licenses = parts;
			flags = combineFlags(licenses, "AND");
			method = "ecosystems-normalized-licenses";
		}
	}

	if (!licenses.length && rawLicenses && !PLACEHOLDER_LICENSE_VALUES.has(String(rawLicenses).trim())) {
		const s = normalizeLicenseFieldString(rawLicenses);
		const r = classifySpdxExpr(s, entries);
		if (r.resolved) {
			licenses = r.licenses;
			flags = minimalFlags(r);
			method = "ecosystems-raw-license-string";
		}
	}

	if (!licenses.length) {
		method = "unlicensed-or-unresolved-metadata";
	}

	const notes = [];
	if (method === "unlicensed-or-unresolved-metadata") {
		notes.push("Package metadata has no usable SPDX licence (value: " + JSON.stringify(rawLicenses) + "). Unlicensed works reserve all rights under copyright default, so commons_licensed=false.");
	}

	return envelope(options.display || (registry + ":" + pkgName), "ecosystem-package", flags, {
		method,
		licences: licenses,
		sources: [url],
		signals: {
			ecosystems_licenses: rawLicenses,
			ecosystems_normalized_licenses: normalized,
			ecosystems_license_expression: pkg.license_expression ?? null,
		},
		package: {
			name: pkg.name,
			registry,
			version: pkg.latest_release_number || null,
			registry_url: pkg.registry_url || null,
			repository_url: pkg.repository_url || null,
		},
		conflicts: [],
		notes,
	});
}

function isSkippedLicencePath(path) {
	return /(?:^|[/])(?:third[-_ ]?party|thirdparty|notices?|dco|contributor|code[-_ ]of[-_ ]conduct)(?:[.-]|$)/i.test(path)
		|| /THIRD[-_ ]PARTY|THIRD[-_]PARTY/i.test(path);
}

function rawGitHubUrl(owner, repo, branch, filePath) {
	const b = String(branch).split("/").map(encodeURIComponent).join("/");
	const p = String(filePath).split("/").map(encodeURIComponent).join("/");
	return "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + b + "/" + p;
}

export async function classifyGitHubRepo(owner, repo, ctx, options = {}) {
	const { entries, textIndex, fetchImpl } = ctx;
	if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
		return envelope(owner + "/" + repo, "github-repo", { commons_licensed: false }, { error: "Invalid GitHub owner or repository name", http_status: 400 });
	}
	const subdir = options.subdir ? String(options.subdir).replace(/^\/+|\/+$/g, "") : "";
	const apiHeaders = {};
	if (options.githubToken) apiHeaders.Authorization = "Bearer " + options.githubToken;

	const [ecoRes, ghRes, rootContents, pkgRes] = await Promise.all([
		options.ecosystemsData ? Promise.resolve({ ok: true, data: options.ecosystemsData }) : fetchJson(fetchImpl, "https://repos.ecosyste.ms/api/v1/hosts/GitHub/repositories/" + owner + "%2F" + repo, { headers: {} }),
		fetchJson(fetchImpl, "https://api.github.com/repos/" + owner + "/" + repo, { headers: apiHeaders }),
		fetchJson(fetchImpl, "https://api.github.com/repos/" + owner + "/" + repo + "/contents" + (subdir ? "/" + subdir.split("/").map(encodeURIComponent).join("/") : ""), { headers: apiHeaders }),
		fetchJson(fetchImpl, "https://raw.githubusercontent.com/" + owner + "/" + repo + "/HEAD/" + (subdir ? subdir.split("/").map(encodeURIComponent).join("/") + "/" : "") + "package.json", { timeoutMs: 8000 }),
	]);

	if (!ecoRes.ok && !ghRes.ok) {
		return envelope(owner + "/" + repo, "github-repo", { commons_licensed: false }, {
			error: "Repository not found or unreachable via ecosyste.ms or GitHub",
			http_status: ghRes.status || ecoRes.status || 404,
			sources: ["https://repos.ecosyste.ms/api/v1/hosts/GitHub/repositories/" + owner + "%2F" + repo, "https://api.github.com/repos/" + owner + "/" + repo],
		});
	}

	const defaultBranch = options.branch || ghRes.data?.default_branch || ecoRes.data?.default_branch || "main";
	const files = ecoRes.data?.metadata?.files || {};
	const candidates = [];
	const pushCand = (p, priority) => {
		if (!p || isSkippedLicencePath(p)) return;
		const clean = p.replace(/^\/+/, "");
		if (!candidates.some((c) => c.path === clean)) candidates.push({ path: clean, priority });
	};

	if (files.license) pushCand(subdir ? subdir + "/" + files.license : files.license, 0);
	const baseNames = ["LICENSE.md", "LICENSE", "LICENSE.txt", "LICENSE.markdown", "LICENCE.md", "LICENCE", "LICENCE.txt", "COPYING", "COPYING.md", "COPYING.txt", "license.md", "license", "license.txt"];
	for (const n of baseNames) pushCand(subdir ? subdir + "/" + n : n, 1);

	const subDirs = new Set();
	if (Array.isArray(rootContents.data)) {
		for (const item of rootContents.data) {
			if (item.type === "file" && /^(?:licen[cs]e|copying)(?:\.[a-z0-9]+)?$/i.test(item.name) && !isSkippedLicencePath(item.name)) {
				pushCand(subdir ? subdir + "/" + item.name : item.name, 1);
			}
			if (item.type === "dir" && /^(?:licen[cs]es?)$/i.test(item.name)) {
				subDirs.add(item.path);
			}
		}
	}

	const subListResults = await Promise.all([...subDirs].slice(0, 2).map(async (dirPath) => {
		const r = await fetchJson(fetchImpl, "https://api.github.com/repos/" + owner + "/" + repo + "/contents/" + dirPath.split("/").map(encodeURIComponent).join("/"), { headers: apiHeaders, timeoutMs: 8000 });
		return r.ok && Array.isArray(r.data) ? r.data : [];
	}));
	for (const list of subListResults) {
		for (const item of list.slice(0, 12)) {
			if (item.type === "file" && /\.(?:txt|md|markdown|text)$/i.test(item.name) && !isSkippedLicencePath(item.name)) {
				pushCand(item.path, 3);
			}
		}
	}

	candidates.sort((a, b) => a.priority - b.priority);
	const limited = candidates.slice(0, 14);
	const fetched = await Promise.all(limited.map(async (c) => {
		const url = rawGitHubUrl(owner, repo, defaultBranch, c.path);
		const r = await fetchRaw(fetchImpl, url, { timeoutMs: 10000 });
		if (!r.ok || !r.text.trim()) return null;
		const stripped = r.text.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
		const stub = stripped.length < 60 || /^(?:licen[cs]e)$/i.test(stripped);
		const match = textIndex.identify(r.text);
		let item;
		if (match.matched_id) {
			const e = entries.find((x) => x.id === match.matched_id);
			item = e ? { ...entryToSummary(e), ...minimalFlags(match.flags), match_method: match.method, match_score: match.score, modified: Boolean(match.modified) } : null;
		} else {
			item = { id: "LicenseRef-Unmatched", name: "Custom or unrecognised licence text", ...minimalFlags(match.flags), match_method: match.method, match_score: match.score };
		}
		if (!item) return null;
		return {
			path: c.path,
			priority: c.priority,
			stub,
			raw_url: url,
			item,
			gates: match.gates || item.pedestrian_gates || [],
			reasons: match.reasons || [],
		};
	}));

	const valid = fetched.filter(Boolean);
	const nonStubRoot = valid.filter((f) => !f.stub && f.priority <= 2);
	const primaryPool = nonStubRoot.length ? nonStubRoot : valid.filter((f) => !f.stub);
	const deduped = [];
	for (const f of primaryPool) {
		const sig = f.item.id + ":" + f.item.commons_licensed + ":" + f.item.plebeian_licensed + ":" + f.item.pedestrian_licensed;
		if (!deduped.some((d) => d.sig === sig)) deduped.push({ sig, f });
	}
	const primary = deduped.map((d) => d.f);

	let licences = primary.map((f) => ({ ...f.item, path: f.path, raw_url: f.raw_url }));
	let flags = licences.length ? combineFlags(licences, "AND") : { commons_licensed: false, plebeian_licensed: false, pedestrian_licensed: false };

	const signals = [];
	const conflicts = [];
	const notes = [];

	// GitHub Licensee / ecosyste.ms metadata signal
	const ghSpdx = ghRes.data?.license?.spdx_id || null;
	const ecoLic = ecoRes.data?.license || null;
	const metaRaw = ghSpdx && ghSpdx !== "NOASSERTION" ? ghSpdx : ecoLic;
	if (metaRaw && !PLACEHOLDER_LICENSE_VALUES.has(String(metaRaw).trim())) {
		const metaExpr = normalizeLicenseFieldString(metaRaw.toUpperCase() === "UNLICENSE" ? "Unlicense" : metaRaw);
		const mr = classifySpdxExpr(metaExpr, entries);
		if (mr.resolved) {
			const metaFlags = { commons_licensed: mr.commons_licensed, plebeian_licensed: mr.plebeian_licensed, pedestrian_licensed: mr.pedestrian_licensed };
			signals.push({ source: "GitHub/ecosyste.ms licence metadata", raw: metaRaw, licence_ids: mr.licenses.map((l) => l.id), flags: metaFlags });
			if (licences.length && (metaFlags.commons_licensed !== flags.commons_licensed || metaFlags.pedestrian_licensed !== flags.pedestrian_licensed)) {
				conflicts.push("Metadata licence field (" + metaRaw + ") disagrees with primary licence file classification.");
			}
		}
	} else {
		notes.push("GitHub Licence Detector (Licensee) reported '" + (ghSpdx || ecoLic || "none") + "'. This tool uses licence file text matching, so templates outside Licensee (such as RPL-1.5) or non-canonical headers are still resolved.");
	}

	// Manifest signal (package.json)
	if (pkgRes.ok && pkgRes.data) {
		const raw = pkgRes.data.license || pkgRes.data.licences || null;
		if (raw && typeof raw === "string") {
			const pr = classifySpdxExpr(raw, entries);
			if (pr.resolved) {
				const mFlags = { commons_licensed: pr.commons_licensed, plebeian_licensed: pr.plebeian_licensed, pedestrian_licensed: pr.pedestrian_licensed };
				signals.push({ source: "package.json license", raw, licence_ids: pr.licenses.map((l) => l.id), flags: mFlags });
				if (licences.length && (mFlags.commons_licensed !== flags.commons_licensed || mFlags.pedestrian_licensed !== flags.pedestrian_licensed)) {
					conflicts.push("package.json license (" + raw + ") disagrees with root licence file classification.");
				}
			}
		}
	}

	if (!licences.length) {
		notes.push("No readable primary licence file found at root. Unlicensed public source has no express reuse grant; commons_licensed=false by default copyright.");
	}

	return envelope(options.display || owner + "/" + repo, "github-repo", flags, {
		method: licences.length ? "primary-licence-file-text-match" : "no-primary-licence-file",
		licences,
		signals,
		conflicts,
		notes,
		sources: [
			"https://repos.ecosyste.ms/api/v1/hosts/GitHub/repositories/" + owner + "%2F" + repo,
			"https://api.github.com/repos/" + owner + "/" + repo,
			...(licences.map((l) => l.raw_url).filter(Boolean)),
		],
		repository: {
			owner,
			repo,
			full_name: ghRes.data?.full_name || ecoRes.data?.full_name || owner + "/" + repo,
			html_url: "https://github.com/" + owner + "/" + repo,
			default_branch: defaultBranch,
			ecosystems_licence_field: ecoLic,
			github_licensee_spdx: ghSpdx,
		},
		candidates: valid.map((f) => ({ path: f.path, stub: f.stub, id: f.item.id, score: f.item.match_score, commons_licensed: f.item.commons_licensed, plebeian_licensed: f.item.plebeian_licensed, pedestrian_licensed: f.item.pedestrian_licensed, match_method: f.item.match_method })),
	});
}

export async function verifyTarget(target, ctx, options = {}) {
	const { entries, textIndex } = ctx;
	const fetchImpl = ctx.fetchImpl || globalThis.fetch;

	if (target && typeof target === "object" && typeof target.text === "string") {
		return classifyLicenceText(target.text, textIndex, entries, target.origin || "license-text");
	}

	const input = String(target || "").trim();
	if (!input) throw new Error("Empty input");

	// SPDX expression or known licence ID (including custom non-SPDX IDs)
	if (input.startsWith("spdx:")) {
		const r = classifySpdxExpr(input.slice(5).trim(), entries);
		if (!r.resolved) return envelope(input, "spdx", { commons_licensed: false }, { error: r.error });
		return envelope(input, "spdx", r, { method: r.method, licences: r.licenses, details: r.details });
	}

	const direct = classifySpdxExpr(input, entries);
	if (direct.resolved && !input.startsWith("http")) {
		return envelope(input, direct.method === "spdx-identifier" ? "spdx" : "spdx-expression", direct, { method: direct.method, licences: direct.licenses, details: direct.details });
	}

	// Package Package URLs (purl): pkg:npm/react@18
	if (input.startsWith("pkg:")) {
		const m = /^pkg:([^/]+)\/([^@?]+)(?:@([^?]+))?/i.exec(input);
		if (m) {
			const reg = REGISTRY_MAP[m[1].toLowerCase()] || m[1];
			return classifyEcosystemPackage(reg, decodeURIComponent(m[2]), { ...ctx, fetchImpl }, { ...options, display: input });
		}
	}

	// ecosystem:package shorthand
	const colonMatch = /^([a-z][a-z0-9_.-]*):(.+)$/i.exec(input);
	if (colonMatch && REGISTRY_MAP[colonMatch[1].toLowerCase()]) {
		return classifyEcosystemPackage(REGISTRY_MAP[colonMatch[1].toLowerCase()], colonMatch[2].trim(), { ...ctx, fetchImpl }, { ...options, display: input });
	}

	if (/^https?:\/\//i.test(input)) {
		const u = new URL(input);
		if (u.hostname === "packages.ecosyste.ms" || u.hostname.endsWith(".packages.ecosyste.ms")) {
			const r = await fetchJson(fetchImpl, u.toString());
			if (r.ok && (r.data.normalized_licenses || r.data.licenses)) {
				const reg = r.data.ecosystem === "npm" ? "npmjs.org" : (r.data.registry?.name || options.registry || "npmjs.org");
				return classifyEcosystemPackage(reg, r.data.name, { ...ctx, fetchImpl }, options);
			}
		}
		if (u.hostname.includes("repos.ecosyste.ms")) {
			const m = /\/repositories\/([^/]+)\/([^/?#]+)/.exec(u.pathname);
			if (m) {
				const ecoData = (await fetchJson(fetchImpl, u.toString())).data;
				return classifyGitHubRepo(decodeURIComponent(m[1]), decodeURIComponent(m[2]), { ...ctx, fetchImpl }, { ...options, ecosystemsData: ecoData });
			}
		}
		if (u.hostname === "github.com" || u.hostname === "www.github.com") {
			const parts = u.pathname.split("/").filter(Boolean);
			if (parts.length >= 2) {
				const owner = parts[0], repo = parts[1].replace(/\.git$/, "");
				if (parts[2] === "blob" && parts.length >= 5) {
					const branch = parts[3];
					const filePath = parts.slice(4).join("/");
					const rawUrl = rawGitHubUrl(owner, repo, branch, filePath);
					const r = await fetchRaw(fetchImpl, rawUrl);
					if (!r.ok) return envelope(input, "license-file", { commons_licensed: false }, { error: "File not found: HTTP " + r.status, url: rawUrl });
					const res = classifyLicenceText(r.text, textIndex, entries, rawUrl);
					return { ...res, kind: "license-file", url: rawUrl };
				}
				if (parts[2] === "tree" && parts.length >= 4) {
					const branch = parts[3];
					const subdir = parts.slice(4).join("/");
					return classifyGitHubRepo(owner, repo, { ...ctx, fetchImpl }, { ...options, branch, subdir, display: input });
				}
				return classifyGitHubRepo(owner, repo, { ...ctx, fetchImpl }, { ...options, display: input });
			}
		}
		// General URL: fetch content and classify
		const r = await fetchRaw(fetchImpl, input);
		if (!r.ok) return envelope(input, "url", { commons_licensed: false }, { error: "Fetch failed: HTTP " + r.status });
		// If JSON with SPDX/license fields, evaluate structurally first
		try {
			const j = JSON.parse(r.text);
			if (j && typeof j === "object") {
				const spdxCandidate = j.licenseId || j.license_expression || (typeof j.license === "string" ? j.license : null) || (Array.isArray(j.normalized_licenses) ? j.normalized_licenses.join(" OR ") : null);
				if (spdxCandidate) {
					const cr = classifySpdxExpr(String(spdxCandidate), entries);
					if (cr.resolved) {
						return envelope(input, "json-license-metadata", cr, { method: "json-license-field", licences: cr.licenses });
					}
				}
			}
		} catch {}
		const res = classifyLicenceText(r.text, textIndex, entries, input);
		return { ...res, kind: "license-file", url: input };
	}

	// owner/repo shorthand
	if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input)) {
		const [owner, repo] = input.split("/");
		return classifyGitHubRepo(owner, repo, { ...ctx, fetchImpl }, options);
	}

	// Long free text treated as a licence file body
	if (input.length >= 120) {
		return classifyLicenceText(input, textIndex, entries, "inline-text");
	}

	// Near-miss licence ID suggestions
	const { suggestions } = lookupOne(entries, input);
	return envelope(input, "unknown-input", { commons_licensed: false }, {
		error: "Unrecognised input. Provide an SPDX ID, SPDX expression, licence text, file URL, GitHub owner/repo, or ecosystem:package.",
		suggestions,
		http_status: 400,
	});
}
