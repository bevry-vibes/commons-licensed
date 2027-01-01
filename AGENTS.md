# AGENTS.md

This project conforms to Bevry's skills.
Reference their remote URLs only — do not pull their contents into this file.
When a referenced skill applies with this project's tweaks, the local `<name>.md` file at this repo root references the remote URL and lists the tweaks underneath;
this process is documented in the upstream repo's [local tweaks pattern](https://github.com/bevry-vibes/skills#local-tweaks-pattern).

- https://github.com/bevry-vibes/skills/blob/main/policy.md — **applies.** Identify the agent with [agent-detect](https://github.com/bevry-vibes/agent-detect) and confirm reciprocity before working on this project.
- https://github.com/bevry-vibes/skills/blob/main/secrets.md — **applies.** Deployment uses Wrangler OAuth from its documented Wrangler location. In CI, use the `CLOUDFLARE_API_TOKEN` repository secret and `CLOUDFLARE_ACCOUNT_ID` repository variable. Do not probe for other secrets.
- https://github.com/bevry-vibes/skills/blob/main/author.md — **applies.** Authorship, trailers, and signing.
- https://github.com/bevry-vibes/skills/blob/main/commits.md — **applies.** Conventional Commits with generated trailers.
- https://github.com/bevry-vibes/skills/blob/main/conventions.md — **applies.** The bevry/base config files stay verbatim above their CUSTOM segments. Write prose in ASD-STE100 style. Do not hard-wrap prose. Code uses tabs.
- https://github.com/bevry-vibes/skills/blob/main/design.md — **applies.** Evergreen design record in [DESIGN.md](./DESIGN.md).
- https://github.com/bevry-vibes/skills/blob/main/plans.md — **applies.** Plans and their prompt companions live in `.plans/`.
- https://github.com/bevry-vibes/skills/blob/main/cloudflare.md — **applies.** Cloudflare Workers deployment with static assets and a module Worker. Pages is deprecated.
- https://github.com/bevry-vibes/skills/blob/main/build.md — **does not apply.** This project ships a web service, a CLI, and static data. It has no macOS app packaging or login items.
- https://github.com/bevry-vibes/skills/blob/main/automate.md — **does not apply.** This project has no macOS UI automation.
- https://github.com/bevry-vibes/skills/blob/main/emdash.md — **does not apply.** This project does not use EmDash.
- https://github.com/bevry-vibes/skills/blob/main/python.md — **does not apply.** All project code is JavaScript on Node and Cloudflare Workers.
- https://github.com/bevry-vibes/skills/blob/main/powershell.md — **does not apply.** This project has no PowerShell scripts.
- https://github.com/bevry-vibes/skills/blob/main/zig.md — **does not apply.** This project has no Zig code.

## Project rules

- Use RPL-1.5 for all project-authored works. Add `// SPDX-License-Identifier: RPL-1.5` (or the comment syntax of the format) to authored code and markup files.
- Keep the taxonomy in `src/api.mjs` and `src/classify.mjs` aligned. Invariants must pass in `npm test` and `npm run check`.
- Put curated licence overrides and non-SPDX records in `data/overrides.mjs`. Never edit generated JSON files in `public/api/` or `data/licenses.json` by hand.
- Run `npm run sync` only when refreshing the upstream SPDX snapshot in `data/spdx-source.json`. Commit the refreshed snapshot and the regenerated outputs in the same commit.
- Keep prose in ASD-STE100 style: International English, short active sentences, no contractions, no hard wrapping.
- Verify the deployment at https://commons.bevry.me after every deploy. Check `/llms.txt`, `/`, `/opensearch.xml`, `/search?q=GPL`, `/api/v1/license/MIT`, and `/api/v1/copyfarleft.json`.
