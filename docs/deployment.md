# Production deployment and rollback

The canonical origin is `https://theopenfrontier.org`. On December 10, 2026 the homepage, RSS and sitemap returned HTTP 200. The version manifest returned 404. The last production workflow on main reached Wrangler and failed during a Workers API request. The commit serving readers could not be verified. [Deployment run](https://github.com/hmarquardt/the-open-frontier/actions/runs/48373999784)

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

## Infrastructure closeout

Every normal Astro build emits the version manifest from the Git checkout. The deploy job compares the complete SHA before uploading and again at the live endpoint. The bootstrap deployment did not include this file. A live repair requires an authorized release of a validated build; the artifact from CI supplies pre-release evidence.

The most recent main deployment was denied access to the `the-open-frontier` Worker. Confirm an authorized `CLOUDFLARE_API_TOKEN` with Individual Workers Editor scoped to the existing `the-open-frontier` Worker before authorizing the production merge. The original scoped credential received HTTP 403 reading the named service. The bootstrap OAuth session is a local operator credential.

### Two analytics systems, two mechanisms

- **CFLab collector** (first-party, opt-in): `PUBLIC_CFLAB_SITE_ID` builds `analyticsEnabled`; the client is `/assets/analytics.js` and posts to `https://analytics.aismallbizguru.com/collect`, which is why that origin is the only third-party `connect-src` entry.
- **Cloudflare Web Analytics** (zone-level automatic injection): Cloudflare appends a `<script type="module">` for `https://static.cloudflareinsights.com/beacon.min.js/<version>` with `data-cf-beacon` carrying the zone's site token. It is not in `dist/`; it arrives at the edge. Automatic injection reports to **same-origin** `/cdn-cgi/rum`, so `connect-src 'self'` is sufficient.

Because of the injection, `script-src` carries exactly one third-party origin:
`https://static.cloudflareinsights.com`. It is written as an origin rather than the documented
file path (`…/beacon.min.js`) because Cloudflare appends a version segment, and CSP path matches
are exact unless the source ends in `/`; a file-level source would silently stop matching on the
next beacon release. `tests/security-headers.test.ts` pins the whole policy, forbids wildcards and
`'unsafe-inline'`/`'unsafe-eval'` in `script-src`, and `check:build` fails if the shipped
`dist/_headers` loses the origin or gains a wildcard. Disabling the beacon in the Cloudflare
dashboard (or turning off automatic injection) allows the origin to be removed again.

The existing CFLab collector uses `PUBLIC_CFLAB_SITE_ID`, a public GitHub Actions repository variable shared by CI and the production build. The owner-approved registration covers `theopenfrontier.org` as the primary hostname and `www.theopenfrontier.org` as its alias. It uses 90-day raw retention and honors DNT and GPC. The production CSP allows the existing collector origin, the client sends only the referrer origin, and the 404 page excludes the client.
