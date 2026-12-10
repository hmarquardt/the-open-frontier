import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'yaml';
import sharp from 'sharp';
import { ArticleFrontmatterSchema } from '../../src/schemas/article.ts';
import { isPublishable } from '../../src/lib/publication.ts';
import { Handoff, StoryKey } from '../../src/schemas/editorial-handoff.ts';
import { validate, prepare } from './import.mjs';

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trimEnd();
const exists = (ref) => {
  try {
    git('cat-file', '-e', ref);
    return true;
  } catch {
    return false;
  }
};
const paths = (ref, dir) =>
  git('ls-tree', '-r', '--name-only', ref, '--', dir).split('\n').filter(Boolean);
const refs = (prefix) =>
  git('for-each-ref', '--format=%(refname)', prefix).split('\n').filter(Boolean);
const read = (ref, path) => JSON.parse(git('show', ref + ':' + path));
const basePath = 'editorial/candidates/';
const statePath = '/handoff.json';
let branchBase = exists('origin/main:scripts/editorial/process.mjs')
  ? 'main'
  : 'integration/editorial-intake';
const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
if (event.pull_request) {
  branchBase = event.pull_request.base.ref;
  assert.ok(
    ['main', 'integration/editorial-intake'].includes(branchBase),
    'Unsupported draft base',
  );
}
const base = 'origin/' + branchBase;
const limit = 60_000;
let raw;
if (process.env.GITHUB_EVENT_NAME === 'push') {
  const key = StoryKey.parse(process.env.GITHUB_REF_NAME.replace(/^intake\//, ''));
  assert.equal(process.env.GITHUB_REF_NAME, 'intake/' + key);
  assert.equal(event.after, process.env.GITHUB_SHA);
  const changes = git('diff', '--name-only', base + '...' + event.after).split('\n');
  assert.deepEqual(
    changes,
    ['intake/handoff.json'],
    'Submit only the fixed JSON file on an intake branch',
  );
  assert.ok(
    Number(git('cat-file', '-s', event.after + ':intake/handoff.json')) <= limit,
    'Handoff exceeds 60 KB',
  );
  raw = git('show', event.after + ':intake/handoff.json');
  assert.equal(JSON.parse(raw).storyId, key, 'Branch and story ID must match');
} else if (event.pull_request) {
  const pr = event.pull_request;
  assert.ok(pr.draft && pr.head.repo.full_name === process.env.GITHUB_REPOSITORY);
  const story = StoryKey.parse(pr.head.ref.replace(/^editorial\//, ''));
  assert.equal(pr.head.ref, 'editorial/' + story);
  assert.match(pr.head.sha, /^[a-f0-9]{40}$/);
  // A connector may put the handoff and the draft PR in GitHub in one submission.
  // It can also open the already-generated candidate when Actions cannot create PRs.
  const submitted = 'intake/' + story + '.json';
  const generated = basePath + story + statePath;
  const source = exists(pr.head.sha + ':' + submitted) ? submitted : generated;
  assert.ok(
    Number(git('cat-file', '-s', pr.head.sha + ':' + source)) <= limit * 2,
    'Oversize handoff',
  );
  raw = git('show', pr.head.sha + ':' + source);
  assert.equal(JSON.parse(raw).storyId, story, 'PR branch and story ID must match');
} else {
  let issue = event.issue;
  if (!issue) {
    const n = String(event.inputs?.issue);
    assert.match(n, /^[1-9][0-9]{0,8}$/);
    issue = JSON.parse(
      execFileSync('gh', ['api', 'repos/' + process.env.GITHUB_REPOSITORY + '/issues/' + n], {
        encoding: 'utf8',
      }),
    );
  }
  assert.ok(
    !issue.pull_request && issue.user.login === process.env.GITHUB_REPOSITORY_OWNER,
    'Expected a repository-owner issue',
  );
  assert.equal(issue.title, 'Editorial handoff v1');
  raw = issue.body;
}
assert.ok(typeof raw === 'string' && Buffer.byteLength(raw) <= limit, 'Handoff exceeds 60 KB');
const input = Handoff.parse(JSON.parse(raw));
const dir = basePath + input.storyId;
const branch = 'editorial/' + input.storyId;
const remote = 'refs/remotes/origin/' + branch;
const parent = exists(remote) ? remote : base;
const sha = git('rev-parse', parent);
const latest = new Map();
function collect(ref, key) {
  const path = basePath + key + statePath;
  if (exists(ref + ':' + path)) latest.set(key, Handoff.parse(read(ref, path)));
}
for (const path of paths('origin/main', basePath).filter((p) => p.endsWith(statePath)))
  collect('origin/main', path.split('/')[2]);
for (const ref of refs('refs/remotes/origin/editorial/'))
  collect(ref, StoryKey.parse(ref.split('/').at(-1)));

const corpus = read('origin/main', 'src/data/evidence.json').records;
const articles = [];
for (const ref of ['origin/main', ...refs('refs/remotes/origin/')]) {
  for (const file of paths(ref, 'src/content/articles').filter((p) => p.endsWith('.md'))) {
    const slug = file.split('/').at(-1).slice(0, -3);
    const blob = git('rev-parse', ref + ':' + file);
    if (articles.some((a) => a.blob === blob)) continue;
    const md = git('show', ref + ':' + file);
    const front = parse(md.match(/^---\r?\n([\s\S]+?)\r?\n---/)[1]);
    const urls = (front.sources ?? [])
      .map((id) => corpus.find((e) => e.id === id)?.sourceUrl)
      .filter(Boolean);
    articles.push({ slug, title: front.title, urls, blob });
  }
}
const history = paths(parent, dir + '/revisions').map((f) => Handoff.parse(read(parent, f)));
const { h, duplicate } = validate(input, {
  history,
  candidates: [...latest.values()],
  articles,
  corpus,
});
if (parent === remote) {
  // Bot owns the packet; an authorized connector may update its fixed input file. Preserve a human edit by refusing to write over it.
  const mergeBase = git('merge-base', base, remote);
  const allowed = new Set([
    'intake/' + h.storyId + '.json',
    ...['article.md', 'card.png', 'evidence.json', 'handoff.json', 'REVIEW.md'].map(
      (f) => dir + '/' + f,
    ),
  ]);
  for (const path of git('diff', '--name-only', mergeBase + '..' + remote)
    .split('\n')
    .filter(Boolean)) {
    assert.ok(
      allowed.has(path) ||
        (path.startsWith(dir + '/revisions/') &&
          /^\d{4}\.json$/.test(path.slice((dir + '/revisions/').length))),
      'Unexpected file on the editorial branch',
    );
    assert.match(
      git('ls-tree', remote, '--', path),
      /^100644 blob /,
      'Expected a regular generated file',
    );
  }
  for (const commit of git('rev-list', mergeBase + '..' + remote)
    .split('\n')
    .filter(Boolean)) {
    const changes = git('diff-tree', '--no-commit-id', '--name-only', '-r', commit).split('\n');
    if (changes.length === 1 && changes[0] === 'intake/' + input.storyId + '.json') continue;
    assert.equal(
      git('show', '-s', '--format=%ae', commit),
      '41898282+github-actions[bot]@users.noreply.github.com',
      'Editorial edits found. Reconcile with the owner.',
    );
  }
}
const out = join(process.env.RUNNER_TEMP ?? tmpdir(), 'editorial-output');
mkdirSync(out, { recursive: true });
// Materialize only fixed, generated files in the trusted build checkout. The same
// bytes go into the isolated Git tree; the site and corpus never import this folder.
const files = await prepare(h);
const config = await resolveConfig('README.md');
for (const [file, content] of files) {
  if (duplicate) {
    const bytes = execFileSync('git', ['show', parent + ':' + dir + '/' + file]);
    files.set(file, file === 'card.png' ? bytes : bytes.toString('utf8'));
  } else if (typeof content === 'string') {
    files.set(file, await format(content, { ...config, filepath: file }));
  }
}
const current = duplicate ? history.at(-1) : h;
assert.deepEqual(Handoff.parse(JSON.parse(files.get('handoff.json'))), current);
assert.deepEqual(JSON.parse(files.get('evidence.json')), {
  schema_version: 1,
  records: current.evidence,
});
const article = parse(files.get('article.md').match(/^---\r?\n([\s\S]+?)\r?\n---/)[1]);
const front = ArticleFrontmatterSchema.parse(article);
assert.ok(front.draft && !isPublishable(front), 'Reviewed article must remain a draft');
assert.equal(front.title, current.headline);
assert.deepEqual(
  front.sources,
  current.evidence.map((e) => e.id),
);
const card = await sharp(files.get('card.png')).metadata();
assert.deepEqual([card.format, card.width, card.height], ['png', 1200, 630]);
files.set(
  'revisions/' + String(current.revision).padStart(4, '0') + '.json',
  files.get('handoff.json'),
);
for (const [file, content] of files) {
  const path = join(dir, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
if (!duplicate) {
  // Stage only generated regular blobs in an isolated index. Never check out candidate code.
  const env = { ...process.env, GIT_INDEX_FILE: join(out, 'index') };
  const indexGit = (args, input) =>
    execFileSync('git', args, { env, input, encoding: 'utf8' }).trimEnd();
  indexGit(['read-tree', sha]);
  for (const [file, content] of files) {
    const oid = indexGit(['hash-object', '-w', '--stdin'], content);
    indexGit(['update-index', '--add', '--cacheinfo', '100644', oid, dir + '/' + file]);
  }
  const tree = indexGit(['write-tree']);
  const commit = indexGit([
    'commit-tree',
    tree,
    '-p',
    sha,
    '-m',
    'Prepare editorial ' + h.storyId + ' revision ' + h.revision,
  ]);
  git('update-ref', 'refs/heads/prepared-candidate', commit);
  git(
    'bundle',
    'create',
    join(out, 'candidate.bundle'),
    'refs/heads/prepared-candidate',
    '^' + sha,
  );
}
writeFileSync(
  join(out, 'result.json'),
  JSON.stringify({
    storyId: h.storyId,
    slug: h.slug,
    revision: h.revision,
    base: branchBase,
    parent: sha,
    duplicate,
    statusEligible: !duplicate || history.at(-1)?.revision === h.revision,
  }) + '\n',
);
appendFileSync(
  process.env.GITHUB_STEP_SUMMARY,
  'Editorial ' +
    (duplicate ? 'duplicate' : 'validated') +
    ' · ' +
    h.storyId +
    ' · revision ' +
    h.revision +
    '\n',
);
