// SPDX-License-Identifier: RPL-1.5

const state = {
	q: "",
	commons: "all",
	plebeian: "all",
	pedestrian: "all",
	spdx: "all",
	copyleft: false,
	copyfarleft: false,
	preset: "all",
};

const PRESETS = {
	all: { commons: "all", plebeian: "all", pedestrian: "all", copyleft: false, copyfarleft: false },
	commons: { commons: "true", plebeian: "all", pedestrian: "all", copyleft: false, copyfarleft: false },
	plebeian: { commons: "all", plebeian: "true", pedestrian: "all", copyleft: false, copyfarleft: false },
	pedestrian: { commons: "all", plebeian: "all", pedestrian: "true", copyleft: false, copyfarleft: false },
	copyleft: { commons: "all", plebeian: "all", pedestrian: "all", copyleft: true, copyfarleft: false },
	copyfarleft: { commons: "all", plebeian: "all", pedestrian: "all", copyleft: false, copyfarleft: true },
};

let allEntries = [];
let expanded = new Set();

const $ = (id) => document.getElementById(id);

function esc(s) {
	return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function readUrl() {
	const p = new URLSearchParams(location.search);
	for (const k of ["q", "commons", "plebeian", "pedestrian", "spdx"]) {
		if (p.has(k)) state[k] = p.get(k);
	}
	if (p.has("copyleft")) state.copyleft = p.get("copyleft") === "true";
	if (p.has("copyfarleft")) state.copyfarleft = p.get("copyfarleft") === "true";
	syncInputs();
}

function syncInputs() {
	$("q").value = state.q;
	$("commons").value = state.commons;
	$("plebeian").value = state.plebeian;
	$("pedestrian").value = state.pedestrian;
	$("spdx").value = state.spdx;
	$("copyleft").checked = state.copyleft;
	$("copyfarleft").checked = state.copyfarleft;
	document.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("active", b.dataset.preset === state.preset));
}

function currentParams() {
	const p = new URLSearchParams();
	if (state.q) p.set("q", state.q);
	for (const k of ["commons", "plebeian", "pedestrian", "spdx"]) {
		if (state[k] !== "all") p.set(k, state[k]);
	}
	if (state.copyleft) p.set("copyleft", "true");
	if (state.copyfarleft) p.set("copyfarleft", "true");
	return p;
}

function syncUrl() {
	const s = currentParams().toString();
	history.replaceState(null, "", s ? "?" + s : location.pathname);
}

function badge(val) {
	return val
		? '<span class="yes" title="Compliant (true)">Yes</span>'
		: '<span class="no" title="Not compliant (false)">No</span>';
}

function matches(e) {
	if (state.commons !== "all" && e.commons_licensed !== (state.commons === "true")) return false;
	if (state.plebeian !== "all" && e.plebeian_licensed !== (state.plebeian === "true")) return false;
	if (state.pedestrian !== "all" && e.pedestrian_licensed !== (state.pedestrian === "true")) return false;
	if (state.spdx !== "all" && e.spdx !== (state.spdx === "true")) return false;
	if (state.copyleft && !e.copyleft) return false;
	if (state.copyfarleft && !e.copyfarleft) return false;
	if (state.q) {
		const q = state.q.toLowerCase();
		const hay = [e.id, e.name, e.commons_reason, e.pedestrian_reason, (e.tags || []).join(" "), e.share_alike].filter(Boolean).join(" ").toLowerCase();
		if (!hay.includes(q)) return false;
	}
	return true;
}

function render() {
	const list = allEntries.filter(matches);
	$("count").textContent = list.length.toLocaleString() + " of " + allEntries.length.toLocaleString() + " licences";
	$("api-link").href = "/api/v1/licenses.json" + (currentParams().toString() ? "?" + currentParams().toString() : "");
	$("empty").hidden = list.length > 0;

	const rows = [];
	for (const e of list) {
		const open = expanded.has(e.id);
		rows.push(
			'<tr class="row' + (open ? " open" : "") + '" data-id="' + esc(e.id) + '" tabindex="0">' +
			"<td><code>" + esc(e.id) + "</code>" + (e.spdx ? "" : ' <span class="pill">non-SPDX</span>') + (e.deprecated ? ' <span class="pill muted">deprecated</span>' : "") + "</td>" +
			"<td>" + badge(e.commons_licensed) + "</td>" +
			"<td>" + badge(e.plebeian_licensed) + "</td>" +
			"<td>" + badge(e.pedestrian_licensed) + "</td>" +
			'<td class="hide-small">' + esc(e.name) + "</td>" +
			"</tr>"
		);
		if (open) {
			const link = e.url ? '<a href="' + esc(e.url) + '" target="_blank" rel="noopener">Licence reference</a>' : "";
			rows.push(
				'<tr class="detail"><td colspan="5">' +
				"<dl>" +
				"<dt>Commons reason</dt><dd>" + esc(e.commons_reason || "—") + "</dd>" +
				"<dt>Pedestrian gates</dt><dd>" + (e.pedestrian_gates && e.pedestrian_gates.length ? e.pedestrian_gates.map(esc).join(", ") : "none") + "</dd>" +
				"<dt>Pedestrian reason</dt><dd>" + esc(e.pedestrian_reason || "none") + "</dd>" +
				"<dt>Commercial use</dt><dd>" + esc(e.commercial_use) + "</dd>" +
				"<dt>Share-alike</dt><dd>" + esc(e.share_alike) + (e.copyleft ? " (copyleft)" : "") + "</dd>" +
				"<dt>Tags</dt><dd>" + esc((e.tags || []).join(", ")) + "</dd>" +
				"</dl>" +
				'<p class="detail-links"><a href="/api/v1/license/' + encodeURIComponent(e.id) + '" target="_blank" rel="noopener">JSON record</a> · ' + link + "</p>" +
				"</td></tr>"
			);
		}
	}
	$("rows").innerHTML = rows.join("");
}

function applyPreset(name) {
	state.preset = name;
	Object.assign(state, PRESETS[name]);
	syncInputs();
	syncUrl();
	render();
}

function renderVerifyResult(res) {
	if (res.error && !res.kind) {
		return '<p class="error">' + esc(res.error) + "</p>";
	}
	const lic = (res.licences || []).map((l) => "<code>" + esc(l.id) + "</code>" + (l.match_score !== undefined ? " (score " + esc(l.match_score) + ")" : "")).join(", ");
	const conflicts = (res.conflicts || []).map((c) => "<li class='conflict'>" + esc(c) + "</li>").join("");
	const notes = (res.notes || []).slice(0, 4).map((n) => "<li>" + esc(n) + "</li>").join("");
	return (
		'<div class="verify-card">' +
		"<div class='verify-summary'><strong>" + esc(res.input) + "</strong>" +
		'<span class="badge-group">Commons: ' + badge(res.commons_licensed) + " Plebeian: " + badge(res.plebeian_licensed) + " Pedestrian: " + badge(res.pedestrian_licensed) + "</span></div>" +
		'<p class="meta">Method: ' + esc(res.method) + " · Deterministic (no AI)</p>" +
		(lic ? "<p>Matched licences: " + lic + "</p>" : "") +
		(conflicts ? "<ul>" + conflicts + "</ul>" : "") +
		(notes ? "<ul class='notes'>" + notes + "</ul>" : "") +
		"</div>"
	);
}

async function runVerifyUrl(target) {
	$("verify-output").innerHTML = '<p class="meta">Verifying...</p>';
	const res = await fetch("/api/v1/verify?input=" + encodeURIComponent(target));
	const body = await res.json();
	$("verify-output").innerHTML = renderVerifyResult(body);
}

async function runVerifyText(text) {
	$("verify-output").innerHTML = '<p class="meta">Verifying text...</p>';
	const res = await fetch("/api/v1/verify", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ text }),
	});
	const body = await res.json();
	$("verify-output").innerHTML = renderVerifyResult(body);
}

async function init() {
	const res = await fetch("/api/v1/licenses.json");
	if (!res.ok) throw new Error("Failed to load data: HTTP " + res.status);
	allEntries = await res.json();
	readUrl();
	render();

	$("verify-form").addEventListener("submit", (ev) => {
		ev.preventDefault();
		const t = $("verify-input").value.trim();
		if (t) runVerifyUrl(t);
	});
	$("toggle-text").addEventListener("click", () => { $("paste-wrap").hidden = !$("paste-wrap").hidden; });
	$("verify-text-btn").addEventListener("click", () => {
		const t = $("paste-text").value;
		if (t.trim()) runVerifyText(t);
	});
	document.querySelectorAll(".example-btn").forEach((b) => b.addEventListener("click", () => {
		$("verify-input").value = b.dataset.target;
		runVerifyUrl(b.dataset.target);
	}));

	$("q").addEventListener("input", () => { state.q = $("q").value; state.preset = "custom"; syncInputs(); syncUrl(); render(); });
	for (const k of ["commons", "plebeian", "pedestrian", "spdx"]) {
		$(k).addEventListener("change", () => { state[k] = $(k).value; state.preset = "custom"; syncInputs(); syncUrl(); render(); });
	}
	$("copyleft").addEventListener("change", () => { state.copyleft = $("copyleft").checked; state.preset = "custom"; syncInputs(); syncUrl(); render(); });
	$("copyfarleft").addEventListener("change", () => { state.copyfarleft = $("copyfarleft").checked; state.preset = "custom"; syncInputs(); syncUrl(); render(); });

	document.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
	$("reset").addEventListener("click", () => {
		Object.assign(state, { q: "", spdx: "all" });
		applyPreset("all");
	});
	$("copy-api").addEventListener("click", async (e) => {
		const url = location.origin + "/api/v1/licenses.json" + (currentParams().toString() ? "?" + currentParams().toString() : "");
		await navigator.clipboard.writeText(url);
		e.target.textContent = "Copied";
		setTimeout(() => { e.target.textContent = "Copy API URL"; }, 1500);
	});

	$("rows").addEventListener("click", (ev) => {
		const tr = ev.target.closest("tr.row");
		if (!tr) return;
		const id = tr.dataset.id;
		if (expanded.has(id)) expanded.delete(id);
		else expanded.add(id);
		render();
	});
	$("rows").addEventListener("keydown", (ev) => {
		if (ev.key !== "Enter" && ev.key !== " ") return;
		const tr = ev.target.closest("tr.row");
		if (!tr) return;
		ev.preventDefault();
		const id = tr.dataset.id;
		if (expanded.has(id)) expanded.delete(id);
		else expanded.add(id);
		render();
	});
}

init().catch((err) => {
	$("rows").innerHTML = '<tr><td colspan="5">Error loading data: ' + esc(err.message) + "</td></tr>";
});