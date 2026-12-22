# Approval packet — The Case for Acceleration

**Prepared:** 22 December 2026  
**Status:** Pending owner editorial approval and separate release authorization. Not merged to `main`; not deployed.  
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

Additional stable anchors: `#legal-matrix`, `#regulatory-timeline`, `#funding-flows`, `#proposals`, `#charts`.

Each evidence card has a stable anchor `#EV-####`.

## 2. Research findings and limitations

- The December 22, 2026 White House Super Intelligence Force legal memorandum was **not located in primary form**. Associated Press (syndicated via Business Standard) and Washington Examiner reported its existence and contents, including that it had not been publicly released as of Tuesday morning. Those records are classified as `news_report`, `verified_secondary`, and feature claims about the memorandum are `attributed_statement` or `unknown`. The primary memorandum is a listed limitation and the basis for a separate verification-queue editorial candidate.
- The enforcement record is documented from primary agency pages: FTC Operation AI Comply and DoNotPay proposed order, EEOC iTutorGroup settlement, FCC Declaratory Ruling FCC 24-17, SEC Delphia/Global Predictions settlement, FTC Rite Aid proposed order, FTC AI-partnerships 6(b) staff report, DOJ Super Intelligence Task Force and compliance guidance, and California AG v. OpenAI filed allegations.
- Effective altruism / Coefficient Giving findings rely on the funder’s own pages and recipient pages, with the $50 million MAISI figure explicitly attributed to BetaKit because MAISI’s own site records a $10 million first installment. No direct funding or coordination link between frontier AI developers and Coefficient Giving was established; the feature says so.
- Corporate proposals are compared from the companies’ own published documents. Differences in release/approval authority, independent evaluation, embedded evaluators, thresholds and open-weight positions are attributed to the documents. Regulatory-capture and competitive consequences are labelled hypotheses or editorial interpretation, not findings.
- Benefits are separated into observed results (RCTs, clinical trial, adoption/investment data, accessibility qualitative study) and forecasts (IMF). Counterarguments include company-reported incidents, the International AI Safety Report 2026, RAND's null bioweapon red-team result, learning harm, developer slowdown and the Stanford young-worker employment gap.

## 3. Source audit

- Existing corpus evidence reused: 10 records (`EV-0003`, `EV-0004`, `EV-0019`, `EV-0020`, `EV-0021`, `EV-0022`, `EV-200000`, `EV-200010`, `EV-200011`, `EV-200012`).
- New evidence records added to `src/data/evidence.json`: 50 records (`EV-900001`–`EV-900050`).
- Primary/secondary breakdown of new records: 47 primary-tier (`primary_document`, `public_record`, `regulatory_filing`, `corporate_statement`) and 3 secondary-tier (`news_report`: `EV-900001`, `EV-900002`, `EV-900024`).
- New verification statuses: `EV-900001`, `EV-900002` are `verified_secondary`; `EV-900024` is `attributed`; all other new records are `verified_primary` except where explicitly noted in the record.
- Feature cites 60 evidence records in total (50 new + 10 reused).
- Evidence records preserve primary source URLs, publication/retrieval dates, neutral summaries, verification notes and archive URLs where available. Where live FTC/SEC pages returned 404 or refused automated requests during retrieval, archived Wayback snapshots were used and noted in the record.

## 4. Right of reply

**Status:** drafts prepared for owner review; **not sent**. See `editorial/research/case-for-acceleration/right-of-reply-drafts.md`.

Recipients drafted: Anthropic, OpenAI, Microsoft, Meta and Coefficient Giving. The feature labels allegations as allegations, attributes corporate positions and does not assert intent or coordination. The separate news candidate makes no adverse claim about a named private institution.

## 5. Immediate news candidate (verification queue)

- Candidate: **AI Is Not Operating in a Legal Vacuum**
- Draft PR: https://github.com/hmarquardt/the-open-frontier/pull/45
- Branch: `editorial/ai-not-operating-in-legal-vacuum`
- Input commit: `1758fbfc1da30ff364918ae029001febc5245bfb`
- Disposition: `verification_queue` (not a cleared news dispatch) because the December 22 memorandum was not located in primary form. The candidate includes verified primary enforcement facts, attributed reporting and explicit unknown claims for the memorandum text and legal sufficiency question.
- Local validation: `validate()` and `prepare()` from `scripts/editorial/import.mjs` passed; generated article, evidence, review packet and 1200×630 social card.
- Editorial intake workflow validate job completed successfully; owner review packet is generated by the intake workflow on the draft branch. No merge or deployment.

## 6. Validation evidence

- `npm ci`: completed; 458 packages installed, 8 audit findings reported by npm (not fixed here).
- `npm run verify:all`: passed after final formatting:
  - Prettier format check passed
  - ESLint passed
  - `astro check`: 0 errors, 0 warnings, 0 hints
  - Node tests: 229 passed, 0 failed (including 10 new feature tests)
  - Astro build: 46 pages built, including `/case-for-acceleration/`
  - `check-build`: 18/18 static checks passed (metadata, headings, CSP/no inline script, links, sitemap, RSS, 29 social images, secrets)
- `npm run check:browser`: 10/10 rendered checks passed:
  - zero horizontal overflow: 6 widths × 16 routes, both appearances
  - WCAG AA contrast from computed styles (both appearances)
  - zero console errors; 404 status; focus ring; 44px targets
  - feature-specific check: no-JS fallback (9 sections, 60 citations, hidden filter controls), filter/search behavior with JS, and `#EV-900001` deep-link auto-open
  - civic checks and draft exclusion passed
- Screenshots: `artifacts/screenshots/case-for-acceleration-desktop.png` (1440px full page), `artifacts/screenshots/case-for-acceleration-mobile-nojs.png` (390px full page, JavaScript disabled), plus the existing site screenshot matrix in `artifacts/screenshots/`.
- `npm run social:cards`: authoring step run; only `public/social/og-case-for-acceleration.png` (1200×630) was added. Regeneration altered unrelated existing PNG bytes on this machine, so those unrelated changes were reverted and only the new card was committed.
- Draft isolation: the candidate JSON lives only in `intake/ai-not-operating-in-legal-vacuum.json` on the candidate branch; not present in `src/content/articles`, `dist/`, RSS, sitemap or social cards. The feature branch is an unmerged implementation PR; the page renders a "Draft for owner review" label.

## 7. Proposed public URLs and anchors

- Canonical feature URL: `https://theopenfrontier.org/case-for-acceleration/`
- Section anchors: `#overview`, `#existing-law`, `#effective-altruism`, `#regulatory-capture`, `#benefits`, `#cost-of-delay`, `#counterarguments`, `#principles`, `#evidence`
- Sub-anchors: `#legal-matrix`, `#regulatory-timeline`, `#funding-flows`, `#proposals`, `#charts`
- Individual evidence deep links: `https://theopenfrontier.org/case-for-acceleration/#EV-900001` (etc.)

## 8. Distribution copy (for manual posting only)

Prepared in the final approval response; no social posting or API calls made.
