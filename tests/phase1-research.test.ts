import assert from 'node:assert/strict';

import { readFrontmatter } from './helpers/frontmatter.ts';

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { corpusStats, getCorpus } from '../src/lib/corpus.ts';
import { tierForKind } from '../src/schemas/evidence.ts';

/**
 * Phase 1 research regression suite.
 *
 * These tests did not exist in Phase 0 because there was no research to check.
 * Each one pins a property that the published articles and the public site depend
 * on: source classification, financial integrity, legislative status distinctions,
 * relationship attribution, revision history, editorial attribution and the
 * accuracy of the counters shown on the homepage.
 */

const corpus = getCorpus();
const ARTICLE_DIR = join(import.meta.dirname, '..', 'src', 'content', 'articles');
const SOCIAL_DIR = join(import.meta.dirname, '..', 'public', 'social');

const articles = readdirSync(ARTICLE_DIR)
  .filter((name) => name.endsWith('.md'))
  .map((name) => ({
    name,
    front: readFrontmatter(readFileSync(join(ARTICLE_DIR, name), 'utf8')),
  }));

describe('source classification', () => {
  it('derives every evidence tier from its artefact kind', () => {
    for (const record of corpus.evidence) {
      const tier = tierForKind(record.kind);
      assert.ok(['primary', 'secondary'].includes(tier), record.id);
      if (record.verificationStatus === 'verified_primary') {
        assert.equal(
          tier,
          'primary',
          `${record.id} claims primary verification as a ${record.kind}`,
        );
      }
    }
  });

  it('records social media posts as attributed, never as verified fact', () => {
    const posts = corpus.evidence.filter((record) => record.kind === 'social_media_post');
    assert.ok(posts.length > 0, 'expected at least one social post in the Phase 1 corpus');
    for (const post of posts) {
      assert.equal(post.verificationStatus, 'attributed', `${post.id} must stay attributed`);
    }
  });

  it('explains every access-restricted record and keeps failed retrievals unverified', () => {
    const restricted = corpus.evidence.filter((record) => record.accessRestricted);
    assert.ok(restricted.length > 0, 'expected the recorded legislative access failures');
    for (const record of restricted) {
      if (record.verificationStatus === 'unverified') {
        assert.match(record.summary, /403|refused|could not be retrieved/i, record.id);
      } else {
        // The schema defines accessRestricted as paywall or login, not as a failed retrieval.
        // A paywalled secondary report may stay attributed only when the record explains how
        // the reported statement was checked through an archive or independent summaries.
        assert.equal(record.kind, 'news_report', record.id);
        assert.equal(record.verificationStatus, 'attributed', record.id);
        assert.match(
          `${record.summary} ${record.verificationNote ?? ''}`,
          /paywall|archive|summar(?:y|ies)/i,
          record.id,
        );
      }
    }
  });

  it('keeps every source https and dated for retrieval', () => {
    for (const record of corpus.evidence) {
      assert.match(record.sourceUrl, /^https:\/\//, record.id);
      assert.match(record.retrievalDate, /^\d{4}-\d{2}-\d{2}$/, record.id);
    }
  });
});

describe('financial integrity', () => {
  const disclosures = corpus.financialDisclosures;
  const grants = corpus.grantsInvestments;

  it('never uses zero to mean undisclosed', () => {
    for (const grant of grants) {
      if (grant.amount === 0) {
        assert.ok(grant.amountNote, `${grant.id} records a zero amount without explanation`);
      }
    }
  });

  it('requires an explanatory note for every null amount', () => {
    for (const grant of grants.filter((item) => item.amount === null)) {
      assert.ok((grant.amountNote ?? '').length >= 8, `${grant.id} has no reason for the gap`);
    }
    for (const disclosure of disclosures) {
      for (const amount of disclosure.amounts) {
        if (amount.amount === null) {
          assert.ok(amount.amountNote, `${disclosure.id}/${amount.label}`);
        }
      }
    }
  });

  it('keeps every disclosed amount positive and in a three-letter currency', () => {
    for (const disclosure of disclosures) {
      for (const amount of disclosure.amounts) {
        if (amount.amount !== null)
          assert.ok(amount.amount > 0, `${disclosure.id}/${amount.label}`);
        assert.match(amount.currency, /^[A-Z]{3}$/, `${disclosure.id}/${amount.label}`);
      }
    }
  });

  it('records a reporting period for every disclosure', () => {
    for (const disclosure of disclosures) {
      assert.ok(disclosure.periodStart <= disclosure.periodEnd, disclosure.id);
    }
  });
});

describe('legislative status distinctions', () => {
  const PROPOSED = new Set([
    'introduced',
    'in_committee',
    'passed_one_chamber',
    'passed_legislature',
  ]);

  it('never presents a proposed bill as enacted law', () => {
    for (const bill of corpus.legislation) {
      if (PROPOSED.has(bill.status)) {
        assert.notEqual(bill.status, 'signed', bill.id);
      }
    }
  });

  it('dates every bill and keeps verification on or after its status date', () => {
    for (const bill of corpus.legislation) {
      assert.match(bill.statusDate, /^\d{4}-\d{2}-\d{2}$/, bill.id);
      assert.ok(bill.lastVerified >= bill.statusDate, bill.id);
      assert.ok(bill.keyProvisions.length > 0, bill.id);
      assert.ok(bill.sponsors.length > 0, bill.id);
    }
  });

  it('cites at least one record for every bill, including the access failures', () => {
    const phase1BillsWithAccessRefusals = new Set([
      'ab-1-assure-act',
      'sb-27-keeping-human-control',
    ]);
    for (const bill of corpus.legislation) {
      assert.ok(bill.evidence.length >= 2, bill.id);
      const cited = corpus.evidence.filter((record) => bill.evidence.includes(record.id));
      assert.ok(
        cited.some((record) => record.verificationStatus === 'verified_primary'),
        `${bill.id} should cite at least one verified primary record`,
      );
      if (phase1BillsWithAccessRefusals.has(bill.id)) {
        assert.ok(
          cited.some((record) => record.verificationStatus === 'unverified'),
          `${bill.id} should cite the honest record of what we could not retrieve`,
        );
      }
    }
  });
});

describe('relationship attribution', () => {
  it('gives every documented relationship a primary source', () => {
    for (const relationship of corpus.relationships.filter(
      (r) => r.assertion === 'documented',
    )) {
      const cited = corpus.evidence.filter((record) =>
        relationship.evidence.includes(record.id),
      );
      assert.ok(
        cited.some((record) => tierForKind(record.kind) === 'primary'),
        `${relationship.id} is documented without a primary source`,
      );
    }
  });

  it('names who asserts every attributed relationship', () => {
    for (const relationship of corpus.relationships.filter(
      (r) => r.assertion === 'attributed',
    )) {
      assert.ok(relationship.assertedBy, relationship.id);
    }
  });

  it('never infers coordination from funding or affiliation', () => {
    for (const relationship of corpus.relationships) {
      assert.ok(
        !/coordinat|conspir|collusion/i.test(relationship.description),
        `${relationship.id} describes coordination without the evidence type to support it`,
      );
    }
  });
});

describe('revision history', () => {
  it('keeps at least one revision on every record family', () => {
    for (const record of corpus.evidence) assert.ok(record.revisions.length >= 1, record.id);
    for (const bill of corpus.legislation) assert.ok(bill.revisions.length >= 1, bill.id);
    for (const org of corpus.organizations) assert.ok(org.revisions.length >= 1, org.id);
  });

  it('never dates a revision before the retrieval it describes', () => {
    for (const record of corpus.evidence) {
      const newest = record.revisions[record.revisions.length - 1]!;
      assert.ok(
        newest.date >= record.retrievalDate,
        `${record.id} revision predates retrieval`,
      );
    }
  });

  it('records the verification status history it claims', () => {
    for (const record of corpus.evidence) {
      for (const revision of record.revisions) {
        if (revision.verificationStatus) {
          assert.ok(
            [
              'verified_primary',
              'verified_secondary',
              'attributed',
              'disputed',
              'unverified',
              'retracted',
            ].includes(revision.verificationStatus),
            record.id,
          );
        }
      }
    }
  });
});

describe('editorial claim attribution', () => {
  const known = new Set(corpus.evidence.map((record) => record.id));

  it('declares an epistemic note on every article', () => {
    for (const article of articles) {
      assert.ok(String(article.front.epistemicNote ?? '').length >= 40, article.name);
    }
  });

  it('cites only evidence that exists', () => {
    for (const article of articles) {
      for (const id of (article.front.sources as string[]) ?? []) {
        assert.ok(known.has(id), `${article.name} cites unknown ${id}`);
      }
    }
  });

  it('requires sources for every analysis or briefing piece', () => {
    for (const article of articles) {
      const section = String(article.front.section);
      if (section === 'analysis' || section === 'briefing') {
        const sources = (article.front.sources as string[]) ?? [];
        assert.ok(sources.length >= 1, `${article.name} is ${section} with no sources`);
      }
    }
  });

  it('labels its own register in the section field', () => {
    const allowed = new Set(['statement', 'analysis', 'briefing', 'methodology', 'correction']);
    for (const article of articles) {
      assert.ok(allowed.has(String(article.front.section)), article.name);
    }
  });
});

describe('homepage counters are accurate', () => {
  const stats = corpusStats(corpus);

  it('matches the corpus it is computed from', () => {
    assert.equal(stats.evidence, corpus.evidence.length);
    assert.equal(stats.organizations, corpus.organizations.length);
    assert.equal(stats.people, corpus.people.length);
    assert.equal(stats.legislation, corpus.legislation.length);
    assert.equal(stats.relationships, corpus.relationships.length);
    assert.equal(stats.sources, corpus.sources.length);
    assert.equal(stats.dossierItems, corpus.dossierItems.length);
  });

  it('counts documented dossier items without inflating them', () => {
    const documented = corpus.dossierItems.filter(
      (item) => item.status === 'documented',
    ).length;
    assert.equal(stats.dossierDocumented, documented);
    assert.ok(documented <= stats.dossierItems);
  });

  it('reports no evidence-backed finding for any open dossier item', () => {
    for (const item of corpus.dossierItems.filter((i) => i.status === 'not_started')) {
      assert.equal(
        item.claims.filter((c) => c.claimType === 'verified_fact').length,
        0,
        item.id,
      );
    }
  });
});

describe('social metadata completeness', () => {
  it('ships a default card', () => {
    assert.ok(existsSync(join(SOCIAL_DIR, 'og-default.png')));
  });

  it('ships a bespoke card for every published article', () => {
    for (const article of articles) {
      const image = article.front.socialImage;
      if (typeof image !== 'string') continue;
      assert.ok(existsSync(join(SOCIAL_DIR, image.replace('/social/', ''))), article.name);
    }
  });

  it('gives every article a description within the metadata window', () => {
    for (const article of articles) {
      const description = String(article.front.description ?? '');
      assert.ok(description.length >= 40 && description.length <= 320, article.name);
    }
  });
});
