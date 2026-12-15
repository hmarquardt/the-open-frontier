import { createHash } from 'node:crypto';
import {
  CandidateRecordSchema,
  assertPublicSafeJson,
} from '../../src/schemas/editorial-pipeline.ts';
import {
  BOT_AUTHOR_EMAIL,
  commitFilesToBranch,
  createDraftPullRequest,
  getBranchRef,
  getFileContentFromRef,
  ghApiOptional,
  listAllPullRequests,
} from './github.mjs';
import { applyTransition, recordFailureOrEscalate, setCandidate } from './state.mjs';

const sha1Hex = (text) => createHash('sha1').update(text, 'utf8').digest('hex');

/**
 * Checks whether an existing `editorial/<storyId>` branch contains any non-bot
 * human edits (other than `intake/<storyId>.json`) so we never overwrite human work.
 */
function inspectBranchSafety(repo, branch, storyId, base = 'main') {
  const comparison = ghApiOptional(
    `repos/${repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(branch)}`,
  );
  if (!comparison) return { safe: true };
  const dir = `editorial/candidates/${storyId}/`;
  const allowedExact = new Set([
    `intake/${storyId}.json`,
    `${dir}article.md`,
    `${dir}card.png`,
    `${dir}evidence.json`,
    `${dir}handoff.json`,
    `${dir}REVIEW.md`,
  ]);
  for (const file of comparison.files ?? []) {
    const p = file.filename;
    const isRevision =
      p.startsWith(`${dir}revisions/`) &&
      /^\d{4}\.json$/.test(p.slice(`${dir}revisions/`.length));
    if (!allowedExact.has(p) && !isRevision) {
      return { safe: false, reason: `Unexpected file on ${branch}: ${p}` };
    }
  }
  for (const c of comparison.commits ?? []) {
    const email = c.commit?.author?.email || c.author?.email || '';
    const detail = ghApiOptional(`repos/${repo}/commits/${c.sha}`);
    const changedFiles = (detail?.files ?? []).map((f) => f.filename);
    if (changedFiles.length === 1 && changedFiles[0] === `intake/${storyId}.json`) {
      continue;
    }
    if (email !== BOT_AUTHOR_EMAIL) {
      return {
        safe: false,
        reason: `Human-authored editorial commits exist on ${branch} (${c.sha.slice(0, 7)})`,
      };
    }
  }
  return { safe: true };
}

/**
 * Submits a `ready_for_submission` candidate through the canonical GitHub intake
 * workflow (`editorial/<storyId>` + `intake/<storyId>.json` + draft PR targeting `main`).
 */
export function submitCandidateDraft(
  bundle,
  storyId,
  { repo, submitMode = 'auto', dryRun = false, now = new Date().toISOString() },
) {
  let cand = bundle.candidates.get(storyId);
  if (!cand) throw new Error(`Unknown candidate ${storyId}`);
  if (!cand.handoff) {
    return recordFailureOrEscalate(bundle, storyId, {
      kind: 'schema_or_content',
      stage: 'submitting_draft',
      error: 'Cannot submit candidate without a validated handoff payload',
      escalateImmediately: true,
      actor: 'editorial-submit',
      now,
    });
  }
  if (submitMode === 'defer') {
    // Cloud backup runs as github-actions[bot], which editorial.yml deliberately rejects.
    // Leave in `ready_for_submission` for the owner-authenticated local agent.
    return cand;
  }

  assertPublicSafeJson(cand.handoff, `intake ${storyId}`);
  const branch = `editorial/${storyId}`;
  const intakePath = `intake/${storyId}.json`;
  const intakeContent = JSON.stringify(cand.handoff, null, 2) + '\n';

  if (dryRun) return cand;

  if (cand.state !== 'submitting_draft') {
    cand = applyTransition(
      bundle,
      storyId,
      'submitting_draft',
      `Submitting intake revision ${cand.handoff.revision} to ${branch}`,
      'editorial-submit',
    );
  }

  try {
    const existingRef = getBranchRef(repo, branch);
    if (existingRef?.object?.sha) {
      const safety = inspectBranchSafety(repo, branch, storyId, 'main');
      if (!safety.safe) {
        return recordFailureOrEscalate(bundle, storyId, {
          kind: 'human_edit_conflict',
          stage: 'submitting_draft',
          error: safety.reason,
          escalateImmediately: true,
          actor: 'editorial-submit',
          now,
        });
      }
    }

    const existingFile = existingRef ? getFileContentFromRef(repo, branch, intakePath) : null;
    let submittedSha = existingRef?.object?.sha ?? null;

    if (!existingFile || existingFile.text !== intakeContent) {
      const commitRes = commitFilesToBranch(
        repo,
        branch,
        [{ path: intakePath, content: intakeContent }],
        `Submit editorial intake ${storyId} revision ${cand.handoff.revision}`,
        { orphan: false, baseBranch: 'main' },
      );
      submittedSha = commitRes.commitSha;
    }

    const existingPrs = listAllPullRequests(repo, { state: 'open', perPage: 100 }).filter(
      (p) => p.head?.ref === branch,
    );
    let pr = existingPrs[0] ?? null;

    if (!pr) {
      const closedPrs = listAllPullRequests(repo, { state: 'closed', perPage: 100 }).filter(
        (p) => p.head?.ref === branch,
      );
      if (closedPrs.length > 0) {
        return recordFailureOrEscalate(bundle, storyId, {
          kind: 'human_edit_conflict',
          stage: 'submitting_draft',
          error: `Existing PR #${closedPrs[0].number} for ${branch} was closed; owner reconciliation required`,
          escalateImmediately: true,
          actor: 'editorial-submit',
          now,
        });
      }
      const body = [
        `Automated intake submission for **${cand.handoff.headline}** (\`${storyId}\`, revision ${cand.handoff.revision}).`,
        '',
        `- Disposition: \`${cand.handoff.disposition}\``,
        `- Anchor evidence: \`${cand.handoff.anchorEvidence ?? 'none'}\``,
        `- Intake payload SHA-1: \`${sha1Hex(intakeContent).slice(0, 12)}\``,
        '',
        'GitHub Actions **Editorial intake** validates this submission and generates `editorial/candidates/' +
          storyId +
          '/` (article, social card, evidence envelope, and `REVIEW.md`).',
        '',
        'Per-piece editorial approval and separate production release authorization remain pending with the owner.',
      ].join('\n');
      pr = createDraftPullRequest(repo, {
        base: 'main',
        head: branch,
        title: `Editorial draft · ${cand.handoff.headline.slice(0, 96)}`,
        body,
      });
    } else if (!pr.draft) {
      return recordFailureOrEscalate(bundle, storyId, {
        kind: 'human_edit_conflict',
        stage: 'submitting_draft',
        error: `PR #${pr.number} is no longer a draft; refusing to overwrite`,
        escalateImmediately: true,
        actor: 'editorial-submit',
        now,
      });
    }

    cand = CandidateRecordSchema.parse({
      ...cand,
      updatedAt: now,
      submission: {
        ...cand.submission,
        branch,
        base: 'main',
        prNumber: pr.number,
        prUrl: pr.html_url,
        submittedInputSha: submittedSha,
        revision: cand.handoff.revision,
      },
      retries: {
        ...cand.retries,
        lastError: null,
        lastFailureKind: null,
        lastFailedStage: null,
        nextRetryAfter: null,
      },
    });
    setCandidate(bundle, cand);

    return applyTransition(
      bundle,
      storyId,
      'awaiting_validation',
      `Draft PR #${pr.number} awaiting Editorial intake validation`,
      'editorial-submit',
    );
  } catch (err) {
    return recordFailureOrEscalate(bundle, storyId, {
      kind: 'transient_network',
      stage: 'submitting_draft',
      error: `Draft submission failed: ${String(err?.message ?? err)}`,
      actor: 'editorial-submit',
      now,
    });
  }
}
