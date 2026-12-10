# AGENTS.md — rules for automated contributors

Read this before planning, specifying, or changing anything in this repository. It is the
short, hard-edged version of the policy documents.

## 1. What this project is

An independent research publication. Its only durable asset is that a reader can check every
claim. Anything that trades that away for a fuller-looking site is a regression, regardless of
how good it looks.

## 2. Non-negotiable rules

1. **Never fabricate a research record.** No placeholder organisations, people, filings,
   amounts, or relationships. An empty dataset is correct until a primary document has been
   read. If a section looks empty, write an honest empty state — do not populate it.
2. **Never treat a secondary source as established fact.** The schema rejects
   `verified_primary` on a news report or social post. Do not work around it.
3. **Never infer coordination from affiliation, funding or ideology.** The relationship
   vocabulary has no such type. Adding one requires an owner decision, and would fail
   `tests/content.test.ts`.
4. **Never weaken a schema or a test to make data validate.** Fix the data. If a rule is
   genuinely wrong, change it in the same commit as its tests and say so in the PR/commit body.
5. **Never publish without evidence.** `status: documented` requires evidence records;
   `verified_fact` requires a primary source; both are enforced.
6. **No fabricated evidence of verification.** Do not claim a check passed if it was skipped.
   CI output and `artifacts/` are the only evidence that counts.
7. **Update the docs when the state changes.** `README.md`, `PHASE_0_REPORT.md` and the empty
   states must match reality, including when reality is "still empty".

## 3. Deployment and credentials

- `.github/workflows/deploy.yml` is **an active production workflow on main**. Do not add triggers, secrets,
  deployment steps, or a Cloudflare adapter to make it work.
- Production deployment requires **explicit, separate owner authorization**. Phase approval is
  not deployment approval.
- Do not purchase domains, add paid services, or change production DNS. The owner authorized
  the existing CFLab Analytics registration for this publication. Any additional registration
  requires separate authorization. Do not modify any other repository or any existing
  Elastic Banana infrastructure.
- Reuse existing authorized credentials where they exist; never print them, commit them, or
  paste them into logs. `npm run check:build` fails if a credential pattern reaches `dist/`.

## 4. Web standards this repo must keep meeting

The project follows the Elastic Banana web project standard. Do not regress:

- Inline SVG favicon as a percent-encoded `data:` URI, ≤ 1024 bytes decoded.
- Canonical URLs, unique titles, 40–320 character descriptions, complete OG and X Card
  metadata with an absolute 1200×630 raster image.
- `robots.txt`, `sitemap.xml`, `rss.xml` — hand-written, verified by `check:build`.
- WCAG AA contrast, visible focus rings, 44px primary targets, one `<h1>`, no skipped heading
  levels, reduced-motion support, zero horizontal overflow at six widths.
- The 404 page must stay `noindex`, canonical-free, analytics-free, and return HTTP 404.

## 5. Commands

```sh
npm run verify:all      # format, lint, typecheck, tests, build, static checks
npm run check:browser   # rendered checks + screenshots (needs a prior build)
npm run social:cards    # regenerate committed 1200x630 PNGs (authoring step, not CI)
```

## 6. Adding research data

1. Add the JSON record to the correct `src/data/*.json` envelope (`schema_version: 1`).
2. Every record needs `evidence: ['EV-####']` referencing a real evidence record, plus a
   `revisions` trail starting at revision 1.
3. Add the evidence record first, with `retrievalDate`, `summary`, `verificationStatus` and an
   `archiveUrl` for mutable pages.
4. Run `npm test` and `npm run build`. Both must pass. A dangling citation is a build failure,
   not a warning.
5. Never mark a dossier item `documented` until its evidence records exist and its
   counter-evidence question has been genuinely pursued.

## 7. Editorial voice

Claims are labelled; opinions are attributed to us; uncertainty is stated. No hype, no
adjectives standing in for evidence, no speculation about motive presented as reporting. If a
sentence would not survive a reader who disagrees with our charter, cut it.
