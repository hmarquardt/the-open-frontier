import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { it } from 'node:test';
import { parse } from 'yaml';
import sharp from 'sharp';
import { Handoff } from '../src/schemas/editorial-handoff.ts';
import { ArticleFrontmatterSchema } from '../src/schemas/article.ts';
import { isPublishable } from '../src/lib/publication.ts';
import { schema } from '../scripts/editorial/schema.mjs';
import { prepare, validate } from '../scripts/editorial/import.mjs';

const sample = () => JSON.parse(readFileSync('editorial/examples/trace-act.json', 'utf8'));
// On a draft PR targeting main, CI also checks the original connector input.
for (const file of existsSync('intake') ? readdirSync('intake') : []) {
  if (!file.endsWith('.json')) continue;
  it('validates submitted handoff ' + file, () => {
    const raw = readFileSync('intake/' + file);
    assert.ok(raw.length <= 60000);
    const h = Handoff.parse(JSON.parse(raw.toString('utf8')));
    if (file !== 'handoff.json') assert.equal(file, h.storyId + '.json');
  });
}
it('keeps the connector schema in sync with repository validators', () => {
  assert.deepEqual(
    JSON.parse(readFileSync('editorial/handoff-v1.schema.json', 'utf8')),
    schema,
  );
});
it('accepts the primary-record dispatch, renders literal prose and excludes every disposition', async () => {
  for (const disposition of ['news_dispatch', 'verification_queue', 'research_investigation']) {
    const input = sample();
    input.disposition = disposition;
    input.body[0].text += ' <strong>Markup</strong> [link](#test)';
    const { h } = validate(input);
    const files = await prepare(h);
    const md = String(files.get('article.md'));
    assert.ok(!md.includes('<strong>') && !md.includes('[link]'));
    const front = ArticleFrontmatterSchema.parse(parse(md.split('\n---\n')[0]!.slice(4)));
    assert.ok(front.draft && !isPublishable(front));
    const png = files.get('card.png');
    assert.ok(Buffer.isBuffer(png));
    const { width, height } = await sharp(png).metadata();
    assert.deepEqual([width, height], [1200, 630]);
  }
});
it('rejects a secondary source presented as primary, dangling citations, unverified news, path traversal and reply conflicts', () => {
  const mutations = [
    (h: any) => {
      h.evidence[0].kind = 'news_report';
    },
    (h: any) => {
      h.body[0].evidence = ['EV-9999'];
    },
    (h: any) => {
      h.anchorEvidence = null;
    },
    (h: any) => {
      h.slug = '../main';
    },
    (h: any) => {
      h.adverseClaims = ['A materially adverse assertion.'];
    },
    (h: any) => {
      h.approved = true;
    },
  ];
  for (const change of mutations) {
    const input = sample();
    change(input);
    assert.throws(() => validate(input));
  }
});
it('deduplicates replays, rejects conflicting or skipped revisions and preserves evidence history', () => {
  const h = Handoff.parse(sample());
  const history = [h];
  assert.ok(validate(sample(), { history }).duplicate);
  const next = sample();
  next.headline += ' updated';
  assert.throws(() => validate(next, { history }), /Conflicting/);
  next.revision = 3;
  assert.throws(() => validate(next, { history }), /consecutive/);
  next.revision = 2;
  next.evidence[0].summary += ' Updated summary.';
  assert.throws(() => validate(next, { history }), /appended/);
  next.evidence[0].revisions.push({
    revision: 2,
    date: '2026-12-10',
    summary: 'Clarified the summary after re-reading the document.',
  });
  assert.ok(!validate(next, { history }).duplicate);
  next.storyId += '-other';
  assert.throws(() => validate(next, { candidates: history }), /already has/);
  assert.throws(
    () =>
      validate(sample(), {
        articles: [{ slug: h.slug, title: h.headline, urls: [] }],
      }),
    /overlap/,
  );
});
