import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
  scanRepositoryInventory,
} from '../scripts/editorial-pipeline/dedupe.mjs';
import {
  notifyImmediateTransitions,
  runMorningBriefing,
} from '../scripts/editorial-pipeline/notify.mjs';
import { decodeFeedText, slugify } from '../scripts/editorial-pipeline/discover.mjs';
import { prepareCandidateHandoff } from '../scripts/editorial-pipeline/prepare.mjs';
import { classifyValidationFailure } from '../scripts/editorial-pipeline/reconcile.mjs';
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
