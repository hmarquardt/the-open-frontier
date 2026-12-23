import { existsSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { isPublishable } from '../../src/lib/publication.ts';
import { CandidateRecordSchema } from '../../src/schemas/editorial-pipeline.ts';
import {
  getCommit,
  getCommitStatuses,
  getFailedRunLogExcerpt,
  getFileContentFromRef,
  getTreeRecursive,
  ghApiOptional,
  listWorkflowRunsForBranch,
  listWorkflowRunsForSha,
  rerunFailedJobs,
} from './github.mjs';
import { applyTransition, recordFailureOrEscalate, setCandidate } from './state.mjs';

export function classifyValidationFailure(logText) {
  const txt = String(logText ?? '');
  if (
    /Editorial edits found|Unexpected file on the editorial branch|closed or left draft state/i.test(
      txt,
    )
  ) {
    return 'human_edit_conflict';
  }
  if (/Story already has a candidate|Existing article or draft overlap/i.test(txt)) {
    return 'duplicate_conflict';
  }
  if (
    /ZodError|AssertionError|ERR_ASSERTION|Invalid|Unresolved|Exceeds 60 KB|Credential-free/i.test(
      txt,
    )
  ) {
    return 'schema_or_content';
  }
  return 'transient_ci';
}

function hasValidatedCandidateFiles(repo, headSha, storyId) {
  const commit = getCommit(repo, headSha);
  const tree = getTreeRecursive(repo, commit.tree.sha);
  const paths = new Set((tree?.tree ?? []).map((t) => t.path));
  const dir = `editorial/candidates/${storyId}/`;
  return ['article.md', 'card.png', 'evidence.json', 'handoff.json', 'REVIEW.md'].every((f) =>
    paths.has(dir + f),
  );
}

/**
 * Reconciles pending validation runs, completed validations, remediations, and
 * observed owner merge/live verification states.
 */
export function reconcileCandidate(
  bundle,
  storyId,
  { repo, repoRoot = process.cwd(), now = new Date().toISOString() },
) {
  let cand = bundle.candidates.get(storyId);
  if (!cand) throw new Error(`Unknown candidate ${storyId}`);
  const prNumber = cand.submission.prNumber;
  if (!prNumber) return { cand, changed: false };

  const pr = ghApiOptional(`repos/${repo}/pulls/${prNumber}`);
  if (!pr) return { cand, changed: false };

  // 1. Read-only observation of owner merge & live release verification.
  if (pr.merged_at) {
    let changed = false;
    if (cand.state !== 'released' && cand.state !== 'verified_live') {
      cand = applyTransition(
        bundle,
        storyId,
        'released',
        `Observed owner-authorized merge of PR #${prNumber} at ${pr.merged_at}`,
        'editorial-reconcile',
        { observedOwnerAction: true },
      );
      changed = true;
    }
    if (cand.state === 'released' && pr.merge_commit_sha) {
      const liveRuns = listWorkflowRunsForBranch(repo, 'editorial-live.yml', 'main', 15);
      const passedLive = liveRuns.find(
        (r) =>
          r.conclusion === 'success' &&
          (r.head_sha === pr.merge_commit_sha ||
            Date.parse(r.created_at) >= Date.parse(pr.merged_at)),
      );
      if (passedLive) {
        cand = applyTransition(
          bundle,
          storyId,
          'verified_live',
          `Live verification succeeded (${passedLive.html_url})`,
          'editorial-reconcile',
        );
        changed = true;
      }
    }
    return { cand, changed };
  }

  // 1b. If draft PR was closed without direct merge, check if already published on main via release PR.
  if (pr.state === 'closed' && cand.state !== 'verified_live' && cand.state !== 'archived') {
    const articlePath = `${repoRoot}/src/content/articles/${cand.slug}.md`;
    if (existsSync(articlePath)) {
      const fmMatch = readFileSync(articlePath, 'utf8').match(/^---\r?\n([\s\S]+?)\r?\n---/);
      if (fmMatch?.[1] && isPublishable(parse(fmMatch[1]))) {
        let changed = false;
        if (cand.state !== 'released') {
          cand = applyTransition(
            bundle,
            storyId,
            'released',
            `Observed published article on main after PR #${prNumber} closure`,
            'editorial-reconcile',
            { observedOwnerAction: true },
          );
          changed = true;
        }
        const liveRuns = listWorkflowRunsForBranch(repo, 'editorial-live.yml', 'main', 15);
        const passedLive = liveRuns.find((r) => r.conclusion === 'success');
        if (passedLive) {
          cand = applyTransition(
            bundle,
            storyId,
            'verified_live',
            `Live verification succeeded (${passedLive.html_url})`,
            'editorial-reconcile',
          );
          changed = true;
        }
        return { cand, changed };
      }
    }
    // A closed candidate PR without a publishable article is not an active draft.
    // Archive it (rather than leaving a stale review-ready queue entry) while
    // preserving its branch, submission metadata and full research history.
    cand = applyTransition(
      bundle,
      storyId,
      'archived',
      `Observed closed PR #${prNumber} without merge or published article; archived with research history preserved`,
      'editorial-reconcile',
    );
    return { cand, changed: true };
  }

  // 2. Read-only observation if owner cleared the draft flag on GitHub.
  if (
    !pr.draft &&
    (cand.state === 'ready_for_owner_review' || cand.state === 'awaiting_validation')
  ) {
    cand = applyTransition(
      bundle,
      storyId,
      'owner_approved_pending_release',
      `Observed PR #${prNumber} marked ready for review by owner`,
      'editorial-reconcile',
      { observedOwnerAction: true },
    );
    return { cand, changed: true };
  }

  if (cand.state !== 'awaiting_validation') {
    return { cand, changed: false };
  }

  const headSha = pr.head?.sha;
  if (!headSha) return { cand, changed: false };

  // 3. Authoritative proof: `Editorial intake / validated draft` commit status on current head SHA.
  const statusPayload = getCommitStatuses(repo, headSha);
  const intakeStatus = (statusPayload?.statuses ?? []).find(
    (s) => s.context === 'Editorial intake / validated draft',
  );

  if (intakeStatus?.state === 'success') {
    if (hasValidatedCandidateFiles(repo, headSha, storyId)) {
      const reviewFile = getFileContentFromRef(
        repo,
        pr.head.ref,
        `editorial/candidates/${storyId}/REVIEW.md`,
      );
      cand = CandidateRecordSchema.parse({
        ...cand,
        updatedAt: now,
        submission: {
          ...cand.submission,
          validatedHeadSha: headSha,
          validationRunUrl: intakeStatus.target_url ?? cand.submission.validationRunUrl,
          reviewSummary: reviewFile?.text
            ? reviewFile.text.slice(0, 12000)
            : cand.submission.reviewSummary,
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
      cand = applyTransition(
        bundle,
        storyId,
        'ready_for_owner_review',
        `Editorial intake validated head ${headSha.slice(0, 7)}`,
        'editorial-reconcile',
      );
      return { cand, changed: true };
    }
  }

  // 4. Inspect Editorial intake workflow runs on branch / submittedInputSha.
  // Ignore bot-triggered `action_required` runs (`actor: github-actions[bot]`), and guard against stale runs.
  const branchRuns = listWorkflowRunsForBranch(repo, 'editorial.yml', pr.head.ref, 15);
  const shaRuns = cand.submission.submittedInputSha
    ? listWorkflowRunsForSha(repo, cand.submission.submittedInputSha).filter((r) =>
        String(r.path ?? '').endsWith('/editorial.yml'),
      )
    : [];
  const latestAwaitingAt = [...cand.history]
    .reverse()
    .find((h) => h.to === 'awaiting_validation')?.at;
  const awaitingMs = latestAwaitingAt ? Date.parse(latestAwaitingAt) : 0;
  const ownerRuns = [...shaRuns, ...branchRuns].filter((r) => {
    if (
      r.actor?.login === 'github-actions[bot]' ||
      r.conclusion === 'action_required' ||
      r.conclusion === 'skipped'
    ) {
      return false;
    }
    if (cand.submission.submittedInputSha) {
      return r.head_sha === cand.submission.submittedInputSha || r.head_sha === headSha;
    }
    return !awaitingMs || Date.parse(r.created_at) >= awaitingMs - 60_000;
  });
  // Deduplicate by run id, newest first.
  const uniqueRuns = [...new Map(ownerRuns.map((r) => [r.id, r])).values()].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  const latestRun = uniqueRuns[0];
  if (!latestRun) {
    return { cand, changed: false };
  }

  if (latestRun.status !== 'completed') {
    return { cand, changed: false };
  }

  if (latestRun.conclusion === 'success') {
    if (hasValidatedCandidateFiles(repo, headSha, storyId)) {
      const reviewFile = getFileContentFromRef(
        repo,
        pr.head.ref,
        `editorial/candidates/${storyId}/REVIEW.md`,
      );
      cand = CandidateRecordSchema.parse({
        ...cand,
        updatedAt: now,
        submission: {
          ...cand.submission,
          validatedHeadSha: headSha,
          validationRunUrl: latestRun.html_url,
          reviewSummary: reviewFile?.text
            ? reviewFile.text.slice(0, 12000)
            : cand.submission.reviewSummary,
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
      cand = applyTransition(
        bundle,
        storyId,
        'ready_for_owner_review',
        `Editorial intake workflow succeeded (${latestRun.html_url})`,
        'editorial-reconcile',
      );
      return { cand, changed: true };
    }
    return { cand, changed: false };
  }

  // Failure path: inspect logs, classify, retry boundedly or escalate.
  const logExcerpt = getFailedRunLogExcerpt(latestRun.id, repo);
  const kind = classifyValidationFailure(logExcerpt);
  const errSummary = `Editorial intake run ${latestRun.id} concluded '${latestRun.conclusion}' (${latestRun.html_url}). ${logExcerpt.slice(-400)}`;

  cand = CandidateRecordSchema.parse({
    ...cand,
    updatedAt: now,
    submission: {
      ...cand.submission,
      validationRunUrl: latestRun.html_url,
    },
  });
  setCandidate(bundle, cand);

  if (kind === 'human_edit_conflict' || kind === 'duplicate_conflict') {
    cand = recordFailureOrEscalate(bundle, storyId, {
      kind,
      stage: 'awaiting_validation',
      error: errSummary,
      escalateImmediately: true,
      actor: 'editorial-reconcile',
      now,
    });
    return { cand, changed: true };
  }

  if (kind === 'schema_or_content') {
    if (cand.retries.count + 1 < cand.retries.maxAttempts) {
      cand = recordFailureOrEscalate(bundle, storyId, {
        kind,
        stage: 'awaiting_validation',
        error: errSummary,
        actor: 'editorial-reconcile',
        now,
      });
      if (cand.state === 'awaiting_validation') {
        cand = applyTransition(
          bundle,
          storyId,
          'remediating_validation',
          'Re-entering preparation after validation failure',
          'editorial-reconcile',
        );
      }
      return { cand, changed: true };
    }
    cand = recordFailureOrEscalate(bundle, storyId, {
      kind,
      stage: 'awaiting_validation',
      error: errSummary,
      escalateImmediately: true,
      actor: 'editorial-reconcile',
      now,
    });
    return { cand, changed: true };
  }

  // Transient CI failure: bounded rerun.
  if (cand.retries.count + 1 < cand.retries.maxAttempts) {
    const canRetryNow =
      !cand.retries.nextRetryAfter ||
      Date.parse(now) >= Date.parse(cand.retries.nextRetryAfter);
    if (canRetryNow) {
      try {
        rerunFailedJobs(latestRun.id, repo);
      } catch {
        // Record retry count even if rerun dispatch returned an error.
      }
      cand = recordFailureOrEscalate(bundle, storyId, {
        kind: 'transient_ci',
        stage: 'awaiting_validation',
        error: errSummary,
        actor: 'editorial-reconcile',
        now,
      });
      return { cand, changed: true };
    }
    return { cand, changed: false };
  }

  cand = recordFailureOrEscalate(bundle, storyId, {
    kind: 'transient_ci',
    stage: 'awaiting_validation',
    error: errSummary,
    escalateImmediately: true,
    actor: 'editorial-reconcile',
    now,
  });
  return { cand, changed: true };
}
