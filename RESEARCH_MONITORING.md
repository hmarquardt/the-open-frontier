# Research Monitoring Design — proposed, not activated

**Status: design only.** No scheduled infrastructure, paid service or external job has been created.

## 1. Purpose and hard limits

A monitor should answer one question: _has a document we cited changed, and can a human review the
change with its provenance intact?_ It must never answer "what should we conclude".

Therefore the system produces **evidence candidates**, never records, never articles, and never
allegations. Every candidate enters a queue and requires human acceptance before it touches the
corpus. Nothing is published automatically. Social media is never ingested as a monitored source.

## 2. What to monitor, and why each is tractable

| Target                         | Source                                           | Change signal                                | Review value                                                                              |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Corporate policy pages         | `anthropic.com/legal/*`, `openai.com/policies/*` | Content hash of a normalised text extraction | Detects usage-policy changes like the 8 Dec 2026 revision                                 |
| Corporate changelogs           | `claude.com/changelog`                           | New entry titles + dates                     | Early, dated announcements                                                                |
| Research posts                 | `anthropic.com/research`, `openai.com/index`     | New URLs                                     | Pacing/measurement arguments                                                              |
| California legislation         | leginfo bill pages                               | Status/statusDate change                     | **Blocked:** 403 to automated retrieval — needs a browser session or an authorised source |
| Federal rules                  | `federalregister.gov` API                        | New documents matching a topic query         | Docket-level regulatory events                                                            |
| Lobbying                       | LDA database                                     | New filings for a named registrant           | Closes the largest money gap                                                              |
| Nonprofit finances             | IRS Form 990 / ProPublica index                  | New fiscal-year filing                       | Grant flows to policy institutions                                                        |
| Grant announcements            | Foundation grant pages                           | New grant records                            | Funding relationships                                                                     |
| Corrections to our own records | `src/data/*.json`                                | Changed `revisions` entries                  | Catches silent drift in our own corpus                                                    |

## 3. Proposed architecture (cheapest thing that works)

```
GitHub Actions cron (daily, free tier)
  └─ fetch each target with a declared polite policy (1 req/domain/min, UA string, robots respected)
      └─ normalise → extract text → sha256
          └─ compare against committed manifest (data/monitor-manifest.json)
              └─ on change: open ONE issue per change, with a diff excerpt and source URL
                  └─ human triages: accept → creates an evidence record + revision entry
                                    reject → manifest updated, reason recorded
```

- **No database.** The manifest is a committed JSON file: `{url, hash, fetchedAt, lastChanged}`.
- **No secrets** beyond the default GitHub token.
- **No LLM in the loop.** Classification is a human task; automating it would be automating judgement.
- **Rate limits and `robots.txt` respected**; a 403 is recorded as an access failure and retried only
  by a human in a browser.

## 4. Failure modes (stated up front)

| Failure                                     | Consequence                         | Mitigation                                                                                   |
| ------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------- |
| Silent extraction drift (markup change)     | False "no change" forever           | Monthly human spot-check of 3 random targets; alert if a target hashes identical for 90 days |
| False positives from A/B copy or timestamps | Alert fatigue, monitor ignored      | Normalise out timestamps, cookie banners, A/B markers; require ≥ 40 chars of real diff       |
| Paywall or 403                              | Blind spot presented as "no change" | Record explicit `blocked` state, surface it in the digest, never report it as unchanged      |
| Legal/ToS drift                             | Unauthorised scraping               | Single request per document per day, robots respected, no login-walled content               |
| Stale monitor rots silently                 | False confidence                    | Track `lastSuccessfulFetch` per target; a failing target creates an issue after 3 days       |
| Naive automation of the corpus              | Fabricated or misclassified records | Candidates are issues, never commits; a human writes the record                              |

## 5. Cost estimate

| Item                                                                      | Monthly cost                           |
| ------------------------------------------------------------------------- | -------------------------------------- |
| GitHub Actions cron (≈10 targets × 1 fetch/day, well inside free minutes) | $0                                     |
| Manifest storage (a small JSON file in-repo)                              | $0                                     |
| Archival service (if adopted, e.g. a snapshot provider)                   | $0–$20, optional                       |
| Human review (~30–60 min/week once stable)                                | time, not licence cost                 |
| **Total incremental**                                                     | **≈ $0/month**, plus optional archival |

The honest cost is review attention, not infrastructure. A monitor nobody reads is worse than no
monitor, because it manufactures the appearance of vigilance.

## 6. What this design deliberately excludes

- Auto-publishing, auto-article-generation, or auto-classification.
- Social media ingestion as a monitored source (it is discovery only, per methodology).
- Any paid data provider, API key or external scheduler in this phase.
- Circumventing the leginfo access control; that target stays blocked until a lawful path exists.
