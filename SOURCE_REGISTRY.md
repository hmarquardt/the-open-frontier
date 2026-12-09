# Source Registry — The Open Frontier

**Version:** 1.0 (Phase 0)
**Machine-readable:** `src/data/sources.json` (validated by `SourceRegistryEntrySchema`)
**Rendered at:** `/methodology/` (count) and referenced from every evidence record's publisher.

This registry is a standing assessment of the publishers we rely on. Registering a publisher
is **not** an endorsement: each entry states what the source is authoritative for, and —
more importantly — what it cannot establish on its own.

## 1. Registered publishers

| ID                              | Publisher                                                              | Category             | Tier      | Authoritative for                                                                         | Cannot establish                                                             |
| ------------------------------- | ---------------------------------------------------------------------- | -------------------- | --------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `ca-leginfo`                    | California Legislative Information (`leginfo.legislature.ca.gov`)      | legislature          | primary   | Operative bill text, status, chapter numbers, sponsor lists, committee and floor analyses | Intent or real-world effect; staff analyses can lag amendments               |
| `us-senate-lda`                 | U.S. Senate Office of Public Records — LDA database (`lda.senate.gov`) | government record    | primary   | Lobbying registrations (LD-1) and quarterly activity reports (LD-2)                       | Anything outside statutory definitions; grassroots or unreported influence   |
| `sec-edgar`                     | U.S. SEC EDGAR (`sec.gov`)                                             | corporate disclosure | primary   | Periodic reports, risk factors, material contracts, ownership, proxies                    | Whether a disclosure is complete or accurate                                 |
| `propublica-nonprofit-explorer` | ProPublica Nonprofit Explorer (`propublica.org`)                       | nonprofit filing     | secondary | Locating Form 990s, officer compensation, revenue quickly                                 | Filed figures — a derivative index that must be confirmed against the filing |
| `federal-register`              | Office of the Federal Register (`federalregister.gov`)                 | regulator            | primary   | Proposed/final rules, notices, RFIs, docket ids, comment periods                          | Implementation, enforcement, or agency capacity                              |
| `courtlistener`                 | Free Law Project — CourtListener (`courtlistener.com`)                 | court                | secondary | Locating opinions, dockets and filings                                                    | Docket completeness; dispositive filings must be confirmed against the court |
| `anthropic-primary`             | Anthropic published policies and statements (`anthropic.com`)          | corporate primary    | primary   | What the company published and when: usage policies, terms, frameworks, dated statements  | Whether a policy is accurate, enforced consistently, or complete             |
| `openalex`                      | OpenAlex (`openalex.org`)                                              | academic             | secondary | Locating works, author identities, stated affiliations at scale                           | Current roles — affiliations are self-declared or extracted and often stale  |

## 2. Rules for this registry

1. **Tier is a property of the publisher's artefact type**, and matches the evidence-record
   tier derivation. A journalism outlet is always secondary for its own reporting.
2. **`limits` is mandatory.** An entry without a stated limit is a citation we cannot use
   honestly.
3. **Self-reported sources stay self-reported.** A lobbying filing proves a registrant filed
   that figure. It does not prove the figure is true.
4. **Derivative indexes are secondary.** ProPublica and CourtListener are excellent finding
   aids; the filing or docket is the citation.
5. **Corporate pages are mutable.** Policy and terms pages are edited in place without
   notice, so retrieval dates and archive URLs are recorded for every such citation.

## 3. Publishers to register in Phase 1

These are known gaps, not oversights. They are listed here so the omission is visible:

| Publisher                                  | Category          | Why it matters                                                | Risk if skipped                                     |
| ------------------------------------------ | ----------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| IRS Tax Exempt Organization Search         | government record | Primary 990 source behind any nonprofit figure                | Would leave ProPublica as the only citation         |
| California Secretary of State              | government record | Lobbying filings and entity registration for state-level work | AB 1 / SB 27 work would rest on secondary reporting |
| State-level lobbying registries (varies)   | government record | State influence data                                          | Same                                                |
| Federal Election Commission                | government record | Political contributions by individuals and PACs               | Money flows to policy actors would be incomplete    |
| Court/PACER directly                       | court             | Dispositive litigation documents                              | CourtListener alone is a mirror                     |
| NIST / EU AI Office / UK DSIT publications | regulator         | Comparative regulatory analysis outside the US                | Dossier item 9 would be US-only                     |
| Peer-reviewed venues (NeurIPS, ICML, ACL)  | academic          | Capability and measurement claims                             | Measurement analysis would rest on vendor claims    |

## 4. Sources that will never be registered as primary

Recorded explicitly so that the rule is auditable rather than assumed:

- Social media posts (attributed evidence only — the schema rejects `verified_primary` for
  this kind).
- Press releases about a document we have not read (the document is the citation).
- Aggregators, newsletters, and summarising blogs.
- The owner's own preliminary research notes and social media summaries. These are treated
  as leads to follow, never as evidence.

## 5. Phase 1 additions (2026-12-09)

Registered from sources actually used in the founding dossier. Full assessment lives in
`src/data/sources.json`; the added publishers are:

| ID                      | Publisher                                      | Category          | Tier    | What it cannot establish                                                                              |
| ----------------------- | ---------------------------------------------- | ----------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `claude-changelog`      | Claude product changelog (`claude.com`)        | corporate primary | primary | Dated announcements only - not the full policy text, not enforcement records                          |
| `dario-amodei-personal` | Dario Amodei personal site (`darioamodei.com`) | corporate primary | primary | A personal essay by a named executive, not a corporate filing; some pages show month-level dates only |
| `openai-primary`        | OpenAI (`openai.com`)                          | corporate primary | primary | What OpenAI published, not whether it is accurate or enforced                                         |
| `metr-research`         | METR (`metr.org`)                              | academic          | primary | An independent nonprofit's model-based analysis, contested even internally - not a regulator          |
| `bauer-kahan-office`    | Office of Assemblymember Bauer-Kahan           | legislature       | primary | The author's own characterisation of her bill, not statutory text                                     |
| `california-oag`        | California Attorney General (`oag.ca.gov`)     | government record | primary | Executive-branch announcements, not enacted law                                                       |

`anthropic-primary` already existed and was reused rather than duplicated.

## 6. Correction: leginfo access

The Phase 0 entry for `ca-leginfo` stated the source was free and required no login. That is true in
a browser, but automated retrieval returned **HTTP 403** on 2026-12-09, and the entry has been
corrected to say so. The record of that failure is `EV-0017` and `EV-0018`, and no access control was
circumvented.

## 7. Sources explicitly not registered as primary

Social media posts (attributed only), press releases about documents we have not read (the document
is the citation), aggregators, and the owner's preliminary notes. Two social posts are in the corpus
as `attributed` evidence: `EV-0003` and `EV-0004`.

## 8. Phase 1.1 method note: browser retrieval for refused sources

`leginfo.legislature.ca.gov` refuses plain HTTP clients with 403 but serves an ordinary browser
session. Authorized retrieval in headless Chromium (`scripts/fetch-source.mjs`) succeeded and is now
the documented method for this publisher. The earlier 403 records (EV-0017, EV-0018) are retained as
the historical record of the refusal rather than deleted.

**CalMatters Digital Democracy** was offered as an alternative route to the same bills. It sits behind
a Cloudflare challenge and returned HTTP 403 to both plain and browser requests on 2026-12-09, so it
was **not** used, and no record is classified as reproduced from it.

New publishers used in this phase:

| ID                     | Publisher                       | Category             | Tier      | What it cannot establish                                                                                                    |
| ---------------------- | ------------------------------- | -------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `sec-edgar` (existing) | U.S. SEC EDGAR                  | corporate disclosure | primary   | Whether a filing is complete or accurate, only what was filed                                                               |
| `open-america`         | Open America (`openamerica.io`) | advocacy             | secondary | A derived index of LDA filings; the filings themselves are the citation, and issue names do not imply support or opposition |
