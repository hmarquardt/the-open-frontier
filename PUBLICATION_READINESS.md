# Publication Readiness — Phase 1

**Verdict: technically ready to deploy; editorially not yet cleared by the owner.**

Nothing here has been deployed. Deployment remains disabled.

## 1. Web standard checklist

| Requirement                           | Status | Evidence                                                                                                 |
| ------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------- |
| Inline SVG favicon (`data:` URI)      | pass   | `check:build` decodes and validates it on all 33 pages                                                   |
| Page-specific titles and descriptions | pass   | unique titles, 40–320 char descriptions, validated                                                       |
| Canonical URLs                        | pass   | absolute, trailing-slash, no query strings, matches route                                                |
| Open Graph + X Card                   | pass   | complete on every indexable page                                                                         |
| Per-article 1200×630 social cards     | pass   | 9 article cards + 1 default, all verified `image/png` at exact size                                      |
| RSS                                   | pass   | `/rss.xml`, all item links resolve                                                                       |
| Sitemap                               | pass   | 20 canonical URLs, no drafts, no 404                                                                     |
| robots.txt                            | pass   | declares sitemap, disallows `/api/`, `/admin/`, `/preview/`                                              |
| Responsive typography                 | pass   | `clamp()` scale, body ≥ 16px                                                                             |
| Accessibility                         | pass   | AA contrast computed from rendered colours; zero overflow at 6 widths; visible focus rings; 44px targets |
| Keyboard interaction                  | pass   | 6 tab stops verified with visible rings                                                                  |
| Heading hierarchy                     | pass   | exactly one `<h1>`, no skipped levels, all pages                                                         |
| No empty grid artifacts               | pass   | empty states replaced by real records; remaining empties are explicit                                    |
| Accurate dates and attribution        | pass   | every record carries `retrievalDate`; every article names author, date, epistemic note                   |
| No broken internal links              | pass   | 33 pages crawled                                                                                         |

## 2. Analytics — proposed, not activated

The CFLab client is implemented, self-hosted and inert without a registered site id. **No site has
been registered for `theopenfrontier.org`.** Recommended sequence, requiring owner authorization:

1. Register `theopenfrontier.org` in CFLab and obtain an `as_…` site id.
2. Set `PUBLIC_CFLAB_SITE_ID` **in the build environment only** — never commit it.
3. Re-run `npm run check:build`; the analytics assertions switch from "absent" to "present on
   indexable pages only".
4. Verify in a browser that the 404 page emits nothing and that UTM parameters survive.

## 3. Hosting recommendation

**Recommendation: Cloudflare Pages, static output, no adapter.**

- The build is 33 static pages plus JSON endpoints; there is no runtime.
- Pages gives atomic deploys, instant rollback to a prior deployment, and no server to patch.
- The domain is already registered in the existing Cloudflare account with an active zone, so no new
  DNS provider is introduced.

**Deliberately not recommended for this phase:** a Worker. Canonical-host redirects and security
headers are worth having, but adding a Worker means adding a deploy surface, a rollback path and a
second thing to secure. If adopted, it should be its own reviewed change.

Either option requires **no new API token**: an existing account-level token or the repository's
existing Cloudflare credentials are sufficient for Pages.

## 4. Deployment plan (not executed)

1. Owner authorizes deployment in writing, separately from Phase approval.
2. Create the Pages project; connect the repository; set build command `npm run build`, output `dist`.
3. Deploy to a **preview** hostname first; confirm `noindex` and that analytics are still inert.
4. Run the live smoke set against the preview: 404 status, metadata, social image over HTTP
   (`image/png`, 1200×630), robots, sitemap, RSS.
5. Only then attach `theopenfrontier.org` and `www`, with the owner present.
6. Record the deployed commit SHA and publish it, so post-deploy checks compare live output to a
   known revision.

## 5. Rollback

Redeploy the previous known-good commit through the same path; Pages retains prior deployments, so
rollback is an activation, not a rebuild. Rollback never alters DNS and has not yet been rehearsed —
that rehearsal is a prerequisite for the first production deploy.

## 6. Editorial readiness

- 9 articles published in draft-review state; 6 are new in this phase.
- Every analysis/briefing piece cites at least one evidence record (enforced by test).
- **Right of reply has not been offered** to Anthropic, OpenAI or the California authors for the
  claims in these pieces. Under our own editorial policy that is a precondition for publication, not
  an afterthought.
- Owner review of the six new drafts is required before any public launch.

## 7. Funding disclosure (owner-confirmed)

The owner has confirmed that The Open Frontier is **entirely founder-funded** with no external
financial supporters, and has approved opening the project to future donations and sponsorships in
principle. The live `/funding/` page therefore states:

> The Open Frontier is currently entirely founder-funded. It has no external financial supporters,
> no advertising and no sponsors. It is open to future donations and sponsorships on the terms set
> out in the funding policy and recorded in the funding registry.

This is now **owner-confirmed** rather than proposed, and it is recorded as the first entry in the
funding registry (`founder-capital`, basis `self_declaration`, disclosed 2026-12-09).

Policy approved in principle, with the owner corrections of 2026-12-09 applied
(subject funding requires enhanced review rather than refusal; advertising is not currently accepted
rather than permanently refused). **No specific arrangement is approved** — each requires owner sign-off
under `FUNDING_POLICY.md` §4 and §12. No payment processing, donation form, sponsorship pricing or
solicitation exists in the build, and `check:build` fails if any of it appears.

## 8. Blocking items before public launch

1. Owner review of the six new articles.
2. Right of reply to named subjects.
3. Owner confirmation of the funding statement.
4. Authorization to deploy.
5. Rehearsed rollback.

**Phase 1.1 update:** the legislative-source blocker is resolved for AB 1 and SB 27 (official text retrieved). The financial mischaracterisation in the consolidated report is also corrected. Remaining launch blockers are right of reply, owner editorial review, deployment authorisation and a rehearsed rollback.

## Phase 2 update (2026-12-09): blockers closed, and what replaced them

**Closed:**

- The legislative-source blocker. Both bills were read from the official record, and their
  Legislative Counsel's Digests supplied the operative provisions, including the 30-day advance-notice
  requirement, the evaluator reporting cycle and SB 27's compute-use limitation.
- The founder funding statement. The LTBT's stated powers, its override clause and its current
  membership are recorded from the company's own page, so the question "what does the founder control?"
  no longer rests on second-hand description.
- The IPO mischaracterisation. The gap is selling-shareholder proceeds, not expenses.
- Publication gating. Article status is now an explicit field, and routes, RSS, the sitemap and
  navigation all read one predicate (`src/lib/publication.ts`). Four articles are held back and provably
  absent from the build.

**Open — and genuinely blocking:**

1. **Owner authorisation.** Five articles are cleared by the desk for owner review. None is approved.
2. **Right of reply.** Five drafts prepared, none sent, none answered. Three articles depend on them.
3. **Lobbying reconciliation.** Whether outside-firm fees sit inside the in-house figure is unresolved,
   so the money article stays held.
4. **The styled PDFs.** Operative wording rests on the digest. This is defensible but not final.
5. **Rehearsed rollback.** Still not rehearsed, and still a precondition for any production deploy.

**Not a blocker, but must not be misdescribed:** the repository is public. Held-back articles are
visible in git history and on GitHub. Gating controls what a reader of the _site_ can reach; it is not
confidentiality, and no commit should be described as confidential.

## Controlled preview (prepared, not executed)

See `docs/deployment.md` §6–7. Nothing external has been created: no Pages project, no token, no DNS
record, no domain, no analytics.
