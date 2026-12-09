# The Open Frontier

**Intelligence belongs to everyone.**

An independent editorial publication and AI governance research observatory. It documents who
shapes the rules for frontier AI, who benefits, and who is shut out — and it publishes the
evidence behind every claim, including evidence that contradicts its own hypotheses.

- **Domain:** `theopenfrontier.org` (registered; production DNS and deployment not yet enabled)
- **Status:** Phase 0 complete — foundation only. No findings published, by design.
- **Editorial position:** disclosed effective accelerationism. See [PROJECT_CHARTER.md](PROJECT_CHARTER.md).

> **Production status (2026-12-09):** the code, editorial corrections and CI/CD pipeline are merged to
> `main`. The site is **not yet publicly live**: deployment awaits two Cloudflare repository secrets
> (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). See `PRODUCTION_LAUNCH_REPORT.md` for the exact
> five-minute sequence, and `docs/deployment.md` for the architecture, rollback and costs.

## What is in this repository

| Path                 | What it is                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/schemas/`       | 11 research record schemas (Zod) + claim/evidence primitives                                             |
| `src/data/`          | The validated JSON corpus — currently 9 open dossier items, 8 registered sources, 0 evidence records     |
| `src/lib/`           | Corpus loading, referential + evidentiary integrity checks, published vocabulary                         |
| `src/pages/`         | 20 routes: home, The Ledger, dossier, evidence library, trackers, methodology, 404, RSS, robots, sitemap |
| `src/styles/`        | The design system (tokens + rules), hand-authored, no framework                                          |
| `scripts/`           | Social card generator, static build validator, browser verifier                                          |
| `tests/`             | 55 tests for schema rules, corpus integrity, content and vocabulary                                      |
| `.github/workflows/` | CI (validate only) and a **disabled** deploy workflow                                                    |

Policy documents: [PROJECT_CHARTER](PROJECT_CHARTER.md) · [EDITORIAL_POLICY](EDITORIAL_POLICY.md) ·
[RESEARCH_METHODOLOGY](RESEARCH_METHODOLOGY.md) · [ARCHITECTURE](ARCHITECTURE.md) ·
[DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [SOURCE_REGISTRY](SOURCE_REGISTRY.md) · [ROADMAP](ROADMAP.md) ·
[PHASE_0_REPORT](PHASE_0_REPORT.md) · [AGENTS.md](AGENTS.md)

## Local development

Requires Node 22.18+ (the test runner executes TypeScript directly, which needs unflagged type
stripping). Node 22 LTS and Node 26 are both verified locally.

```sh
npm install
npm run dev          # http://localhost:4321
```

## Verification

```sh
npm run format:check  # Prettier
npm run lint          # ESLint (flat config)
npm run typecheck     # astro check, strict TS
npm test              # 55 unit tests, no build required
npm run build         # static build; fails if the corpus is invalid
npm run check:build   # 11 static checks over dist/
npm run check:browser # 6 rendered checks + screenshots in artifacts/screenshots/
```

`npm run verify:all` runs everything except the browser suite.

## How the integrity rules work

The schemas are the enforcement mechanism, not documentation. A few examples:

- An evidence record's **tier is derived from its artefact kind**, so a social media post can
  never be verified as primary evidence — the parse fails.
- A **`documented` relationship requires a primary source**; one secondary source is never
  enough. There is no relationship type for shared ideology or implied coordination.
- A **`verified_fact` claim needs a primary-tier source**, and any hypothesis or `unknown`
  must state what would settle it.
- An **undisclosed amount must carry a note**; zero is never used to mean "unknown".
- Every record has a **revision trail** that must start at 1 and never move backwards in time.

Run `npm test` to see each rule fail if it is weakened.

## Deployment

**Production deployment is gated and disabled.** `.github/workflows/deploy.yml` exists only to
document the gate: it has no trigger that can fire without an owner decision, no credentials,
and no deployment command. See [docs/deployment.md](docs/deployment.md).

## Current state, honestly

- 9 of 9 dossier items are `not_started`. **0 evidence records** have been collected.
- Every tracker, money table and influence entry is empty, and each says why.
- The three published pieces are statements of position and methodology. They assert nothing
  about any third party.
- No analytics is emitted: no CFLab site has been registered for this origin.

An empty research library is the accurate state of a publication that has not yet read the
primary documents. Fabricating entries to look productive would defeat the project's purpose.
