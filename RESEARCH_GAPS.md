# Research Gaps — Phase 1

Everything below is known to be missing. Each gap names what would close it and why it matters.
Nothing on this list is inferred, estimated, or filled in elsewhere in the corpus.

## 1. Sources we could not retrieve

| Source                                                                                 | Status                                             | What it would settle                                                                                                          |
| -------------------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| California Legislative Information (leginfo) bill pages for AB 1 and SB 27             | **HTTP 403** to automated retrieval on 2026-12-09  | Operative statutory text, definitions, exemptions, evaluator independence, appeal provisions, committee referrals, amendments |
| The essay's "Proposed Principles" section in full                                      | Partial retrieval                                  | The five principles verbatim, rather than as paraphrased in the author's post                                                 |
| The US government's 2 December 2026 post-quantum guidance                              | Referenced, not retrieved                          | What the government actually required or urged, as opposed to how companies characterised it                                  |
| The 3 December joint statement by seven technology companies on frontier AI safeguards | Referenced by the AB 1 announcement, not retrieved | Whether the industry asked for this regime, and in what words                                                                 |
| OpenAI's complete usage policies                                                       | Partial retrieval (truncated)                      | Whether OpenAI has a cryptanalysis-specific prohibition comparable to Anthropic's                                             |
| The Long-Term Benefit Trust charter                                                    | Not located                                        | Appointment powers, removal mechanics, veto rights, term limits                                                               |
| METR's own assessment of AI R&D acceleration at Anthropic                              | Referenced by METR, not retrieved                  | The ≈80% automation figure, on its own terms rather than as a citation in another post                                        |

## 2. Money we could not reconcile

- **Lobbying.** No Lobbying Disclosure Act filing for Anthropic was retrieved. No query to the LDA database succeeded. We therefore make no claim about Anthropic's lobbying expenditure.
- **Political spending.** No contribution, independent expenditure or advocacy-committee record obtained. Earlier informal estimates that circulated in conversation remain unverified leads and are **not** reproduced anywhere in this corpus.
- **Grants and philanthropy.** No Form 990, foundation grant record, or grant-database entry connecting Anthropic or its principals to policy institutions was obtained.
- **Per-investor placement allocations.** The seven-purchaser, ~$26.0bn private placement is recorded as an aggregate. Individual allocations are recorded as `null` with a note, not as an even split.

## 3. Evidence that exists but we have not tested

- Whether the December 2026 cryptanalysis restriction measurably reduced independent research output. Requires publication and venue data after the effective date against a pre-period baseline.
- Whether AB 1's "large frontier developer" threshold ($100M/year per the author) and the $1B/year figure the Anthropic CEO attributes to "one of the bills" are the same test, different tests, or different bills.
- Whether the small-developer exemption is real in the operative text, as opposed to in the summary.

## 4. Structural limitations of this phase

- **No archival snapshots.** We recorded `retrievalDate` on every record but did not store content hashes or mirrored copies. Corporate pages mutate in place; a future phase should archive and hash.
- **Two retrieval-path failures were caused by our tooling, not by the publishers' intent.** The 403s may not reproduce in a browser session, and the truncations were artefacts of automated retrieval. Both are recorded rather than papered over.
- **No interviews.** Every claim in this corpus comes from a published document. Nobody has been asked to comment, and no right-of-reply window has been run.
- **No right of reply has been offered** for the claims in the published articles that bear adversely on named companies. That must happen before any piece is treated as final.

## 5. What is deliberately not claimed

- No finding about any individual's intent.
- No finding of coordination between any two organisations.
- No finding that any company lobbied for or against any bill.
- No claim that a bill's provisions were drafted by a company, even where wording overlaps with a published proposal.

## 6. Resolved in Phase 1.1 (2026-12-09)

| Former gap                           | Resolution                                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| AB 1 statutory text                  | **Resolved.** Retrieved from the official record via headless browser (EV-0019, EV-0020)                                                          |
| SB 27 statutory text and session     | **Resolved.** Retrieved from the official record (EV-0021, EV-0022). Session 2027-2028 confirmed; statutory topic differs from the sponsors' name |
| The five proposed principles         | **Resolved.** Full section captured (EV-0001 revision 2)                                                                                          |
| IPO characterisation error           | **Resolved.** The ~$1.9bn difference is selling-shareholder proceeds, not expenses (EV-0024)                                                      |
| Anthropic political-advocacy funding | **Partly resolved.** Both $20m contributions recorded with the vendor's stated use restriction (EV-0023)                                          |
| Anthropic federal lobbying           | **Partly resolved.** LDA-derived aggregate recorded (EV-0025); underlying LD-2s still not read                                                    |

## 7. New and remaining gaps after Phase 1.1

| Gap                                                                                   | Why it matters                                                                                                                                       | What would close it                                                                                   |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Which AB 1 threshold is operative (revenue vs R&D expenditure)                        | Both appear in the introduced text; plain-text retrieval loses strike-and-insert markup                                                              | The formatted bill PDF                                                                                |
| Committee analyses and fiscal estimates for either bill                               | No official cost estimate has been retrieved; our cost discussion therefore cites none                                                               | Bill analysis pages on the official system                                                            |
| Whether required risk reports are published or filed only with the state              | Decides whether transparency is for readers or for regulators                                                                                        | Report section of the bill, or the author's answer                                                    |
| Waiting period in any bill                                                            | Neither introduced text contains one, so the CEO's claim is uncorroborated                                                                           | A later version, or a different measure                                                               |
| Evaluator removal, recusal and cooling-off rules                                      | Appointment is drafted; independence mechanics are not                                                                                               | Later bill versions; agency rulemaking                                                                |
| Class F / Class T / Class N voting mechanics and LTBT powers                          | The Form 8-K exhibit list is verified, but the paragraphs describing the 50.1% Class F voting power and Class T exceptions were cut off in retrieval | The amended certificate of incorporation (Exhibit 3.1) and the Stockholders' Agreement (Exhibit 10.1) |
| Per-investor allocation of the $26.0bn private placement                              | Disclosed only in aggregate                                                                                                                          | Registration statement or later filings                                                               |
| Recipient-side receipts and disbursements for Public First Action's $40m              | Company-reported gifts are not independently verified receipt                                                                                        | Form 990, state filings or the organisation's own accounts                                            |
| Underlying LD-2 filings and amendments                                                | The aggregate is a derived index; amendments and outside-firm fees are reconciled by the aggregator, not by us                                       | LDA filings individually                                                                              |
| Any institutional funding link between AI developers and EA/longtermist organisations | Still no primary evidence; no flow is asserted                                                                                                       | Form 990s, grant databases, investor disclosures                                                      |
| Content hashes of raw source bytes                                                    | Our hashes cover extracted text, so they detect change but are not byte-exact                                                                        | Store raw-response hashes and an archive URL per source                                               |
| Right of reply                                                                        | Not sent; five drafts prepared for owner review                                                                                                      | Owner review, then send and record responses                                                          |
