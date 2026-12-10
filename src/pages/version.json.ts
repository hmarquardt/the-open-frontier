import { execFileSync } from 'node:child_process';
import type { APIRoute } from 'astro';
import { version } from '../../package.json';

// Read the checked-out source revision. A workflow_run may itself run at a
// different commit from the successful CI build that authorized deployment.
export const GET: APIRoute = () => {
  const commit = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  return new Response(
    JSON.stringify(
      { commit, short: commit.slice(0, 7), built: new Date().toISOString(), version },
      null,
      2,
    ) + '\n',
    {
      headers: { 'Content-Type': 'application/json' },
    },
  );
};
