import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  NotificationLedgerSchema,
  assertPublicSafeText,
} from '../../src/schemas/editorial-pipeline.ts';
import { listIssueComments, postIssueComment } from './github.mjs';

export function formatChicagoDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${byType.year}-${byType.month}-${byType.day}`;
}

export function buildCandidatePacketSummary(cand) {
  const h = cand.handoff;
  const prUrl = cand.submission.prUrl || '(PR pending)';
  const reviewUrl = cand.submission.branch
    ? `https://github.com/hmarquardt/the-open-frontier/blob/${cand.submission.branch}/editorial/candidates/${cand.storyId}/REVIEW.md`
    : '(REVIEW.md pending)';
  const evList = h?.evidence ?? [];
  const primaryCount = evList.filter((e) => e.verificationStatus === 'verified_primary').length;
  const unresolved = [...(h?.unresolvedQuestions ?? []), ...(h?.knownLimitations ?? [])];

  if (cand.state === 'needs_human_escalation') {
    return {
      title: `Action required: ${cand.title}`,
      decision:
        'Inspect validation/intake diagnostics, resolve conflict or source block, and run `editorial-pipeline retry` or reconcile manually.',
      markdown: [
        `### Escalation · ${cand.title}`,
        `- **PR / Branch:** ${prUrl} (\`${cand.submission.branch || cand.storyId}\`)`,
        `- **Validation Run:** ${cand.submission.validationRunUrl || 'n/a'}`,
        `- **Failed Stage:** \`${cand.retries.lastFailedStage || 'unknown'}\``,
        `- **Failure Kind:** \`${cand.retries.lastFailureKind || 'unknown'}\` (${cand.retries.count}/${cand.retries.maxAttempts} attempts)`,
        `- **Diagnostics:** ${cand.retries.lastError || 'See workflow log.'}`,
        `- **Exact decision required:** Resolve the blocker above and run \`node scripts/editorial-pipeline/run.mjs retry ${cand.storyId}\` (or close/reconcile).`,
      ].join('\n'),
    };
  }

  if (cand.state === 'blocked_source') {
    const blocked = cand.sources
      .filter((s) => s.accessStatus !== 'ok')
      .map((s) => `${s.url} (${s.accessStatus}, HTTP ${s.httpStatus})`);
    return {
      title: `Blocked source: ${cand.title}`,
      decision:
        'Check whether an official mirror/browser session or manual primary document retrieval is needed, or archive the lead.',
      markdown: [
        `### Blocked Primary Source · ${cand.title}`,
        `- **Story ID:** \`${cand.storyId}\``,
        `- **State:** \`${cand.state}\``,
        `- **Sources Checked:** ${blocked.join('; ') || 'see candidate record'}`,
        `- **Exact Decision Required:** Retrieve primary artifact manually if appropriate and seed, retry, or \`archive ${cand.storyId}\`.`,
      ].join('\n'),
    };
  }

  if (cand.state !== 'ready_for_owner_review' && !cand.submission.prUrl) {
    const verifiedSources = cand.sources.filter((s) => s.accessStatus === 'ok');
    return {
      title: `Lead awaiting drafting: ${cand.title}`,
      decision:
        'Author and seed an EditorialHandoffV1 packet via `run.mjs seed` if worth covering, or archive the lead.',
      markdown: [
        `### Editorial Lead Awaiting Drafting · ${cand.title}`,
        `- **Story ID:** \`${cand.storyId}\``,
        `- **State:** \`${cand.state}\` (origin: \`${cand.leadOrigin}\`)`,
        `- **Verified Sources:** ${verifiedSources.map((s) => s.url).join(', ') || 'none'}`,
        `- **Exact Decision Required:** Seed a primary-sourced handoff via \`node scripts/editorial-pipeline/run.mjs seed <file.json>\` or dismiss with \`archive ${cand.storyId}\`.`,
      ].join('\n'),
    };
  }

  return {
    title: `Ready for editorial review: ${h?.headline || cand.title}`,
    decision:
      'Review REVIEW.md, primary citations, limitations, and right-of-reply status; approve editorial content and separately authorize production release before merging.',
    markdown: [
      `### Editorial Candidate Ready · ${h?.headline || cand.title}`,
      `- **Draft PR:** ${prUrl}`,
      `- **Review Packet:** ${reviewUrl}`,
      `- **Validation Run:** ${cand.submission.validationRunUrl || 'verified on head'}`,
      `- **Factual Summary:** ${h?.summary || cand.title}`,
      `- **Evidence Status:** ${evList.length} evidence record(s) (${primaryCount} \`verified_primary\`), anchor \`${h?.anchorEvidence ?? 'none'}\`, revision ${cand.submission.revision}.`,
      `- **Right of Reply:** \`${h?.rightOfReply.status ?? 'unknown'}\` (${h?.rightOfReply.required ? 'required' : 'not required'}).`,
      ...(unresolved.length
        ? ['- **Unresolved Questions & Limitations:**', ...unresolved.map((u) => `  - ${u}`)]
        : ['- **Unresolved Questions & Limitations:** None listed.']),
      `- **Exact Decision Required:** Owner per-piece editorial review and separate release authorization (do not merge until authorized).`,
    ].join('\n'),
  };
}

function sendMacOsNotification(title, subtitle, body) {
  if (process.platform !== 'darwin' || process.env.CI === 'true') return false;
  try {
    const clean = (s, max) =>
      String(s)
        .replace(/[\r\n"]+/g, ' ')
        .slice(0, max);
    execFileSync(
      'osascript',
      [
        '-e',
        'on run argv',
        '-e',
        'display notification (item 1 of argv) with title (item 2 of argv) subtitle (item 3 of argv)',
        '-e',
        'end run',
        clean(body, 220),
        clean(title, 80),
        clean(subtitle, 100),
      ],
      { encoding: 'utf8', timeout: 5000 },
    );
    return true;
  } catch {
    return false;
  }
}

function hasNotificationBeenSent(ledger, dedupeKey) {
  return ledger.entries.some((e) => e.dedupeKey === dedupeKey && !e.suppressed);
}

function appendNotificationEntry(bundle, entry, now) {
  bundle.notifications = NotificationLedgerSchema.parse({
    schemaVersion: 1,
    updatedAt: now,
    entries: [...bundle.notifications.entries, entry],
  });
}

/**
 * Sends immediate owner notifications for newly validated candidates (`ready_for_owner_review`)
 * or escalations (`needs_human_escalation`). Suppresses duplicates and routine no-ops.
 * @param {any} bundle
 * @param {{ repo?: string | null, dryRun?: boolean, disableNotify?: boolean, now?: string }} [options]
 */
export function notifyImmediateTransitions(
  bundle,
  { repo = null, dryRun = false, disableNotify = false, now = new Date().toISOString() } = {},
) {
  let sent = 0;
  let suppressed = 0;
  const targets = [...bundle.candidates.values()].filter(
    (c) => c.state === 'ready_for_owner_review' || c.state === 'needs_human_escalation',
  );

  for (const cand of targets) {
    const revOrAttempt =
      cand.state === 'ready_for_owner_review'
        ? `${cand.submission.revision}:${cand.submission.validatedHeadSha || 'head'}`
        : `retry-${cand.retries.count}`;
    const dedupeKey = `${cand.storyId}:${cand.state}:${revOrAttempt}`;
    if (hasNotificationBeenSent(bundle.notifications, dedupeKey)) {
      suppressed++;
      continue;
    }

    const packet = buildCandidatePacketSummary(cand);
    assertPublicSafeText(packet.markdown, `notification ${cand.storyId}`);

    if (disableNotify || dryRun) {
      suppressed++;
      continue;
    }

    const channels = [];
    if (repo && cand.submission.prNumber) {
      const marker = `<!-- editorial-pipeline-notify:${dedupeKey} -->`;
      try {
        const existingComments = listIssueComments(repo, cand.submission.prNumber);
        const alreadyCommented = existingComments.some((c) =>
          String(c.body ?? '').includes(marker),
        );
        if (!alreadyCommented) {
          postIssueComment(repo, cand.submission.prNumber, `${marker}\n${packet.markdown}`);
          channels.push('github-pr-comment');
        }
      } catch {
        // Non-fatal: local notification & briefing still record the alert.
      }
    }

    if (
      sendMacOsNotification(
        'Open Frontier Editorial',
        packet.title,
        cand.submission.prUrl || cand.storyId,
      )
    ) {
      channels.push('macos-notification');
    }

    appendNotificationEntry(
      bundle,
      {
        dedupeKey,
        kind: cand.state,
        storyId: cand.storyId,
        sentAt: now,
        suppressed: false,
        channel: channels.join(',') || 'state-ledger',
        title: packet.title.slice(0, 195),
        summary: packet.markdown.slice(0, 790),
      },
      now,
    );
    sent++;
  }

  return { sent, suppressed };
}

/**
 * Generates the morning editorial briefing (target: 08:00 America/Chicago) when
 * actionable items exist, and suppresses routine no-change notifications completely.
 */
export function runMorningBriefing(
  bundle,
  {
    dryRun = false,
    disableNotify = false,
    force = false,
    localBriefingDir = join(homedir(), '.local', 'state', 'the-open-frontier', 'briefings'),
    now = new Date().toISOString(),
  } = {},
) {
  const chicagoDate = formatChicagoDate(new Date(now));
  const actionable = [...bundle.candidates.values()].filter(
    (c) =>
      c.state === 'ready_for_owner_review' ||
      c.state === 'needs_human_escalation' ||
      c.state === 'blocked_source' ||
      c.actionableNotes.some((n) => !n.resolved),
  );

  if (actionable.length === 0) {
    return {
      sent: false,
      suppressed: true,
      reason: 'no_actionable_items',
      chicagoDate,
      actionableCount: 0,
      markdown: null,
    };
  }

  const digest = actionable
    .map(
      (c) =>
        `${c.storyId}:${c.state}:${c.submission.revision}:${c.actionableNotes.filter((n) => !n.resolved).length}`,
    )
    .sort()
    .join('|');
  const dedupeKey = `briefing:${chicagoDate}:${digest.slice(0, 140)}`;

  if (!force && hasNotificationBeenSent(bundle.notifications, dedupeKey)) {
    return {
      sent: false,
      suppressed: true,
      reason: 'already_sent_today',
      chicagoDate,
      actionableCount: actionable.length,
      markdown: null,
    };
  }

  const lines = [
    `# Open Frontier — Morning Editorial Briefing (${chicagoDate}, America/Chicago)`,
    '',
    `Generated at ${now}. Actionable items: ${actionable.length}.`,
    '',
  ];

  for (const cand of actionable) {
    const packet = buildCandidatePacketSummary(cand);
    lines.push(packet.markdown);
    const unresolvedNotes = cand.actionableNotes.filter((n) => !n.resolved);
    if (unresolvedNotes.length > 0) {
      lines.push('- **Tracked Primary Updates:**');
      for (const note of unresolvedNotes) {
        lines.push(`  - ${note.message}${note.sourceUrl ? ` (${note.sourceUrl})` : ''}`);
      }
    }
    lines.push('');
  }

  const markdown = lines.join('\n');
  assertPublicSafeText(markdown, 'morning-briefing');
  bundle.briefingMarkdown = markdown;

  if (dryRun || disableNotify) {
    return {
      sent: false,
      suppressed: true,
      reason: dryRun ? 'dry_run' : 'notify_disabled',
      chicagoDate,
      actionableCount: actionable.length,
      markdown,
    };
  }

  mkdirSync(localBriefingDir, { recursive: true });
  writeFileSync(join(localBriefingDir, 'latest.md'), markdown, 'utf8');
  writeFileSync(join(localBriefingDir, `${chicagoDate}.md`), markdown, 'utf8');

  const notified = sendMacOsNotification(
    'Open Frontier Morning Briefing',
    `${actionable.length} actionable editorial item(s)`,
    actionable.map((c) => c.storyId).join(', '),
  );

  bundle.pipeline.lastBriefingDate = chicagoDate;
  appendNotificationEntry(
    bundle,
    {
      dedupeKey,
      kind: 'morning_briefing',
      storyId: null,
      sentAt: now,
      suppressed: false,
      channel: notified ? 'briefing-file,macos-notification' : 'briefing-file',
      title: `Morning Editorial Briefing (${chicagoDate})`,
      summary:
        `${actionable.length} actionable item(s): ${actionable.map((c) => `${c.storyId} [${c.state}]`).join('; ')}`.slice(
          0,
          790,
        ),
    },
    now,
  );

  return {
    sent: true,
    suppressed: false,
    reason: 'sent',
    chicagoDate,
    actionableCount: actionable.length,
    markdown,
  };
}
