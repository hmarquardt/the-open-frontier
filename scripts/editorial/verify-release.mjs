// Triggered after the existing production workflow. Only published intake candidates qualify.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parse } from 'yaml';
import { Handoff } from '../../src/schemas/editorial-handoff.ts';
import { isPublishable } from '../../src/lib/publication.ts';
const root = 'editorial/candidates';
const sha = process.argv[2];
const results = [];
for (const id of existsSync(root) ? readdirSync(root) : []) {
  const h = Handoff.parse(JSON.parse(readFileSync(root + '/' + id + '/handoff.json', 'utf8')));
  const path = 'src/content/articles/' + h.slug + '.md';
  if (!existsSync(path)) continue;
  const md = readFileSync(path, 'utf8');
  const front = parse(md.match(/^---\r?\n([\s\S]+?)\r?\n---/)[1]);
  if (isPublishable(front))
    results.push(
      JSON.parse(
        execFileSync(process.execPath, ['scripts/editorial/verify-live.mjs', h.slug, sha], {
          encoding: 'utf8',
        }),
      ),
    );
}
console.log(JSON.stringify({ expectedCommit: sha, verifiedArticles: results }, null, 2));
