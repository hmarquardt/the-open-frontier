# Approval packet — The Case for Acceleration

**Prepared:** 22 December 2026  
**Status:** Initial-release scope authorised by owner; revised content prepared for exact-revision CI and release verification. Not yet merged or deployed.  
**Implementation branch:** `feature/case-for-acceleration`  
**Draft implementation PR:** https://github.com/hmarquardt/the-open-frontier/pull/46  
**Draft feature URL after approval:** `https://theopenfrontier.org/case-for-acceleration/`

## 1. What the feature is

A permanent research feature using the existing design system, corpus and epistemic labels. It contains eight sections plus a searchable evidence library:

1. `#overview` — executive overview and declared editorial position
2. `#existing-law` — existing laws, enforcement and legal authority matrix
3. `#effective-altruism` — effective altruism, longtermism, funding and institutional influence
4. `#regulatory-capture` — corporate proposals compared, competition and the capture hypothesis
5. `#benefits` — demonstrated benefits, with charts
6. `#cost-of-delay` — costs of delay and policy trade-offs
7. `#counterarguments` — strongest objections, incidents and unresolved questions
8. `#principles` — principles for responsible acceleration
9. `#evidence` — complete citation library with filters and deep links

Additional stable anchors: `#legal-matrix`, `#regulatory-timeline`, `#funding-flows`, `#proposals`, `#charts`, `#artwork`.

Each evidence card has a stable anchor `#EV-####`.

## 2. Initial release scope and limitations

The owner authorised release of independently cleared research, with materially adverse institutional claims held pending right-of-reply review. This revision retains the legal enforcement matrix (distinguishing official agency actions, settlements and filed allegations), funding disclosures, factual comparison of published corporate policy documents, open-weight competition, demonstrated benefits, cost of delay, independent counter-evidence, artwork and citation library. Named incident-specific claims, individual corporate capture interpretations and competitor allegations are withheld; the previous draft remains in the PR history at `4b9ffa29aec862f3320fcdd62abf0ae4885b92f3` for future editorial review. The complete primary White House memorandum was not located at retrieval and is not presented as verified primary evidence.

## 3. Source audit

- The release feature uses 57 evidence records and 76 labelled claims. 138 evidence records are in the public corpus (131 primary tier, 7 secondary tier). The three institution-specific incident evidence records EV-900013, EV-900014 and EV-900049 remain in the prior unmerged review revision rather than appearing in the initial release corpus.
- Preserved the main branch's canonical EV-261805 and all pre-existing evidence, without renumbering. No claim that affiliation or funding implies coordination is made.
- Source dates, attribution, verification notes, revisions and stable IDs are retained. Meta's policy record has a revision narrowing the public summary to its stated policy position.

## 4. Right of reply

**Initial release:** no materially adverse institutional claims requiring the outstanding requests are included. The release discusses the general competitive effects of policy design, not capture or motive findings about identifiable organizations. Incident-specific allegations and interpretations that require reply review remain held in the earlier draft. No correspondence has been sent; no response is implied. The outstanding drafts are preserved in the previous reviewed PR revision for a subsequent, separately cleared update.

## 5. Immediate news candidate (verification queue)

- Candidate: **AI Is Not Operating in a Legal Vacuum**
- Draft PR: https://github.com/hmarquardt/the-open-frontier/pull/45 — **closed without merging on 2026-12-22; branch and research history preserved.**
- Branch: `editorial/ai-not-operating-in-legal-vacuum`
- Input commit: `1758fbfc1da30ff364918ae029001febc5245bfb`
- Disposition: `verification_queue` (not a cleared news dispatch) because the December 22 memorandum was not located in primary form. The candidate includes verified primary enforcement facts, attributed reporting and explicit unknown claims for the memorandum text and legal sufficiency question.
- Local validation: `validate()` and `prepare()` from `scripts/editorial/import.mjs` passed; generated article, evidence, review packet and 1200×630 social card.
- Editorial intake workflow validate job completed successfully on input commit `1758fbfc1da30ff364918ae029001febc5245bfb`; the generated review packet was pushed by the bot at commit `cd4c8328b2c8af96b1a180c60569a1cd64134e3c`.
- Artwork update: commit `ae195a4685718ee8bc8938742250aa7a47dbc650` replaces `editorial/candidates/ai-not-operating-in-legal-vacuum/card.png` with the bespoke gavel illustration (1200×630 PNG). Because the intake workflow's owned-input guard rejects direct non-bot edits to generated candidate files, the workflow reports “Editorial edits found. Reconcile with the owner.” The candidate JSON is unchanged and still validates; owner reconciliation of this artwork-only edit is required before approval. No guard was bypassed.
- No merge or deployment.

## 6. Validation evidence from previous revision

The previously reviewed full draft passed all checks; the revised initial-release commit must pass the same validation and rendered browser checks before merge.

- `npm ci`: completed; 458 packages installed, 8 audit findings reported by npm (not fixed here).
- `npm run verify:all`: passed after merging `origin/main` and final formatting:
  - Prettier format check passed
  - ESLint passed
  - `astro check`: 0 errors, 0 warnings, 0 hints
  - Node tests: 234 passed, 0 failed (including 10 feature tests and 5 artwork tests)
  - Astro build: 52 pages built, including `/case-for-acceleration/` and the six December 18 dispatches
  - `check-build`: 18/18 static checks passed (metadata, headings, CSP/no inline script, 52 pages crawled, 211 absolute URLs, 42 sitemap URLs, 25 RSS items, 35 social images verified, secrets)
- `npm run check:browser`: 10/10 rendered checks passed:
  - full-page screenshot capture uses a 120 s timeout so the enlarged evidence library does not trip Playwright's 30 s default on slower CI runners
  - zero horizontal overflow: 6 widths × 16 routes, both appearances
  - WCAG AA contrast from computed styles (both appearances)
  - zero console errors; 404 status; focus ring; 44px targets
  - feature-specific check: no-JS fallback (9 sections, 57 citations, hidden filter controls), filter/search behavior with JS, and `#EV-900001` deep-link auto-open
  - civic checks and draft exclusion passed
- Screenshots: `artifacts/screenshots/case-for-acceleration-desktop.png` (1440px full page), `artifacts/screenshots/case-for-acceleration-mobile-nojs.png` (390px full page, JavaScript disabled), plus the existing site screenshot matrix in `artifacts/screenshots/`.
- `npm run social:cards`: earlier authoring step run; only the new card path is committed; unrelated regenerated PNG bytes were reverted.
- `npm run social:artwork`: generates the bespoke editorial illustration suite:
  - Flagship: `public/social/og-case-for-acceleration.png` (1200×630) and square `public/social/acceleration/case-for-acceleration-square.png` (1080×1080).
  - Six companions, each as 1200×630 and 1080×1080: existing laws, effective-altruism funding, regulatory capture, demonstrated benefits, cost of delay, principles.
  - Separate legal-vacuum card: `editorial/research/case-for-acceleration/artwork/ai-not-operating-in-legal-vacuum-1200x630.png` and square, copied to PR #45 candidate `card.png`.
  - Contact sheet: `editorial/research/case-for-acceleration/contact-sheet.png` (and `artifacts/screenshots/acceleration-contact-sheet.png`).
- Artwork checks: all canonical/social images are real PNGs at 1200×630 (or 1080×1080 square variants); companion files are individually downloadable from the feature page `#artwork` section.
- Draft isolation: the candidate JSON lives only in `intake/ai-not-operating-in-legal-vacuum.json` on the candidate branch; not present in `src/content/articles`, `dist/`, RSS, sitemap or social cards. The feature branch is an unmerged implementation PR; the revised page identifies its initial-release scope.

## 7. Proposed public URLs and anchors

- Canonical feature URL: `https://theopenfrontier.org/case-for-acceleration/`
- Section anchors: `#overview`, `#existing-law`, `#effective-altruism`, `#regulatory-capture`, `#benefits`, `#cost-of-delay`, `#counterarguments`, `#principles`, `#evidence`
- Sub-anchors: `#legal-matrix`, `#regulatory-timeline`, `#funding-flows`, `#proposals`, `#charts`, `#artwork`
- Individual evidence deep links: `https://theopenfrontier.org/case-for-acceleration/#EV-900001` (etc.)

## 8. Editorial artwork suite

All artwork is flat vector-raster illustration using the site's charcoal, ivory and amber print palette. No generic AI imagery, no generated imagery, no fabricated numbers. Each companion has a distinct metaphor:

| Asset                                                    | 1200×630                                                                | 1080×1080 square                                                      | Metaphor                                                                |
| -------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Flagship — The Case for Acceleration                     | `/social/og-case-for-acceleration.png`                                  | `/social/acceleration/case-for-acceleration-square.png`               | Ivory staircase ascending toward an amber horizon/sun                   |
| AI Is Not Operating in a Legal Vacuum (PR #45 candidate) | `editorial/candidates/.../card.png` / approval artwork copy             | approval artwork copy                                                 | Ivory gavel striking a sound block with amber impact burst              |
| Existing laws and enforcement                            | `/social/acceleration/existing-laws-1200x630.png`                       | `/social/acceleration/existing-laws-square.png`                       | Oversized ivory key with amber ring                                     |
| Effective altruism funding                               | `/social/acceleration/effective-altruism-funding-1200x630.png`          | `/social/acceleration/effective-altruism-funding-square.png`          | Source disc branching into documented funding channels                  |
| Regulatory capture and competition                       | `/social/acceleration/regulatory-capture-1200x630.png`                  | `/social/acceleration/regulatory-capture-square.png`                  | Portcullis and amber incumbent tower; a small outsider at the threshold |
| Demonstrated benefits                                    | `/social/acceleration/demonstrated-benefits-1200x630.png`               | `/social/acceleration/demonstrated-benefits-square.png`               | Open book rising into an amber sun                                      |
| Opportunity cost of delay                                | `/social/acceleration/cost-of-delay-1200x630.png`                       | `/social/acceleration/cost-of-delay-square.png`                       | Ivory-and-amber hourglass                                               |
| Principles for responsible acceleration                  | `/social/acceleration/responsible-acceleration-principles-1200x630.png` | `/social/acceleration/responsible-acceleration-principles-square.png` | Charcoal compass rose with amber north point                            |

**Contact sheet:** `editorial/research/case-for-acceleration/contact-sheet.png`.

## 9. Distribution copy (for manual posting only)

Prepared in the final approval response; no social posting or API calls made.
