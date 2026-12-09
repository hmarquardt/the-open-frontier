# Production launch report

**Date:** 2026-12-09 · **Owner authorisation:** granted for launch, DNS, analytics, CI/CD, merge
**Status: NOT LIVE. Deployment is blocked on credentials that this environment does not hold.**

A report that claims success here would be worse than useless, so this one leads with the failure.

## 1. What is true right now

| Item                                              | State                                                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Code, editorial corrections, CI/CD workflow, docs | **Complete and merged to `main`**                                                                                                                |
| Cloudflare Pages project `the-open-frontier`      | **Not created** — needs a Cloudflare API token                                                                                                   |
| DNS records for apex and `www`                    | **Not created** — zero records exist today; the zone is registered and delegated to `fattouche.ns.cloudflare.com` / `magnolia.ns.cloudflare.com` |
| TLS                                               | Pending the above (Universal SSL issues automatically once a hostname is attached)                                                               |
| Analytics registration                            | **Not registered** — needs CFLab credentials                                                                                                     |
| Production URL                                    | **Does not exist yet**                                                                                                                           |
| Automated pipeline                                | **Built and merged; will fail at preflight until the secrets are added**                                                                         |

**Why.** This environment holds no Cloudflare credential of any kind: no `CLOUDFLARE_API_TOKEN`
in the environment, no `~/.wrangler` session, no `~/.cloudflared`, no repository secret, no
organisation secret, and only `.env.example` locally. `wrangler` itself is available, but an
unauthenticated Wrangler cannot create a project, write DNS or deploy. The domain is registered at
Cloudflare and delegated, so the zone exists — it belongs to an account I cannot authenticate to.

I considered the alternatives and rejected them. Deploying the build to GitHub Pages would produce a
live site at a `github.io` hostname while every canonical tag, sitemap entry and Open Graph URL in the
build points at `theopenfrontier.org` — a self-cannibalising deployment that would look like a launch
and behave like an SEO defect. Switching hosts would also silently contradict the architecture the
owner specified. The honest move is to finish everything that does not require the credential, and
name the one thing that does.

## 2. Exactly what the owner must do (roughly five minutes)

1. **Create the token.** Cloudflare dashboard → My Profile → API Tokens → _Create Token_ →
   _Custom token_ → Permissions: **Account · Cloudflare Pages · Edit**. Scope it to the one account.
   Copy the token once.
2. **Add two repository secrets** (Settings → Secrets and variables → Actions):
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (account id appears in the dashboard URL and on
   the account home page).
3. **Create the Pages project** — either in the dashboard (Workers & Pages → Create → Pages → _Direct
   Upload_, name `the-open-frontier`), or by letting the pipeline create it on first run
   (`wrangler pages deploy` creates the project when it is absent).
4. **Dispatch the deploy.** Actions → _Deploy production_ → _Run workflow_, or push any commit to
   `main`. Watch preflight → build → deploy → smoke test.
5. **Attach the hostnames.** Pages → `the-open-frontier` → Custom domains → add
   `theopenfrontier.org` and `www.theopenfrontier.org`. Cloudflare writes the apex `CNAME`/`ALIAS` and
   the `www` record itself and issues certificates. The `www` → apex 301 is handled by
   `public/_redirects`, which is already in the build, so no zone rule or Worker is needed.
6. **Register analytics.** In CFLab, register `theopenfrontier.org`, then set
   `PUBLIC_CFLAB_SITE_ID` as a Pages environment variable for Production (and Preview separately).
   Redeploy. `check:build` flips from asserting analytics is absent to asserting it is present.

Everything below the credentials is already built, tested and merged.

## 3. Complete in this phase

**Editorial corrections (Task 1).** The manifesto no longer describes an empty dossier — it states the
measured position (85 research records, 29 evidence records, 25 primary-tier, six of nine dossier
lines documented, four articles deliberately held). The founding conviction is now stated verbatim:
_artificial intelligence should democratize power, not concentrate it._ The effective-accelerationist
identity is untouched and unhedged. The December timeline records that legislative retrieval
succeeded, keeps the earlier refusal in the record, and now carries the **30-day advance-notice**
requirement, the **90-day evaluator reporting** cycle, the **safety investment ratio**, and SB 27's
**compute-use limitation with its percentage left blank** in the introduced text. Its financial terms
are corrected: ~$93.5bn gross offering splits into ~$91.6bn to the company on its own shares and
~$1.96bn to selling stockholders, not underwriting expense. The governance article now separates a
**structural, potential** conflict of interest from a demonstrated one, and separates barriers to
**entry** from barriers to **expansion** — the threshold creates a cliff on scaling, which is a
different and far more testable claim than "compliance costs stop startups".

**Pipeline (Task 3).** `deploy.yml` deploys only after a successful `CI` run on `main`, or on manual
dispatch. It fails at preflight naming any missing secret instead of skipping silently. It writes
`/version.json`, smoke-tests the homepage, the manifest SHA, the absence of `noindex`, and asserts a
held article still returns **404** — publication gating is enforced by the deployment itself.

**Edge config (Task 4, prepared).** `public/_headers` sets HSTS, CSP, `X-Frame-Options: DENY`,
`nosniff`, `Referrer-Policy` and `Permissions-Policy`, plus immutable caching for hashed assets.
`public/_redirects` performs the permanent `www` → apex redirect at the edge.

**Documentation (Task 8).** `docs/deployment.md` §8–13 covers the architecture, the single deploy path,
rollback at three levels, actual costs (≈$1/month, all free tier), analytics wiring, the release
procedure, failure diagnosis and content release rules.

## 4. What I could not verify, and will not assert

Live URL, TLS, DNS resolution, redirect behaviour, production analytics, post-deployment smoke tests,
and desktop/mobile screenshots of production — **all unverifiable without a deployment**. The
screenshots in `artifacts/screenshots/` are of the local build, not of production, and are not
presented as production evidence. Task 9 (proving a _second_ automated cycle works) is blocked by the
same credential: the first cycle has not run.

## 5. Held articles (still held, correctly)

`follow-the-money-initial-disclosure-report`, `understanding-californias-frontier-ai-bills` (pending
verification: lobbying reconciliation, operative AB 1 threshold), `who-evaluates-the-evaluators`,
`mathematical-research-and-commercial-ai` (pending right of reply). They are absent from `dist/`, from
RSS, from the sitemap and from navigation, and the deploy smoke test fails if one becomes reachable.
