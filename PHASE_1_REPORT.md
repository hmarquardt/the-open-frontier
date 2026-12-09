# Phase 1 Report — Founding Research Dossier

**Branch:** `feat/founding-research-dossier` · **Base:** `90f8038` (Phase 0) · **Date:** 2026-12-09
**Status:** stopped at the Phase 1 review gate. **Nothing deployed, nothing published externally.**

---

## 1. Record counts by schema

| Schema                 | Records                        |
| ---------------------- | ------------------------------ |
| `evidence`             | 18                             |
| `organization`         | 16                             |
| `person`               | 7                              |
| `legislation`          | 2                              |
| `corporate_policy`     | 2                              |
| `financial_disclosure` | 1                              |
| `grant_or_investment`  | 2                              |
| `relationship`         | 8                              |
| `research_restriction` | 1                              |
| `regulatory_event`     | 1                              |
| `dossier_item`         | 9 (5 documented, 4 collecting) |
| `sources` (registry)   | 14                             |
| Articles               | 9 published (6 new this phase) |

## 2. Primary vs secondary sources

- **Primary-tier evidence: 15** of 18 — corporate statements, research posts, official legislative and
  agency announcements, and a nonprofit's own research note.
- **Secondary-tier: 2** — two social media posts (McCandlish, Amodei), both recorded as `attributed`.
- **Access failures: 2** — the leginfo bill pages, recorded as `unverified` with
  `accessRestricted: true`. These are primary-_kind_ artefacts we could not read.

## 3. Verification status and unresolved claims

| Status                        | Count |
| ----------------------------- | ----- |
| `verified_primary`            | 13    |
| `attributed`                  | 3     |
| `unverified` (access refused) | 2     |

**Unresolved claims: 11** — every dossier item carries at least one `unknown` claim with a stated
settling test. The three largest: the verbatim five principles, the statutory text of either
California bill, and any lobbying or grant figure.

## 4. Findings supported by primary evidence

1. Amodei published "We Must Pace the Frontier, Part 2" (Nov 2026), proposing legislative principles
   and describing blocking-based pacing already applied to frontier pretraining (EV-0001).
2. Anthropic's Usage Policy, effective 2026-12-08, prohibits using Claude to develop novel methods to
   break widely used cryptography "or to solve the mathematical problems its security relies on"
   (EV-0005, EV-0008).
3. Anthropic and OpenAI separately found weaknesses in widely used cryptography, reported them to the
   US government, and are not publishing methods or timelines (EV-0006).
4. Nine companies signed a joint statement supporting US government post-quantum migration guidance
   (EV-0007).
5. OpenAI published its pretraining perplexity series and proposed it as a shared pacing metric
   (EV-0012); Anthropic published its own loss curve and argued loss is an inadequate single gate
   (EV-0002); METR estimated OpenAI's loss fell 4–10x faster since early 2026 (EV-0013).
6. AB 1 (ASSURE Act) was introduced 2026-12-07 by Bauer-Kahan with Rivas and Padilla coauthoring,
   sponsored by Encode AI, Secure AI Project and AG Bonta (EV-0009, EV-0010).
7. SB 27 (Keeping Human Control of AI Act) was announced 2026-12-07, authored by Senator Becker and
   sponsored by AG Bonta, authorising CalOES to pace AI development (EV-0011).
8. Anthropic's IPO closed 2026-11-20: about $93.5bn gross, about $91.6bn to the company, plus a
   $26.0bn private placement to seven named purchasers (EV-0014).
9. Anthropic's board is elected by stockholders and by the Long-Term Benefit Trust; four trustees are
   named (EV-0015).

## 5. Evidence that challenges the investigative thesis

This is the most important section, and it is deliberately not empty.

- **Anthropic argues a stricter threshold would hurt it more than its competitors.** Its Responsible
  Scaling Officer states that most 2026 Claude models were trained below 1e26 FLOPs and that moving
  the line to 1e25 "would likely hit us _harder_ than most" (EV-0003). A firm seeking regulatory
  shelter rarely asks for a rule it says costs it more.
- **The bills contain explicit size carve-outs.** AB 1's strongest requirements apply only to "large
  frontier developers" spending more than $100M/year on frontier R&D (EV-0010); Anthropic's CEO reads
  the package as keeping "most startups" exempt (EV-0004).
- **The restriction is contractual, not state censorship.** The December cryptanalysis bar is a
  private usage-policy term with stated exceptions for adding encryption, non-cryptographic quantum
  algorithms and bug-fixing (EV-0005). No government mandate to restrict research was documented.
- **A due-process mechanism exists** in the comparable regime: OpenAI's usage policies provide an
  appeal route (EV-0016).
- **Public contestation exists** — replies to the CEO's post accused the company of gatekeeping
  (EV-0004). Recorded as evidence of contestation, not of intent.

## 6. Financial reconciliation

| Item                      | Value                       | Status                                                                   |
| ------------------------- | --------------------------- | ------------------------------------------------------------------------ |
| IPO gross proceeds        | about $93.5bn               | verified (issuer disclosure)                                             |
| Received by Anthropic     | about $91.6bn               | verified                                                                 |
| Private placement         | about $26.0bn, 7 purchasers | verified; per-investor split **undisclosed** (recorded `null`, not zero) |
| Aggregate incl. placement | about $119.5bn              | verified                                                                 |
| Lobbying expenditure      | -                           | **not obtained**                                                         |
| Political contributions   | -                           | **not obtained**                                                         |
| Charitable grants         | -                           | **not obtained**                                                         |

Earlier conversational estimates about lobbying, advocacy contributions, valuation and IPO proceeds
were treated as leads only and are **not reproduced** as facts anywhere in the corpus.

## 7. Legislative status and source verification

- AB 1: `introduced`, status date 2026-12-07, session 2027-2028. **Not law.**
- SB 27: `introduced`, status date 2026-12-07, session 2027-2028. **Not law.**
- Both records cite the recorded 403 refusal, so the corpus itself shows why provisions are quoted
  from sponsors' summaries rather than statute.
- Existing law cited for contrast (SB 53, enacted 2025) is characterised as the bills' authors
  describe it, not from the statute.

## 8. Tests, build and accessibility

| Gate                          | Result                                                      |
| ----------------------------- | ----------------------------------------------------------- |
| Unit tests                    | **82 pass / 0 fail** (was 55; +27 Phase 1 regression tests) |
| Typecheck (`astro check`)     | 0 errors, 0 warnings                                        |
| Lint / format                 | clean                                                       |
| Production build              | 33 pages                                                    |
| Static checks (`check:build`) | 11/11                                                       |
| Browser checks                | 6/6 at 6 viewport widths                                    |

New regression coverage: source classification (tier derivation, social posts attributed, access
failures unverified), financial integrity (null is not zero, positive amounts, reporting periods),
legislative status distinctions (no proposed bill presented as law), relationship attribution
(primary source required, `assertedBy` present, no coordination language), revision history,
editorial attribution (sources required for analysis and briefing), homepage counter accuracy, and
social metadata completeness.

## 9. Screenshots

`docs/screenshots/` holds the Phase 1 set: `home-desktop.png`, `home-mobile.png`,
`evidence-library.png`, `influence-map.png`, `article.png`, `focus.png`. Regenerate with
`npm run build && npm run check:browser`.

## 10. Estimated operating costs

| Item                                                  | Monthly                                    |
| ----------------------------------------------------- | ------------------------------------------ |
| Hosting (Cloudflare Pages free tier, static)          | $0                                         |
| Domain amortised (renewal $11.20/yr)                  | about $0.93                                |
| Analytics (CFLab, existing infrastructure)            | $0                                         |
| Monitoring (GitHub Actions cron, within free minutes) | $0                                         |
| Optional archival snapshots                           | $0-20                                      |
| **Total**                                             | **about $1/month, plus optional archival** |

The real cost is review time: roughly 30-60 minutes a week once monitoring is live. A monitor nobody
reads manufactures the appearance of vigilance, which is why it is not being switched on yet.

## 11. Deployment readiness and remaining blockers

Technically ready, editorially blocked. Deployment stays disabled.

1. Owner review of the six new articles.
2. Right of reply to named subjects - **not yet offered**, and required by our own editorial policy.
3. Owner confirmation of the founder-funded disclosure wording.
4. Written authorization to deploy (separate from Phase approval).
5. A rehearsed rollback.

Recommendation: Cloudflare Pages, static, no adapter, no new API token.

## 12. Explicit confirmation of non-publication

- No deployment was executed. `.github/workflows/deploy.yml` remains disabled and was never triggered.
- No production DNS was changed. The `theopenfrontier.org` zone has no site records configured by this phase.
- Nothing was published externally: no social posts, no email, no third-party submissions.
- No new API tokens were created, and no credentials were printed or committed.
- No other repository, Cloudflare resource or Elastic Banana property was modified.

## 13. Addendum — funding policy clarification (owner, 2026-12-09)

After the initial Phase 1 commit the owner confirmed the funding position and approved a policy in
principle. Delivered in response:

- **`FUNDING_POLICY.md`** (new): sponsorship and financial conflict-of-interest policy. Acceptance
  criteria, standard independence terms, prohibited terms, anonymity rules, refusal and return
  handling, personal-conflict disclosure, the approval workflow, and the Phase 1 exclusion of all
  payment and solicitation infrastructure.
- **`src/schemas/funding.ts`** (new) + **`src/data/funding.json`**: a version-controlled funding
  registry. One record per funding relationship, whatever its form (founder, individual donation,
  organisational donation, sponsorship, grant, in-kind). Adding a future contribution means adding a
  record — no architectural change.
- **`/funding/`** rewritten to render the registry rather than describe it, with each record showing
  amount or an explicit note, period, purpose, **basis** (`self_declaration` / `filing` / `receipt` /
  `third_party_report`), independence terms, prohibitions and a conflicts statement.
- **`EDITORIAL_POLICY.md` §5** and **`PROJECT_CHARTER.md` §7** updated; the `/funding/` page,
  `/data/funding.json` and the corpus now expose the registry.

Enforcement added:

| Mechanism                              | Effect                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Schema                                 | A funding record without independence terms, prohibitions or a conflicts statement fails validation; a basis stronger than a declaration requires cited evidence; an anonymous current donation must disclose its amount |
| 17 new tests (`tests/funding.test.ts`) | Registry integrity, schema rules, refusal of subject-funded contributions, and absence of payment infrastructure                                                                                                         |
| `check:build` (+2 checks)              | Fails if the built funding page contains any processor, form or checkout reference, and confirms the registry is published as data                                                                                       |
| Browser suite                          | `/funding/` added to the 13-route render sweep                                                                                                                                                                           |

Recorded status: founder-funded, `self_declaration`, disclosed 2026-12-09, **not independently
verified** — the page says so itself. Policy approved in principle; **no specific arrangement is
approved**, and no payment processing, donation form, pricing or solicitation was implemented.

Counts after this addendum: **99 unit tests**, 13 static checks, 6 browser checks over 13 routes.

## 14. Correction — funding policy revised on owner instruction (2026-12-09)

Two restrictions in the first funding implementation exceeded the approved policy. Both are
corrected here; everything else in the policy is preserved.

| #   | Removed                                                                      | Replaced with                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Categorical refusal of funding from any organisation in the research dossier | **Enhanced review**: a potential conflict of interest requiring a recorded conflict review, documented safeguards, page-level disclosure and owner approval. Not a disqualification                                                  |
| 2   | Permanent prohibition on advertising                                         | **Not currently accepted.** A future arrangement requires owner approval, clear identification and separation from editorial content. Paid favourable coverage and undisclosed sponsored content remain prohibited without exception |

Preserved unchanged: editorial independence terms, financial transparency, the prohibition on funder
veto and review rights, the prohibited-conditions list, refusal and return of funds, and owner approval
of each individual arrangement.

Added in this correction:

- **Schema** (`src/schemas/funding.ts`): `advertising` source kind; `separationTerms` (mandatory for
  advertising); `ConflictReviewSchema` (subject note, reviewer, date, safeguards, residual risk, owner
  approval); funding revisions now record the **evidentiary basis in force at that revision**.
- **Corpus rules** (`src/lib/corpus-funding-rules.ts`): subject funding without an approved review
  fails the build; unapproved contributions cannot be current or pledged; active advertising requires
  approval and separation terms.
- **Page-level disclosure** (`src/lib/funding-disclosure.ts`, `FundingDisclosure.astro`): the funding
  relationship is disclosed on article pages and dossier item pages that concern the contributor,
  resolved from the evidence graph rather than a hand-maintained list. Declined and returned offers
  are never presented as current relationships.
- **Historical preservation**: a basis upgrade must be recorded as a new revision. The original
  `self_declaration` stays visible; a record whose current basis disagrees with its newest revision
  fails validation.
- **Tests**: 38 funding tests (was 17), including subject-funding review rules, advertising
  separation and approval, basis-history preservation, page-disclosure resolution, and assertions
  that the funding page states the corrected policy.

No payment infrastructure, advertising system, sponsorship pricing or solicitation was implemented.
Counts after this correction: **120 unit tests**, 13 static checks, 6 browser checks over 13 routes.
