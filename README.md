# commons-licensed

Licence classifications for direct consumer reuse: **commons-licensed**, **pedestrian-licensed**, and **plebeian-licensed**.

- Live lookup: <https://commons.bevry.me/>
- Machine guide: <https://commons.bevry.me/llms.txt>
- JSON API: <https://commons.bevry.me/api>
- Full table: <https://commons.bevry.me/table.md>
- Design record: [DESIGN.md](./DESIGN.md)
- Agent rules: [AGENTS.md](./AGENTS.md)

## The three terms

| Term | Meaning | Examples |
| --- | --- | --- |
| **Commons-licensed** | An ordinary member of the public can obtain the source, and reuse it without paying the licensor, under terms that cannot be arbitrarily withdrawn or expire. | MIT, GPL, CC BY, CC BY-NC-SA, PPL, RPL-1.5 |
| **Pedestrian-licensed** | A commons-licensed work whose licence contains a pedestrian clause. It gates rights on a profile of the qualified, acceptable person. | PPL, MITNC, Hippocratic, JSON |
| **Plebeian-licensed** | A commons-licensed work with no pedestrian clause. Its rules apply uniformly to any person of society. | MIT, GPL, CC BY, CC BY-NC-SA, RPL-1.5 |

Commercial permission and non-commercial restriction are tags. They are not admission criteria for commons-licensed. Pedestrian-licensed and plebeian-licensed are mutually exclusive and exhaustive subsets of commons-licensed.

Invariants on every record:

1. `commons_licensed === (plebeian_licensed || pedestrian_licensed)`
2. `!(plebeian_licensed && pedestrian_licensed)`

## Browser search engine

The site publishes an [OpenSearch description](https://commons.bevry.me/opensearch.xml) and links it from the home page with `<link rel="search" type="application/opensearchdescription+xml" title="Commons Licensed" href="/opensearch.xml">`, so Chrome, Edge, and Firefox can discover it when the site is visited. The home page also includes schema.org `WebSite` and `SearchAction` JSON-LD, and `/search?q=...` redirects to `/?q=...`.

Manual setup for browser site-search settings:

- Name: `Commons Licensed`
- Shortcut: `cl`
- URL with `%s` in place of query: `https://commons.bevry.me/?q=%s`

## Lookup tools

### Web lookup

Open <https://commons.bevry.me/>. Use the preset buttons or filter dropdowns. Every row expands to show the reason, pedestrian gate categories, commercial tag, and share-alike tag. Filter state syncs to the URL.

Shareable URLs:

- <https://commons.bevry.me/?commons=true&plebeian=true>
- <https://commons.bevry.me/?pedestrian=true>
- <https://commons.bevry.me/?q=non-commercial>

### JSON API

| Endpoint | Purpose |
| --- | --- |
| `/api` | Index, live counts, and taxonomy definitions |
| `/api/v1/licenses.json` | All entries; accepts filter parameters |
| `/api/v1/copyleft.json` | All copyleft entries |
| `/api/v1/copyfarleft.json` | All copyfarleft entries |
| `/api/v1/license/{id}` | Single entry by ID, with suggestions on miss |

Query parameters: `q`, `ids` (comma-separated), `commons`, `plebeian`, `pedestrian`, `copyleft`, `copyfarleft`, `osi`, `spdx`, `deprecated`, `commercial_use`, `fields=minimal`.

```sh
curl -s 'https://commons.bevry.me/api/v1/license/MIT?fields=minimal'
curl -s 'https://commons.bevry.me/api/v1/licenses.json?pedestrian=true&fields=minimal'
curl -s 'https://commons.bevry.me/api/v1/copyleft.json?copyfarleft=true'
```

### Command-line tool

```sh
node bin/commons-licensed.mjs MIT GPL-3.0-only PPL MITNC-1.1
node bin/commons-licensed.mjs --plebeian --search non-commercial --list
node bin/commons-licensed.mjs --copyfarleft --json
node bin/commons-licensed.mjs --pedestrian --minimal
```

Pass `--remote` to read from <https://commons.bevry.me> instead of the local snapshot.

## Deterministic verification (no AI)

Verify a GitHub repository, licence file URL, licence file text, SPDX identifier or expression, or an ecosyste.ms package endpoint. The verifier is pure code: canonical licence text matching plus fixed clause rules and explicit metadata combination rules. It never calls an AI model.

### Inputs supported

- SPDX IDs and expressions: `MIT`, `GPL-3.0-only`, `MIT OR JSON`, `MIT AND JSON`, `AGPL-3.0-only WITH ...`, plus custom IDs such as `MITNC-1.1`.
- GitHub repositories: `owner/repo`, `https://github.com/owner/repo`, and tree URLs including subdirectory paths.
- Licence files: raw URLs, GitHub blob URLs, local file paths via `--file` or `--stdin`, or pasted text via HTTP POST.
- ecosyste.ms packages: `npm:react`, `pypi:django`, `cargo:serde`, `gem:rails`, `pkg:npm/react`, or package URLs on `packages.ecosyste.ms`.

### Why not trust GitHub's licence label alone

GitHub uses Licensee. Licensee does not include RPL-1.5 in its templates and can report `Other` on multi-copyright headers or wrapped licence files. This project reads the licence file text and matches it against canonical SPDX and curated non-SPDX texts, then checks appended clauses. GitHub metadata and `package.json` are recorded as `signals`. Disagreements appear in `conflicts`.

### Combination rules

- `A OR B`: licensee election. Prefer a plebeian branch, then a pedestrian branch, then a non-commons branch. Flags follow the chosen branch.
- `A AND B`: mandatory simultaneous terms. `commons` requires both. `pedestrian` applies if either mandatory branch is pedestrian. `plebeian` applies when commons is true and pedestrian is false.
- Multiple root licence files: treated as simultaneous mandatory terms.

### Verify via HTTP

```sh
curl -s 'https://commons.bevry.me/api/v1/verify?input=bevry/base'
curl -s 'https://commons.bevry.me/api/v1/verify?input=npm:react&fields=minimal'
curl -s 'https://commons.bevry.me/api/v1/verify?inputs=MIT,PPL,bevry/ansi&fields=minimal'
curl -s -X POST https://commons.bevry.me/api/v1/verify -H 'Content-Type: application/json' -d '{"text":"...licence text...","fields":"minimal"}'
```

`fields=minimal` returns `input`, `kind`, the three compliance booleans, `method`, and any licence IDs or conflicts.

### Verify via CLI

```sh
node bin/commons-licensed.mjs verify bevry/base bevry/ansi npm:react PPL --minimal
node bin/commons-licensed.mjs verify https://github.com/bevry-vibes/commons-licensed --json
node bin/commons-licensed.mjs verify --file ./LICENSE.md --json
cat LICENSE.md | node bin/commons-licensed.mjs verify --stdin --minimal
node bin/commons-licensed.mjs verify bevry/base --remote --minimal
```

An optional `GITHUB_TOKEN` environment variable raises GitHub API rate limits for repository metadata reads. Verification works without it.

## Data and builds

- `data/spdx-source.json` is the pinned upstream SPDX licence snapshot.
- `data/overrides.mjs` holds curated classification overrides and non-SPDX entries.
- `src/classify.mjs` builds every record and applies the invariants.
- `src/api.mjs` holds shared query, lookup, and table functions.

Run:

```sh
npm ci
npm run build
npm test
npm run check
```

`npm run sync` fetches the latest SPDX list into `data/spdx-source.json` and rebuilds the outputs. Commit the snapshot and the generated files together.

## Deployment

The site runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/) with static assets and a module Worker in `worker/index.js`. Cloudflare Pages is deprecated. The custom domain is `commons.bevry.me`.

Local deployment uses Wrangler OAuth:

```sh
npm run deploy
```

CI in `.github/workflows/check.yml` runs tests on pull requests and pushes to `main`. The deploy job runs on pushes to `main` when `CLOUDFLARE_DEPLOY_ENABLED` is set to `true` as a repository variable, with `CLOUDFLARE_API_TOKEN` as a repository secret and `CLOUDFLARE_ACCOUNT_ID` as a repository variable.

<!-- LICENSE/ -->

## License

Unless stated otherwise all works are:

- Copyright &copy; [Benjamin Lupton](https://balupton.com)

and licensed under:

- [Reciprocal Public License 1.5](http://spdx.org/licenses/RPL-1.5.html)

<!-- /LICENSE -->
