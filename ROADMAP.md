# Roadmap — The Open Frontier

**Current phase:** Phase 0 complete (foundation). Awaiting owner review.
**Deployment status:** gated and disabled. Nothing is published to production.

## Phase 0 — Foundation ✅

Delivered: repository, research schemas with machine-enforced rules, editorial and
methodological policy, 20 routes with honest empty states, design system, social card
pipeline, 55 unit tests, 11 static build checks, 6 browser checks, CI, full documentation.

Not delivered by design: any finding, any verified evidence record, any production
deployment, any analytics registration, any additional domain or paid service.

## Phase 1 — First evidence cycle (proposed)

The goal of Phase 1 is to convert **two** dossier items from `not_started` to `documented`
with real primary documents — not to fill the site with records.

### WP-1.1 — Source acquisition and archival workflow

Register the missing publishers (IRS TEOS, CA SOS, FEC, PACER, EU/UK regulators). Define the
archive step (single approved archiving service, recorded in `archiveUrl`). Acceptance: the
seven publishers in SOURCE_REGISTRY §3 are registered or explicitly deferred with a reason.

### WP-1.2 — Dossier item 4: cryptography usage-policy change

Retrieve the current and prior acceptable-use text, produce a real diff, record it as a
`corporate_policy` + `research_restriction`, and answer the three dossier questions.
Acceptance: ≥ 2 primary evidence records, a dated policy record, and a research-freedom entry.

### WP-1.3 — Dossier item 3: California AB 1 and SB 27

Retrieve the official bill pages, record bill number, session, status and status date, sponsor
lists and key provisions. Acceptance: at least one `legislation` record per bill with ≥ 1
primary evidence, `lastVerified` set, and tracker rows live.

### WP-1.4 — Analytics registration (requires owner authorization)

Register `theopenfrontier.org` (and `www` if used) in CFLab, set `PUBLIC_CFLAB_SITE_ID`, then
verify: script emitted only on indexable pages, inert on 404 and previews, UTM captured,
canonical clean. Acceptance: `check-build` analytics assertions pass with a real site id.

### WP-1.5 — Comparative baseline (dossier item 9)

Record the public frontier-policy positions of at least four major developers using the same
schema, so the AB 1 / SB 27 analysis is comparative rather than single-subject.

### WP-1.6 — Influence Map visualisation

An accessible relationship graph as a single isolated island: keyboard-navigable, textual
fallback table, no colour-only encoding, zero JS on article pages. Acceptance: browser suite
extended to cover the island; reduced-motion and no-JS both usable.

### WP-1.7 — Search and filtering

Static, client-side filtering over the evidence library (type, publisher, date, verification
status) with a no-JS fallback. Must not exceed a documented JS budget.

### WP-1.8 — Canonical host + security headers Worker

A Worker for `www → apex` and `http → https` redirects plus CSP/HSTS. Requires owner approval
since it touches Cloudflare infrastructure. Acceptance: `check-live` verifies headers and
redirects; rollback documented.

### WP-1.9 — Deployment enablement (requires explicit owner authorization)

Wire the existing disabled workflow to Cloudflare Pages/Workers, add post-deploy commit-SHA
verification and rollback drill. **Not to be enabled without a separate, explicit approval.**

## Phase 2 — Sustained coverage (proposed)

- Briefings driven by dossier items reaching `documented`.
- Follow the Money populated from LDA/990/FEC filings with period-accurate comparisons.
- Corrections log with at least the workflow exercised end-to-end on a synthetic dispute.
- Quarterly methodology review: are the rules still the right rules?

## Phase 3 — Open research infrastructure (provisional)

- Publish the schemas as a versioned package so other researchers can submit records.
- Public evidence-API (read-only) over the corpus.
- Data export (JSON + CSV) with stable identifiers.

## Gates that must not be bypassed

| Gate                                    | Requires                                                   |
| --------------------------------------- | ---------------------------------------------------------- |
| Any production deployment               | Explicit owner authorization, separate from Phase approval |
| Any new domain or paid service purchase | Explicit owner authorization with a stated cap             |
| Analytics activation                    | A registered CFLab site id, authorized by the owner        |
| Publishing a finding                    | ≥ 1 primary evidence record per fact-type claim            |
| Marking a dossier item documented       | Evidence records attached, tests passing                   |

## Explicit non-goals

- Becoming a breaking-news outlet.
- Aggregating other outlets' coverage as a product.
- Ranking individuals by perceived influence.
- Publishing any claim about a person's private life that is not documented in a public record.
