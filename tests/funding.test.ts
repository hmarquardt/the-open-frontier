import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { getCorpus } from '../src/lib/corpus.ts';
import { FundingContributionSchema } from '../src/schemas/funding.ts';

/**
 * Funding registry and sponsorship policy.
 *
 * The policy in FUNDING_POLICY.md is enforced here and by the schema, not merely
 * asserted in prose. If a future contribution is added without its independence
 * terms, its prohibitions, or a conflicts statement, these tests fail and the build
 * cannot ship it.
 */

const corpus = getCorpus();
const revisions = [{ revision: 1, date: '2026-12-09', summary: 'Test fixture record created' }];

const record = (overrides: Record<string, unknown> = {}) => ({
  id: 'test-contribution',
  sourceKind: 'individual_donation',
  status: 'current',
  contributorName: 'A Test Contributor',
  contributorKind: 'individual',
  amount: 500,
  currency: 'USD',
  periodStart: '2026-12-01',
  purpose: 'Support ongoing research into frontier AI governance.',
  basis: 'receipt',
  independenceTerms: ['No funder may review or approve any article before publication.'],
  prohibitions: ['No funder may choose which subjects are investigated.'],
  conflictsStatement: 'None declared; the contributor is not a subject of coverage.',
  disclosedOn: '2026-12-09',
  evidence: ['EV-0014'],
  revisions,
  ...overrides,
});

describe('committed funding registry', () => {
  it('records the founder as the only current source', () => {
    const founder = corpus.funding.find((item) => item.sourceKind === 'founder');
    assert.ok(founder, 'the founder funding record must exist');
    assert.equal(founder.status, 'current');
    assert.equal(
      corpus.funding.length,
      1,
      'no external supporter may be recorded without owner approval',
    );
  });

  it('labels founder funding as a self-declaration, not a verified filing', () => {
    const founder = corpus.funding.find((item) => item.id === 'founder-capital')!;
    assert.equal(founder.basis, 'self_declaration');
    assert.equal(
      founder.evidence.length,
      0,
      'a self-declaration must not cite evidence it does not have',
    );
  });

  it('never invents an amount for undisclosed funding', () => {
    const founder = corpus.funding.find((item) => item.id === 'founder-capital')!;
    assert.equal(founder.amount, null);
    assert.ok((founder.amountNote ?? '').length >= 8, 'an undisclosed amount needs a reason');
  });

  it('requires every committed record to state independence terms and prohibitions', () => {
    for (const item of corpus.funding) {
      assert.ok(item.independenceTerms.length >= 1, `${item.id} has no independence terms`);
      assert.ok(item.prohibitions.length >= 1, `${item.id} names no prohibition`);
      assert.ok(item.conflictsStatement.length >= 10, `${item.id} has no conflicts statement`);
      assert.ok(item.revisions.length >= 1, `${item.id} has no revision trail`);
    }
  });

  it('refuses funding from any organisation recorded in the dossier', () => {
    const covered = new Set(corpus.organizations.map((organization) => organization.id));
    for (const item of corpus.funding) {
      if (item.contributorId) {
        assert.ok(
          !covered.has(item.contributorId),
          `${item.id} is funded by ${item.contributorId}, which is a subject of coverage`,
        );
      }
    }
  });
});

describe('funding schema rules', () => {
  it('accepts a well-formed contribution', () => {
    assert.equal(FundingContributionSchema.safeParse(record()).success, true);
  });

  it('rejects a record with no independence terms', () => {
    assert.equal(
      FundingContributionSchema.safeParse(record({ independenceTerms: [] })).success,
      false,
    );
  });

  it('rejects a record with no prohibitions', () => {
    assert.equal(
      FundingContributionSchema.safeParse(record({ prohibitions: [] })).success,
      false,
    );
  });

  it('rejects an undisclosed amount with no explanation', () => {
    assert.equal(FundingContributionSchema.safeParse(record({ amount: null })).success, false);
    assert.equal(
      FundingContributionSchema.safeParse(
        record({ amount: null, amountNote: 'Contributor asked that the sum be withheld.' }),
      ).success,
      true,
    );
  });

  it('rejects a basis stronger than a declaration with no evidence', () => {
    assert.equal(FundingContributionSchema.safeParse(record({ evidence: [] })).success, false);
    assert.equal(
      FundingContributionSchema.safeParse(record({ basis: 'self_declaration', evidence: [] }))
        .success,
      true,
    );
  });

  it('rejects a declined offer that carries an amount', () => {
    assert.equal(
      FundingContributionSchema.safeParse(record({ status: 'declined' })).success,
      false,
    );
  });

  it('requires an amount for anonymous current support', () => {
    assert.equal(
      FundingContributionSchema.safeParse(
        record({
          contributorKind: 'anonymous',
          contributorName: 'Anonymous',
          amount: null,
          amountNote: 'Withheld at the donor request.',
        }),
      ).success,
      false,
    );
  });

  it('rejects a period that ends before it starts', () => {
    assert.equal(
      FundingContributionSchema.safeParse(
        record({ periodStart: '2026-12-09', periodEnd: '2026-11-01' }),
      ).success,
      false,
    );
  });
});

describe('no payment or solicitation infrastructure', () => {
  const page = readFileSync(
    join(import.meta.dirname, '..', 'src', 'pages', 'funding.astro'),
    'utf8',
  );

  it('contains no payment processor reference', () => {
    for (const term of ['stripe', 'paypal', 'braintree', 'ko-fi', 'patreon', 'gofundme']) {
      assert.ok(!page.toLowerCase().includes(term), `funding page references ${term}`);
    }
  });

  it('contains no form or solicitation call to action', () => {
    assert.ok(!/<form/i.test(page), 'funding page must not contain a form');
    assert.ok(
      !/donate now|become a sponsor|support us today/i.test(page),
      'no solicitation CTA',
    );
  });

  it('ships no third-party script', () => {
    assert.ok(!/<script[^>]*src=/i.test(page), 'funding page must not load a payment script');
  });

  it('adds no separate payments route', () => {
    const dir = join(import.meta.dirname, '..', 'src', 'pages');
    for (const route of ['donate.astro', 'sponsor.astro', 'support.astro']) {
      assert.equal(existsSync(join(dir, route)), false, `unexpected payments route ${route}`);
    }
  });
});
