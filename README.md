# The Open Frontier

**Intelligence belongs to everyone.**

An independent editorial publication and AI governance research observatory. It documents who
shapes the rules for frontier AI, who benefits, and who is shut out — and it publishes the
evidence behind every claim, including evidence that contradicts its own hypotheses.

**Public site:** https://theopenfrontier.org/

The December 10 infrastructure release serves a full-commit version manifest and keeps draft candidates off the public site. The [GitHub intake contract](docs/editorial-intake.md) documents the draft review process, and the [autonomous editorial pipeline guide](docs/editorial-pipeline.md) covers durable state, scheduling, notifications, and recovery.

The design uses a hybrid editorial appearance by default — warm ivory reading surfaces inside a charcoal masthead and footer — with the original charcoal appearance available as a reading preference in the footer. [DESIGN_SYSTEM](DESIGN_SYSTEM.md) records the semantic tokens, the measured contrast in both appearances and the social-card family.

The [Civic Response guide](docs/civic-response.md) covers the reader journey from the Legislation Tracker to a bill-specific draft, the policy library, directory sources, client-side correspondence and optional editorial metadata. The hub is published at `/civic-response/` and labelled **Contact Your Legislators** in the primary navigation. The [January transition runbook](docs/congressional-transition.md) covers directory rollover and draft maintenance.

## What is in this repository

| Path                 | What it is                                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `src/schemas/`       | 11 research record schemas (Zod) + claim/evidence primitives                                                 |
| `src/data/`          | The validated JSON corpus — currently 9 dossier items, 14 registered source publishers, 147 evidence records |
| `src/lib/`           | Corpus loading, referential + evidentiary integrity checks, published vocabulary                             |
| `src/pages/`         | 20 routes: home, The Ledger, dossier, evidence library, trackers, methodology, 404, RSS, robots, sitemap     |
| `src/styles/`        | The design system (tokens + rules), hand-authored, no framework                                              |
| `scripts/`           | Social card generator, static build validator, browser verifier                                              |
| `tests/`             | Tests for schema rules, corpus integrity, content, vocabulary and the design tokens                          |
| `.github/workflows/` | Validation, editorial intake and gated production deployment                                                 |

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
npm test              # unit tests, no build required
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

The production workflow attempts a Worker release after successful CI on main or manual dispatch. Obtain separate owner authorization before merging release changes. See [deployment](docs/deployment.md). Current corpus counts come from `node scripts/corpus-metrics.mjs`.
