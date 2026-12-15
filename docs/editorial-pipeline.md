# Autonomous Editorial Pipeline

The Open Frontier separates news discovery, primary-source verification, editorial handoff preparation, canonical draft PR submission, CI validation reconciliation, owner notification, and authorized release into explicit, resumable stages backed by durable repository state.

## 1. Durable State (`editorial-state`)

Orchestration state lives on an isolated orphan Git branch **`editorial-state`** on `origin`, never on `main` and never inside Astro `src/` or `dist/`.

- `state/pipeline-state.json` — pipeline index, `lastDiscoveryAt`, `lastBriefingDate`, `discoveryIntervalMinutes` (`240`), and `lastRunSummary`.
- `state/candidates/<storyId>.json` — per-candidate state machine record, fingerprints (`billKeys`, `anchorUrls`, `normalizedHeadline`), verified primary sources with SHA-256 digests and retrieval dates, validated `EditorialHandoffV1` payload, PR/validation metadata, bounded retry state, actionable notes, and append-only transition history.
- `state/notifications.json` — deterministic notification ledger preventing duplicate alerts and recording suppressed no-op runs.
- `state/briefings/latest.md` — latest actionable morning briefing.

All state writes pass `assertPublicSafeJson` (`src/schemas/editorial-pipeline.ts`), rejecting private keys, GitHub/AWS/API credential patterns, and unsafe control characters before any commit.

## 2. State Machine and Resumption Order

Every `tick` resumes unfinished work **before** running throttled discovery:

1. Reconcile existing GitHub editorial PRs (`editorial/*`) into `editorial-state` without overwriting or duplicating them.
2. Reconcile `awaiting_validation` candidates against `Editorial intake / validated draft` commit status on the PR head SHA (ignoring bot-triggered `action_required` runs when the owner-triggered run succeeded or is running, and guarding against stale runs from earlier revisions), and observe any owner-cleared draft flags or merges (`owner_approved_pending_release` → `released` → `verified_live`).
3. Submit `ready_for_submission` (and resume interrupted `submitting_draft`) candidates via `intake/<storyId>.json` on `editorial/<storyId>` + a draft PR targeting `main`, respecting bounded retry backoff (`nextRetryAfter`).
4. Pre-validate `preparing_handoff` / `remediating_validation` candidates locally against `scripts/editorial/import.mjs` (`validate` + `prepare`), invoking `scripts/editorial-pipeline/drafter.mjs` when `EDITORIAL_DRAFTER_CMD` is configured.
5. Verify primary sources for `discovered` / `verifying_primary` / retryable `blocked_source` candidates.
6. Run `config/editorial-watchlist.json` discovery (GovInfo BILLSTATUS, GovInfo Bills RSS, Federal Register API, and White House Presidential Actions RSS) if `>= 4 hours` since `lastDiscoveryAt` (or `--force`).
7. Persist durable checkpoints on `editorial-state` after each state-mutating stage (and record `lastFailedStage` + actionable diagnostics on errors) before sending immediate owner notifications when candidates enter `ready_for_owner_review` or `needs_human_escalation`.

Valid candidate states:
`discovered` → `verifying_primary` (or `blocked_source`) → `preparing_handoff` → `ready_for_submission` → `awaiting_validation` → `ready_for_owner_review` (or `remediating_validation` / `needs_human_escalation`) → owner-observed `owner_approved_pending_release` → `released` → `verified_live` (plus `duplicate_or_covered`, `paused`, `archived`).

## 3. Primary-Source Retrieval & Anti-Bot Honesty

- `www.congress.gov` (Cloudflare challenge) and `www.cbo.gov` (DataDome HTTP 403) reject automated HTTP clients. The pipeline never bypasses anti-bot challenges; it records `accessStatus: "access_blocked"` in source diagnostics and `knownLimitations`.
- Official bulk XML (`www.govinfo.gov/bulkdata/BILLSTATUS/119/...`), GPO bill text (`www.govinfo.gov/content/pkg/BILLS-...`), Federal Register JSON API, and official `.gov` office releases/PDFs serve directly over HTTPS and provide authoritative primary metadata.

## 4. Scheduling and Notifications

| Schedule                             | Mechanism                                                       | Action                                                                                                                                           |
| ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Every 15 min (`900s`)                | Local macOS LaunchAgent (`com.openfrontier.editorial-pipeline`) | Resumes unfinished candidates, submits `ready_for_submission` PRs as owner (`hmarquardt`), reconciles CI, and runs 4-hour throttled discovery    |
| Daily at `08:00` (`America/Chicago`) | Local macOS LaunchAgent (`com.openfrontier.editorial-briefing`) | Emits morning briefing if actionable items exist; suppresses empty briefings                                                                     |
| Every 4 hours + `08:00` CT backup    | `.github/workflows/editorial-watch.yml`                         | Runs with `--submit-mode defer` to discover, verify, reconcile, and update `editorial-state` without weakening `.github/workflows/editorial.yml` |

Owner notifications are delivered via idempotent PR review comments (triggering GitHub notifications), macOS Notification Center, and `state/briefings/latest.md`, and always include the PR URL, `REVIEW.md` link, headline, factual summary, evidence status, unresolved questions/limitations, and the exact owner decision required. Routine no-change runs emit zero alerts.

## 5. Approval & Safety Boundaries

- Automated runs **never** set `draft: false`, merge PRs, modify `.github/workflows/deploy.yml` or `.github/workflows/editorial.yml`, trigger production deployments, post to social media, or send external right-of-reply emails.
- `owner_approved_pending_release` and `released` are read-only observations of explicit owner GitHub actions.

## 6. Operations, Recovery & Manual Overrides

```sh
npm run editorial:status                                      # Inspect durable pipeline index & last run
npm run editorial:tick                                        # Run one resume + throttled discovery cycle
npm run editorial:reconcile                                   # Reconcile pending PR validation statuses
npm run editorial:briefing                                    # Generate morning briefing (if actionable items exist)
node scripts/editorial-pipeline/run.mjs seed <handoff.json>   # Seed an authored handoff for unattended submission
node scripts/editorial-pipeline/run.mjs retry <storyId>       # Reset retry counter on escalated/blocked candidate
node scripts/editorial-pipeline/run.mjs pause <storyId>       # Pause automated processing for a candidate
node scripts/editorial-pipeline/run.mjs archive <storyId>     # Archive a completed or superseded candidate
bash scripts/editorial-pipeline/install-launchagents.sh       # Install/reload local macOS LaunchAgents
```

### Retiring the ChatGPT Scheduled Automations

Because ChatGPT scheduled tasks cannot be programmatically edited from this repository without separate ChatGPT account automation access, retire or simplify the previous ChatGPT **News Watch** and **Editorial Desk** schedules manually in the ChatGPT UI once you confirm the local LaunchAgents and `editorial-watch.yml` are running cleanly. Keeping both active risks duplicate research effort (though `dedupe.mjs` and `editorial.yml` still block duplicate PRs).

### Incremental Cost

All orchestration components run on existing local macOS `launchd`, existing `gh` / GitHub free-tier Actions, and public `.gov` feeds (`$0/month` incremental cost).
