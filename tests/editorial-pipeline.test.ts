import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  CandidateRecordSchema,
  WatchlistSchema,
  assertPublicSafeJson,
  transitionCandidate,
  validatePipelineEvidenceRecord,
} from '../src/schemas/editorial-pipeline.ts';
import {
  allocateEvidenceIds,
  findDuplicate,
  reconcileExistingInventory,
  scanRepositoryInventory,
} from '../scripts/editorial-pipeline/dedupe.mjs';
import {
  buildCandidatePacketSummary,
  notifyImmediateTransitions,
  runMorningBriefing,
} from '../scripts/editorial-pipeline/notify.mjs';
import {
  decodeFeedText,
  runDiscovery,
  slugify,
} from '../scripts/editorial-pipeline/discover.mjs';
import { normalizeDraftPayload } from '../scripts/editorial-pipeline/drafter.mjs';
import { prepareCandidateHandoff } from '../scripts/editorial-pipeline/prepare.mjs';
import { validate as validateHandoff } from '../scripts/editorial/import.mjs';
import { Handoff } from '../src/schemas/editorial-handoff.ts';
import {
  classifyValidationFailure,
  reconcileCandidate,
} from '../scripts/editorial-pipeline/reconcile.mjs';
import { executeTick, seedCandidateFromHandoff } from '../scripts/editorial-pipeline/run.mjs';
import {
  createStateStore,
  recordFailureOrEscalate,
} from '../scripts/editorial-pipeline/state.mjs';
import { verifyCandidateSources } from '../scripts/editorial-pipeline/verify-sources.mjs';

const tempDirs: string[] = [];
const makeTempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'of-pipeline-test-'));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

const sampleHandoff = () =>
  JSON.parse(readFileSync('editorial/examples/trace-act.json', 'utf8'));

function makeCandidate(overrides: Record<string, unknown> = {}) {
  const now = '2026-12-14T16:00:00Z';
  return CandidateRecordSchema.parse({
    schemaVersion: 1,
    storyId: 'test-ai-bill-candidate',
    slug: 'test-ai-bill-candidate',
    title: 'Test AI Governance Bill Candidate',
    category: 'legislation',
    state: 'discovered',
    discoveredAt: now,
    updatedAt: now,
    leadOrigin: 'test-suite',
    fingerprints: {
      billKeys: ['119-s-9999'],
      anchorUrls: ['https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s9999.xml'],
      normalizedHeadline: 'test ai governance bill candidate',
    },
    sources: [
      {
        url: 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s9999.xml',
        title: 'S. 9999 official BILLSTATUS XML',
        kind: 'public_record',
        publisher: 'U.S. Government Publishing Office',
        retrievalDate: '2026-12-14',
        httpStatus: 200,
        accessStatus: 'ok',
        summary: 'Official bill record for S. 9999.',
      },
    ],
    handoff: null,
    submission: {
      branch: null,
      base: 'main',
      prNumber: null,
      prUrl: null,
      submittedInputSha: null,
      validatedHeadSha: null,
      validationRunUrl: null,
      revision: 0,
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
        to: 'discovered',
        at: now,
        actor: 'test',
        reason: 'Created in test',
      },
    ],
    ...overrides,
  });
}

describe('editorial pipeline state machine and boundaries', () => {
  it('validates the committed watchlist config', () => {
    const raw = JSON.parse(readFileSync('config/editorial-watchlist.json', 'utf8'));
    const parsed = WatchlistSchema.parse(raw);
    assert.ok(parsed.targets.some((t) => t.id === 'us-119-s-5896'));
  });

  it('enforces valid state transitions and rejects invalid jumps and unauthorized approvals', () => {
    let cand = makeCandidate();
    assert.throws(
      () =>
        transitionCandidate(
          cand,
          'ready_for_owner_review',
          'skip ahead',
          '2026-12-14T16:05:00Z',
        ),
      /Invalid candidate transition/,
    );

    cand = transitionCandidate(cand, 'verifying_primary', 'verify', '2026-12-14T16:01:00Z');
    cand = transitionCandidate(cand, 'preparing_handoff', 'prepare', '2026-12-14T16:02:00Z');
    cand = transitionCandidate(cand, 'ready_for_submission', 'ready', '2026-12-14T16:03:00Z');
    cand = transitionCandidate(cand, 'submitting_draft', 'submit', '2026-12-14T16:04:00Z');
    cand = transitionCandidate(cand, 'awaiting_validation', 'wait', '2026-12-14T16:05:00Z');

    // Automated pipeline actors cannot self-authorize owner approval or release states.
    assert.throws(
      () =>
        transitionCandidate(
          cand,
          'owner_approved_pending_release',
          'self approve',
          '2026-12-14T16:06:00Z',
        ),
      /Approval boundary violation/,
    );
    assert.throws(
      () => transitionCandidate(cand, 'released', 'self release', '2026-12-14T16:06:00Z'),
      /Approval boundary violation/,
    );

    cand = transitionCandidate(
      cand,
      'ready_for_owner_review',
      'validated',
      '2026-12-14T16:06:00Z',
    );
    assert.equal(cand.state, 'ready_for_owner_review');
    assert.equal(cand.history.length, 7);

    // Observed owner GitHub action IS allowed.
    const observed = transitionCandidate(
      cand,
      'owner_approved_pending_release',
      'Owner cleared draft flag on PR',
      '2026-12-14T16:10:00Z',
      'editorial-reconcile',
      { observedOwnerAction: true },
    );
    assert.equal(observed.state, 'owner_approved_pending_release');
  });

  it('rejects secondary sources marked verified_primary and blocks credential patterns', () => {
    assert.throws(() =>
      validatePipelineEvidenceRecord({
        id: 'EV-900001',
        title: 'Secondary news story',
        kind: 'news_report',
        publisher: 'Daily Paper',
        sourceUrl: 'https://example.com/news',
        retrievalDate: '2026-12-14',
        archiveUrl: 'https://example.com/archive',
        summary: 'A secondary article about legislation.',
        verificationStatus: 'verified_primary',
        revisions: [{ revision: 1, date: '2026-12-14', summary: 'Initial retrieval.' }],
      }),
    );

    const leakedToken = 'ghp_' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
    assert.throws(
      () => assertPublicSafeJson({ note: leakedToken }, 'candidate'),
      /credential pattern/,
    );
  });
});

describe('deduplication, resumption, and anti-bot handling', () => {
  it('detects duplicates across corpus articles and state and allocates collision-free evidence IDs', () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const inventory = scanRepositoryInventory({ includeRemote: false });

    const existingArticle = inventory.articles[0]!;
    const dupArticle = findDuplicate(
      {
        storyId: 'brand-new-id',
        slug: existingArticle.slug,
        title: 'Different Title',
        billKeys: [],
        anchorUrls: [],
      },
      inventory,
      bundle,
    );
    assert.equal(dupArticle.duplicate, true);
    assert.equal(dupArticle.matchedBy, 'article');

    bundle.candidates.set('existing-cand', makeCandidate({ storyId: 'existing-cand' }));
    const dupByBill = findDuplicate(
      {
        storyId: 'other-id',
        slug: 'other-slug',
        title: 'Another Title',
        billKeys: ['119-s-9999'],
        anchorUrls: [],
      },
      inventory,
      bundle,
    );
    assert.equal(dupByBill.duplicate, true);
    assert.equal(dupByBill.matchedBy, 'candidate-bill');

    const ids = allocateEvidenceIds(inventory, bundle, 3, '10152');
    assert.equal(ids.length, 3);
    assert.equal(new Set(ids).size, 3);
    for (const id of ids) {
      assert.ok(!inventory.evidenceIds.has(id));
      assert.match(id, /^EV-\d{4,6}$/);
    }
  });

  it('resumes seeded unfinished work before discovery and stays idempotent across reruns', async () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const h = sampleHandoff();
    h.storyId = 'unattended-test-story';
    h.slug = 'unattended-test-story';
    h.headline = 'Unattended test story on open AI governance';
    h.evidence = [
      {
        ...h.evidence[0],
        id: 'EV-999001',
        sourceUrl: 'https://example.gov/bills/unattended-test-story',
        archiveUrl: 'https://example.gov/bills/unattended-test-story',
        verificationStatus: 'verified_primary',
        kind: 'public_record',
      },
    ];
    h.anchorEvidence = 'EV-999001';
    h.body = h.body.map((c: { evidence: string[] }) => ({
      ...c,
      evidence: c.evidence.length ? ['EV-999001'] : [],
    }));
    h.recordUpdates = h.recordUpdates.map((u: { evidence: string[] }) => ({
      ...u,
      evidence: ['EV-999001'],
    }));

    const seeded = seedCandidateFromHandoff(store, h, { includeRemote: false });
    assert.equal(seeded.created, true);
    assert.equal(seeded.state, 'preparing_handoff');

    // Second seed of the same story does not duplicate.
    const dupSeed = seedCandidateFromHandoff(store, h, { includeRemote: false });
    assert.equal(dupSeed.created, false);

    // Run tick with empty watchlist via no discovery (or mocked empty response):
    const emptyFetch = async () =>
      new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    // Write a minimal watchlist in temp dir so discovery doesn't hit live network.
    const watchlistFile = join(dir, 'watchlist.json');
    const fs = await import('node:fs');
    fs.writeFileSync(
      watchlistFile,
      JSON.stringify({
        schemaVersion: 1,
        targets: [
          {
            id: 'fr-test',
            kind: 'federal_register_query',
            url: 'https://www.federalregister.gov/api/v1/documents.json',
            label: 'Test FR query',
            category: 'regulation',
            keywords: ['artificial intelligence'],
          },
        ],
      }),
    );

    const first = await executeTick(store, {
      watchlistPath: watchlistFile,
      submitMode: 'defer',
      includeRemote: false,
      noNotify: true,
      fetchImpl: emptyFetch,
      now: '2026-12-14T16:30:00Z',
    });
    const candAfterFirst = first.bundle.candidates.get('unattended-test-story')!;
    assert.equal(candAfterFirst.state, 'ready_for_submission');
    assert.ok(first.bundle.pipeline.lastRunSummary!.resumedCount >= 1);

    // Re-running tick is completely idempotent.
    const second = await executeTick(store, {
      watchlistPath: watchlistFile,
      submitMode: 'defer',
      includeRemote: false,
      noNotify: true,
      fetchImpl: emptyFetch,
      now: '2026-12-14T16:35:00Z',
    });
    assert.equal(second.bundle.candidates.size, 1);
    assert.equal(
      second.bundle.candidates.get('unattended-test-story')!.state,
      'ready_for_submission',
    );
  });

  it('records HTTP 403 anti-bot challenges as access_blocked without bypassing', async () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    bundle.candidates.set(
      'blocked-bill',
      makeCandidate({
        storyId: 'blocked-bill',
        slug: 'blocked-bill',
        sources: [
          {
            url: 'https://www.cbo.gov/publication/62943',
            title: 'CBO cost estimate',
            kind: 'public_record',
            publisher: 'Congressional Budget Office',
            retrievalDate: '2026-12-14',
            httpStatus: 0,
            accessStatus: 'pending',
            summary: 'Pending retrieval of CBO publication 62943.',
          },
        ],
        fingerprints: {
          billKeys: [],
          anchorUrls: ['https://www.cbo.gov/publication/62943'],
          normalizedHeadline: 'blocked bill',
        },
      }),
    );

    const blockedFetch = async () =>
      new Response('Forbidden', {
        status: 403,
        headers: { 'x-datadome-cid': 'test-cid' },
      });

    const updated = await verifyCandidateSources(bundle, 'blocked-bill', {
      fetchImpl: blockedFetch,
      now: '2026-12-14T16:30:00Z',
    });
    assert.equal(updated.state, 'blocked_source');
    assert.equal(updated.sources[0]!.accessStatus, 'access_blocked');
  });
});

describe('validation failure retries, escalation, and notifications', () => {
  it('classifies validation failures and escalates cleanly after bounded retries', () => {
    assert.equal(
      classifyValidationFailure('Error: Editorial edits found. Reconcile with the owner.'),
      'human_edit_conflict',
    );
    assert.equal(
      classifyValidationFailure('AssertionError: Story already has a candidate'),
      'duplicate_conflict',
    );
    assert.equal(
      classifyValidationFailure('ZodError: Invalid input at headline'),
      'schema_or_content',
    );
    assert.equal(classifyValidationFailure('Error: runner lost communication'), 'transient_ci');

    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    bundle.candidates.set(
      'retry-cand',
      makeCandidate({ storyId: 'retry-cand', state: 'awaiting_validation' }),
    );

    let c = recordFailureOrEscalate(bundle, 'retry-cand', {
      kind: 'transient_ci',
      error: 'Runner timeout #1',
      now: '2026-12-14T16:00:00Z',
    });
    assert.equal(c.state, 'awaiting_validation');
    assert.equal(c.retries.count, 1);

    c = recordFailureOrEscalate(bundle, 'retry-cand', {
      kind: 'transient_ci',
      error: 'Runner timeout #2',
      now: '2026-12-14T16:30:00Z',
    });
    assert.equal(c.state, 'awaiting_validation');
    assert.equal(c.retries.count, 2);

    c = recordFailureOrEscalate(bundle, 'retry-cand', {
      kind: 'transient_ci',
      error: 'Runner timeout #3',
      now: '2026-12-14T17:00:00Z',
    });
    assert.equal(c.state, 'needs_human_escalation');
    assert.equal(c.retries.count, 3);
  });

  it('archives a closed unmerged candidate PR without a published article and preserves research history', () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const storyId = 'closed-unpublished-candidate';
    const handoff = {
      ...sampleHandoff(),
      storyId,
      slug: storyId,
      headline: 'Closed candidate with no published article',
    };
    bundle.candidates.set(
      storyId,
      makeCandidate({
        storyId,
        slug: storyId,
        state: 'ready_for_owner_review',
        handoff,
        submission: {
          branch: `editorial/${storyId}`,
          base: 'main',
          prNumber: 45,
          prUrl: 'https://github.com/hmarquardt/the-open-frontier/pull/45',
          submittedInputSha: 'a'.repeat(40),
          validatedHeadSha: 'b'.repeat(40),
          validationRunUrl: 'https://github.com/hmarquardt/the-open-frontier/actions/runs/1',
          revision: 1,
          reviewSummary: '# Owner review',
        },
      }),
    );

    const fakeGh = join(dir, 'gh');
    writeFileSync(
      fakeGh,
      `#!/usr/bin/env node
const endpoint = process.argv[3] ?? '';
if (endpoint === 'repos/test/repo/pulls/45') {
  console.log(JSON.stringify({
    state: 'closed',
    merged_at: null,
    merge_commit_sha: null,
    closed_at: '2026-12-22T19:37:56Z',
    draft: true,
    head: { sha: '${'b'.repeat(40)}' },
  }));
} else {
  process.exit(1);
}
`,
    );
    chmodSync(fakeGh, 0o755);

    const previousPath = process.env.PATH ?? '';
    process.env.PATH = `${dir}:${previousPath}`;
    try {
      const repoRoot = join(dir, 'repo');
      const res = reconcileCandidate(bundle, storyId, {
        repo: 'test/repo',
        repoRoot,
        now: '2026-12-23T15:00:00.000Z',
      });
      assert.equal(res.changed, true);
      assert.equal(res.cand.state, 'archived');
      const last = res.cand.history.at(-1)!;
      assert.equal(last.from, 'ready_for_owner_review');
      assert.equal(last.to, 'archived');
      assert.match(last.reason, /Observed closed PR #45 without merge or published article/);
      // Submission metadata and research handoff survive the terminal disposition.
      assert.equal(res.cand.submission.prNumber, 45);
      assert.equal(res.cand.submission.validatedHeadSha, 'b'.repeat(40));
      assert.equal(res.cand.handoff?.storyId, storyId);
      assert.equal(res.cand.handoff?.body.length, handoff.body.length);

      // Subsequent pipeline reconciliations are idempotent no-ops.
      const again = reconcileCandidate(bundle, storyId, {
        repo: 'test/repo',
        repoRoot,
        now: '2026-12-23T15:15:00.000Z',
      });
      assert.equal(again.changed, false);
      assert.equal(again.cand.state, 'archived');
    } finally {
      process.env.PATH = previousPath;
    }
  });

  it('suppresses empty morning briefings and deduplicates actionable notifications', () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();

    // No actionable items -> suppressed.
    const emptyBriefing = runMorningBriefing(bundle, {
      localBriefingDir: join(dir, 'briefings'),
      now: '2026-12-14T14:00:00Z',
    });
    assert.equal(emptyBriefing.sent, false);
    assert.equal(emptyBriefing.suppressed, true);
    assert.equal(emptyBriefing.reason, 'no_actionable_items');

    // Add one ready_for_owner_review candidate.
    bundle.candidates.set(
      'ready-cand',
      makeCandidate({
        storyId: 'ready-cand',
        state: 'ready_for_owner_review',
        handoff: sampleHandoff(),
        submission: {
          branch: 'editorial/ready-cand',
          base: 'main',
          prNumber: 99,
          prUrl: 'https://github.com/hmarquardt/the-open-frontier/pull/99',
          submittedInputSha: 'a'.repeat(40),
          validatedHeadSha: 'b'.repeat(40),
          validationRunUrl: 'https://github.com/hmarquardt/the-open-frontier/actions/runs/1',
          revision: 1,
          reviewSummary: '# Owner review',
        },
      }),
    );

    const n1 = notifyImmediateTransitions(bundle, {
      repo: null,
      now: '2026-12-14T14:05:00Z',
    });
    assert.equal(n1.sent, 1);
    assert.equal(n1.suppressed, 0);

    // Repeating immediate notify for the same validated revision suppresses duplicate.
    const n2 = notifyImmediateTransitions(bundle, {
      repo: null,
      now: '2026-12-14T14:10:00Z',
    });
    assert.equal(n2.sent, 0);
    assert.equal(n2.suppressed, 1);

    // Actionable morning briefing sends once, then suppresses on repeat same day.
    const b1 = runMorningBriefing(bundle, {
      localBriefingDir: join(dir, 'briefings'),
      now: '2026-12-14T14:00:00Z',
    });
    assert.equal(b1.sent, true);
    assert.ok(b1.markdown?.includes('pull/99'));

    const b2 = runMorningBriefing(bundle, {
      localBriefingDir: join(dir, 'briefings'),
      now: '2026-12-14T14:15:00Z',
    });
    assert.equal(b2.sent, false);
    assert.equal(b2.reason, 'already_sent_today');
  });

  it('decodes RSS HTML entities, caps numeric-prefixed slugs at 72 chars, and holds broad RSS leads for drafting', async () => {
    const decoded = decodeFeedText(
      'H. Res.&amp;nbsp;1694&amp;nbsp;(IH) -\n\tAI Bailout Resolution',
    );
    assert.equal(decoded, 'H. Res. 1694 (IH) - AI Bailout Resolution');

    const longSlug = slugify(
      `119-hres-1694-${'express-sense-of-the-house-regarding-ai-companies-'.repeat(3)}`,
    );
    assert.ok(longSlug.startsWith('lead-'));
    assert.ok(longSlug.length <= 72);
    assert.match(longSlug, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);

    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const inventory = scanRepositoryInventory({ includeRemote: false });

    bundle.candidates.set(
      'broad-rss-lead',
      makeCandidate({
        storyId: 'broad-rss-lead',
        slug: 'broad-rss-lead',
        state: 'preparing_handoff',
        leadOrigin: 'watchlist:govinfo-bills-feed',
      }),
    );

    const prepared = await prepareCandidateHandoff(bundle, inventory, 'broad-rss-lead', {
      now: '2026-12-14T16:50:00Z',
    });
    assert.equal(prepared.state, 'preparing_handoff');
    assert.equal(prepared.actionableNotes.length, 1);
    assert.match(prepared.actionableNotes[0]!.id, /^needs-editorial-draft-/);
  });
});

describe('pipeline failure-recovery and White House discovery regressions', () => {
  it('checkpoints verified candidates mid-tick so an interruption in later stages preserves research and resumes cleanly', async () => {
    const dir = makeTempDir();
    const baseStore = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = baseStore.load();
    bundle.candidates.set(
      'interrupt-cand',
      makeCandidate({
        storyId: 'interrupt-cand',
        slug: 'interrupt-cand',
        state: 'discovered',
        leadOrigin: 'watchlist:govinfo-bills-feed',
        sources: [
          {
            url: 'https://www.whitehouse.gov/presidential-actions/2026/12/test-action/',
            title: 'Test Action',
            kind: 'primary_document',
            publisher: 'The White House',
            retrievalDate: '2026-12-15',
            httpStatus: 0,
            accessStatus: 'pending',
            summary: 'Pending verification.',
          },
        ],
        fingerprints: {
          billKeys: [],
          anchorUrls: ['https://www.whitehouse.gov/presidential-actions/2026/12/test-action/'],
          normalizedHeadline: 'test action',
        },
      }),
    );
    baseStore.save(bundle, { commitMessage: 'seed' });

    const saveStates: string[] = [];
    const countingStore = {
      ...baseStore,
      save(b: typeof bundle, opts?: Record<string, unknown>) {
        saveStates.push(b.candidates.get('interrupt-cand')?.state ?? 'none');
        return baseStore.save(b, opts);
      },
    };

    const watchlistFile = join(dir, 'wl.json');
    writeFileSync(
      watchlistFile,
      JSON.stringify({
        schemaVersion: 1,
        targets: [
          {
            id: 'fr-test',
            kind: 'federal_register_query',
            url: 'https://www.federalregister.gov/api/v1/documents.json',
            label: 'Test FR query',
            category: 'regulation',
            keywords: ['artificial intelligence'],
          },
        ],
      }),
    );

    // Point EDITORIAL_DRAFTER_CMD to a failing command during first tick so prepare fails after verify checkpoint.
    const prevCmd = process.env.EDITORIAL_DRAFTER_CMD;
    process.env.EDITORIAL_DRAFTER_CMD =
      'node -e "process.stderr.write(\'simulated interruption\'); process.exit(1)"';
    try {
      const okFetch: typeof fetch = async (url) => {
        if (String(url).includes('whitehouse.gov')) {
          return new Response(
            '<main><h1>Test Action</h1><p>Official primary text.</p></main>',
            {
              status: 200,
              headers: { 'content-type': 'text/html' },
            },
          );
        }
        return new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      };

      const res1 = await executeTick(countingStore, {
        watchlistPath: watchlistFile,
        submitMode: 'defer',
        includeRemote: false,
        noNotify: true,
        fetchImpl: okFetch,
        now: '2026-12-15T16:00:00Z',
      });

      // Verify stage checkpointed `preparing_handoff` before the drafter failure occurred.
      assert.ok(saveStates.includes('preparing_handoff'));
      const reloaded = baseStore.load().candidates.get('interrupt-cand')!;
      assert.equal(reloaded.state, 'preparing_handoff');
      assert.equal(reloaded.sources[0]!.accessStatus, 'ok');
      assert.ok(reloaded.sources[0]!.sha256);
      assert.equal(reloaded.retries.lastFailedStage, 'preparing_handoff');
      assert.match(reloaded.retries.lastError ?? '', /simulated interruption/);
      assert.ok(
        res1.bundle.pipeline.lastRunSummary!.errors.some((e: string) =>
          e.includes('interrupt-cand [preparing_handoff]'),
        ),
      );
    } finally {
      if (prevCmd === undefined) delete process.env.EDITORIAL_DRAFTER_CMD;
      else process.env.EDITORIAL_DRAFTER_CMD = prevCmd;
    }
  });

  it('recovers orphaned submitting_draft candidates after bounded backoff and surfaces failed stage in escalation', async () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const h = sampleHandoff();
    h.storyId = 'orphaned-submit';
    h.slug = 'orphaned-submit';
    bundle.candidates.set(
      'orphaned-submit',
      makeCandidate({
        storyId: 'orphaned-submit',
        slug: 'orphaned-submit',
        state: 'submitting_draft',
        handoff: h,
        retries: {
          count: 1,
          maxAttempts: 3,
          lastError: 'Transient GitHub 502',
          lastFailureKind: 'transient_network',
          lastFailedStage: 'submitting_draft',
          nextRetryAfter: '2026-12-15T16:30:00.000Z',
        },
      }),
    );
    store.save(bundle, { commitMessage: 'seed' });

    const watchlistFile = join(dir, 'wl.json');
    writeFileSync(
      watchlistFile,
      JSON.stringify({
        schemaVersion: 1,
        targets: [
          {
            id: 'fr-test',
            kind: 'federal_register_query',
            url: 'https://www.federalregister.gov/api/v1/documents.json',
            label: 'Test FR query',
            category: 'regulation',
            keywords: ['artificial intelligence'],
          },
        ],
      }),
    );
    const emptyFetch = async () =>
      new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });

    // Before nextRetryAfter: must NOT attempt submission (resumedCount stays 0).
    const before = await executeTick(store, {
      watchlistPath: watchlistFile,
      submitMode: 'defer',
      includeRemote: false,
      noNotify: true,
      fetchImpl: emptyFetch,
      now: '2026-12-15T16:15:00Z',
    });
    assert.equal(before.bundle.candidates.get('orphaned-submit')!.state, 'submitting_draft');
    assert.equal(before.bundle.candidates.get('orphaned-submit')!.retries.count, 1);

    // Escalation packet surfaces failed stage.
    const escalated = recordFailureOrEscalate(before.bundle, 'orphaned-submit', {
      kind: 'transient_network',
      stage: 'submitting_draft',
      error: 'Still failing',
      escalateImmediately: true,
      now: '2026-12-15T16:35:00Z',
    });
    assert.equal(escalated.state, 'needs_human_escalation');
    assert.equal(escalated.retries.lastFailedStage, 'submitting_draft');
    const pkt = buildCandidatePacketSummary(escalated);
    assert.match(pkt.markdown, /Failed Stage:.*`submitting_draft`/);
  });

  it('discovers NSPM-19 from White House Presidential Actions RSS without false positives or duplicates', async () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const inventory = {
      articles: [],
      evidenceMap: new Map(),
      evidenceIds: new Set(),
      evidenceUrls: new Map(),
      remoteCandidates: [],
      pullRequests: [],
    };

    const wl = join(dir, 'wh.json');
    writeFileSync(
      wl,
      JSON.stringify({
        schemaVersion: 1,
        targets: [
          {
            id: 'whitehouse-presidential-actions',
            kind: 'whitehouse_presidential_actions_rss',
            url: 'https://www.whitehouse.gov/presidential-actions/feed/',
            label: 'White House Presidential Actions RSS feed',
            category: 'regulation',
            minPubDate: '2026-12-09',
            keywords: ['artificial intelligence', 'super intelligence', 'frontier model'],
          },
        ],
      }),
    );

    const mockRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <item>
      <title>Providing for the Closing of Executive Departments on December 24, 2026</title>
      <link>https://www.whitehouse.gov/presidential-actions/2026/12/closing-dec-24/</link>
      <pubDate>Fri, 11 Dec 2026 21:27:29 +0000</pubDate>
      <description><![CDATA[Federal agencies closed on December 24, 2026.]]></description>
    </item>
    <item>
      <title>National Security Presidential Memorandum/NSPM-19</title>
      <link>https://www.whitehouse.gov/presidential-actions/2026/12/national-security-presidential-memorandum-nspm-19/</link>
      <pubDate>Fri, 11 Dec 2026 21:36:10 +0000</pubDate>
      <description><![CDATA[MEMORANDUM FOR THE VICE PRESIDENT]]></description>
      <content:encoded><![CDATA[<p>SUBJECT: Strengthening American Cybersecurity in the Era of Super Intelligence</p><p>By the authority vested in me as President...</p>]]></content:encoded>
    </item>
  </channel>
</rss>`;

    const rssFetch = async () =>
      new Response(mockRss, {
        status: 200,
        headers: { 'content-type': 'application/rss+xml' },
      });

    const d1 = await runDiscovery(bundle, inventory, {
      watchlistPath: wl,
      fetchImpl: rssFetch,
      now: '2026-12-15T16:20:00Z',
      force: true,
    });
    assert.deepEqual(d1.discovered, ['national-security-presidential-memorandum-nspm-19']);
    const cand = bundle.candidates.get('national-security-presidential-memorandum-nspm-19')!;
    assert.match(
      cand.title,
      /Strengthening American Cybersecurity in the Era of Super Intelligence/,
    );
    assert.equal(cand.sources[0]!.accessStatus, 'pending');

    // Second discovery pass must not duplicate.
    const d2 = await runDiscovery(bundle, inventory, {
      watchlistPath: wl,
      fetchImpl: rssFetch,
      now: '2026-12-15T20:20:00Z',
      force: true,
    });
    assert.deepEqual(d2.discovered, []);
  });

  it('invokes drafter remediation context for remediating_validation and counts inventory validations', async () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const inventory = scanRepositoryInventory({ includeRemote: false });

    const baseHandoff = sampleHandoff();
    baseHandoff.storyId = 'remediate-story';
    baseHandoff.slug = 'remediate-story';
    baseHandoff.headline = 'Remediated story on AI cybersecurity memo';
    baseHandoff.anchorEvidence = 'EV-200050';
    baseHandoff.evidence = [
      {
        ...baseHandoff.evidence[0]!,
        id: 'EV-200050',
        sourceUrl: 'https://www.whitehouse.gov/presidential-actions/2026/12/remediate-story/',
        archiveUrl: 'https://www.whitehouse.gov/presidential-actions/2026/12/remediate-story/',
      },
    ];
    for (const c of baseHandoff.body) c.evidence = ['EV-200050'];
    for (const u of baseHandoff.recordUpdates) u.evidence = ['EV-200050'];

    bundle.candidates.set(
      'remediate-story',
      makeCandidate({
        storyId: 'remediate-story',
        slug: 'remediate-story',
        state: 'remediating_validation',
        handoff: { ...baseHandoff, revision: 1 },
        retries: {
          count: 1,
          maxAttempts: 3,
          lastError: 'Previous validation error',
          lastFailureKind: 'schema_or_content',
          lastFailedStage: 'awaiting_validation',
          nextRetryAfter: null,
        },
      }),
    );

    const fixedHandoff = {
      ...baseHandoff,
      revision: 1,
      revisionNote: 'Remediated initial draft after validation failure.',
    };
    const drafterScript = join(dir, 'mock-drafter.mjs');
    writeFileSync(
      drafterScript,
      [
        "import { readFileSync } from 'node:fs';",
        "const input = JSON.parse(readFileSync(0, 'utf8'));",
        'if (!input.remediation?.lastError) process.exit(2);',
        `process.stdout.write(${JSON.stringify(JSON.stringify(fixedHandoff))});`,
      ].join('\n'),
    );

    const prevCmd = process.env.EDITORIAL_DRAFTER_CMD;
    process.env.EDITORIAL_DRAFTER_CMD = `node ${drafterScript}`;
    try {
      const res = await prepareCandidateHandoff(bundle, inventory, 'remediate-story', {
        now: '2026-12-15T16:25:00Z',
      });
      assert.equal(res.state, 'ready_for_submission');
      assert.equal(res.retries.lastFailedStage, null);
      assert.equal(
        res.handoff!.revisionNote,
        'Remediated initial draft after validation failure.',
      );
    } finally {
      if (prevCmd === undefined) delete process.env.EDITORIAL_DRAFTER_CMD;
      else process.env.EDITORIAL_DRAFTER_CMD = prevCmd;
    }

    // Inventory reconciler counts newly discovered validated PRs.
    const invRes = reconcileExistingInventory(bundle, {
      ...inventory,
      remoteCandidates: [],
    });
    assert.deepEqual(invRes, { updatedCount: 0, validatedCount: 0 });
  });

  it('normalizes unknown claims with accidental evidence citations to empty evidence plus testNote', () => {
    const raw = sampleHandoff();
    raw.storyId = 'normalize-unknown-test';
    raw.slug = 'normalize-unknown-test';
    raw.headline = 'Test headline for unknown claim normalization';
    raw.body = [
      ...raw.body,
      {
        id: 'C-099',
        text: 'Whether agencies will define specific metrics remains unpublished.\nPending release.',
        claimType: 'unknown',
        evidence: [raw.anchorEvidence],
      },
    ];
    const normalized = normalizeDraftPayload(raw, {
      storyId: 'normalize-unknown-test',
      slug: 'normalize-unknown-test',
      discoveredAt: raw.discoveredAt,
    });
    const parsed = Handoff.parse(normalized);
    validateHandoff(parsed);
    const unknownClaim = parsed.body.at(-1)!;
    assert.equal(unknownClaim.claimType, 'unknown');
    assert.deepEqual(unknownClaim.evidence, []);
    assert.ok(unknownClaim.testNote && unknownClaim.testNote.length >= 8);
    assert.ok(!/[\r\n\t]/.test(unknownClaim.text));
  });

  it('upgrades an existing candidate from revision 1 to revision 2 during inventory reconciliation', () => {
    const dir = makeTempDir();
    const store = createStateStore({ stateDir: dir, actor: 'test' });
    const bundle = store.load();
    const h1 = sampleHandoff();
    h1.storyId = 'rev-upgrade-story';
    h1.slug = 'rev-upgrade-story';
    h1.revision = 1;

    bundle.candidates.set(
      'rev-upgrade-story',
      makeCandidate({
        storyId: 'rev-upgrade-story',
        slug: 'rev-upgrade-story',
        state: 'ready_for_owner_review',
        handoff: h1,
        submission: {
          branch: 'editorial/rev-upgrade-story',
          base: 'main',
          prNumber: 77,
          prUrl: 'https://github.com/hmarquardt/the-open-frontier/pull/77',
          submittedInputSha: 'a'.repeat(40),
          validatedHeadSha: 'b'.repeat(40),
          validationRunUrl: 'https://github.com/hmarquardt/the-open-frontier/actions/runs/1',
          revision: 1,
          reviewSummary: '# Review rev 1',
        },
      }),
    );

    const h2 = {
      ...h1,
      revision: 2,
      headline: 'Updated headline on revision 2',
      revisionNote: 'Revision 2 with complete primary-source corroboration.',
    };

    const res = reconcileExistingInventory(bundle, {
      articles: [],
      evidenceMap: new Map(),
      evidenceIds: new Set(),
      evidenceUrls: new Map(),
      pullRequests: [],
      remoteCandidates: [
        {
          storyId: 'rev-upgrade-story',
          prNumber: 77,
          prUrl: 'https://github.com/hmarquardt/the-open-frontier/pull/77',
          prState: 'open',
          isDraft: true,
          mergedAt: null,
          headRef: 'editorial/rev-upgrade-story',
          headSha: 'c'.repeat(40),
          baseRef: 'main',
          handoff: h2,
          reviewMd: '# Review rev 2\n' + 'x'.repeat(5000),
        },
      ],
    });
    assert.equal(res.updatedCount, 1);
    const updated = bundle.candidates.get('rev-upgrade-story')!;
    assert.equal(updated.submission.revision, 2);
    assert.equal(updated.handoff?.revision, 2);
    assert.equal(updated.title, 'Updated headline on revision 2');
    assert.equal(updated.submission.reviewSummary?.length, 5015);
  });

  it('normalizes non-slug recordUpdates recordKey values to valid StoryKey slugs', () => {
    const base = {
      schemaVersion: 1,
      storyId: 'lead-119-hr-11312-claim-act',
      revision: 1,
      revisionNote: 'Initial House CLAIM Act dispatch.',
      eventAt: '2026-12-09',
      discoveredAt: '2026-12-16T09:35:00Z',
      category: 'legislation',
      disposition: 'news_dispatch',
      headline: 'House CLAIM Act H.R. 11312 introduced on AI nonuser liability',
      slug: 'lead-119-hr-11312-claim-act',
      summary:
        'House bill H.R. 11312 mirrors Senate nonuser AI liability rules and refers them to the House Judiciary Committee.',
      epistemicNote:
        'Official GovInfo records establish introduction and committee referral as of December 9.',
      body: [
        {
          id: 'C-001',
          text: 'Rep. Lori Trahan introduced H.R. 11312 on December 9, 2026, and the House referred it to the Committee on the Judiciary.',
          claimType: 'verified_fact',
          evidence: ['EV-113120'],
        },
      ],
      evidence: [
        {
          id: 'EV-113120',
          title: 'H.R. 11312 BILLSTATUS XML',
          kind: 'public_record',
          publisher: 'Library of Congress / GPO',
          sourceUrl:
            'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11312.xml',
          retrievalDate: '2026-12-16',
          summary:
            'Official XML record confirming H.R. 11312 introduction and Judiciary referral.',
          verificationStatus: 'verified_primary',
          archiveUrl:
            'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr11312.xml',
          language: 'en',
          accessRestricted: false,
          relatedRecords: [],
          revisions: [{ revision: 1, date: '2026-12-16', summary: 'Retrieved XML.' }],
        },
      ],
      anchorEvidence: 'EV-113120',
      recordUpdates: [
        {
          recordType: 'legislation',
          recordKey: 'H.R. 11312',
          proposedChange: 'Add H.R. 11312 as introduced and referred to House Judiciary.',
          evidence: ['EV-113120'],
        },
        {
          recordType: 'legislation',
          recordKey: '119-hr-11312',
          proposedChange: 'Track 119th Congress House Judiciary bill H.R. 11312.',
          evidence: ['EV-113120'],
        },
      ],
      relatedStories: [],
      knownLimitations: ['Introduced text only; no committee hearing or markup recorded.'],
      unresolvedQuestions: ['Will the House Judiciary Committee hold a hearing?'],
      adverseClaims: [],
      rightOfReply: {
        required: false,
        recipients: [],
        status: 'not_required',
        note: 'Reports official legislative filings without adverse allegations against private parties.',
      },
      socialCard: { title: 'H.R. 11312 CLAIM Act' },
      distributionCopy: [{ channel: 'manual', text: 'House CLAIM Act H.R. 11312 introduced.' }],
      publicDisclosureConfirmed: true,
    };

    const normalized = normalizeDraftPayload(base, {
      storyId: base.storyId,
      slug: base.slug,
      discoveredAt: base.discoveredAt,
    });
    assert.equal(normalized.recordUpdates[0].recordKey, 'h-r-11312');
    assert.equal(normalized.recordUpdates[1].recordKey, 'rec-119-hr-11312');
    assert.doesNotThrow(() => Handoff.parse(normalized));
  });
});
