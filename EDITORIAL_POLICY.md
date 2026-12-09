# Editorial Policy — The Open Frontier

**Version:** 1.0 (Phase 0)
**Applies to:** every article, briefing, analysis piece, and dossier entry published under
The Open Frontier name.

This document is the editorial half of the project's integrity system. The mechanical half
lives in `src/schemas/` and is described in [RESEARCH_METHODOLOGY.md](RESEARCH_METHODOLOGY.md).

## 1. Editorial charter

### 1.1 Purpose

To document who shapes the rules governing frontier artificial intelligence, and to publish
the evidence well enough that a reader who disagrees with our conclusions can still check
our work.

### 1.2 Disclosure of position

The publication holds a declared effective-accelerationist editorial position. This is
stated on the home page, in the charter, and on the funding page. We do not present
ourselves as neutral, and we do not treat disclosed bias as a licence for unsupported
claims.

### 1.3 What we publish

| Section     | Register                        | Evidence requirement                                      |
| ----------- | ------------------------------- | --------------------------------------------------------- |
| Statement   | Declared position, our voice    | May cite nothing; must assert nothing about third parties |
| Analysis    | Argument resting on the dossier | Every fact sourced; every inference labelled              |
| Briefing    | Dated summary of state of play  | Every fact sourced; links to dossier items                |
| Methodology | How the publication works       | Describes our own process; verifiable in-repo             |
| Correction  | What we got wrong               | Cites the corrected record and its revision               |

### 1.4 What we do not publish

- Findings without evidence records.
- Characterisations of motive dressed as reporting.
- Aggregations of other outlets' summaries presented as primary research.
- Predictions stated as outcomes.

## 2. Source attribution requirements

1. **Every factual assertion names its source.** Inline links to the primary document; the
   evidence record carries the full citation, retrieval date, and verification status.
2. **Prefer the primary artefact.** Statute text over a summary of the statute; the filing
   over an article about the filing; the policy page over a post quoting the policy.
3. **Record retrieval dates.** Corporate pages are edited in place without notice. A
   citation without a retrieval date is not reproducible.
4. **Quote exactly, paraphrase neutrally.** Quotations are verbatim and short. Paraphrase
   is attributed as paraphrase and never presented inside quotation marks.
5. **Name the tier.** Primary or secondary, derived from the artefact type, never assigned
   by preference.
6. **Attribute contested claims to their holder.** "X said Y" is recorded as an attributed
   statement, not as a fact about Y.
7. **Archive what may vanish.** Where a source is likely to change or disappear, an archive
   URL is recorded alongside the live one.
8. **Social media is evidence of speech, not of truth.** A post may be recorded as
   attributed evidence. It can never be verified as primary.

## 3. Claim discipline in prose

Articles must not present a hypothesis as a conclusion. Where a piece argues a thesis:

- The thesis is labelled `editorial_interpretation` or `research_hypothesis` in the
  dossier; the article carries an **epistemic note** stating what in the piece is
  interpretation.
- Each article's frontmatter requires `epistemicNote` (40–600 characters). It cannot be
  omitted, and the build fails without it.
- Counterarguments are addressed in the piece, not relegated to a footnote.

## 4. Corrections policy

### 4.1 What constitutes a correction

- A factual claim the evidence does not support, or supports more weakly than stated.
- A citation that does not say what we said it says.
- A figure with the wrong period, definition, or unit.
- A claim type that understates uncertainty (a hypothesis presented as a fact).
- An omitted fact that materially changes a reader's understanding.

### 4.2 Procedure

1. **Re-read the source.** The correction follows the document, not the argument.
2. **Add a revision entry.** Records gain a revision; they are never overwritten. Revision
   numbers must increase by exactly one and dates must never move backwards — a schema
   rule, not a convention.
3. **State what changed.** The correction note names the previous text and the new text.
4. **Keep the original.** Retracted evidence stays in the library, marked `retracted` with a
   mandatory explanatory note, so existing citations keep resolving.
5. **Publish it.** Corrections appear in the public correction log with a date.
6. **Push corrections through the same gate.** A correction that does not pass schema
   validation does not ship.

### 4.3 Contested findings

Where a finding is disputed rather than wrong, we do not quietly soften it. We record the
contest as a `disputed_claim`, name who disputes it, and state their basis if they have
given one. A disputed claim is more informative than a deleted one.

### 4.4 Responding to a dispute

1. Acknowledge the dispute in the same channel it arrived.
2. Check the primary source again, in full, before defending the original.
3. If we are wrong, correct within the same week and say so plainly.
4. If we are not wrong, publish the counter-evidence and the reasoning, not just a
   restatement.
5. Never delete a challenged sentence to make the dispute disappear.

## 5. Conflict-of-interest disclosure

Disclosed in the relevant piece **and** in the funding registry at `/funding/`:

- Employment, consultancy, advisory roles, and board seats the editor holds.
- Equity or financial interests in any company covered.
- Personal relationships with individuals covered.
- Travel, accommodation, or hospitality accepted in the course of reporting.
- Any grant, gift, sponsorship, donation, or in-kind support, from any source.

Undisclosed conflicts are treated as a correction of the most serious kind. A piece
affected by an undisclosed conflict is annotated and, where appropriate, withdrawn.

### 5.1 Funding and sponsorship

The publication is currently **entirely founder-funded** with no external supporters. It is open to
future donations and sponsorships from compatible individuals and organisations, subject to the
policy in [FUNDING_POLICY.md](FUNDING_POLICY.md) and to explicit owner approval of each arrangement.

Every funding relationship — past, present and future — is recorded in the version-controlled funding
registry (`src/data/funding.json`) and rendered at `/funding/`. Each record must declare its
independence terms, the prohibitions the funder accepts, and an explicit statement of any overlap
with subjects we cover; a record without them fails validation and cannot be published.

**Support never buys editorial influence.** Specifically, no funder may:

- choose, veto, or steer which subjects, companies, bills, or institutions are investigated;
- review, approve, delay, or receive early sight of any article;
- require a favourable finding, an embargo, or any editorial outcome;
- be described as a partner, sponsor, or supporter inside an article without that relationship being
  disclosed in the same article.

A contributor who is also a subject of coverage requires an enhanced conflict review, documented
safeguards, page-level disclosure, and owner approval before any funds are held. Advertising is not
currently accepted; a future arrangement would require owner approval, clear identification and
separation from editorial content, with paid favourable coverage and undisclosed sponsored content
prohibited without exception.

### 5.2 Attribution of sponsor-funded work

Where a specific piece of work is funded by a sponsor or grant, that relationship is disclosed at the
top of the affected article, not only on the funding page. The disclosure names the funder, the
amount if disclosed, and confirms that the funder had no sight of the work before publication.

### 5.3 What must be disclosed and what may stay private

- **Always disclosed:** the fact of a contribution, its amount, its period, its purpose, its
  independence terms, and any overlap with subjects we cover.
- **May stay private:** the identity of an individual donor who asks not to be named. The amount is
  still disclosed, because anonymity covers identity, not arithmetic.
- **Never accepted:** anonymity for an organisation, or for any donor whose identity the reader would
  need in order to judge the finding.

## 6. Consistency across institutions

The same standards apply to every subject:

- The same eleven record types, whether the subject is a company, a regulator, a funder, or
  an advocacy group.
- The same evidence bar, with no relaxed thresholds for institutions whose goals we share
  and no heightened ones for institutions we distrust.
- Dossier item 9 exists specifically to force comparable treatment of other major AI
  developers, including those whose behaviour would embarrass our thesis.

## 7. Authorship, review and bylines

- Every article names an author and a publication date.
- Where a piece has been reviewed by someone other than its author, the reviewer is named
  in the frontmatter (`reviewedBy`).
- Anonymous sourcing is used only where a source faces documented retaliation risk, and the
  reason is stated in the piece. Anonymous sourcing never carries a factual claim that a
  primary document could support.
- Attribution for contributed analysis is explicit; we do not publish ghostwritten
  material.

## 8. Right of reply

Before publishing a piece that makes a materially adverse, evidenced claim about an
identifiable institution, we offer it a genuine opportunity to respond, with enough
specificity to make a meaningful reply possible. If the institution declines or does not
respond within the stated window, we say so in the piece. If it responds, the response is
represented accurately and in its strongest form.

Right of reply is not editorial control: no institution reviews a piece before publication
or receives an early copy.

## 9. Enforcement

These policies are not self-certified. The build enforces what can be enforced (claim
types, evidence tiers, revision trails, required epistemic notes, citation resolution), and
the repository history makes the rest auditable. Where a policy cannot be enforced
mechanically, this document says so rather than implying otherwise.
