import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';

import { federalFixture, FIXTURE_REVIEW_DATE } from './helpers/federal-fixture.ts';

import { ArticleFrontmatterSchema } from '../src/schemas/article.ts';
import {
  buildCivicBillView,
  civicBillIndex,
  civicCoverage,
  legislatureKind,
} from '../src/lib/civic-context.ts';
import type { CivicArticleRef } from '../src/lib/civic-context.ts';
import { loadCorpus } from '../src/lib/corpus.ts';
import { isPublishable } from '../src/lib/publication.ts';

/**
 * The bill-specific context that a tracker row or an article carries into the
 * correspondence page.
 *
 * These tests exist because the earlier defect was a *join* defect: the tools
 * worked, but nothing connected an article, a tracker row and a draft. The
 * assertions below are about that connection — the stable id resolves, the
 * jurisdiction matches, the reader is told when metadata does not exist, and
 * nothing is invented to fill a gap.
 */

const ARTICLE_DIR = join(import.meta.dirname, '..', 'src', 'content', 'articles');

/** Parsed with YAML, not the flat reader, because civicResponse is nested. */
export const frontmatterOf = (source: string) => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'file has no frontmatter block');
  return ArticleFrontmatterSchema.parse(parse(match[1]!));
};

const publishedArticles = (): CivicArticleRef[] =>
  readdirSync(ARTICLE_DIR)
    .filter((name) => name.endsWith('.md'))
    .map((name) => ({
      slug: name.replace(/\.md$/, ''),
      front: frontmatterOf(readFileSync(join(ARTICLE_DIR, name), 'utf8')),
    }))
    .filter(({ front }) => isPublishable(front))
    .map(({ slug, front }) => ({
      slug,
      title: front.title,
      civicResponse: front.civicResponse,
    }));

describe('civic bill context', () => {
  const { corpus } = loadCorpus();
  const articles = publishedArticles();
  const bill = corpus.legislation.find((record) => record.id === 'ab-1-assure-act');
  const response = articles.find(
    (article) => article.civicResponse?.billId === 'ab-1-assure-act',
  )?.civicResponse;
  if (!bill || !response) {
    throw new Error('The published timeline article and its tracker record must exist');
  }

  it('joins the published article to its tracker record on the stable bill id', () => {
    assert.ok(bill, 'the tracker must record ab-1-assure-act');
    assert.ok(response, 'the published timeline article must cite the bill id');
    const view = buildCivicBillView(corpus, bill, response, [], FIXTURE_REVIEW_DATE);
    assert.equal(view.id, bill.id);
    assert.equal(view.identifier, response.identifier);
    assert.equal(view.contextSource, 'editorial');
    assert.equal(view.jurisdictionKind, 'state_legislature');
    assert.equal(view.officialRecord.url, bill.officialRecord.url);
    assert.equal(view.officialRecord.source.id, bill.officialRecord.evidence[0]);
    assert.deepEqual(
      view.topics.map((topic) => topic.id),
      response.topics,
    );
    assert.ok(
      view.topics.every(
        (topic) =>
          topic.questions.length > 0 &&
          topic.facts.every((fact) =>
            fact.sources.every((source) => source.id.startsWith('EV-')),
          ),
      ),
      'every discussion point must resolve to evidence records',
    );
    assert.equal(view.channels[0]?.source.id, 'EV-10008');
  });

  it('carries the federal fixture with a Congress and no state lookup channel', () => {
    const { view } = federalFixture();
    assert.equal(view.jurisdictionKind, 'federal_legislature');
    assert.equal(view.congressional?.congress, 119);
    assert.equal(view.channels.length, 0);
    assert.equal(view.topics[0]?.id, 'privacy-civil-liberties');
    assert.ok(view.provisions[0]?.sources.length, 'provisions carry their evidence');
  });

  it('reads federal and state jurisdictions from the tracker record', () => {
    assert.equal(legislatureKind('California'), 'state_legislature');
    assert.equal(legislatureKind('United States'), 'federal_legislature');
    assert.equal(legislatureKind('Federal Trade Commission'), 'federal_legislature');

    it('refuses a bill id the tracker does not record and a mismatched identifier', () => {
      assert.throws(
        () => buildCivicBillView(corpus, bill, { ...response, billId: 'not-a-bill' }),
        /was given bill/,
      );
      assert.throws(
        () =>
          buildCivicBillView(corpus, bill, { ...response, identifier: 'SB 27 (2027–2028)' }),
        /does not name AB 1/,
      );
      assert.throws(
        () =>
          buildCivicBillView(corpus, bill, {
            ...response,
            jurisdiction: { kind: 'federal_legislature', code: 'US', name: 'U.S. Congress' },
          }),
        /tracker records California/,
      );
    });

    it('falls back to the tracker record and says so instead of inventing topics', () => {
      const other = corpus.legislation.find(
        (record) => record.id === 'sb-27-keeping-human-control',
      )!;
      const view = buildCivicBillView(corpus, other, undefined, [], FIXTURE_REVIEW_DATE);
      assert.equal(view.contextSource, 'record');
      assert.equal(view.topics.length, 0);
      assert.equal(view.channels.length, 0);
      assert.ok(view.provisions.length > 0);
      assert.ok(
        view.provisions.every((provision) =>
          provision.sources.some((source) => source.url === other.officialRecord.url),
        ),
        'paraphrased provisions cite the official record',
      );
    });

    it('links every published article that cites the same bill, without self-reference', () => {
      const index = civicBillIndex(corpus, articles, FIXTURE_REVIEW_DATE);
      assert.deepEqual(
        index.map((view) => view.id).sort(),
        corpus.legislation.map((record) => record.id).sort(),
      );
      const ab1 = index.find((view) => view.id === 'ab-1-assure-act')!;
      assert.deepEqual(
        ab1.coverage.map((item) => item.href),
        ['/ledger/december-2026-ai-governance-timeline/'],
      );
      assert.deepEqual(
        civicCoverage('ab-1-assure-act', articles, 'december-2026-ai-governance-timeline'),
        [],
      );
      assert.deepEqual(civicCoverage('sb-27-keeping-human-control', articles), []);
    });
  });
});
