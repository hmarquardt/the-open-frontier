import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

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

/** Minimal frontmatter reader for the fields this project actually uses. */
const readFrontmatter = (source: string): Record<string, unknown> => {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'article has no frontmatter block');
  const out: Record<string, unknown> = {};
  for (const line of match[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const pair = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!pair) continue;
    const key = pair[1]!;
    const raw = pair[2]!.trim();
    if (raw === '') continue;
    if (raw === '[]') {
      out[key] = [];
    } else if (raw.startsWith('[') && raw.endsWith(']')) {
      out[key] = raw
        .slice(1, -1)
        .split(',')
        .map((value) => value.trim().replace(/^['"]|['"]$/g, ''))
        .filter(Boolean);
    } else if (raw === 'true' || raw === 'false') {
      out[key] = raw === 'true';
    } else {
      out[key] = raw.replace(/^['"]|['"]$/g, '');
    }
  }
  return out;
};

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
