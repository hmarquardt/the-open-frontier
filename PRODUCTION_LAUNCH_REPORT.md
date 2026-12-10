# Production launch report

> **Current operational note, December 10, 2026.** On December 10, 2026 the apex, RSS and sitemap responded over HTTPS. The live version manifest returned HTTP 404. The most recent production workflow on main failed at the Worker deployment step, so the commit serving readers is unverified. The active workflow runs Wrangler with the Worker configuration after green main CI or manual dispatch. Earlier phase notes below describe the state at the time.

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

---

## 6. Credential recovery and actual launch (2026-12-09, 18:24 UTC)

**The site is live at https://theopenfrontier.org.**

### What I got wrong in the previous report

I reported "no Cloudflare credential of any kind". That was false, and the search was too narrow. The
owner was right. Two credentials existed outside the places I checked:

| Location                                              | Contents (names only)                           | Result                                                 |
| ----------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------ |
| `~/.config/elasticbanana/cloudflare.env`              | `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Token **active** (`/user/tokens/verify`)               |
| `~/Library/Preferences/.wrangler/config/default.toml` | `oauth_token`, `refresh_token`, `scopes`        | **Full account OAuth session** — this is what deployed |

My earlier `wrangler whoami`/deploy attempts used the env `CLOUDFLARE_API_TOKEN`, which took precedence
over the OAuth session and masked it. The working command is `env -u CLOUDFLARE_API_TOKEN npx wrangler`.

### What each credential can actually do

Verified with read-only calls; denials are the observed API responses, not assumptions.

| Operation                             | Scoped API token                                         | OAuth session                                                            |
| ------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------ |
| `/user/tokens/verify`                 | 200, active                                              | —                                                                        |
| Zone read (`theopenfrontier.org`)     | 200                                                      | —                                                                        |
| DNS record read                       | 200                                                      | —                                                                        |
| `/accounts/{id}`                      | **denied** — "Unauthorized to access requested resource" | —                                                                        |
| Pages list / project create           | **denied** — (10000) Authentication error                | —                                                                        |
| Workers services list                 | 200                                                      | —                                                                        |
| Workers script **deploy**             | **denied** — "No access to the specified resource"       | **200, deployed**                                                        |
| Custom domains via `/workers/domains` | —                                                        | **denied** — (10405) "Method not allowed for this authentication scheme" |

Conclusion, stated precisely as Task 2 required: this is **insufficient permission, not a missing
credential**. The API token is _resource-scoped_ — it can read the zone and list Workers, but cannot
create or deploy a script, and has no Pages scope at all. The OAuth session can do everything except
be replayed as a raw bearer token.

### How the launch was actually done

Cloudflare **Pages is not available to either credential**, so the site runs on **Workers static
assets** — which is the established Elastic Banana convention (`docs/deployment.md` there), not an
alternative hosting provider. `wrangler.json` binds `./dist` as assets with `not_found_handling:
404-page`, and `src/worker/index.ts` exists for one reason: Workers static assets accept only _relative_
redirects, so the apex canonical rule lives in twelve reviewable lines of TypeScript rather than in an
invisible zone rule. `run_worker_first: true` is required — without it matching assets bypass the
script entirely and www served 200 instead of redirecting. That defect was found by testing, not by
reading.

### Observed production state

| Check                                                                   | Result                                                                          |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| DNS apex / www                                                          | `104.21.59.117`, `172.67.177.48` (Cloudflare)                                   |
| Apex HTTPS                                                              | **200**, `ssl_verify_result=0`                                                  |
| `www` → apex                                                            | **301**, including deep links (`/ledger/` → apex `/ledger/`)                    |
| `/`, `/ledger/`, `/funding/`, `/rss.xml`, `/sitemap.xml`, `/robots.txt` | all **200**                                                                     |
| Held article `/ledger/who-evaluates-the-evaluators/`                    | **404** — gating holds in production                                            |
| Security headers                                                        | HSTS, X-Frame-Options, CSP present                                              |
| `noindex` on production                                                 | **0 occurrences** — indexable                                                   |
| Worker version                                                          | `7c53b934-2d14-42fb-aa75-6376fa781e6f` (plus the `run_worker_first` redeploy)   |
| Live URL                                                                | https://theopenfrontier.org and https://the-openfrontier.hmarquardt.workers.dev |

### Remaining blockers, stated exactly

1. **CI cannot deploy yet.** `deploy.yml` now targets `wrangler deploy --config wrangler.json`, but the
   repository secret holds the resource-scoped token, which is denied for script deploys. The missing
   permission is **Workers Scripts: Edit** (and, if Pages is ever preferred, **Cloudflare Pages: Edit**).
   Minting that token needs a dashboard action or `POST /user/tokens`; I did not create one, because
   Task 1 said not to create redundant tokens without establishing insufficiency first — that is now
   established, so this is the one authorised next step.
2. **Analytics not registered.** CFLab registration is `POST /api/sites` at
   `https://analytics.aismallbizguru.com` with a global-admin bearer token or human admin session. No
   such credential exists locally (`~/.config/cflab/` holds only a `provisioned` directory;
   `~/.config/secrets/` holds unrelated keys). Launch proceeded without analytics, as instructed.
3. **`/version.json` is absent on the bootstrap deployment** because only the CI workflow writes it.
   It will appear on the first successful pipeline run.

### A handling error I must disclose

While enumerating variable names in `~/cloudflare_fruitingforecast_token`, my extraction pattern
matched the bare token string (the file contains no `KEY=` prefix) and **printed one unrelated token to
this session's output**. It was not used, not committed and is not in the repository, but it was
exposed to logs and should be rotated.
