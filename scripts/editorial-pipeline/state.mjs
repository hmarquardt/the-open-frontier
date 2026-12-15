import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CandidateRecordSchema,
  NotificationLedgerSchema,
  PipelineStateSchema,
  assertPublicSafeJson,
  assertPublicSafeText,
  transitionCandidate,
} from '../../src/schemas/editorial-pipeline.ts';
import {
  STATE_BRANCH,
  commitFilesToBranch,
  getBlobText,
  getBranchRef,
  getCommit,
  getTreeRecursive,
} from './github.mjs';

const PIPELINE_PATH = 'state/pipeline-state.json';
const NOTIFICATIONS_PATH = 'state/notifications.json';
const RUNS_LATEST_PATH = 'state/runs/latest.json';
const BRIEFING_LATEST_PATH = 'state/briefings/latest.md';
const CANDIDATES_DIR = 'state/candidates/';

const STATE_BRANCH_README = [
  '# Open Frontier — Durable Editorial Pipeline State',
  '',
  'This orphan branch (`editorial-state`) stores durable, public-safe orchestration state for',
  'the autonomous editorial pipeline without polluting `main` or Astro builds.',
  '',
  '- `state/pipeline-state.json`: pipeline index, discovery timestamps, and last run summary.',
  '- `state/candidates/<storyId>.json`: per-candidate finite state machine, verified sources, handoff, retries, and audit history.',
  '- `state/notifications.json`: idempotent notification ledger and suppression log.',
  '- `state/briefings/latest.md`: latest actionable morning briefing.',
  '',
  'Never commit credentials, private correspondence, or raw private transcripts here.',
  '',
].join('\n');

const prettyJson = (value) => JSON.stringify(value, null, 2) + '\n';

export function createInitialPipelineState(now = new Date().toISOString()) {
  return PipelineStateSchema.parse({
    schemaVersion: 1,
    updatedAt: now,
    lastDiscoveryAt: null,
    lastBriefingDate: null,
    discoveryIntervalMinutes: 240,
    candidates: {},
    lastRunSummary: null,
  });
}

export function createInitialNotificationLedger(now = new Date().toISOString()) {
  return NotificationLedgerSchema.parse({
    schemaVersion: 1,
    updatedAt: now,
    entries: [],
  });
}

/**
 * Loads durable state from either a local `--state-dir` (tests / dry-runs) or the
 * remote `editorial-state` branch on GitHub.
 * @param {{ stateDir?: string | null, repo?: string | null, actor?: string }} [options]
 */
export function createStateStore({
  stateDir = null,
  repo = null,
  actor = 'editorial-pipeline',
} = {}) {
  if (stateDir) {
    return createLocalStateStore(stateDir, actor);
  }
  if (!repo) {
    throw new Error('Either stateDir or repo is required for createStateStore');
  }
  return createGitHubStateStore(repo, actor);
}

function createLocalStateStore(stateDir, actor) {
  const readJson = (relPath) => {
    const full = join(stateDir, relPath);
    if (!existsSync(full)) return null;
    return JSON.parse(readFileSync(full, 'utf8'));
  };
  const writeFile = (relPath, content) => {
    const full = join(stateDir, relPath);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, content, 'utf8');
  };

  return {
    backend: 'local',
    location: stateDir,
    actor,
    load() {
      const now = new Date().toISOString();
      const rawPipeline = readJson(PIPELINE_PATH);
      const pipeline = rawPipeline
        ? PipelineStateSchema.parse(rawPipeline)
        : createInitialPipelineState(now);
      const rawNotifications = readJson(NOTIFICATIONS_PATH);
      const notifications = rawNotifications
        ? NotificationLedgerSchema.parse(rawNotifications)
        : createInitialNotificationLedger(now);
      const candidates = new Map();
      const dir = join(stateDir, 'state', 'candidates');
      if (existsSync(dir)) {
        for (const file of readdirSync(dir)) {
          if (!file.endsWith('.json')) continue;
          const record = CandidateRecordSchema.parse(
            JSON.parse(readFileSync(join(dir, file), 'utf8')),
          );
          candidates.set(record.storyId, record);
        }
      }
      return { pipeline, notifications, candidates };
    },
    save(bundle, { commitMessage = 'Update editorial pipeline state', dryRun = false } = {}) {
      if (dryRun) return { saved: false, commitSha: null, reason: 'dry-run' };
      const now = new Date().toISOString();
      const prepared = prepareSaveArtifacts(bundle, now);
      for (const file of prepared.files) {
        writeFile(file.path, file.content);
      }
      return { saved: true, commitSha: null, message: commitMessage };
    },
  };
}

function createGitHubStateStore(repo, actor) {
  return {
    backend: 'github',
    location: `${repo}@${STATE_BRANCH}`,
    actor,
    load() {
      const now = new Date().toISOString();
      const ref = getBranchRef(repo, STATE_BRANCH);
      if (!ref?.object?.sha) {
        return {
          pipeline: createInitialPipelineState(now),
          notifications: createInitialNotificationLedger(now),
          candidates: new Map(),
        };
      }
      const commit = getCommit(repo, ref.object.sha);
      const tree = getTreeRecursive(repo, commit.tree.sha);
      const entries = new Map((tree?.tree ?? []).map((item) => [item.path, item.sha]));
      const readBlob = (path) => {
        const sha = entries.get(path);
        return sha ? JSON.parse(getBlobText(repo, sha)) : null;
      };
      const rawPipeline = readBlob(PIPELINE_PATH);
      const pipeline = rawPipeline
        ? PipelineStateSchema.parse(rawPipeline)
        : createInitialPipelineState(now);
      const rawNotifications = readBlob(NOTIFICATIONS_PATH);
      const notifications = rawNotifications
        ? NotificationLedgerSchema.parse(rawNotifications)
        : createInitialNotificationLedger(now);
      const candidates = new Map();
      for (const [path, sha] of entries) {
        if (!path.startsWith(CANDIDATES_DIR) || !path.endsWith('.json')) continue;
        const record = CandidateRecordSchema.parse(JSON.parse(getBlobText(repo, sha)));
        candidates.set(record.storyId, record);
      }
      return { pipeline, notifications, candidates };
    },
    save(
      bundle,
      { commitMessage = 'chore(editorial-state): update pipeline state', dryRun = false } = {},
    ) {
      if (dryRun) return { saved: false, commitSha: null, reason: 'dry-run' };
      const now = new Date().toISOString();
      const prepared = prepareSaveArtifacts(bundle, now);
      const res = commitFilesToBranch(repo, STATE_BRANCH, prepared.files, commitMessage, {
        orphan: true,
      });
      return { saved: true, commitSha: res.commitSha };
    },
  };
}

function prepareSaveArtifacts(bundle, now) {
  const index = {};
  const candidateFiles = [];
  for (const storyId of [...bundle.candidates.keys()].sort()) {
    const parsed = CandidateRecordSchema.parse(bundle.candidates.get(storyId));
    assertPublicSafeJson(parsed, `candidate ${storyId}`);
    index[storyId] = {
      storyId: parsed.storyId,
      slug: parsed.slug,
      title: parsed.title,
      state: parsed.state,
      updatedAt: parsed.updatedAt,
      prNumber: parsed.submission.prNumber,
      prUrl: parsed.submission.prUrl,
      revision: parsed.submission.revision,
      actionableNoteCount: parsed.actionableNotes.filter((n) => !n.resolved).length,
    };
    candidateFiles.push({
      path: `${CANDIDATES_DIR}${storyId}.json`,
      content: prettyJson(parsed),
    });
  }

  const pipeline = PipelineStateSchema.parse({
    ...bundle.pipeline,
    updatedAt: now,
    candidates: index,
  });
  const notifications = NotificationLedgerSchema.parse({
    ...bundle.notifications,
    updatedAt: now,
    entries: bundle.notifications.entries.slice(-500),
  });
  assertPublicSafeJson(pipeline, 'pipeline-state');
  assertPublicSafeJson(notifications, 'notifications');

  const files = [
    { path: 'README.md', content: STATE_BRANCH_README },
    { path: PIPELINE_PATH, content: prettyJson(pipeline) },
    { path: NOTIFICATIONS_PATH, content: prettyJson(notifications) },
    ...candidateFiles,
  ];
  if (pipeline.lastRunSummary) {
    assertPublicSafeJson(pipeline.lastRunSummary, 'runs/latest');
    files.push({ path: RUNS_LATEST_PATH, content: prettyJson(pipeline.lastRunSummary) });
  }
  if (typeof bundle.briefingMarkdown === 'string' && bundle.briefingMarkdown.trim()) {
    assertPublicSafeText(bundle.briefingMarkdown, 'briefings/latest');
    files.push({ path: BRIEFING_LATEST_PATH, content: bundle.briefingMarkdown });
  }
  return { pipeline, notifications, files };
}

export function setCandidate(bundle, record) {
  const parsed = CandidateRecordSchema.parse(record);
  assertPublicSafeJson(parsed, `candidate ${parsed.storyId}`);
  bundle.candidates.set(parsed.storyId, parsed);
  return parsed;
}

export function applyTransition(bundle, storyId, nextState, reason, actor, options = {}) {
  const current = bundle.candidates.get(storyId);
  if (!current) throw new Error(`Unknown candidate ${storyId}`);
  const next = transitionCandidate(
    current,
    nextState,
    reason,
    new Date().toISOString(),
    actor,
    options,
  );
  return setCandidate(bundle, next);
}

/**
 * Classifies and records a bounded retry or escalates when retries are exhausted
 * or the failure requires human intervention (e.g. human edit conflict).
 * @param {any} bundle
 * @param {string} storyId
 * @param {{ kind: string, error: string, stage?: string | null, escalateImmediately?: boolean, actor?: string, now?: string }} options
 */
export function recordFailureOrEscalate(
  bundle,
  storyId,
  {
    kind,
    error,
    stage = null,
    escalateImmediately = false,
    actor = 'editorial-pipeline',
    now = new Date().toISOString(),
  },
) {
  const current = bundle.candidates.get(storyId);
  if (!current) throw new Error(`Unknown candidate ${storyId}`);
  const failedStage = stage || actor;
  const nextCount = current.retries.count + 1;
  const exhausted = escalateImmediately || nextCount >= current.retries.maxAttempts;
  const targetState = exhausted ? 'needs_human_escalation' : current.state;
  const retryDelayMs = Math.min(4 * 60 * 60 * 1000, 15 * 60 * 1000 * 2 ** (nextCount - 1));
  const nextRetryAfter = exhausted
    ? null
    : new Date(Date.parse(now) + retryDelayMs).toISOString();

  const updated = CandidateRecordSchema.parse({
    ...current,
    updatedAt: now,
    retries: {
      ...current.retries,
      count: nextCount,
      lastError: String(error).slice(0, 1200),
      lastFailureKind: kind,
      lastFailedStage: failedStage,
      nextRetryAfter,
    },
  });
  bundle.candidates.set(storyId, updated);
  if (targetState !== current.state) {
    return applyTransition(
      bundle,
      storyId,
      targetState,
      `Escalated (${kind}) [stage: ${failedStage}]: ${String(error).slice(0, 260)}`,
      actor,
    );
  }
  return updated;
}
