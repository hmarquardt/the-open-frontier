import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse } from 'yaml';
import { Handoff } from '../../src/schemas/editorial-handoff.ts';
import { CandidateRecordSchema } from '../../src/schemas/editorial-pipeline.ts';
import { isPublishable } from '../../src/lib/publication.ts';
import {
  getCommitStatuses,
  getFileContentFromRef,
  listAllPullRequests,
  listWorkflowRunsForBranch,
} from './github.mjs';
import { setCandidate } from './state.mjs';

export function normalizeTextKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function readJsonFile(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function gitOptional(...args) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024,
    }).trimEnd();
  } catch {
    return null;
  }
}

function extractBillKeysFromText(text) {
  const keys = new Set();
  const str = String(text ?? '');
  for (const m of str.matchAll(/\bH\.?\s*R\.?\s*(\d{1,5})\b/gi)) {
    keys.add(`119-hr-${m[1]}`);
  }
  for (const m of str.matchAll(/\bS\.?\s*(\d{1,5})\b/g)) {
    keys.add(`119-s-${m[1]}`);
  }
  for (const m of str.matchAll(
    /congress\.gov\/bill\/(\d+)[a-z]+\/(house|senate)-bill\/(\d+)/gi,
  )) {
    keys.add(`${m[1]}-${m[2].toLowerCase() === 'house' ? 'hr' : 's'}-${m[3]}`);
  }
  for (const m of str.matchAll(/BILLSTATUS-(\d+)(hr|s|hjres|sjres)(\d+)/gi)) {
    keys.add(`${m[1]}-${m[2].toLowerCase()}-${m[3]}`);
  }
  return [...keys];
}

/**
 * Scans local repository corpus (`src/content/articles`, `src/data/evidence.json`,
 * `src/data/civic/library.json`, `src/data/legislation.json`) plus optional remote
 * `origin/editorial/*` branches and open PRs.
 * @param {{ repoRoot?: string, repo?: string | null, includeRemote?: boolean }} [options]
 */
export function scanRepositoryInventory({
  repoRoot = process.cwd(),
  repo = null,
  includeRemote = true,
} = {}) {
  const articles = [];
  const evidenceMap = new Map();

  const evidencePath = `${repoRoot}/src/data/evidence.json`;
  if (existsSync(evidencePath)) {
    for (const rec of readJsonFile(evidencePath).records ?? []) {
      evidenceMap.set(rec.id, rec);
    }
  }
  const civicLibraryPath = `${repoRoot}/src/data/civic/library.json`;
  if (existsSync(civicLibraryPath)) {
    for (const rec of readJsonFile(civicLibraryPath).evidence ?? []) {
      if (!evidenceMap.has(rec.id)) evidenceMap.set(rec.id, rec);
    }
  }

  const articlesDir = `${repoRoot}/src/content/articles`;
  if (existsSync(articlesDir)) {
    for (const file of readdirSync(articlesDir)) {
      if (!file.endsWith('.md')) continue;
      const slug = file.slice(0, -3);
      const md = readFileSync(`${articlesDir}/${file}`, 'utf8');
      const fmMatch = md.match(/^---\r?\n([\s\S]+?)\r?\n---/);
      if (!fmMatch?.[1]) continue;
      const front = parse(fmMatch[1]);
      const urls = (front.sources ?? [])
        .map((id) => evidenceMap.get(id)?.sourceUrl)
        .filter(Boolean);
      articles.push({
        slug,
        title: String(front.title ?? ''),
        normalizedTitle: normalizeTextKey(front.title ?? ''),
        published: isPublishable(front),
        urls,
        billKeys: extractBillKeysFromText(
          `${front.title ?? ''} ${front.description ?? ''} ${urls.join(' ')}`,
        ),
      });
    }
  }

  const remoteCandidates = [];
  const pullRequests = [];
  if (includeRemote && repo) {
    const prs = listAllPullRequests(repo, { state: 'all', perPage: 100 });
    for (const pr of prs) {
      if (!String(pr.head?.ref ?? '').startsWith('editorial/')) continue;
      const storyId = pr.head.ref.replace(/^editorial\//, '');
      pullRequests.push(pr);

      const localRefSha = gitOptional('rev-parse', `origin/${pr.head.ref}`);
      const readRefFile = (path) =>
        (localRefSha && localRefSha === pr.head.sha
          ? gitOptional('show', `origin/${pr.head.ref}:${path}`)
          : null) ??
        getFileContentFromRef(repo, pr.head.sha, path)?.text ??
        null;

      const candidateHandoffText = readRefFile(`editorial/candidates/${storyId}/handoff.json`);
      let handoff = null;
      if (candidateHandoffText) {
        try {
          handoff = Handoff.parse(JSON.parse(candidateHandoffText));
        } catch {
          handoff = null;
        }
      }
      const intakeText = !handoff ? readRefFile(`intake/${storyId}.json`) : null;
      if (!handoff && intakeText) {
        try {
          handoff = Handoff.parse(JSON.parse(intakeText));
        } catch {
          handoff = null;
        }
      }
      if (handoff) {
        for (const ev of handoff.evidence) {
          if (!evidenceMap.has(ev.id)) evidenceMap.set(ev.id, ev);
        }
      }
      const reviewMd = readRefFile(`editorial/candidates/${storyId}/REVIEW.md`);
      remoteCandidates.push({
        storyId,
        prNumber: pr.number,
        prUrl: pr.html_url,
        prState: pr.state,
        isDraft: Boolean(pr.draft),
        mergedAt: pr.merged_at ?? null,
        headRef: pr.head.ref,
        headSha: pr.head.sha,
        baseRef: pr.base.ref,
        handoff,
        reviewMd: reviewMd ?? null,
      });
    }
  }

  return {
    articles,
    evidenceMap,
    evidenceIds: new Set(evidenceMap.keys()),
    evidenceUrls: new Map([...evidenceMap.values()].map((e) => [e.sourceUrl, e])),
    remoteCandidates,
    pullRequests,
  };
}

/**
 * Imports and reconciles existing GitHub editorial PRs (such as PR #3, PR #4, PR #6)
 * into durable `editorial-state` without overwriting or duplicating them.
 * @param {any} bundle
 * @param {any} inventory
 * @param {{ repo?: string | null, now?: string }} [options]
 */
export function reconcileExistingInventory(
  bundle,
  inventory,
  { repo = null, now = new Date().toISOString() } = {},
) {
  let updatedCount = 0;
  let validatedCount = 0;
  for (const rc of inventory.remoteCandidates) {
    const existing = bundle.candidates.get(rc.storyId);
    const handoff = rc.handoff ?? existing?.handoff ?? null;

    let validatedHeadSha = existing?.submission.validatedHeadSha ?? null;
    let validationRunUrl = existing?.submission.validationRunUrl ?? null;
    const preSubmissionStates = new Set([
      'discovered',
      'reconciling',
      'verifying_primary',
      'preparing_handoff',
      'ready_for_submission',
      'submitting_draft',
    ]);
    let observedState =
      existing && !preSubmissionStates.has(existing.state)
        ? existing.state
        : 'awaiting_validation';

    if (repo && rc.prState === 'open') {
      const statuses = getCommitStatuses(repo, rc.headSha);
      const intakeStatus = (statuses?.statuses ?? []).find(
        (s) => s.context === 'Editorial intake / validated draft',
      );
      if (intakeStatus?.state === 'success' && rc.reviewMd) {
        validatedHeadSha = rc.headSha;
        validationRunUrl = intakeStatus.target_url ?? validationRunUrl;
        observedState = rc.isDraft
          ? 'ready_for_owner_review'
          : 'owner_approved_pending_release';
      } else {
        const runs = listWorkflowRunsForBranch(repo, 'editorial.yml', rc.headRef, 10);
        const successRun = runs.find(
          (r) => r.conclusion === 'success' && r.actor?.login !== 'github-actions[bot]',
        );
        if (successRun && rc.reviewMd) {
          validationRunUrl = successRun.html_url;
          validatedHeadSha = rc.headSha;
          observedState = rc.isDraft
            ? 'ready_for_owner_review'
            : 'owner_approved_pending_release';
        }
      }
    } else if (rc.mergedAt) {
      observedState = 'released';
    }

    if (existing) {
      // Preserve terminal/paused/in-progress remediation states, but refresh PR metadata if it moved forward.
      const nextRevision = Math.max(handoff?.revision ?? 0, existing.submission.revision);
      const hasNewerHandoff =
        Boolean(rc.handoff) &&
        (!existing.handoff || rc.handoff.revision >= existing.handoff.revision);
      const shouldUpdate =
        existing.submission.prNumber !== rc.prNumber ||
        existing.submission.validatedHeadSha !== validatedHeadSha ||
        nextRevision > existing.submission.revision ||
        (rc.reviewMd && rc.reviewMd !== existing.submission.reviewSummary) ||
        (observedState === 'ready_for_owner_review' &&
          existing.state === 'awaiting_validation') ||
        (observedState === 'released' &&
          existing.state !== 'released' &&
          existing.state !== 'verified_live');

      if (shouldUpdate) {
        const nextHistory =
          observedState !== existing.state
            ? [
                ...existing.history,
                {
                  from: existing.state,
                  to: observedState,
                  at: now,
                  actor: 'inventory-reconciler',
                  reason: `Reconciled existing PR #${rc.prNumber} (${observedState})`,
                },
              ]
            : existing.history;

        setCandidate(bundle, {
          ...existing,
          title: hasNewerHandoff ? rc.handoff.headline : existing.title,
          state: observedState !== existing.state ? observedState : existing.state,
          updatedAt: now,
          handoff: hasNewerHandoff ? rc.handoff : (existing.handoff ?? handoff),
          submission: {
            ...existing.submission,
            branch: rc.headRef,
            base:
              rc.baseRef === 'integration/editorial-intake'
                ? 'integration/editorial-intake'
                : 'main',
            prNumber: rc.prNumber,
            prUrl: rc.prUrl,
            validatedHeadSha,
            validationRunUrl,
            revision: nextRevision,
            reviewSummary: rc.reviewMd
              ? rc.reviewMd.slice(0, 12000)
              : existing.submission.reviewSummary,
          },
          history: nextHistory,
        });
        if (
          observedState === 'ready_for_owner_review' &&
          existing.state === 'awaiting_validation'
        ) {
          validatedCount++;
        }
        updatedCount++;
      }
      continue;
    }

    if (!handoff) continue;
    const anchorUrl = handoff.evidence.find((e) => e.id === handoff.anchorEvidence)?.sourceUrl;
    const billKeys = extractBillKeysFromText(
      `${handoff.headline} ${handoff.summary} ${handoff.evidence.map((e) => e.sourceUrl).join(' ')}`,
    );

    const record = CandidateRecordSchema.parse({
      schemaVersion: 1,
      storyId: rc.storyId,
      slug: handoff.slug,
      title: handoff.headline,
      category: handoff.category,
      state: observedState,
      discoveredAt: handoff.discoveredAt,
      updatedAt: now,
      leadOrigin: `existing-pr-${rc.prNumber}`,
      fingerprints: {
        billKeys,
        anchorUrls: anchorUrl ? [anchorUrl] : [],
        normalizedHeadline: normalizeTextKey(handoff.headline),
      },
      sources: handoff.evidence.map((e) => ({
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
      handoff,
      submission: {
        branch: rc.headRef,
        base:
          rc.baseRef === 'integration/editorial-intake'
            ? 'integration/editorial-intake'
            : 'main',
        prNumber: rc.prNumber,
        prUrl: rc.prUrl,
        submittedInputSha: null,
        validatedHeadSha,
        validationRunUrl,
        revision: handoff.revision,
        reviewSummary: rc.reviewMd ? rc.reviewMd.slice(0, 12000) : null,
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
          to: observedState,
          at: now,
          actor: 'inventory-reconciler',
          reason: `Imported existing PR #${rc.prNumber} into durable editorial state`,
        },
      ],
    });
    setCandidate(bundle, record);
    if (observedState === 'ready_for_owner_review') validatedCount++;
    updatedCount++;
  }
  return { updatedCount, validatedCount };
}

/**
 * Checks whether a lead duplicates an existing article, candidate PR, or durable state item.
 */
export function findDuplicate(lead, inventory, bundle) {
  const storyId = lead.storyId;
  const slug = lead.slug ?? lead.storyId;
  const normHeadline = normalizeTextKey(lead.title ?? '');
  const billKeys = new Set(lead.billKeys ?? []);
  const anchorUrls = new Set(lead.anchorUrls ?? []);

  for (const article of inventory.articles) {
    if (article.slug === slug || (normHeadline && article.normalizedTitle === normHeadline)) {
      return { duplicate: true, matchedBy: 'article', target: article.slug };
    }
    if (article.urls.some((u) => anchorUrls.has(u))) {
      return { duplicate: true, matchedBy: 'article-url', target: article.slug };
    }
    if (article.billKeys.some((b) => billKeys.has(b))) {
      return { duplicate: true, matchedBy: 'article-bill', target: article.slug };
    }
  }

  for (const [existingId, cand] of bundle.candidates) {
    if (storyId && existingId === storyId) {
      return { duplicate: true, matchedBy: 'candidate-id', target: existingId };
    }
    if (
      cand.slug === slug ||
      (normHeadline && cand.fingerprints.normalizedHeadline === normHeadline)
    ) {
      return { duplicate: true, matchedBy: 'candidate-slug-or-title', target: existingId };
    }
    if (cand.fingerprints.anchorUrls.some((u) => anchorUrls.has(u))) {
      return { duplicate: true, matchedBy: 'candidate-anchor', target: existingId };
    }
    if (cand.fingerprints.billKeys.some((b) => billKeys.has(b))) {
      return { duplicate: true, matchedBy: 'candidate-bill', target: existingId };
    }
  }

  for (const rc of inventory.remoteCandidates ?? []) {
    if (storyId && rc.storyId === storyId) {
      return { duplicate: true, matchedBy: 'remote-candidate-id', target: rc.storyId };
    }
    const rh = rc.handoff;
    if (!rh) continue;
    if (rh.slug === slug || (normHeadline && normalizeTextKey(rh.headline) === normHeadline)) {
      return {
        duplicate: true,
        matchedBy: 'remote-candidate-slug-or-title',
        target: rc.storyId,
      };
    }
    const rAnchor = rh.evidence.find((e) => e.id === rh.anchorEvidence)?.sourceUrl;
    if (rAnchor && anchorUrls.has(rAnchor)) {
      return { duplicate: true, matchedBy: 'remote-candidate-anchor', target: rc.storyId };
    }
  }

  return { duplicate: false, matchedBy: null, target: null };
}

/**
 * Allocates `count` unused `EV-######` identifiers starting from `basePrefix`
 * (or numeric sequence) with zero collisions across the corpus, open PRs, and state.
 * @param {any} inventory
 * @param {any} bundle
 * @param {number} count
 * @param {string | null} [preferredPrefix]
 */
export function allocateEvidenceIds(inventory, bundle, count, preferredPrefix = null) {
  const used = new Set(inventory.evidenceIds);
  for (const cand of bundle.candidates.values()) {
    for (const ev of cand.handoff?.evidence ?? []) {
      used.add(ev.id);
    }
  }
  const allocated = [];
  if (preferredPrefix) {
    for (let i = 0; i < 100 && allocated.length < count; i++) {
      const candidate = `EV-${preferredPrefix}${i}`;
      if (/^EV-\d{4,6}$/.test(candidate) && !used.has(candidate)) {
        used.add(candidate);
        allocated.push(candidate);
      }
    }
  }
  let seq = 200000;
  while (allocated.length < count) {
    const candidate = `EV-${seq}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      allocated.push(candidate);
    }
    seq++;
  }
  return allocated;
}
