# Phase 0 Report — Project Foundation

> **Operational note, December 11, 2026.** The December 10 production infrastructure release serves a full-commit version manifest over HTTPS. The Civic Response feature and its congressional transition workflow are on `main` (merged from `feature/civic-response`, with the shortcut-contrast fix). A usability correction that moves the feature into the primary navigation and into the legislation pages is open for owner review and has not been merged or deployed. Earlier phase notes below describe the state at the time.

**Project:** The Open Frontier — independent publication and AI governance research observatory
**Phase:** 0 (foundation) — **STOPPED AT OWNER REVIEW GATE**
**Date:** 2026-12-09
**Domain:** `theopenfrontier.org` (registered; no production DNS or deployment)
**Deployment status:** disabled by design, verified below

---

## 1. Repository and branch

| Item                 | Value                                                             |
| -------------------- | ----------------------------------------------------------------- |
| Repository           | `hmarquardt/the-open-frontier` (public, created for this project) |
| Branch               | `main`                                                            |
| Commit               | see the commit that adds this report (`git log -1 --format=%H`)   |
| Local path           | `/Users/hmarquardt/the-open-frontier`                             |
| Merged to production | no — nothing is deployed                                          |

The repository was empty except for a prior domain-registration record
(`docs/domain-registration.md`), which is retained and still accurate.

## 2. Architecture decisions

| Decision           | Choice                                                    | Principal alternative rejected                                  |
| ------------------ | --------------------------------------------------------- | --------------------------------------------------------------- |
| Rendering          | Astro 5 static generation, zero runtime                   | SSR (Next/Nuxt) — server for never-changing documents           |
| Client JS          | none except one optional 3 KB analytics file              | islands/framework — nothing in Phase 0 is interactive           |
| Research data      | version-controlled JSON + Zod, validated at build         | database/CMS — loses reviewable diffs and adds an admin surface |
| Editorial content  | Markdown through Astro content layer                      | JSON body fields — worse for prose                              |
| Styling            | hand-authored CSS with tokens (~1.1k lines total)         | Tailwind / component library — generic dashboard aesthetic      |
| Sitemap/robots/RSS | hand-written endpoints                                    | plugins — unreviewable output drift                             |
| Social cards       | committed 1200×630 PNGs, generated at authoring time      | build-time raster — non-deterministic fonts                     |
| Tests              | Node built-in `node:test` running TypeScript directly     | Vitest/Jest — extra dependency for the same result              |
| Type checking      | `astro check` with strict TS + `noUncheckedIndexedAccess` | loose TS — defeats the point                                    |

Full rationale in [ARCHITECTURE.md](ARCHITECTURE.md).

## 3. Directory structure

```
src/config      site identity, nav, canonical URL helpers
src/schemas     11 record schemas + primitives + article frontmatter
src/data        12 validated dataset envelopes (dossier, sources, 10 empty collections)
src/lib         corpus parse, referential integrity, evidentiary rules, vocabulary, routes
src/components  BaseHead, SiteHeader, SiteFooter, BrandMark, ClaimChip, EmptyState
src/layouts     BaseLayout.astro (single shell)
src/styles      tokens.css, global.css
src/content     articles/*.md (3 published)
src/pages       20 route files -> 27 built pages
public          assets/analytics.js, social/*.png (4 committed cards)
scripts         generate-social-cards, check-build, check-browser
tests           3 suites, 55 tests
.github         ci.yml (validation), deploy.yml (disabled)
docs            deployment.md, domain-registration.md, screenshots/
```

## 4. Research schemas

Eleven record types, each a strict Zod object that rejects unknown fields:

`organization` · `person` (with public institutional roles) · `legislation` ·
`corporate_policy` · `financial_disclosure` · `grant_or_investment` · `relationship` ·
`research_restriction` · `regulatory_event` · `evidence_record` · `article`.

Supporting vocabulary: `dossier_item` (declared inquiries) and source-registry entries.

Evidence records carry a stable identifier (`EV-####`), publisher, source URL (https only),
publication date, **retrieval date**, verbatim quote or neutral summary, verification status,
archive URL, related records, and a **revision trail** starting at revision 1 and strictly
increasing. Relationships carry an explicit type from a closed 15-value vocabulary, an
assertion level, corroboration level, **applicable dates**, and at least one evidence record.

### Rules enforced mechanically (not just documented)

1. Tier is derived from artefact kind — a `news_report` or `social_media_post` **cannot** be
   `verified_primary`. The parse fails.
2. A `documented` relationship cannot rest on a single secondary source, and must include at
   least one primary-tier source (cross-record check).
3. A `verified_fact` claim must rest on a primary-tier source.
4. Hypotheses and `unknown` claims must state what would settle them.
5. A dossier item cannot be `documented` with zero evidence.
6. An undisclosed amount requires an explanatory note; zero never means unknown.
7. Revision trails cannot skip numbers or move backwards in time.
8. Conclusive language ("proves", "confirmed") is rejected on non-documented relationships.
9. The relationship vocabulary contains **no** type for ideology, affinity or coordination —
   asserted by a test.

## 5. Test counts and results

| Suite                        | Scope                                                                      | Count  | Result               |
| ---------------------------- | -------------------------------------------------------------------------- | ------ | -------------------- |
| `tests/schema-rules.test.ts` | Schema invariants, evidence tiers, relationships, money, dossier, articles | 30     | pass                 |
| `tests/corpus.test.ts`       | Real committed corpus + synthetic fixtures proving checks fire             | 18     | pass                 |
| `tests/content.test.ts`      | Committed Markdown, frontmatter, vocabulary coverage                       | 13     | pass                 |
| **Total**                    |                                                                            | **55** | **55 pass / 0 fail** |

Static build validation: **11/11 pass** (metadata, analytics absence, internal links, insecure
links, robots, sitemap, RSS, social image dimensions, referenced images, secrets, `.env`).
Rendered browser validation: **6/6 pass** at 6 widths × 12 routes (overflow, contrast, console,
404 status, focus rings, 44px targets).
Typecheck: 0 errors, 0 warnings (51 files). Lint: 0 problems. Format: clean.

## 6. Screenshots and local preview

Committed screenshots (900px wide, `docs/screenshots/`): `home-desktop.png`,
`home-mobile.png`, `evidence-library.png`, `influence-map.png`, `article.png`, `focus.png`.

Local preview:

```sh
npm install
npm run dev        # http://localhost:4321
# or, to review exactly what ships:
npm run build && npm run preview
```

Regenerate screenshots and the full rendered check suite:

```sh
npm run build && npm run check:browser   # writes artifacts/screenshots/ at 6 widths
```

Routes available for review: `/`, `/ledger/`, `/ledger/<slug>/`, `/dossier/`,
`/dossier/<id>/`, `/evidence-library/`, `/legislation-tracker/`, `/follow-the-money/`,
`/influence-map/`, `/research-freedom/`, `/regulatory-analysis/`, `/briefings/`,
`/methodology/`, `/about/`, `/corrections/`, `/funding/`, plus `/404/`, `/rss.xml`,
`/robots.txt`, `/sitemap.xml`.

## 7. Security and deployment-gate verification

| Check                                      | Result                                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Secrets in build output                    | 0 matches for Cloudflare/AWS/GitHub/key patterns                                                    |
| `.env` files in `dist/`                    | none                                                                                                |
| Real credentials committed                 | none — `.env.example` contains only an empty public analytics id                                    |
| Analytics emitted                          | **none**: no `PUBLIC_CFLAB_SITE_ID` configured, so no script tag anywhere                           |
| 404 page                                   | HTTP 404, `noindex`, no canonical, no analytics                                                     |
| Production deploy workflow                 | `deploy.yml` has no push trigger, no secrets, no deploy command, and a job-level `if: ${{ false }}` |
| Other repositories / infrastructure        | unmodified (read-only inspection of the Elastic Banana repo)                                        |
| Domains or paid services purchased         | none during Phase 0                                                                                 |
| Adapter or Cloudflare credentials in build | none                                                                                                |

Deployment remains gated. Phase 0 approval is not deployment approval.

## 8. Unresolved questions and blockers

1. **Evidence collection has not started.** All 9 dossier items are `not_started`; there are
   0 evidence records. This is the intended Phase 0 state, and it means nothing on the site is
   currently a finding.
2. **Two named subjects in the dossier brief could not be verified from this environment** —
   "Anthropic's November 30, 2026 frontier pacing proposal" and the "December 8, 2026
   cryptography usage-policy changes". The dossier records these as _questions to be answered
   from primary documents_, not as facts. Phase 1 WP-1.2 resolves the second.
3. **California AB 1 / SB 27 numbering was not confirmed.** Dossier item 3 deliberately does not
   assert bill numbers, session, or status until the official record is read.
4. **Analytics is unregistered.** A CFLab site id is required before any measurement; the
   integration is implemented and tested to be inert without one.
5. **No hosting target decided.** Pages vs Worker+assets affects headers, redirects and
   rollback; deferred to owner authorization.
6. **Social card regeneration is machine-dependent** (host font resolution). Documented
   honestly in DESIGN_SYSTEM §6; the committed PNGs are what ship.
7. **Relationship graph is a table, not a graph.** An accessible visualisation needs a design
   decision about non-visual equivalents.
8. **Funding page wording** states the publication is founder self-funded with no external
   funders. The owner should confirm that wording before public deployment.

## 9. Recommended Phase 1 work packages

Full detail in [ROADMAP.md](ROADMAP.md). Priority order:

1. **WP-1.1** Source acquisition + archival workflow (register the 7 missing publishers).
2. **WP-1.2** Dossier item 4 — cryptography usage-policy change, from primary documents.
3. **WP-1.3** Dossier item 3 — California AB 1 / SB 27 from the official legislative record.
4. **WP-1.4** Analytics registration (owner authorization required).
5. **WP-1.5** Comparative baseline of other major developers (dossier item 9).
6. **WP-1.6** Accessible Influence Map visualisation as a single isolated island.
7. **WP-1.8 / WP-1.9** Canonical-host Worker and deployment enablement — both require separate
   explicit owner authorization.

## 10. What this report does not claim

- It does not claim any finding, any verified evidence, or any completed research.
- It does not claim a tested production deployment or a practised rollback.
- It does not claim that automated checks substitute for editorial judgement; §8 lists what is
  still unknown.
- Every number above comes from a command run against this commit; the commands are in §5 and
  §6 so they can be re-run.

## 11. CI verification (added after the first push)

The workflows are not decorative — they were run against the real repository:

| Run           | Result                                                                                  |
| ------------- | --------------------------------------------------------------------------------------- |
| `48202987651` | **failed** in `validate` — `node --test tests/` did not discover `*.test.ts` on Node 22 |
| `48203226673` | **passed** — both jobs green on Node 22 in GitHub Actions                               |

- `Validate (lint, types, tests, build, checks)` — 28s: formatting, lint, `astro check`, 55
  tests, build, 11 static checks.
- `Rendered verification (overflow, contrast, focus, targets)` — 49s: Chromium install, build,
  6 browser checks.

The failure was fixed in commit `210c3c1` by passing an explicit `tests/*.test.ts` glob.
`deploy.yml` was never triggered, because it has no push trigger.

This section exists because a workflow that has never run is a claim, not evidence.
