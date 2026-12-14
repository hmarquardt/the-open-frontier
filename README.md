# Open Frontier — Durable Editorial Pipeline State

This orphan branch (`editorial-state`) stores durable, public-safe orchestration state for
the autonomous editorial pipeline without polluting `main` or Astro builds.

- `state/pipeline-state.json`: pipeline index, discovery timestamps, and last run summary.
- `state/candidates/<storyId>.json`: per-candidate finite state machine, verified sources, handoff, retries, and audit history.
- `state/notifications.json`: idempotent notification ledger and suppression log.
- `state/briefings/latest.md`: latest actionable morning briefing.

Never commit credentials, private correspondence, or raw private transcripts here.
