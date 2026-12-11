# Production deployment and rollback

The canonical origin is `https://theopenfrontier.org`. The December 11, 2026 release established the version 1.0 feature-freeze baseline. The live manifest records the exact deployed commit. [Live version manifest](https://theopenfrontier.org/version.json)

## Current release mechanism

The authoritative configuration is [deploy.yml](../.github/workflows/deploy.yml) and [wrangler.json](../wrangler.json). Wrangler deploys the `the-open-frontier` Worker and the static `dist/` assets. The configuration records the apex and www custom domains. CI deploys code and assets to the existing Worker without submitting a domain or route change. Live HTTP does not establish which credentials or configuration produced the current installation.

A successful **CI** run on main triggers **Deploy production**. A manual dispatch can also start it. The production environment had no GitHub required reviewers at inspection. Obtain explicit editorial approval and separate owner authorization for the exact release **before merging to main or dispatching deployment**. PR validation is isolated from that release path. Earlier launch approvals applied to their own releases.

## Validation and deployment

1. Review the article, cited evidence, record changes, reply obligations and social artwork together. Follow the [editorial intake contract](editorial-intake.md) for agent submissions.
2. Validate the exact change with `npm run verify:all` and `npm run check:browser`. Confirm the draft predicate in `src/lib/publication.ts` across article routes, navigation, RSS and sitemap.
3. After release authorization, use the existing production workflow. It checks for its two Cloudflare secrets, builds the selected commit, validates the static output including the full checkout SHA in `dist/version.json`, and deploys through Wrangler. Keep secrets inside the authorized repository configuration.
4. Inspect the deploy result and smoke checks for the live commit, apex, www and a held route. For intake articles the read-only verification workflow compares the expected commit from the deploy log against the live manifest, article, feed, sitemap and social image. A missing manifest or mismatch leaves the release unverified.

## Rollback and historical records

Obtain owner authorization for the rollback target. Revert the release change through a reviewed PR and the same CI/deploy path, then compare the live manifest with the resulting revert commit and check held routes. This intake pilot did not deploy or rehearse a rollback.

The [launch report](../PRODUCTION_LAUNCH_REPORT.md) and [Phase 0 report](../PHASE_0_REPORT.md) retain their dated observations. Prior Pages proposals and credential estimates are historical. The current analytics integration uses the build-time `PUBLIC_CFLAB_SITE_ID` and stays inert when unset. The intake workflow does not register sites or provision infrastructure.

## Version 1.0 infrastructure closeout

On December 11, 2026, GitHub merged the Civic Response accessibility fix as `e972e80aeaa51d9b201b24d5af9750fc83fab9eb`. Main CI and the automatic Cloudflare Workers deployment succeeded. The live manifest matched that full commit. [Accessibility PR](https://github.com/hmarquardt/the-open-frontier/pull/9) · [Main CI](https://github.com/hmarquardt/the-open-frontier/actions/runs/48845858827) · [Production deploy](https://github.com/hmarquardt/the-open-frontier/actions/runs/48846166861)

- **HTTPS.** The owner enabled Always Use HTTPS. The apex and www host returned HTTP 301 to HTTPS over IPv4 and IPv6. The HTTPS www redirect preserved the route and query on its way to the canonical apex.
- **Accessibility and drafts.** Production browser checks covered shortcut hover entry and exit, visible keyboard focus, and both motion preferences at desktop and mobile widths. The minimum measured contrast was 8.82:1. The held editorial candidates and their social cards returned 404. The drafts were absent from RSS and the sitemap.
- **Analytics and security.** CFLab accepted the cookieless verification pageview and honored DNT and GPC. The owner accepted Cloudflare Web Analytics as a portfolio audit exception. Cloudflare may inject its beacon, and the existing production CSP blocks the external script in Chromium. The final portfolio audit found only the accepted beacon console messages. CSP and the other security headers retain their production policy.
- **Congressional maintenance.** The maintenance workflow is active on `main`. The first run opened draft PR #8 for a directory provenance update. Scheduled refresh and owner review continue under the existing runbook. [Maintenance run](https://github.com/hmarquardt/the-open-frontier/actions/runs/48841490621) · [Draft PR #8](https://github.com/hmarquardt/the-open-frontier/pull/8)

**Version 1.0 is feature-frozen.** Infrastructure and feature development resume only when a material defect is discovered. Editorial approval, release authorization, and scheduled directory maintenance follow the existing procedures. The version manifest is the authoritative record of the deployed build.

Every normal Astro build emits the version manifest from the Git checkout. The deploy job compares the complete SHA before uploading and again at the live endpoint. The bootstrap deployment did not include this file. A live repair requires an authorized release of a validated build; the artifact from CI supplies pre-release evidence.

Production CI deploys with the existing repository Actions credential scoped to the `the-open-frontier` Worker. The December 10 Workers API 403 occurred before the authorized credential was installed. [Historical deployment run](https://github.com/hmarquardt/the-open-frontier/actions/runs/48373999784)

The existing CFLab collector uses `PUBLIC_CFLAB_SITE_ID`, a public GitHub Actions repository variable shared by CI and the production build. The owner-approved registration covers `theopenfrontier.org` as the primary hostname and `www.theopenfrontier.org` as its alias. It uses 90-day raw retention and honors DNT and GPC. The production CSP allows the existing collector origin, the client sends only the referrer origin, and the 404 page excludes the client.
