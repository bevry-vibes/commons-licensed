* Assisted-by: OpenCode · Kimi K3.2 Flash <opencode-opencodego-kimik32flash@local>

# design

## Problem and goals

Licence classification tools usually sort by commercial permission, OSI approval, or copyleft strength. That sort order hides the prior right of the direct consumer: access to source and irrevocable, free reuse. It also mixes up economic restrictions with political or moral tests of the user.

Goals:
- Provide three compliance booleans on every record: `commons_licensed`, `plebeian_licensed`, and `pedestrian_licensed`.
- Cover every SPDX licence identifier plus curated non-SPDX entries for copyleft and copyfarleft.
- Give agents deterministic rules, a CLI, a CORS-enabled JSON API, static tables, and an accurate `llms.txt`.
- Serve a fast human lookup interface with shareable filter URLs on `https://commons.bevry.me`.

Non-goals:
- Not a replacement licence and not a legal certification.
- Not a mirror of OSI approval or FSF liberty. Store those as separate fields.
- Not a guarantee that a work is actually distributed on a given website today. Classify the licence terms; record `status` for drafts and proposals.

## Architecture

- `data/spdx-source.json`: pinned upstream SPDX JSON snapshot. Kept in version control so builds and tests run offline and reproducibly.
- `data/overrides.mjs`: curated classification overrides, non-SPDX records, and non-commonly listed copyfarleft families. Curated text beats keyword heuristics.
- `src/classify.mjs`: pure builder that turns SPDX entries plus overrides into complete records and asserts invariants.
- `src/api.mjs`: pure query, lookup, summary, and table functions. Shared by the Worker, the CLI, and tests.
- `scripts/build.mjs`: generates `data/licenses.json`, the copyleft and copyfarleft subsets, static `public/api/v1/*.json` files, `public/table.md`, `public/table.csv`, `docs/TABLE.md`, `llms.txt`, and `public/llms.txt`.
- `worker/index.js`: module Worker. Handles `/api` and `/api/v1/*` with dynamic filtering, CORS, and minimal-field projection. Falls through to `env.ASSETS.fetch(request)` for all other paths.
- `public/index.html`, `public/app.js`, `public/style.css`: zero-dependency browser UI that loads `/api/v1/licenses.json` and filters client-side.
- `bin/commons-licensed.mjs`: Node CLI that reads `data/licenses.json` by default or `--remote` for the live API.

## Protocol and data decisions

### Primary key and identifiers
- `id` is the primary lookup key. For SPDX entries it equals the SPDX `licenseId`.
- `spdx_id` holds the SPDX ID for SPDX entries and `null` for non-SPDX entries.
- `spdx` is a boolean flag. Use `?spdx=true` to list only SPDX identifiers.

### Compliance booleans
- `commons_licensed` uses only the consumer test: public source, minimum reuse grant, no royalty to licensor, irrevocable for the copyright term.
- `pedestrian_licensed` is true only when `commons_licensed` is true and `pedestrian_gates` is non-empty.
- `plebeian_licensed` is true only when `commons_licensed` is true and `pedestrian_gates` is empty.
- Invariants:
  - `commons_licensed === (plebeian_licensed || pedestrian_licensed)`
  - `!(plebeian_licensed && pedestrian_licensed)`

### Pedestrian gate categories
Use only these four category strings in `pedestrian_gates`:
- `character_class` — organisational class or character tests.
- `political_actor` — named-actor or political-group exclusions.
- `conduct_ethical` — moral, ethical, or human-rights conduct tests.
- `political_purpose` — political or moral field-of-use restrictions.

Exclude from pedestrian gates:
- Non-commercial limits, firm-size limits, and market-competition limits. Treat them as economic gates.
- Share-alike scope, attribution, notice retention, patent retaliation, and warranty disclaimers.

### API behaviour
- CORS is enabled (`Access-Control-Allow-Origin: *`) on all API and static responses.
- `fields=minimal` returns only `id`, `commons_licensed`, `plebeian_licensed`, and `pedestrian_licensed`.
- `/api/v1/license/{id}` is case-insensitive. Unknown IDs return HTTP 404 with a `suggestions` array.
- Boolean query parameters accept `true`, `false`, `1`, `0`, `yes`, `no`, and `all`. Invalid booleans return HTTP 400 with an error message.

## Hard-won lessons and revisions

2026-12-30 verifier notes:
- Upstream ecosyste.ms blocks default HTTP client User-Agent strings. Every ecosyste.ms fetch sends a descriptive `User-Agent` with project and contact URLs.
- ecosyste.ms package endpoints provide `license_expression` and `normalized_licenses`. Use `license_expression` first to keep OR versus AND semantics.
- OR expressions use licensee election: plebeian before pedestrian before non-commons. AND expressions combine mandatory terms. Both keep the three booleans invariant-compliant.

2026-12-30 revisions agreed during the taxonomy discussion:
- Do not define commons-licensed as share-alike. MIT and CC BY must pass.
- Do not define commons-licensed as non-commercial. Non-commercial works belong inside it.
- Commercial permission and non-commercial limits are economic tags. The primary right is free, irrevocable consumer reuse of source.
- The term NC in [MITNC](https://github.com/the-shop/mitnc) means "No Capture", not "NonCommercial". MITNC is permissive on commercial use for non-excluded parties, but its Section 1 requires Covered Artifacts to stay subject to the licence. Its restriction flows down to derivatives.
- RPL-1.5 is OSI-approved and is pedestrian-free. The FSF nonfree objection on RPL-1.5 concerns price and notification conditions. Store that as FSF metadata, not as a pedestrian gate.
- The names pedestrian and plebeian refer to the presupposed person, not tone. Pedestrian presupposes a qualified "pedestrian" and gates on that profile. Plebeian admits any person of the "plebs" under uniform rules.

## Decision register

| Decision | Reason | Trigger to reopen |
| --- | --- | --- |
| Cloudflare Workers with static assets, not Pages | Bevry Cloudflare convention deprecates Pages | Cloudflare removes the static-assets model |
| Static build with a committed SPDX snapshot | Offline reproducible tests and auditable diffs | Upstream snapshot size makes Git storage impractical |
| Pure shared query module in `src/api.mjs` | Worker, CLI, and tests must return identical results | Query complexity needs a database |
| Curated overrides over regex scoring alone | Keyword scans confuse "moral rights" with moral gates and warranty disclaimers with use bans | Manual audit capacity changes |
| Non-commercial treated as economic, not pedestrian | Keeps NC works in plebeian-licensed as agreed | Explicit user change to the NC rule |
| Always output the underlying `license_id` | The umbrella tag is not a licence | Never |
| Deterministic verification without AI | Text fingerprint plus clause rules plus explicit OR/AND combination rules gives reproducible verdicts | Owner explicitly requests statistical inference |
| ecosyste.ms and raw licence files before GitHub metadata | GitHub Licensee returns `Other` on RPL-1.5 and multi-author headers | GitHub replaces Licensee with text-matching licence resolution |

## Open items

- Enable GitHub Actions deploys by setting `CLOUDFLARE_API_TOKEN` (secret), `CLOUDFLARE_ACCOUNT_ID` (variable), and `CLOUDFLARE_DEPLOY_ENABLED=true` (variable). Local deploys use Wrangler OAuth today.
- Expand non-SPDX copyfarleft records as new published licence texts appear. Keep draft texts marked `status: "draft"` or `"proposal"`.
