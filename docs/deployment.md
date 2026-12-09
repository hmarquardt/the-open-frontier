# Deployment & rollback runbook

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
