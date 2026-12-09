# Research Methodology — The Open Frontier

**Version:** 1.0 (Phase 0)
**Schemas:** `src/schemas/*.ts` · **Integrity checks:** `src/lib/corpus-*.ts` · **Tests:** `tests/`

This document describes how the observatory collects and records evidence. Where a rule is
machine-enforced, it says so, and names the check. Where it is a human obligation, it says
that too.

## 1. The eleven record types

| #   | Record                 | Purpose                                                        | Required evidence             |
| --- | ---------------------- | -------------------------------------------------------------- | ----------------------------- |
| 1   | `organization`         | Companies, nonprofits, agencies, funds, standards bodies       | ≥ 1 record                    |
| 2   | `person`               | Named individuals and their public institutional roles         | ≥ 1 per role                  |
| 3   | `legislation`          | Bills with jurisdiction, chamber, session, status, status date | ≥ 1, plus sponsors            |
| 4   | `corporate_policy`     | Dated policy announcements and what changed                    | ≥ 1                           |
| 5   | `financial_disclosure` | Filings with an explicit reporting period                      | ≥ 1                           |
| 6   | `grant_or_investment`  | Money moving between named institutions                        | ≥ 1                           |
| 7   | `relationship`         | Typed, dated links with an assertion level                     | ≥ 1, primary for `documented` |
| 8   | `research_restriction` | Constraints on publication, access, measurement                | ≥ 1                           |
| 9   | `regulatory_event`     | Rulemakings, dockets, comment periods, enforcement             | ≥ 1                           |
| 10  | `evidence_record`      | The atomic citation unit                                       | n/a (is the evidence)         |
| 11  | `article`              | Editorial content, Markdown + validated frontmatter            | Declared epistemic note       |

Two supporting vocabularies complete the model: **dossier items** (declared lines of
inquiry, not findings) and the **source registry** (standing publisher assessments with
stated limits).

## 2. Evidence records

Every record requires:

| Field                | Rule                                                  |
| -------------------- | ----------------------------------------------------- |
| `id`                 | `EV-####`, permanent, never reused or renumbered      |
| `title`              | 4–300 characters                                      |
| `kind`               | Closed vocabulary of 11 artefact types                |
| `publisher`          | The issuing organisation, not the hosting platform    |
| `sourceUrl`          | Absolute `https://` — plain `http` is rejected        |
| `publicationDate`    | Optional only where genuinely undiscoverable          |
| `retrievalDate`      | **Required** — an undated retrieval is unreproducible |
| `quote`              | Verbatim, 8–700 characters, optional                  |
| `summary`            | Neutral factual summary, 20–1200 characters           |
| `verificationStatus` | Closed vocabulary of 6 states                         |
| `archiveUrl`         | Optional but standard practice for mutable pages      |
| `relatedRecords`     | Back-references to records this evidence supports     |
| `revisions`          | Trail starting at revision 1, strictly increasing     |

### 2.1 Tier derivation

Tier is **computed** from `kind` (`tierForKind`), never stored and never asserted:

- **Primary:** primary document, public record, regulatory filing, financial disclosure,
  corporate statement, legal filing, dataset, interview transcript.
- **Secondary:** news report, social media post, other.

Consequences enforced by schema:

- A `news_report` or `social_media_post` cannot be `verified_primary`. The parse fails.
- A social media post can be recorded as `attributed` evidence of what was said. That is the
  honest limit of what a post establishes, and it is the direct implementation of the rule
  that the owner's preliminary research and social media summaries are never treated as
  verified evidence.

### 2.2 Verification statuses

| Status               | Meaning                                                      |
| -------------------- | ------------------------------------------------------------ |
| `verified_primary`   | Checked directly against a primary document we read          |
| `verified_secondary` | Consistent across independent secondary reporting            |
| `attributed`         | Reported as someone's statement; independently unverified    |
| `disputed`           | Contested by a named party or contradicted by another source |
| `unverified`         | Collected but not yet checked; cannot support a finding      |
| `retracted`          | Withdrawn, retained with a mandatory `retractionNote`        |

### 2.3 Revision trails

`revisions[0].revision` must be `1`, each subsequent entry must be exactly +1, dates must
never decrease, and the newest revision cannot predate the retrieval date. Enforced by
`RevisionTrailSchema`. A record cannot be edited without leaving a trace.

## 3. Claims

A claim is the only way a prose assertion enters the corpus.

```
C-###  ·  text (10–600 chars)  ·  claimType  ·  evidence[]  ·  testNote?
```

Rules:

- `verified_fact`, `attributed_statement`, `disputed_claim` **require** ≥ 1 evidence ref.
- `unknown` **may not** cite evidence that resolves it (that would not be unknown).
- `research_hypothesis` and `unknown` require a `testNote`: what would settle them.
- A `verified_fact` must rest on at least one primary-tier source (cross-record check).

## 4. Relationships

Relationships are where most influence journalism fails, so the model is deliberately
narrow.

**The vocabulary is closed and contains no type for affinity.** There is no
`ideological_alignment`, no `shared_funder`, no `implied_coordination`. The 15 types are
employment, executive role, board seat, advisory role, funding grant, equity investment,
contract, membership, lobbying engagement, public statement of support, co-authorship,
shared director, litigation, regulatory comment, and shared investor. Each names a
documented action rather than a similarity.

| Field            | Rule                                                                            |
| ---------------- | ------------------------------------------------------------------------------- |
| `relationType`   | One of the 15 documented-action types                                           |
| `assertion`      | `documented` / `attributed` / `disputed` / `hypothesized`                       |
| `corroboration`  | `primary_document` / `multiple_independent_sources` / `single_secondary_source` |
| `applicableFrom` | Required — a relationship without a date is not checkable                       |
| `assertedBy`     | Required when assertion is `attributed` or `hypothesized`                       |
| `evidence`       | ≥ 1 record                                                                      |

Machine-enforced consequences:

- `documented` + `single_secondary_source` → **rejected**. Two outlets quoting each other is
  not corroboration.
- `documented` without any primary-tier evidence → **rejected** by the corpus check.
- `attributed`/`hypothesized` without `assertedBy` → **rejected**: "people say" is not a
  source.
- Conclusive language ("proves", "confirmed", "undeniable") on a non-documented link →
  **rejected** by the evidentiary rules check.

## 5. Money

- A filing period is mandatory. An amount without a period cannot be compared to anything.
- `amount: null` means **not disclosed** and requires an `amountNote`. Zero is never used as
  a stand-in for unknown, because "gave nothing" and "we could not find it" are different
  findings.
- `amountNote` is rejected when an amount _is_ disclosed — the note describes a gap.
- A funder cannot be its own recipient.
- A filing cannot be submitted before the period it covers ends.

## 6. Dossier protocol

Each line of inquiry records: a sequence number (1..n, no gaps), the question(s), the record
types it expects to produce, its status (`not_started` / `collecting` / `documented`), and —
required — a `counterEvidenceNote` naming the evidence that would weaken or refute the
working hypothesis.

Machine-enforced:

- `status: documented` with zero evidence → **rejected**.
- A hypothesis or `unknown` claim with no `testNote` → **rejected**.
- Sequence gaps or duplicates → **rejected** by the integrity check.

Editorial consequence: item 8 of the founding dossier is _counterarguments and challenging
evidence_, and it fails its own purpose if it collects only supporting material.

## 7. What the checks cannot do

Automated validation proves consistency, not accuracy or fairness. It cannot detect:

- a source that is wrong in an internally coherent way;
- a document we never looked for because it would have damaged our thesis;
- systematic selection of evidence that supports a prior;
- a relationship that is real but undocumented.

The only structural mitigations are procedural: the mandatory counter-evidence note, the
published settling tests, item 8, right of reply, and the public correction log. These are
human obligations with audit trails, and this document says so rather than implying the
machine covers them.

## 8. Reproducing a record

To check any published record:

1. Open the `sourceUrl` and compare against the `quote`/`summary`.
2. Confirm the retrieval date is plausible for the content (pages change).
3. Read the `revisions` trail to see what has changed.
4. Check the tier matches the artefact type — if a claim rests on a news report but is
   presented as a documented fact, that is a defect and a correction request.

Correction requests go to the public issue tracker; see [EDITORIAL_POLICY.md](EDITORIAL_POLICY.md) §4.
