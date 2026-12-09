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
