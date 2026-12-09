# Funding, Sponsorship and Financial Conflict-of-Interest Policy

**Version:** 1.0 · **Approved in principle:** 2026-12-09 · **Applies to:** every contribution, from any source, at any time.
**Companion documents:** [PROJECT_CHARTER.md](PROJECT_CHARTER.md) §7 · [EDITORIAL_POLICY.md](EDITORIAL_POLICY.md) §5 · [src/schemas/funding.ts](src/schemas/funding.ts)

## 1. Current status

The Open Frontier is **entirely founder-funded**. It has no external financial supporters, no
advertising, no sponsors and no grants. The founder has confirmed this position, and it is recorded
as the first entry in the funding registry (`founder-capital`), declared on 2026-12-09.

This document exists because the project is **open to future donations and sponsorships** from
compatible individuals and organisations. The policy is approved in principle. **No specific
sponsorship, donation or grant is approved by this document**: each individual arrangement requires
explicit owner approval before acceptance.

## 2. Scope

This policy governs:

- money received (donations, sponsorships, grants);
- in-kind support (services, hosting, travel, accommodation, hardware, access);
- the editor's own financial interests and personal relationships, insofar as they bear on coverage;
- refusals and returns, which are recorded as carefully as acceptances.

It does not govern research methodology or editorial judgement, which are covered in
[RESEARCH_METHODOLOGY.md](RESEARCH_METHODOLOGY.md) and [EDITORIAL_POLICY.md](EDITORIAL_POLICY.md).

## 3. What we accept, and what we refuse

| Source                                         | Position     | Conditions                                                                                   |
| ---------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------- |
| Individual donations                           | **Accepted** | Under the standard independence terms in §5                                                  |
| Organisational donations                       | **Accepted** | Owner approval and conflict review required                                                  |
| Sponsorships                                   | **Accepted** | No editorial influence, no subject veto, disclosed                                           |
| Grants                                         | **Accepted** | Grant-funded work labelled in the affected articles (§7)                                     |
| In-kind support                                | **Accepted** | Valued and disclosed exactly like cash                                                       |
| Advertising, paid placement, sponsored content | **Refused**  | Never, under any terms                                                                       |
| Funding from a subject of investigation        | **Refused**  | Includes any organisation in the research dossier, and any parent, subsidiary or fund of one |
| Anonymous organisational support               | **Refused**  | A reader must be able to judge whose money is behind a finding                               |
| Support with editorial conditions attached     | **Refused**  | See §6                                                                                       |

## 4. Acceptance criteria

Before any contribution is accepted, all five tests must pass. A failure at any point means refusal,
and the refusal is recorded.

1. **Not a subject.** The contributor is not an organisation recorded in the dossier, and is not a
   parent, subsidiary, fund or advocacy vehicle of one.
2. **No conditions.** The contributor accepts the standard independence terms and proposes no
   editorial condition, embargo, right of review, or subject carve-out.
3. **Disclosable.** The contribution can be described publicly in full — amount, period, purpose and
   conflicts — without an exception beyond the anonymity rule in §8.
4. **No conflict undeclared.** Any overlap between the contributor's interests and our coverage is
   stated in the record, even where the overlap is judged harmless.
5. **Owner approves.** The owner approves that specific arrangement. Approval of this policy is not
   approval of any arrangement.

## 5. Standard independence terms

Every funding record must carry these terms, in substance, and they are enforced by schema — a record
without them does not validate and the build fails.

- Findings are published on the evidence, including findings the funder disagrees with.
- No funder reviews, approves, delays, or receives early sight of any article before publication.
- No funder receives an embargo, a draft, or advance notice of a piece's contents.
- Any future contribution is disclosed in the registry before or at the time it is received.
- The publication retains the right to return any contribution, at any time, for any reason.

## 6. Prohibited terms

We will not sign, accept, or honour an agreement that:

- gives a funder a veto, review right, or approval step over editorial content;
- specifies subjects that must or must not be investigated;
- requires a favourable, softened, or withheld finding;
- grants a right of reply beyond the standard offered to every subject;
- restricts disclosure of the contribution itself, its amount, or its independence terms;
- requires the funder to be described as a partner or supporter without that description appearing in
  the articles concerned.

Where such a term is proposed, the negotiation and the refusal are recorded in the registry record
with status `declined`.

## 7. Sponsor-funded work

Where a piece of work is funded by a specific sponsor or grant, the relationship is disclosed at the
top of each affected article, not only on the funding page. The disclosure names the funder, the
amount where disclosed, and states that the funder had no sight of the work before publication.

The same rule applies to research: a dossier item or evidence record produced with sponsor support
carries that support in its `revisions` summary and, where relevant, in its evidence records.

## 8. Anonymity

- **Individual donors** may ask not to be named. The contribution's existence, amount, period and
  purpose are still disclosed. Anonymity covers identity, not arithmetic.
- **Organisations** may not be anonymous. A reader must be able to judge whose money is behind a
  finding about institutional power.
- **No donor** may be anonymous where their identity is material to judging a finding. If naming them
  would compromise a source's safety, we publish the finding and forgo the money.

The schema enforces part of this: anonymous _current_ support must disclose its amount.

## 9. Refusals and returns

- A refused offer is recorded with status `declined` and no amount, so refusals are auditable.
- Money may be returned after acceptance if a conflict emerges or a condition is breached. A returned
  contribution is recorded with status `returned` and a revision entry explaining why.
- Returning money does not retract a published finding, and accepting money never creates one.

## 10. Personal financial conflicts

The editor discloses, in the registry and in the relevant piece:

- employment, consultancy, advisory roles and board seats;
- equity or financial interests in any organisation covered;
- personal relationships with people covered;
- travel, accommodation and hospitality accepted in the course of reporting.

A personal conflict is disclosed even where the editor believes it has no bearing on the work. The
reader decides whether it does.

## 11. Registry mechanics

- One JSON record per funding relationship in `src/data/funding.json`, validated by
  `FundingContributionSchema`.
- Each record carries: source kind, status, contributor, amount (or an explicit note explaining why
  it is undisclosed), period, purpose, **basis** (self-declaration, filing, receipt, or third-party
  report), independence terms, prohibitions, an explicit conflicts statement, disclosure date, and a
  revision trail.
- A basis stronger than `self_declaration` requires cited evidence; a self-declaration is labelled as
  such on the page and is never upgraded silently.
- The registry is rendered at `/funding/` and published as download-ready JSON at
  `/data/funding.json`, so the policy's effect is inspectable rather than described.

## 12. Approval workflow for a future contribution

1. Offer received and screened against §4.
2. Conflict review against every organisation in the dossier.
3. Proposed independence terms and prohibitions drafted, using §5 as the floor.
4. **Owner approves that specific arrangement**, in writing.
5. Registry record added with `status: pledged` or `current`, its basis, and a revision entry.
6. `npm test` and `npm run build` must pass: a record missing its terms fails validation.
7. Disclosure published at `/funding/` before or at the moment funds are received.

## 13. What this policy deliberately does not include

No payment processing, no donation form, no sponsorship pricing, no tiers or benefits, no
solicitation campaign, and no third-party payment integration exists in this repository, and none is
planned for Phase 1. If any of that is ever built, it is a separate decision with its own review —
and it changes the project's privacy and security surface, not just its fundraising.

## 14. Enforcement

The policy is not self-certifying. Four mechanisms hold it in place:

1. **Schema validation** (`src/schemas/funding.ts`): independence terms, prohibitions, a conflicts
   statement, and a labelled basis are required. A record lacking them fails the build.
2. **Regression tests** (`tests/funding.test.ts`): assert the founder record's integrity, that no
   funding record is missing its terms, that amounts are never used as zero for unknown, and that the
   published funding page contains no payment or solicitation infrastructure.
3. **Public registry**: the effect of the policy is visible at `/funding/` and downloadable as JSON.
4. **Revision history**: a funding record cannot be changed without a dated revision entry, so a
   quiet acceptance is not possible.
