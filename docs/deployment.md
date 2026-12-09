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
