import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';

export const DEFAULT_REPO = 'hmarquardt/the-open-frontier';
export const STATE_BRANCH = 'editorial-state';
export const BOT_AUTHOR_EMAIL = '41898282+github-actions[bot]@users.noreply.github.com';

export function resolveRepoSlug() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
    }).trim();
    const match = remote.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/);
    if (match?.[1]) return match[1];
  } catch {
    // Fall back to canonical repo slug.
  }
  return DEFAULT_REPO;
}

export function ghJson(args, input = undefined) {
  try {
    const stdout = execFileSync('gh', args, {
      encoding: 'utf8',
      input: input === undefined ? undefined : JSON.stringify(input),
      maxBuffer: 16 * 1024 * 1024,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    return stdout.trim() ? JSON.parse(stdout) : null;
  } catch (err) {
    const stderr = String(err?.stderr ?? '').trim();
    if (stderr && err instanceof Error && !err.message.includes(stderr)) {
      err.message = `${err.message}: ${stderr.slice(0, 300)}`;
    }
    throw err;
  }
}

export function ghApi(endpoint, { method = 'GET', body = undefined } = {}) {
  const args = ['api', endpoint, '--method', method];
  if (body !== undefined) {
    args.push('--input', '-');
  }
  return ghJson(args, body);
}

export function ghApiOptional(endpoint) {
  try {
    return ghApi(endpoint);
  } catch {
    return null;
  }
}

export function getBranchRef(repo, branch) {
  return ghApiOptional(`repos/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
}

export function getCommit(repo, sha) {
  return ghApi(`repos/${repo}/git/commits/${sha}`);
}

export function getTreeRecursive(repo, treeSha) {
  return ghApi(`repos/${repo}/git/trees/${treeSha}?recursive=1`);
}

export function getFileContentFromRef(repo, branch, path) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const res = ghApiOptional(
    `repos/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
  );
  if (!res || typeof res.content !== 'string') return null;
  return {
    sha: res.sha,
    text: Buffer.from(res.content, 'base64').toString('utf8'),
  };
}

export function getBlobText(repo, blobSha) {
  const res = ghApi(`repos/${repo}/git/blobs/${blobSha}`);
  return Buffer.from(res.content, res.encoding || 'base64').toString('utf8');
}

/**
 * Commits a batch of file updates to `branch` on GitHub without mutating the
 * local git working tree. Supports creating an orphan branch (when `orphan: true`
 * and the branch does not exist) and optimistic CAS retries on concurrent updates.
 */
export function commitFilesToBranch(
  repo,
  branch,
  files,
  message,
  { orphan = false, baseBranch = 'main', maxAttempts = 3 } = {},
) {
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const existingRef = getBranchRef(repo, branch);
      let parentCommitSha = existingRef?.object?.sha ?? null;
      let baseTreeSha = null;

      if (!parentCommitSha) {
        if (!orphan) {
          const baseRef = getBranchRef(repo, baseBranch);
          if (!baseRef?.object?.sha) {
            throw new Error(`Base branch ${baseBranch} does not exist in ${repo}`);
          }
          parentCommitSha = baseRef.object.sha;
          baseTreeSha = getCommit(repo, parentCommitSha).tree.sha;
        }
      } else {
        baseTreeSha = getCommit(repo, parentCommitSha).tree.sha;
      }

      const treeEntries = files.map((file) => {
        if (file.delete) {
          return { path: file.path, mode: '100644', type: 'blob', sha: null };
        }
        const blob = ghApi(`repos/${repo}/git/blobs`, {
          method: 'POST',
          body: {
            content: Buffer.from(file.content, 'utf8').toString('base64'),
            encoding: 'base64',
          },
        });
        return { path: file.path, mode: '100644', type: 'blob', sha: blob.sha };
      });

      const treeBody = baseTreeSha
        ? { base_tree: baseTreeSha, tree: treeEntries }
        : { tree: treeEntries };
      const tree = ghApi(`repos/${repo}/git/trees`, { method: 'POST', body: treeBody });
      const commit = ghApi(`repos/${repo}/git/commits`, {
        method: 'POST',
        body: {
          message,
          tree: tree.sha,
          parents: parentCommitSha ? [parentCommitSha] : [],
        },
      });

      if (!existingRef) {
        ghApi(`repos/${repo}/git/refs`, {
          method: 'POST',
          body: { ref: `refs/heads/${branch}`, sha: commit.sha },
        });
      } else {
        ghApi(`repos/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
          method: 'PATCH',
          body: { sha: commit.sha, force: false },
        });
      }

      return { commitSha: commit.sha, treeSha: tree.sha };
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts) break;
    }
  }
  throw lastError;
}

export function listAllPullRequests(repo, { state = 'all', perPage = 100 } = {}) {
  return ghApi(`repos/${repo}/pulls?state=${state}&per_page=${perPage}`) ?? [];
}

export function listBranchRefs(repo, prefix) {
  return (
    ghApiOptional(`repos/${repo}/git/matching-refs/heads/${encodeURIComponent(prefix)}`) ?? []
  );
}

export function getCommitStatuses(repo, sha) {
  return ghApiOptional(`repos/${repo}/commits/${sha}/status`);
}

export function listWorkflowRunsForBranch(repo, workflowFile, branch, limit = 15) {
  const res = ghApiOptional(
    `repos/${repo}/actions/workflows/${encodeURIComponent(workflowFile)}/runs?branch=${encodeURIComponent(branch)}&per_page=${limit}`,
  );
  return res?.workflow_runs ?? [];
}

export function listWorkflowRunsForSha(repo, sha) {
  const res = ghApiOptional(`repos/${repo}/actions/runs?head_sha=${sha}&per_page=20`);
  return res?.workflow_runs ?? [];
}

export function getFailedRunLogExcerpt(runId, repo) {
  try {
    const out = execFileSync('gh', ['run', 'view', String(runId), '-R', repo, '--log-failed'], {
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
    });
    const lines = out.trim().split('\n').filter(Boolean);
    return lines.slice(-25).join('\n').slice(0, 1200);
  } catch {
    return '';
  }
}

export function rerunFailedJobs(runId, repo) {
  execFileSync('gh', ['run', 'rerun', String(runId), '--failed', '-R', repo], {
    encoding: 'utf8',
  });
}

export function createDraftPullRequest(repo, { base = 'main', head, title, body }) {
  return ghApi(`repos/${repo}/pulls`, {
    method: 'POST',
    body: { title, head, base, body, draft: true },
  });
}

export function listIssueComments(repo, issueNumber) {
  return ghApiOptional(`repos/${repo}/issues/${issueNumber}/comments?per_page=100`) ?? [];
}

export function postIssueComment(repo, issueNumber, body) {
  return ghApi(`repos/${repo}/issues/${issueNumber}/comments`, {
    method: 'POST',
    body: { body },
  });
}

/**
 * Local file lock preventing overlapping local pipeline runs (e.g. launchd tick + manual run).
 */
export function acquireLocalLock(
  lockDir = join(homedir(), '.local', 'state', 'the-open-frontier'),
) {
  mkdirSync(lockDir, { recursive: true });
  const lockPath = join(lockDir, 'pipeline.lock');
  if (existsSync(lockPath)) {
    try {
      const existing = JSON.parse(readFileSync(lockPath, 'utf8'));
      const ageMs = Date.now() - Date.parse(existing.acquiredAt ?? 0);
      let pidAlive = false;
      if (typeof existing.pid === 'number') {
        try {
          process.kill(existing.pid, 0);
          pidAlive = true;
        } catch {
          pidAlive = false;
        }
      }
      if (pidAlive && ageMs < 30 * 60 * 1000) {
        return { acquired: false, lockPath, holder: existing };
      }
    } catch {
      // Stale or corrupt lock; replace it.
    }
  }
  const payload = { pid: process.pid, acquiredAt: new Date().toISOString() };
  writeFileSync(lockPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return {
    acquired: true,
    lockPath,
    release() {
      try {
        if (existsSync(lockPath)) {
          const current = JSON.parse(readFileSync(lockPath, 'utf8'));
          if (current.pid === process.pid) rmSync(lockPath, { force: true });
        }
      } catch {
        // Ignore cleanup errors.
      }
    },
  };
}

export function ensureParentDir(filePath) {
  mkdirSync(dirname(filePath), { recursive: true });
}
