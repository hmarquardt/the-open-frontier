#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Handoff } from '../../src/schemas/editorial-handoff.ts';
import {
  CandidateRecordSchema,
  PipelineRunSummarySchema,
} from '../../src/schemas/editorial-pipeline.ts';
import {
  findDuplicate,
  normalizeTextKey,
  reconcileExistingInventory,
  scanRepositoryInventory,
} from './dedupe.mjs';
import { runDiscovery } from './discover.mjs';
import { acquireLocalLock, resolveRepoSlug } from './github.mjs';
import { notifyImmediateTransitions, runMorningBriefing } from './notify.mjs';
import { prepareCandidateHandoff } from './prepare.mjs';
import { reconcileCandidate } from './reconcile.mjs';
import {
  applyTransition,
  createStateStore,
  recordFailureOrEscalate,
  setCandidate,
} from './state.mjs';
import { submitCandidateDraft } from './submit.mjs';
import { verifyCandidateSources } from './verify-sources.mjs';

function isRetryReady(cand, now) {
  return (
    !cand.retries?.nextRetryAfter || Date.parse(now) >= Date.parse(cand.retries.nextRetryAfter)
  );
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const cmd = args[0] && !args[0].startsWith('-') ? args[0] : 'tick';
  const positional = args
    .slice(cmd === args[0] ? 1 : 0)
    .filter(
      (a, i, arr) =>
        !a.startsWith('-') &&
        !arr[i - 1]?.startsWith('--state-dir') &&
        !arr[i - 1]?.startsWith('--submit-mode') &&
        !arr[i - 1]?.startsWith('--watchlist'),
    );
  const getFlag = (name) => {
    const idx = args.indexOf(name);
    return idx > -1 ? args[idx + 1] : null;
  };
  return {
    cmd,
    positional,
    stateDir: getFlag('--state-dir'),
    submitMode: getFlag('--submit-mode') || 'auto',
    watchlistPath: getFlag('--watchlist') || 'config/editorial-watchlist.json',
    dryRun: args.includes('--dry-run'),
    force: args.includes('--force') || args.includes('--force-discover'),
    noNotify: args.includes('--no-notify'),
    noRemote: args.includes('--no-remote'),
  };
}

/**
 * @param {any} store
 * @param {{ repo?: string | null, repoRoot?: string, watchlistPath?: string, submitMode?: string, dryRun?: boolean, forceDiscover?: boolean, noNotify?: boolean, includeRemote?: boolean, fetchImpl?: typeof fetch, now?: string }} [options]
 */
export async function executeTick(
  store,
  {
    repo = null,
    repoRoot = process.cwd(),
    watchlistPath = 'config/editorial-watchlist.json',
    submitMode = 'auto',
    dryRun = false,
    forceDiscover = false,
    noNotify = false,
    includeRemote = true,
    fetchImpl = fetch,
    now = new Date().toISOString(),
  } = {},
) {
  const startedAt = now;
  const bundle = store.load();
  const inventory = scanRepositoryInventory({ repoRoot, repo, includeRemote });

  const checkpoint = (commitMessage) => {
    if (!dryRun) {
      store.save(bundle, { commitMessage, dryRun: false });
    }
  };

  // 1. Reconcile existing GitHub editorial PRs (#3, #4, #6, etc.) into durable state.
  const invRecon = reconcileExistingInventory(bundle, inventory, {
    repo: includeRemote ? repo : null,
    now,
  });
  let resumedCount = invRecon.updatedCount;
  const errors = [];
  let validatedCount = invRecon.validatedCount;
  let submittedCount = 0;
  let escalatedCount = 0;

  if (invRecon.updatedCount > 0) {
    checkpoint(
      `chore(editorial-state): checkpoint reconciled inventory (${invRecon.updatedCount})`,
    );
  }

  const recordStageError = (storyId, stage, cand, err = null) => {
    const msg = err
      ? `${storyId} [${stage}]: ${String(err?.message ?? err).slice(0, 350)}`
      : cand?.retries?.lastError
        ? `${storyId} [${cand.retries.lastFailedStage || stage}]: ${cand.retries.lastError.slice(0, 350)}`
        : null;
    if (msg && !errors.includes(msg)) {
      errors.push(msg);
    }
  };

  // 2. Resume unfinished work BEFORE initiating new discovery:
  // 2a. Reconcile pending validation runs and observed owner actions.
  if (includeRemote && repo) {
    for (const [storyId, cand] of bundle.candidates) {
      if (
        [
          'awaiting_validation',
          'ready_for_owner_review',
          'owner_approved_pending_release',
          'released',
        ].includes(cand.state)
      ) {
        const prevState = cand.state;
        const prevRetryCount = cand.retries.count;
        try {
          const res = reconcileCandidate(bundle, storyId, { repo, repoRoot, now });
          if (res.changed) {
            resumedCount++;
            if (
              res.cand.state === 'ready_for_owner_review' &&
              prevState !== 'ready_for_owner_review'
            ) {
              validatedCount++;
            }
            if (res.cand.state === 'needs_human_escalation') {
              escalatedCount++;
            }
            if (res.cand.retries.count > prevRetryCount) {
              recordStageError(storyId, 'awaiting_validation', res.cand);
            }
            checkpoint(`chore(editorial-state): reconcile ${storyId} -> ${res.cand.state}`);
          }
        } catch (err) {
          recordStageError(storyId, 'awaiting_validation', cand, err);
        }
      }
    }
  }

  // 2b. Submit candidates ready for draft PR creation (or resuming interrupted submitting_draft).
  for (const [storyId, cand] of bundle.candidates) {
    if (
      (cand.state === 'ready_for_submission' || cand.state === 'submitting_draft') &&
      isRetryReady(cand, now)
    ) {
      const prevRetryCount = cand.retries.count;
      try {
        const updated = submitCandidateDraft(bundle, storyId, {
          repo,
          submitMode,
          dryRun,
          now,
        });
        if (updated.state === 'awaiting_validation') {
          submittedCount++;
          resumedCount++;
          checkpoint(`chore(editorial-state): checkpoint submitted ${storyId}`);
        } else if (
          updated.state === 'needs_human_escalation' ||
          updated.retries.count > prevRetryCount
        ) {
          if (updated.state === 'needs_human_escalation') escalatedCount++;
          recordStageError(storyId, 'submitting_draft', updated);
          checkpoint(`chore(editorial-state): checkpoint submit failure ${storyId}`);
        }
      } catch (err) {
        const failed = recordFailureOrEscalate(bundle, storyId, {
          kind: 'transient_network',
          stage: 'submitting_draft',
          error: String(err?.message ?? err),
          actor: 'editorial-submit',
          now,
        });
        if (failed.state === 'needs_human_escalation') escalatedCount++;
        recordStageError(storyId, 'submitting_draft', failed, err);
        checkpoint(`chore(editorial-state): checkpoint submit exception ${storyId}`);
      }
    }
  }

  // 2c. Prepare/validate handoffs for verified or remediating candidates.
  for (const [storyId, cand] of bundle.candidates) {
    if (
      (cand.state === 'preparing_handoff' || cand.state === 'remediating_validation') &&
      isRetryReady(cand, now)
    ) {
      const stage = cand.state;
      const prevRetryCount = cand.retries.count;
      const prevNotesCount = cand.actionableNotes.length;
      try {
        const updated = await prepareCandidateHandoff(bundle, inventory, storyId, { now });
        resumedCount++;
        if (updated.retries.count > prevRetryCount) {
          recordStageError(storyId, stage, updated);
        }
        if (
          updated.state === 'ready_for_submission' ||
          updated.state === 'needs_human_escalation' ||
          updated.state === 'duplicate_or_covered' ||
          updated.retries.count > prevRetryCount ||
          updated.actionableNotes.length > prevNotesCount
        ) {
          checkpoint(
            `chore(editorial-state): checkpoint ${stage} ${storyId} -> ${updated.state}`,
          );
        }
        if (
          updated.state === 'ready_for_submission' &&
          submitMode === 'auto' &&
          !dryRun &&
          repo
        ) {
          const sub = submitCandidateDraft(bundle, storyId, { repo, submitMode, dryRun, now });
          if (sub.state === 'awaiting_validation') {
            submittedCount++;
            checkpoint(`chore(editorial-state): checkpoint submitted ${storyId}`);
          } else if (sub.state === 'needs_human_escalation' || sub.retries.count > 0) {
            if (sub.state === 'needs_human_escalation') escalatedCount++;
            recordStageError(storyId, 'submitting_draft', sub);
            checkpoint(`chore(editorial-state): checkpoint submit failure ${storyId}`);
          }
        } else if (updated.state === 'needs_human_escalation') {
          escalatedCount++;
        }
      } catch (err) {
        const failed = recordFailureOrEscalate(bundle, storyId, {
          kind: 'schema_or_content',
          stage,
          error: String(err?.message ?? err),
          actor: 'editorial-prepare',
          now,
        });
        if (failed.state === 'needs_human_escalation') escalatedCount++;
        recordStageError(storyId, stage, failed, err);
        checkpoint(`chore(editorial-state): checkpoint prepare exception ${storyId}`);
      }
    }
  }

  // 2d. Verify primary sources for newly discovered or retryable blocked leads.
  for (const [storyId, cand] of bundle.candidates) {
    const retryReady = cand.state === 'blocked_source' && isRetryReady(cand, now);
    if (
      ((cand.state === 'discovered' || cand.state === 'verifying_primary') &&
        isRetryReady(cand, now)) ||
      retryReady
    ) {
      try {
        const prevRetryCount = cand.retries.count;
        let updated = await verifyCandidateSources(bundle, storyId, { fetchImpl, now });
        resumedCount++;
        if (updated.retries.count > prevRetryCount || updated.state === 'blocked_source') {
          recordStageError(storyId, 'verifying_primary', updated);
        }
        checkpoint(
          `chore(editorial-state): checkpoint verified ${storyId} -> ${updated.state}`,
        );

        if (updated.state === 'preparing_handoff') {
          const prepRetryBefore = updated.retries.count;
          updated = await prepareCandidateHandoff(bundle, inventory, storyId, { now });
          if (updated.retries.count > prepRetryBefore) {
            recordStageError(storyId, 'preparing_handoff', updated);
          }
          checkpoint(
            `chore(editorial-state): checkpoint prepared ${storyId} -> ${updated.state}`,
          );
        }
        if (
          updated.state === 'ready_for_submission' &&
          submitMode === 'auto' &&
          !dryRun &&
          repo
        ) {
          const sub = submitCandidateDraft(bundle, storyId, { repo, submitMode, dryRun, now });
          if (sub.state === 'awaiting_validation') {
            submittedCount++;
            checkpoint(`chore(editorial-state): checkpoint submitted ${storyId}`);
          } else if (sub.state === 'needs_human_escalation' || sub.retries.count > 0) {
            if (sub.state === 'needs_human_escalation') escalatedCount++;
            recordStageError(storyId, 'submitting_draft', sub);
            checkpoint(`chore(editorial-state): checkpoint submit failure ${storyId}`);
          }
        }
        if (updated.state === 'needs_human_escalation') escalatedCount++;
      } catch (err) {
        const failed = recordFailureOrEscalate(bundle, storyId, {
          kind: 'transient_network',
          stage: 'verifying_primary',
          error: String(err?.message ?? err),
          actor: 'editorial-verify',
          now,
        });
        if (failed.state === 'needs_human_escalation') escalatedCount++;
        recordStageError(storyId, 'verifying_primary', failed, err);
        checkpoint(`chore(editorial-state): checkpoint verify exception ${storyId}`);
      }
    }
  }

  // 3. Run throttled news discovery (every 4 hours by default, or --force).
  let discoveryRes = { ran: false, discovered: [], notesAdded: 0, errors: [] };
  try {
    discoveryRes = await runDiscovery(bundle, inventory, {
      watchlistPath,
      fetchImpl,
      now,
      force: forceDiscover,
    });
    errors.push(...discoveryRes.errors);
    if (discoveryRes.discovered.length > 0 || discoveryRes.notesAdded > 0) {
      checkpoint(
        `chore(editorial-state): checkpoint discovery (${discoveryRes.discovered.length} new)`,
      );
    }
  } catch (err) {
    errors.push(`discovery: ${String(err?.message ?? err).slice(0, 200)}`);
  }

  // Immediately advance any newly discovered lead through verification + prep + submission, checkpointing each stage.
  for (const storyId of discoveryRes.discovered) {
    try {
      let updated = await verifyCandidateSources(bundle, storyId, { fetchImpl, now });
      if (updated.state === 'blocked_source' || updated.retries.count > 0) {
        recordStageError(storyId, 'verifying_primary', updated);
      }
      checkpoint(`chore(editorial-state): checkpoint verified ${storyId} -> ${updated.state}`);

      if (updated.state === 'preparing_handoff') {
        updated = await prepareCandidateHandoff(bundle, inventory, storyId, { now });
        if (updated.retries.count > 0) {
          recordStageError(storyId, 'preparing_handoff', updated);
        }
        checkpoint(
          `chore(editorial-state): checkpoint prepared ${storyId} -> ${updated.state}`,
        );
      }
      if (
        updated.state === 'ready_for_submission' &&
        submitMode === 'auto' &&
        !dryRun &&
        repo
      ) {
        const sub = submitCandidateDraft(bundle, storyId, { repo, submitMode, dryRun, now });
        if (sub.state === 'awaiting_validation') {
          submittedCount++;
          checkpoint(`chore(editorial-state): checkpoint submitted ${storyId}`);
        } else if (sub.state === 'needs_human_escalation' || sub.retries.count > 0) {
          if (sub.state === 'needs_human_escalation') escalatedCount++;
          recordStageError(storyId, 'submitting_draft', sub);
          checkpoint(`chore(editorial-state): checkpoint submit failure ${storyId}`);
        }
        updated = sub;
      }
      if (updated.state === 'needs_human_escalation') escalatedCount++;
    } catch (err) {
      const current = bundle.candidates.get(storyId);
      const stage = current?.state || 'verifying_primary';
      const failed = recordFailureOrEscalate(bundle, storyId, {
        kind: 'transient_network',
        stage,
        error: String(err?.message ?? err),
        actor: 'editorial-pipeline',
        now,
      });
      if (failed.state === 'needs_human_escalation') escalatedCount++;
      recordStageError(storyId, stage, failed, err);
      checkpoint(`chore(editorial-state): checkpoint discovery-advance failure ${storyId}`);
    }
  }

  // 4. Send immediate owner notifications for newly validated / escalated candidates.
  const notifyRes = notifyImmediateTransitions(bundle, {
    repo: includeRemote ? repo : null,
    dryRun,
    disableNotify: noNotify,
    now,
  });

  const finishedAt = new Date().toISOString();
  bundle.pipeline.lastRunSummary = PipelineRunSummarySchema.parse({
    runId: `run-${startedAt.replace(/[^0-9]/g, '').slice(0, 14)}`,
    startedAt,
    finishedAt,
    mode: 'tick',
    actor: store.actor,
    resumedCount,
    discoveredCount: discoveryRes.discovered.length,
    submittedCount,
    validatedCount,
    escalatedCount,
    notificationsSent: notifyRes.sent,
    notificationsSuppressed: notifyRes.suppressed,
    errors: errors.slice(0, 20),
  });

  const saveRes = store.save(bundle, {
    commitMessage: `chore(editorial-state): pipeline tick (${discoveryRes.discovered.length} discovered, ${submittedCount} submitted, ${validatedCount} validated)`,
    dryRun,
  });

  return { bundle, discoveryRes, notifyRes, saveRes };
}

/**
 * @param {any} store
 * @param {unknown} handoffInput
 * @param {{ repo?: string | null, includeRemote?: boolean, dryRun?: boolean, now?: string }} [options]
 */
export function seedCandidateFromHandoff(
  store,
  handoffInput,
  { repo = null, includeRemote = true, dryRun = false, now = new Date().toISOString() } = {},
) {
  const h = Handoff.parse(handoffInput);
  const bundle = store.load();
  const inventory = scanRepositoryInventory({ repo, includeRemote });
  if (repo && includeRemote) {
    reconcileExistingInventory(bundle, inventory, { repo, now });
  }

  const existing = bundle.candidates.get(h.storyId);
  if (existing) {
    return {
      created: false,
      storyId: h.storyId,
      state: existing.state,
      reason: 'already_exists',
    };
  }

  const anchorUrl = h.evidence.find((e) => e.id === h.anchorEvidence)?.sourceUrl;
  const dup = findDuplicate(
    {
      storyId: h.storyId,
      slug: h.slug,
      title: h.headline,
      billKeys: [],
      anchorUrls: anchorUrl ? [anchorUrl] : [],
    },
    inventory,
    bundle,
  );
  if (dup.duplicate) {
    return {
      created: false,
      storyId: h.storyId,
      state: 'duplicate_or_covered',
      reason: `Matched ${dup.matchedBy}: ${dup.target}`,
    };
  }

  const record = CandidateRecordSchema.parse({
    schemaVersion: 1,
    storyId: h.storyId,
    slug: h.slug,
    title: h.headline,
    category: h.category,
    state: 'preparing_handoff',
    discoveredAt: h.discoveredAt,
    updatedAt: now,
    leadOrigin: 'seeded-handoff',
    fingerprints: {
      billKeys: [],
      anchorUrls: anchorUrl ? [anchorUrl] : [],
      normalizedHeadline: normalizeTextKey(h.headline),
    },
    sources: h.evidence.map((e) => ({
      url: e.sourceUrl,
      title: e.title,
      kind: e.kind,
      publisher: e.publisher,
      retrievalDate: e.retrievalDate,
      publicationDate: e.publicationDate,
      httpStatus: 200,
      accessStatus: 'ok',
      summary: e.summary,
      archiveUrl: e.archiveUrl,
    })),
    handoff: h,
    submission: {
      branch: null,
      base: 'main',
      prNumber: null,
      prUrl: null,
      submittedInputSha: null,
      validatedHeadSha: null,
      validationRunUrl: null,
      revision: h.revision,
      reviewSummary: null,
    },
    retries: {
      count: 0,
      maxAttempts: 3,
      lastError: null,
      lastFailureKind: null,
      nextRetryAfter: null,
    },
    actionableNotes: [],
    history: [
      {
        from: null,
        to: 'preparing_handoff',
        at: now,
        actor: store.actor,
        reason: `Seeded verified handoff for ${h.storyId} revision ${h.revision}`,
      },
    ],
  });
  setCandidate(bundle, record);
  store.save(bundle, {
    commitMessage: `chore(editorial-state): seed ${h.storyId}`,
    dryRun,
  });
  return { created: true, storyId: h.storyId, state: record.state };
}

async function main() {
  const opts = parseArgs(process.argv);
  const repo = opts.noRemote ? null : resolveRepoSlug();
  const store = createStateStore({
    stateDir: opts.stateDir,
    repo,
    actor: process.env.GITHUB_ACTOR || 'local-editorial-pipeline',
  });

  const lock = opts.stateDir ? null : acquireLocalLock();
  if (lock && !lock.acquired) {
    console.log(JSON.stringify({ skipped: true, reason: 'lock_held', holder: lock.holder }));
    return;
  }

  try {
    if (opts.cmd === 'status') {
      const bundle = store.load();
      console.log(JSON.stringify(bundle.pipeline, null, 2));
      return;
    }

    if (opts.cmd === 'seed') {
      const file = opts.positional[0];
      if (!file) throw new Error('Usage: run.mjs seed <handoff.json>');
      const json = JSON.parse(readFileSync(file, 'utf8'));
      const res = seedCandidateFromHandoff(store, json, {
        repo,
        includeRemote: !opts.noRemote,
        dryRun: opts.dryRun,
      });
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    if (opts.cmd === 'briefing') {
      const bundle = store.load();
      if (!opts.noRemote && repo) {
        const inventory = scanRepositoryInventory({ repo, includeRemote: true });
        reconcileExistingInventory(bundle, inventory, { repo });
      }
      const res = runMorningBriefing(bundle, {
        dryRun: opts.dryRun,
        disableNotify: opts.noNotify,
        force: opts.force,
      });
      if (!res.suppressed) {
        store.save(bundle, {
          commitMessage: `chore(editorial-state): morning briefing ${res.chicagoDate}`,
          dryRun: opts.dryRun,
        });
      }
      console.log(
        JSON.stringify({ ...res, markdown: res.markdown ? '(written)' : null }, null, 2),
      );
      return;
    }

    if (opts.cmd === 'retry' || opts.cmd === 'pause' || opts.cmd === 'archive') {
      const storyId = opts.positional[0];
      if (!storyId) throw new Error(`Usage: run.mjs ${opts.cmd} <storyId>`);
      const bundle = store.load();
      const cand = bundle.candidates.get(storyId);
      if (!cand) throw new Error(`Candidate ${storyId} not found`);
      const nextState =
        opts.cmd === 'pause'
          ? 'paused'
          : opts.cmd === 'archive'
            ? 'archived'
            : cand.submission.prNumber
              ? 'awaiting_validation'
              : 'preparing_handoff';
      if (opts.cmd === 'retry') {
        setCandidate(bundle, {
          ...cand,
          retries: {
            ...cand.retries,
            count: 0,
            lastError: null,
            lastFailureKind: null,
            nextRetryAfter: null,
          },
        });
      }
      const updated = applyTransition(
        bundle,
        storyId,
        nextState,
        `Manual operator command: ${opts.cmd}`,
        'owner-cli',
      );
      store.save(bundle, {
        commitMessage: `chore(editorial-state): ${opts.cmd} ${storyId}`,
        dryRun: opts.dryRun,
      });
      console.log(JSON.stringify({ storyId, state: updated.state }, null, 2));
      return;
    }

    if (opts.cmd === 'reconcile') {
      const bundle = store.load();
      const inventory = scanRepositoryInventory({ repo, includeRemote: !opts.noRemote });
      reconcileExistingInventory(bundle, inventory, { repo });
      let changed = 0;
      if (repo && !opts.noRemote) {
        for (const [storyId, cand] of bundle.candidates) {
          if (
            [
              'awaiting_validation',
              'ready_for_owner_review',
              'owner_approved_pending_release',
              'released',
            ].includes(cand.state)
          ) {
            const r = reconcileCandidate(bundle, storyId, { repo });
            if (r.changed) changed++;
          }
        }
      }
      const notifyRes = notifyImmediateTransitions(bundle, {
        repo: opts.noRemote ? null : repo,
        dryRun: opts.dryRun,
        disableNotify: opts.noNotify,
      });
      store.save(bundle, {
        commitMessage: `chore(editorial-state): reconcile (${changed} updated)`,
        dryRun: opts.dryRun,
      });
      console.log(JSON.stringify({ changed, notifyRes }, null, 2));
      return;
    }

    if (opts.cmd === 'discover') {
      const bundle = store.load();
      const inventory = scanRepositoryInventory({ repo, includeRemote: !opts.noRemote });
      const res = await runDiscovery(bundle, inventory, {
        watchlistPath: opts.watchlistPath,
        force: true,
      });
      store.save(bundle, {
        commitMessage: `chore(editorial-state): discovery (${res.discovered.length} new)`,
        dryRun: opts.dryRun,
      });
      console.log(JSON.stringify(res, null, 2));
      return;
    }

    // Default: full autonomous tick (resume -> submit -> prepare -> verify -> discover -> notify)
    const res = await executeTick(store, {
      repo,
      watchlistPath: opts.watchlistPath,
      submitMode: opts.submitMode,
      dryRun: opts.dryRun,
      forceDiscover: opts.force,
      noNotify: opts.noNotify,
      includeRemote: !opts.noRemote,
    });
    console.log(JSON.stringify(res.bundle.pipeline.lastRunSummary, null, 2));
  } finally {
    lock?.release();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
