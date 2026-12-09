# Architecture — The Open Frontier

**Stack:** Astro 5.18 · TypeScript (strict) · Zod 3 · hand-authored CSS · Node 22+
**Output:** fully static HTML, zero client-side framework, one optional 3 KB analytics file.

## 1. Decisions and the alternatives rejected

### 1.1 Astro static, not a framework SPA or an SSR app

**Chosen:** `output: 'static'` with `trailingSlash: 'always'` and `build.format: 'directory'`.

**Why:** the publication is documents. Every route is pre-rendered HTML, which means no
runtime, no cold starts, no database to breach, and no JavaScript required to read a page.
It also means the archive remains readable if the site is migrated — the output is HTML.

**Rejected:**

- _Next.js / Nuxt SSR_ — a server runtime for content that never changes per request.
  Added attack surface and hosting cost with no reader benefit.
- _Client-side SPA_ — catastrophic for an investigative publication: unreadable without JS,
  poor archival behaviour, fragile link previews.
- _Astro + islands_ — unnecessary in Phase 0; there are no interactive widgets. The
  Influence Map graph is a Phase 1 decision and will be a single isolated island rather
  than a framework-wide commitment.

### 1.2 Structured JSON + Zod, not a database or CMS

**Chosen:** version-controlled JSON datasets in `src/data/`, validated by Zod schemas at
build time; Markdown for editorial prose through Astro's content layer.

**Why:** every fact change becomes a reviewable diff with an author and a timestamp. The git
history _is_ the audit trail for the research corpus, which is exactly what a corrections
policy needs. There is no admin surface to secure and no migration to run.

**Rejected:**

- _Postgres/SQLite + admin UI_ — authentication, backups, injection surface, and a second
  source of truth for revision history.
- _Headless CMS_ — a paid service and an external dependency we would have to disclose.
- _A graph database_ — the relationship set is small and typed; a validated JSON array is
  simpler and fully diffable.

### 1.3 Hand-written CSS with tokens, not a utility framework

**Chosen:** two stylesheets (`tokens.css`, `global.css`), semantic selectors, CSS custom
properties, `clamp()` type scale.

**Why:** the design is editorial and small. Utility frameworks make output harder to review
and encourage the generic dashboard aesthetic this project explicitly avoids.

**Rejected:** Tailwind (indirection with no benefit at this scale), CSS-in-JS (runtime cost in
a static build), component libraries (their visual language is the opposite of a credible
publication).

### 1.4 Hand-written sitemap, robots and RSS

**Chosen:** three small endpoint files under `src/pages/`.

**Why:** each is under 60 lines, the output is directly reviewable, and no plugin can change
its behaviour between minor versions. Sitemap `lastmod` uses the article's own date rather
than a build clock, so an unchanged site produces an identical sitemap.

**Rejected:** `@astrojs/sitemap` and RSS plugins — dependencies for output we want to inspect
byte-for-byte.

### 1.5 Committed social card PNGs, not build-time rasterisation

**Chosen:** `scripts/generate-social-cards.mjs` renders 1200×630 SVG→PNG through `sharp` at
authoring time; the PNGs are committed.

**Why:** the released bytes are the reviewed bytes, and the release build needs no native
rasteriser or system font. Text rendering resolves fonts through the host font database,
which makes it non-portable — so it is deliberately _not_ a CI step. See DESIGN_SYSTEM.md
§6 for the honest caveat.

**Rejected:** build-time generation (non-deterministic across hosts; a font mismatch would
silently ship a wrong card), and remote card services (a third-party request per share, plus
a privacy disclosure).

## 2. Directory structure

```
.
├── src/
│   ├── config/site.ts            identity, navigation, canonical URL helpers
│   ├── schemas/                  11 record schemas + primitives + article frontmatter
│   ├── data/                     validated JSON corpus (12 dataset envelopes)
│   ├── lib/                      corpus parse + integrity + vocabulary + route table
│   ├── components/               BaseHead, SiteHeader, SiteFooter, BrandMark, chips, empty state
│   ├── layouts/BaseLayout.astro  the single page shell
│   ├── styles/                   tokens.css + global.css
│   ├── content/articles/         Markdown editorial content
│   └── pages/                    20 route files incl. 404, rss.xml, robots.txt, sitemap.xml
├── public/
│   ├── assets/analytics.js       optional, cookie-free, first-party, inert without a site id
│   └── social/                   committed 1200x630 PNGs
├── scripts/                      social cards, build validation, browser verification
├── tests/                        node:test suites
└── .github/workflows/            CI (validate only) + disabled deploy workflow
```

## 3. Data flow

```
src/data/*.json ──► loadCorpus() ──► Zod schema parse ──► referential integrity
                                                       ──► evidentiary rules
                                                            │
                                           issues.length > 0 ─► throw ─► build fails
                                                            │
                                                       typed Corpus
                                                            │
                                         pages render ──────┴──► dist/ (static HTML)
```

`getCorpus()` caches the parsed corpus per build and throws on any issue, formatting every
problem at once. Invalid research cannot reach a reader: the build stops.

## 4. Rendering rules

- **One page shell.** `BaseLayout.astro` owns `<head>`, skip link, header, `<main id="main">`
  and footer. No page assembles its own `<head>`.
- **`BaseHead.astro` is the only place metadata is written.** Canonical, OG, X Card, favicon,
  theme colour, RSS and sitemap links all derive from `src/config/site.ts`, so a page cannot
  disagree with the sitemap about its own URL.
- **Empty states are components.** `EmptyState.astro` is used wherever a dataset is empty, so
  a blank section always explains itself instead of rendering an empty grid.
- **Never render an empty table or grid.** Pages branch on length before rendering any list.

## 5. Verification pipeline

| Stage   | Command                 | What it proves                                                |
| ------- | ----------------------- | ------------------------------------------------------------- |
| Types   | `npm run typecheck`     | Astro + TS strict, 0 errors                                   |
| Lint    | `npm run lint`          | ESLint flat config, 0 problems                                |
| Format  | `npm run format:check`  | Prettier, no drift                                            |
| Unit    | `npm test`              | 55 tests: schema rules, corpus integrity, content, vocabulary |
| Build   | `npm run build`         | Corpus validates; 27 routes render                            |
| Static  | `npm run check:build`   | 11 checks: metadata, links, sitemap, RSS, images, secrets     |
| Browser | `npm run check:browser` | 6 checks: overflow, contrast, focus, targets, console, 404    |

CI runs all of the above except the browser suite's screenshot step; the browser suite runs
in CI with Playwright's Chromium. Deployment is a separate, disabled workflow.

## 6. Known architectural limits (Phase 0)

1. **No server.** No auth, no forms, no search. Phase 1 may add a Worker for canonical host
   redirects and security headers; that decision is deliberately deferred.
2. **No incremental data fetching.** Evidence is curated, not scraped. Scraping would create
   a provenance problem the schema cannot express.
3. **Relationship graph rendering** is a table in Phase 0. A visual graph needs an
   accessibility plan before it ships.
4. **Analytics is off.** The CFLab integration is implemented and tested to be inert without a
   registered site id; no site has been registered for this origin yet.
