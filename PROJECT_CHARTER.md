# Project Charter — The Open Frontier

**Status:** Phase 0 (foundation). Not yet approved for publication or deployment.
**Tagline:** Intelligence belongs to everyone.
**Domain:** `theopenfrontier.org` (registered; no production DNS or public deployment yet)
**Repository:** `hmarquardt/the-open-frontier`

## 1. Mission

The Open Frontier is an independent editorial publication and AI governance research
observatory. It documents who shapes the rules governing frontier artificial
intelligence, who benefits from those rules, and who is excluded — and it publishes the
evidence behind every claim, including evidence that contradicts its own hypotheses.

## 2. Founding conviction

> Artificial intelligence should democratize power, not concentrate it.

This is the project's stated conviction, not a finding. It is disclosed on the home page,
in the editorial policy, and in the funding disclosure, so that a reader can discount for
it deliberately rather than discover it accidentally.

## 3. What the project investigates

1. Regulatory capture — rules written by, or on behalf of, the parties they govern.
2. Institutional influence — consultation, funding, personnel movement, access.
3. Barriers to innovation — compliance costs that fall hardest on new entrants.
4. Concentration of technological power — capability, compute, distribution, licensing.
5. Constraints on research freedom — publication review, measurement limits, licence terms.

## 4. Editorial philosophy (declared)

The owner has established an **effective accelerationist (e/acc)** editorial philosophy,
emphasising technological progress, scientific freedom, individual agency, open
competition, decentralisation, and broadly accessible intelligence. The project treats
concentration of technological power as the more urgent risk, and views plural, capable,
independent actors as safer than a small number of gatekeepers — including gatekeepers
who claim to act in the public interest.

**This philosophy determines what the project investigates. It does not determine what the
project may conclude.** Section 6 defines the structural constraints that keep that
distinction real rather than rhetorical.

## 5. Epistemic commitments

The project maintains a strict separation between four different kinds of statement:

| Kind                     | Where it lives              | How it is marked                               |
| ------------------------ | --------------------------- | ---------------------------------------------- |
| Documented evidence      | Evidence Library records    | Tier + verification status + revision trail    |
| Attributed statements    | Claims with evidence        | `attributed_statement`                         |
| Analytical hypotheses    | Dossier items and analysis  | `research_hypothesis` + required settling test |
| Editorial interpretation | Articles and analysis prose | `editorial_interpretation` + epistemic note    |

Additionally, `disputed_claim` records contestation, and `unknown` records a documented
gap. There is no seventh category and no "miscellaneous" bucket.

### 5.1 Non-negotiable rules

- **No fabrication.** Missing information is recorded as `unknown` with the document
  still required. Nothing is estimated, inferred, or filled in for presentation.
- **No inferred coordination.** Shared funding, shared employment, shared conference
  stages, and shared ideology are never treated as evidence of coordinated action. The
  relationship vocabulary has no type capable of expressing that inference, and a
  `documented` relationship requires a primary source.
- **No self-assigned authority.** An evidence record's tier derives from the kind of
  artefact it is. A social media post can never be `verified_primary`.
- **No silent edits.** Every record carries a revision trail; corrections are dated and
  the original claim remains visible.
- **No unequal standards.** The same eleven record types and the same evidence bar apply
  to every company and institution, regardless of editorial sympathy.

## 6. Structural constraints (enforced, not aspirational)

The commitments in section 5 are enforced by software in this repository:

- 11 Zod schemas reject unknown fields, impossible dates, and internally contradictory
  records at build time.
- Cross-record integrity checks reject dangling citations and unresolvable entity references.
- Evidentiary rules reject a `verified_fact` or a `documented` relationship that lacks a
  primary-tier source.
- Dossier rules reject an item marked `documented` with no evidence, and any hypothesis or
  `unknown` with no stated settling test.
- Money rules reject an undisclosed amount without an explanatory note, so "unknown" can
  never be rendered as zero.
- 55 unit tests plus 17 build and browser checks run in CI.

If a rule is weakened, a test fails. That is the point.

## 7. Independence and funding

- Advertising is not currently accepted. Any future arrangement requires owner approval, clear
  identification, and separation from editorial content. Paid favourable coverage and undisclosed
  sponsored content are prohibited without exception.
- No funder reviews a piece before publication, receives an early copy, or is granted an embargo.
- Every funding relationship — founder capital, donations, sponsorships, grants, in-kind support — is
  recorded in the version-controlled funding registry and rendered at `/funding/`, with its amount,
  period, purpose, independence terms and stated conflicts.
- A contributor who is also a subject of coverage is a potential conflict of interest, not a
  disqualification: the relationship requires a recorded conflict review with documented safeguards,
  page-level disclosure, and explicit owner approval before funds are held.
- Conflicts of interest are disclosed in the funding registry **and** in the relevant piece.

At the time of writing the publication is **entirely founder-funded** and holds no external
support. It is open to future donations and sponsorships from compatible individuals and
organisations, subject to [FUNDING_POLICY.md](FUNDING_POLICY.md) and to explicit approval of each
individual arrangement by the owner. Approving the policy does not approve any specific arrangement.

The mechanism is structural rather than promissory: a funding record that does not state its
independence terms, the prohibitions the funder accepts, and any overlap with covered subjects fails
schema validation, and the build stops. See `src/schemas/funding.ts`.

## 8. Scope boundaries for Phase 0

**In scope:** repository foundation, research schemas, editorial and methodological
policy, page structure, design system, quality automation, documentation.

**Out of scope until owner authorization:** production DNS changes, public deployment,
purchase of additional domains or services, analytics site registration, and any content
asserting unverified facts about third parties.

## 9. Governance and review gates

| Gate                  | Requirement                                                              |
| --------------------- | ------------------------------------------------------------------------ |
| Phase 0 review        | Owner reviews this repository, the policies, and the local preview       |
| Content publication   | Every article passes schema validation; every fact has evidence          |
| Production deployment | Explicit owner authorization; the deploy workflow is disabled by default |
| Corrections           | Published with a date and a revision entry; the original is retained     |

## 10. Success criteria for Phase 0

1. The repository builds a complete static site with zero errors.
2. Every schema is validated by tests that fail if a rule is weakened.
3. Empty sections render informative, honest states rather than fabricated records.
4. The site passes metadata, link, accessibility, contrast, overflow and secret checks.
5. Deployment remains explicitly gated and disabled.
6. Documentation states the current state honestly, including what is missing.

## 11. What this charter does not claim

This charter does not claim that the publication is already trustworthy. Trust is earned by
publishing work that survives checking. Phase 0 establishes the machinery that makes such
work possible and refuses to publish findings until documents have actually been read.
