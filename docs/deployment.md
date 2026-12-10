# Deployment & rollback runbook

> **Current operational note, December 10, 2026.** On December 10, 2026 the apex, RSS and sitemap responded over HTTPS. The live version manifest returned HTTP 404. The most recent production workflow on main failed at the Worker deployment step, so the commit serving readers is unverified. The active workflow runs Wrangler with the Worker configuration after green main CI or manual dispatch. Earlier phase notes below describe the state at the time.

**Status: DISABLED.** Nothing in this repository deploys to production. This document records
the intended procedure so that enabling it later is a deliberate, reviewable act rather than an
improvisation.

## 1. Current state

| Item                                          | State                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------- |
| Production hosting                            | Not configured                                                                    |
| Cloudflare Pages / Workers project            | Not created for this origin                                                       |
| Production DNS (`theopenfrontier.org`, `www`) | Domain registered; **no production records configured**                           |
| CI deploy workflow                            | `.github/workflows/deploy.yml` — no valid trigger, no credentials, no deploy step |
| Analytics                                     | Disabled (no CFLab site id)                                                       |

The domain itself is registered and its Cloudflare zone exists. **No DNS records have been
created for the site** and no content has been published. See
[domain-registration.md](domain-registration.md) for the registration record.

## 2. Prerequisites before any deployment

1. Owner authorization for this specific deployment, separate from Phase approval.
2. `npm run verify:all` green on the exact commit to deploy.
3. `npm run check:browser` green on the built output.
4. A hosting target decided and documented (Pages vs Worker + static assets), with the
   resulting change to `ARCHITECTURE.md`.
5. If analytics is being enabled: a registered CFLab site id, and `PUBLIC_CFLAB_SITE_ID` set in
   the build environment only — never committed.

## 3. Intended deployment path (when authorized)

1. Deploy **preview only** first, from a branch, with `noindex` enforced.
2. Run the live smoke checks against the preview origin: 404 behaviour, metadata, social image
   over HTTP (200 + `image/*` + 1200×630), robots/sitemap/RSS, security headers.
3. Only then attach production routes, with the owner present.
4. Record the deployed commit SHA and publish it (e.g. `/version.json`) so post-deploy
   verification can compare live output to a known revision.

## 4. Rollback

- **Static hosting:** re-deploy the previous known-good commit through the same gated path.
  Rollback never alters DNS.
- **Worker versioning (if adopted):** activate the previous Worker version, which rolls back
  code and static assets together.
- **Verification after rollback:** confirm the live commit SHA matches the target and that 404,
  metadata and social images behave.

Rollback must be practised on a preview before the first production deploy, and the result
recorded here. It has not been practised, because nothing has been deployed.

## 5. What this document does not claim

It does not claim a tested production deployment, a configured host, or a DNS cutover plan that
has been executed. Those are Phase 1 decisions requiring owner authorization.

## 6. Prepared configuration for Cloudflare Pages (Phase 1.1, Task 10)

**Prepared, not activated.** Nothing in this section has been executed.

### 6.1 Recommended configuration

| Setting              | Value                                                               |
| -------------------- | ------------------------------------------------------------------- |
| Product              | Cloudflare Pages (static, no adapter, no Worker)                    |
| Repository / branch  | `hmarquardt/the-open-frontier`, production branch `main`            |
| Build command        | `npm run build`                                                     |
| Output directory     | `dist`                                                              |
| Node version         | 22 (from `.nvmrc`)                                                  |
| Environment variable | `PUBLIC_CFLAB_SITE_ID` — unset until analytics is authorised        |
| Custom domains       | `theopenfrontier.org`, `www.theopenfrontier.org` (redirect to apex) |

### 6.2 Keeping preview gated

Pages builds **preview deployments** for every non-production branch automatically. That is the safe
half: a preview URL is a working site, so it must stay unindexed and unlinked.

1. Preview deployments must be verified with `preview_urls` disabled at the Worker level if a Worker
   is ever added, and must never be attached to a custom domain.
2. Production activation requires an explicit owner decision. The repository's `deploy.yml` stays
   disabled; enabling Pages' built-in Git integration on `main` would bypass that gate, so **the Pages
   project must be created with its production branch set to a branch that is not auto-built**, or
   with automatic production deployments turned off, until the owner authorises activation.
3. Do not connect a main-branch deployment integration that could ship on merge.

### 6.3 Activation and rollback

Activation: owner authorisation → point the Pages production branch at the reviewed commit → confirm
`noindex` is absent on production and analytics is still inert → attach the custom domains.

Rollback: Pages retains prior deployments. Rollback is activating a previous successful deployment,
not a rebuild, and it never touches DNS. **Rollback has not been rehearsed**, and that rehearsal is a
precondition for the first production deploy.

### 6.4 Costs at current Cloudflare pricing

| Item                                                                                  | Cost                   |
| ------------------------------------------------------------------------------------- | ---------------------- |
| Pages static hosting — free tier (unlimited requests and bandwidth, 500 builds/month) | $0                     |
| DNS and zone (existing account)                                                       | $0                     |
| Domain renewal, $11.20/year amortised                                                 | ≈ $0.93/month          |
| Workers paid plan (only if a Worker is later adopted)                                 | $5/month, not required |
| **Recurring total**                                                                   | **≈ $1/month**         |

Cloudflare's free tier is sufficient for this site: 500 builds per month exceeds our release cadence
by two orders of magnitude, and static asset requests are unmetered.

### 6.5 Analytics registration (prepared, not executed)

1. Register `theopenfrontier.org` in CFLab and obtain an `as_…` site id.
2. Set `PUBLIC_CFLAB_SITE_ID` in the Pages build environment only — never in the repository.
3. Re-run `npm run check:build`; the analytics assertions flip from "absent" to "present on indexable
   pages only".
4. Verify in a browser that the 404 page emits nothing and that UTM parameters survive a load.

No external analytics change was made in this phase.

## 7. Controlled preview procedure (Phase 2, Task 6) — prepared only

**Executor:** owner, or an agent acting on explicit written authorisation. **Nothing below has been run.**

### 7.1 Constraints this procedure respects

Static build only · manual gate · no production deployment from `main` · no custom domain · no DNS
change · no new API token · no paid service · no analytics · noindex on preview.

### 7.2 Commands, in order

```bash
# 0. Build and validate locally. If any step fails, stop — do not deploy a failing build.
npm ci
npm run verify:all

# 1. Confirm the build is what we think it is.
node scripts/corpus-metrics.mjs
grep -c 'name="robots" content="noindex' dist/*/index.html || true

# 2. Direct upload of the existing static build to a preview branch.
#    A direct upload creates no Git integration, so nothing can auto-deploy from main.
npx wrangler pages deploy dist \
  --project-name the-open-frontier \
  --branch preview/phase-2 \
  --commit-dirty=true

# 3. Record the returned preview URL. Do not attach a custom domain.
```

### 7.3 Access control

1. **Primary control: unlisted URL.** A preview URL is not linked from anywhere, is not in the sitemap
   (the sitemap emits the canonical production origin only), and carries `X-Robots-Tag: noindex` plus a
   `noindex` meta tag on preview hostnames.
2. **Secondary control: Cloudflare Access.** If the owner's existing Zero Trust organisation is
   available, put the preview hostname behind an Access application with an email allow-list. This uses
   existing authorised infrastructure and adds no new paid service at this scale.
3. **Do not** put preview content behind Cloudflare Access and then describe it as confidential: the
   repository is public and the same content is in git.

### 7.4 Verification checklist on the preview host

- `robots.txt` disallows all; no production sitemap advertised.
- `noindex` present in `<head>`; `canonical` still points at `theopenfrontier.org` (expected, and the
  reason the preview must not be indexed).
- One article URL resolves; one **held-back** article URL returns 404 (this is the gating proof).
- Social card fetches over HTTPS and is 1200×630.
- No analytics script in the HTML.
- Header and footer links resolve on the preview origin.

### 7.5 Rollback and removal

- **Rollback:** Pages keeps every deployment. Re-activate the previous successful deployment; do not
  rebuild, and never touch DNS.
- **Removal:** `npx wrangler pages project delete the-open-frontier` after the preview is no longer
  needed, then confirm the hostname 404s.
- **Rehearsal required:** perform one rollback and one removal against the preview before any production
  deployment. Until that rehearsal happens, production stays gated.

## 8. Production architecture (Phase 3)

```
GitHub PR ──► CI (format, lint, types, 140 tests, corpus validation, build, static output, browser)
                    │  on pull_request: reports only, cannot deploy
                    ▼
              merge to main
                    │
                    ▼
              CI on main ──► success ──► "Deploy production" (workflow_run)
                                          │  preflight: secrets present?
                                          │  build + check:build + version.json
                                          │  wrangler pages deploy --branch=main
                                          └─► smoke test: 200, manifest SHA, no noindex, held article 404
```

**One authoritative path.** `deploy.yml` is triggered only by a _successful_ `CI` run on `main`, or by
manual dispatch. There is no Pages Git integration and no local-upload convention, because a second
route is a second way to skip the gate. If a Pages Git integration is ever enabled on the project,
`deploy.yml` must be deleted in the same change.

**Required secrets** (Settings → Secrets and variables → Actions):

| Secret                  | Scope                                     | Why            |
| ----------------------- | ----------------------------------------- | -------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare Pages: Edit, one account       | Deploy only    |
| `CLOUDFLARE_ACCOUNT_ID` | not secret in practice, but kept together | Target account |

If either is missing, the job fails at preflight naming the missing secret. It does not skip: a green
run that published nothing is worse than a red run that says why.

**Traceability.** Every deployment writes `dist/version.json` (`commit`, `short`, `built`, `version`),
which is smoke-tested against the expected SHA. `/version.json` is served with `no-store`, so the
deployed commit is always checkable at `https://theopenfrontier.org/version.json`.

## 9. Rollback

Three levels, cheapest first.

1. **Revert the content** (preferred). `git revert <sha>` → PR → CI → merge → the pipeline redeploys.
   Slowest but leaves the history honest and the site consistent with `main`.
2. **Roll back the deployment** (fastest, for a broken build). In the Cloudflare dashboard: Workers &
   Pages → `the-open-frontier` → Deployments → select the last good deployment → _Rollback_. This is a
   pointer change, takes seconds, and touches no DNS. Cloudflare builds no new asset during a rollback.
3. **Disable the pipeline** (containment). Actions → _Deploy production_ → _Disable workflow_, then
   merge a fix through CI. Use when the fault is in the deploy workflow itself.

After any rollback, confirm `/version.json` reports the commit you expect — a rollback that leaves a
stale manifest is a rollback you cannot audit.

## 10. Costs (actual, free tier)

| Item                                                                                     | Cost           |
| ---------------------------------------------------------------------------------------- | -------------- |
| Cloudflare Pages, static, free tier (500 builds/month, unlimited requests and bandwidth) | $0             |
| GitHub Actions on a public repository                                                    | $0             |
| Cloudflare DNS for the zone                                                              | $0             |
| TLS certificate (Universal SSL)                                                          | $0             |
| Analytics (CFLab, first-party)                                                           | $0             |
| Domain registration, $11.20/year                                                         | ≈ $0.93/month  |
| **Total recurring**                                                                      | **≈ $1/month** |

No paid service is used. Estimated build minutes per release: under 2.

## 11. Analytics configuration

Set `PUBLIC_CFLAB_SITE_ID` in the Pages project environment (Production _and_ Preview, separately), not in
the repository. `check:build` asserts that no analytics script is emitted when the variable is absent,
and the 404 page must never emit one. Registration is a CFLab-side action requiring credentials this
agent does not hold; see `PRODUCTION_LAUNCH_REPORT.md`.

## 12. How to release

1. Branch from `main`. Change content or code.
2. `npm run verify:all` locally — this is the same suite CI runs.
3. Open a PR. CI runs; nothing deploys.
4. Merge when green. `Deploy production` fires automatically, or dispatch it manually.
5. Watch the run: preflight → build → deploy → smoke test. The summary carries the commit and URL.
6. Verify `https://theopenfrontier.org/version.json` names the commit you merged.

**Diagnosing a failure.** Preflight failure → missing secret. Build failure → reproduce with
`npm run build`; the corpus is validated _inside_ the build, so a research error surfaces here, not in
production. Smoke failure naming a 404/200 mismatch → check publication gating first: a held article
reaching production fails the pipeline by design.

## 13. Content release rules

Only articles whose frontmatter says `publicationStatus: ready_for_owner_review` are eligible; the
predicate lives in `src/lib/publication.ts` and drives routes, RSS, the sitemap and navigation. Held
articles are absent from the build, and the deploy smoke test asserts one of them 404s. Changing an
article's status is an editorial decision, not a build setting.
