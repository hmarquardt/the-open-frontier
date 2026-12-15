import assert from 'node:assert/strict';

import { readFrontmatter } from './helpers/frontmatter.ts';

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parse } from 'yaml';

import { ArticleFrontmatterSchema } from '../src/schemas/article.ts';
import { EvidenceKindSchema } from '../src/schemas/evidence.ts';
import { RelationTypeSchema } from '../src/schemas/organizations.ts';
import { ClaimTypeSchema, VerificationStatusSchema } from '../src/schemas/primitives.ts';
import {
  claimDescriptions,
  evidenceKindLabels,
  relationDescriptions,
  verificationDescriptions,
} from '../src/lib/vocabulary.ts';
import { loadCorpus } from '../src/lib/corpus.ts';
import { buildCivicPolicyView } from '../src/lib/civic-context.ts';
import { isPublishable } from '../src/lib/publication.ts';

/**
 * Editorial content and published vocabulary.
 *
 * Two things are checked here that nothing else can check:
 *   1. the Markdown that ships validates against the same schema the site uses,
 *      including the "draft by default" rule; and
 *   2. every value in every closed vocabulary has a published description, so the
 *      glossary on the site cannot drift behind the data model.
 */

const ARTICLE_DIR = join(import.meta.dirname, '..', 'src', 'content', 'articles');
const SOCIAL_DIR = join(import.meta.dirname, '..', 'public', 'social');

const files = readdirSync(ARTICLE_DIR).filter((name) => name.endsWith('.md'));
const articles = files.map((name) => {
  const source = readFileSync(join(ARTICLE_DIR, name), 'utf8');
  return {
    name,
    slug: name.replace(/\.md$/, ''),
    front: readFrontmatter(source),
    body: source,
  };
});

describe('committed articles', () => {
  it('ships at least one founding piece', () => {
    assert.ok(articles.length >= 1);
  });

  it('validates every article against the published frontmatter schema', () => {
    for (const article of articles) {
      const result = ArticleFrontmatterSchema.safeParse(article.front);
      assert.equal(
        result.success,
        true,
        `${article.name}: ${JSON.stringify(result.error?.issues ?? [])}`,
      );
    }
  });

  it('states the draft flag explicitly in every file', () => {
    for (const article of articles) {
      assert.match(
        article.body,
        /^draft:\s*(true|false)$/m,
        `${article.name} relies on the default`,
      );
    }
  });

  it('uses slugs that are safe in a URL', () => {
    for (const article of articles) {
      assert.match(article.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    }
  });

  it('keeps descriptions within the metadata window and unique', () => {
    const seen = new Set<string>();
    for (const article of articles) {
      const description = String(article.front.description);
      assert.ok(
        description.length >= 40 && description.length <= 320,
        `${article.name} description`,
      );
      assert.ok(!seen.has(description), `${article.name} duplicates another description`);
      seen.add(description);
    }
  });

  it('references only social images that exist on disk', () => {
    for (const article of articles) {
      const image = article.front.socialImage;
      if (typeof image !== 'string') continue;
      const file = join(SOCIAL_DIR, image.replace('/social/', ''));
      assert.ok(existsSync(file), `${article.name} references a missing card: ${image}`);
    }
  });

  it('cites only evidence records that exist in the corpus', () => {
    const { corpus } = loadCorpus();
    const known = new Set(corpus.evidence.map((record) => record.id));
    for (const article of articles) {
      const sources = (article.front.sources as string[] | undefined) ?? [];
      for (const id of sources) {
        assert.ok(known.has(id), `${article.name} cites unknown evidence ${id}`);
      }
    }
  });

  it('binds every Civic Response block to a verified policy or tracked bill', () => {
    const { corpus } = loadCorpus();
    for (const article of articles) {
      const match = article.body.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      assert.ok(match, `${article.name} has no frontmatter block`);
      const front = ArticleFrontmatterSchema.parse(parse(match[1]!));
      const civic = front.civicResponse;
      if (!civic || !isPublishable(front)) continue;
      const view = buildCivicPolicyView(corpus, civic, { slug: article.slug });
      if (view.actionKind === 'numbered_legislation') {
        assert.ok(civic.billId, `${article.name} must name the tracker bill it acts on`);
        const bill = corpus.legislation.find((record) => record.id === civic.billId);
        assert.ok(
          bill,
          `${article.name} names bill ${civic.billId}, which the tracker does not record`,
        );
        assert.ok(
          civic.identifier.includes(bill.billNumber),
          `${article.name} identifier "${civic.identifier}" does not name ${bill.billNumber}`,
        );
      }
    }
  });
});

describe('published vocabulary stays in step with the schemas', () => {
  it('describes every relationship type', () => {
    assert.deepEqual(
      Object.keys(relationDescriptions).sort(),
      [...RelationTypeSchema.options].sort(),
    );
  });

  it('describes every claim type', () => {
    assert.deepEqual(
      Object.keys(claimDescriptions).sort(),
      [...ClaimTypeSchema.options].sort(),
    );
  });

  it('describes every verification status', () => {
    assert.deepEqual(
      Object.keys(verificationDescriptions).sort(),
      [...VerificationStatusSchema.options].sort(),
    );
  });

  it('labels every evidence kind', () => {
    assert.deepEqual(
      Object.keys(evidenceKindLabels).sort(),
      [...EvidenceKindSchema.options].sort(),
    );
  });

  it('publishes no relationship type implying affinity or coordination', () => {
    const forbidden = /align|ideolog|affiliat|coordinat|sympath|all/i;
    for (const type of Object.keys(relationDescriptions)) {
      assert.ok(!forbidden.test(type), `relation type "${type}" implies affinity`);
    }
  });
});
