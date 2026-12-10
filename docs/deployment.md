# Production deployment and rollback

The canonical origin is `https://theopenfrontier.org`. On December 10, 2026 the homepage, RSS and sitemap returned HTTP 200. The version manifest returned 404. The last production workflow on main reached Wrangler and failed during a Workers API request. The commit serving readers could not be verified. [Deployment run](https://github.com/hmarquardt/the-open-frontier/actions/runs/48373999784)

## Current release mechanism

The authoritative configuration is [deploy.yml](../.github/workflows/deploy.yml) and [wrangler.json](../wrangler.json). Wrangler deploys the `the-open-frontier` Worker and the static `dist/` assets. Some workflow step labels still say “Pages”. The configuration declares apex and www custom domains. Live HTTP does not establish which credentials or configuration produced the current installation.

A successful **CI** run on main triggers **Deploy production**. A manual dispatch can also start it. The production environment had no GitHub required reviewers at inspection. Obtain explicit editorial approval and separate owner authorization for the exact release **before merging to main or dispatching deployment**. PR validation is isolated from that release path. Earlier launch approvals applied to their own releases.

## Validation and deployment

1. Review the article, cited evidence, record changes, reply obligations and social artwork together. Follow the [editorial intake contract](editorial-intake.md) for agent submissions.
2. Validate the exact change with `npm run verify:all` and `npm run check:browser`. Confirm the draft predicate in `src/lib/publication.ts` across article routes, navigation, RSS and sitemap.
3. After release authorization, use the existing production workflow. It checks for its two Cloudflare secrets, builds the selected commit, checks the static output, writes `dist/version.json` and deploys through Wrangler. Keep secrets inside the authorized repository configuration.
4. Inspect the deploy result and smoke checks for the live commit, apex, www and a held route. For intake articles the read-only verification workflow compares the expected commit from the deploy log against the live manifest, article, feed, sitemap and social image. A missing manifest or mismatch leaves the release unverified.

## Rollback and historical records

Obtain owner authorization for the rollback target. Revert the release change through a reviewed PR and the same CI/deploy path, then compare the live manifest with the resulting revert commit and check held routes. This intake pilot did not deploy or rehearse a rollback.

The [launch report](../PRODUCTION_LAUNCH_REPORT.md) and [Phase 0 report](../PHASE_0_REPORT.md) retain their dated observations. Prior Pages proposals and credential estimates are historical. The current analytics integration uses the build-time `PUBLIC_CFLAB_SITE_ID` and stays inert when unset. The intake workflow does not register sites or provision infrastructure.
