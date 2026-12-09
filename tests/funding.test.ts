import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { getCorpus } from '../src/lib/corpus.ts';
import { checkFundingRules } from '../src/lib/corpus-funding-rules.ts';
import {
  activeFunding,
  fundingDisclosuresForEvidence,
  organizationsInEvidence,
} from '../src/lib/funding-disclosure.ts';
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
const fixtureRevision = (basis: string) => [
  { revision: 1, date: '2026-12-09', summary: 'Test fixture record created', basis },
];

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
  revisions: overrides.revisions ?? fixtureRevision(String(overrides.basis ?? 'receipt')),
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

  it('requires an approved conflict review for any contributor who is a subject of coverage', () => {
    // Inclusion in the dossier is a potential conflict of interest, not a
    // disqualification: the requirement is review + safeguards + approval.
    const covered = new Set(corpus.organizations.map((organization) => organization.id));
    for (const item of corpus.funding) {
      if (item.contributorId && covered.has(item.contributorId)) {
        assert.ok(item.conflictReview, `${item.id} is subject-funded with no conflict review`);
        assert.equal(
          item.conflictReview!.ownerApproved,
          true,
          `${item.id} is not owner-approved`,
        );
        assert.ok(
          item.conflictReview!.safeguards.length >= 1,
          `${item.id} records no safeguards`,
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

describe('subject funding: enhanced review, not disqualification', () => {
  const review = {
    subjectNote: 'Subject of dossier item 4 on cryptography usage policy.',
    reviewedOn: '2026-12-09',
    reviewedBy: 'The editor',
    safeguards: ['Findings on this contributor are published regardless of the relationship.'],
    residualRisk:
      'Readers may discount coverage of the contributor; this is disclosed on every page.',
    ownerApproved: true,
  };

  const miniCorpus = (funding: unknown[]) =>
    ({
      organizations: [{ id: 'anthropic' }],
      funding,
    }) as unknown as Parameters<typeof checkFundingRules>[0];

  it('accepts a subject-funded contribution that carries an approved review', () => {
    const issues = checkFundingRules(
      miniCorpus([record({ contributorId: 'anthropic', conflictReview: review })]),
    );
    assert.deepEqual(issues, []);
  });

  it('rejects subject funding with no review at all', () => {
    const issues = checkFundingRules(miniCorpus([record({ contributorId: 'anthropic' })]));
    assert.equal(issues.length, 1);
    assert.match(issues[0]!.message, /conflictReview/);
  });

  it('rejects subject funding whose review the owner has not approved', () => {
    const issues = checkFundingRules(
      miniCorpus([
        record({
          contributorId: 'anthropic',
          conflictReview: { ...review, ownerApproved: false },
        }),
      ]),
    );
    assert.ok(issues.length >= 1);
    assert.ok(issues.some((issue) => /owner has approved/.test(issue.message)));
  });

  it('does not require a review when the contributor is not a subject', () => {
    const issues = checkFundingRules(miniCorpus([record({ contributorId: undefined })]));
    assert.deepEqual(issues, []);
  });
});

describe('advertising is conditional, not categorically refused', () => {
  const separationTerms = [
    'Paid material is labelled as advertising where it appears.',
    'Advertising never appears inside an article or in the editorial column.',
  ];

  it('accepts an advertising record that states its separation terms', () => {
    assert.equal(
      FundingContributionSchema.safeParse(
        record({ sourceKind: 'advertising', separationTerms, basis: 'receipt' }),
      ).success,
      true,
    );
  });

  it('rejects advertising with no separation terms', () => {
    const result = FundingContributionSchema.safeParse(record({ sourceKind: 'advertising' }));
    assert.equal(result.success, false);
    assert.match(JSON.stringify(result.error?.issues), /separationTerms/);
  });

  it('requires owner approval before advertising can be active', () => {
    const miniCorpus = (funding: unknown[]) =>
      ({
        organizations: [],
        funding,
      }) as unknown as Parameters<typeof checkFundingRules>[0];

    const active = checkFundingRules(
      miniCorpus([
        record({
          sourceKind: 'advertising',
          status: 'current',
          separationTerms,
          basis: 'receipt',
        }),
      ]),
    );
    assert.ok(active.some((issue) => /owner approval/.test(issue.message)));
  });
});

describe('historical basis is preserved, never restated', () => {
  const trail = (entries: unknown[]) => record({ revisions: entries });

  it('accepts a trail whose newest revision matches the record basis', () => {
    assert.equal(
      FundingContributionSchema.safeParse(
        trail([
          {
            revision: 1,
            date: '2026-12-01',
            summary: 'Declared by the contributor.',
            basis: 'receipt',
          },
        ]),
      ).success,
      true,
    );
  });

  it('rejects a record whose basis disagrees with its newest revision', () => {
    const result = FundingContributionSchema.safeParse(
      trail([
        {
          revision: 1,
          date: '2026-12-01',
          summary: 'Declared by the contributor.',
          basis: 'receipt',
        },
      ]),
    );
    assert.equal(result.success, true);
    const mismatch = FundingContributionSchema.safeParse(
      record({
        basis: 'self_declaration',
        revisions: [
          {
            revision: 1,
            date: '2026-12-01',
            summary: 'Declared by the contributor.',
            basis: 'receipt',
          },
        ],
      }),
    );
    assert.equal(mismatch.success, false);
  });

  it('records an upgrade as a new revision rather than rewriting the first', () => {
    const upgraded = FundingContributionSchema.safeParse(
      record({
        basis: 'receipt',
        revisions: [
          {
            revision: 1,
            date: '2026-12-01',
            summary: 'Initially declared by the contributor, unsupported.',
            basis: 'self_declaration',
          },
          {
            revision: 2,
            date: '2026-12-09',
            summary:
              'Receipt obtained; basis upgraded while preserving the original declaration.',
            basis: 'receipt',
          },
        ],
      }),
    );
    assert.equal(upgraded.success, true);
  });

  it('rejects a basis change that was never recorded as a new revision', () => {
    const result = FundingContributionSchema.safeParse(
      record({
        basis: 'receipt',
        revisions: [
          {
            revision: 1,
            date: '2026-12-01',
            summary: 'Declared by the contributor with no supporting document.',
            basis: 'self_declaration',
          },
        ],
      }),
    );
    assert.equal(result.success, false);
  });
});

describe('page-level disclosure of funding relationships', () => {
  const synthetic = {
    organizations: [{ id: 'anthropic' }, { id: 'unrelated' }],
    evidence: [
      {
        id: 'EV-9001',
        relatedRecords: [{ recordType: 'organization', id: 'anthropic' }],
      },
      { id: 'EV-9002', relatedRecords: [] },
    ],
    funding: [
      record({
        id: 'anthropic-support',
        contributorId: 'anthropic',
        status: 'current',
        basis: 'receipt',
        conflictReview: {
          subjectNote: 'Subject of dossier item 4.',
          reviewedOn: '2026-12-09',
          reviewedBy: 'The editor',
          safeguards: ['Findings published regardless of the relationship.'],
          residualRisk: 'Disclosed on every affected page.',
          ownerApproved: true,
        },
      }),
      record({
        id: 'declined-offer',
        contributorId: 'anthropic',
        status: 'declined',
        amount: null,
        amountNote: 'Offer was refused on review.',
      }),
    ],
  } as unknown as Parameters<typeof organizationsInEvidence>[0];

  it('resolves organizations cited by an evidence record', () => {
    const organizations = organizationsInEvidence(synthetic, ['EV-9001']);
    assert.deepEqual([...organizations], ['anthropic']);
  });

  it('surfaces a funding relationship for a page that concerns the supporter', () => {
    const disclosures = fundingDisclosuresForEvidence(synthetic, ['EV-9001']);
    assert.equal(disclosures.length, 1);
    assert.equal(disclosures[0]!.id, 'anthropic-support');
  });

  it('does not treat a declined or returned offer as a financial relationship', () => {
    const disclosures = fundingDisclosuresForEvidence(synthetic, ['EV-9001']);
    assert.ok(!disclosures.some((item) => item.id === 'declined-offer'));
    assert.equal(activeFunding(synthetic.funding).length, 1);
  });

  it('discloses nothing on a page that concerns no supporter', () => {
    assert.deepEqual(fundingDisclosuresForEvidence(synthetic, ['EV-9002']), []);
  });

  it('discloses nothing today, because no supporter is a subject of coverage', () => {
    const allEvidence = corpus.evidence.map((item) => item.id);
    assert.deepEqual(fundingDisclosuresForEvidence(corpus, allEvidence), []);
  });
});

describe('the funding page reflects the corrected policy', () => {
  const page = readFileSync(
    join(import.meta.dirname, '..', 'src', 'pages', 'funding.astro'),
    'utf8',
  );

  it('states that advertising is not currently accepted', () => {
    assert.match(page, /Not currently accepted/i);
  });

  it('no longer claims advertising is refused permanently', () => {
    assert.ok(
      !/Never\./i.test(page),
      'the page must not claim advertising is never acceptable',
    );
  });

  it('describes subject funding as enhanced review rather than disqualification', () => {
    assert.match(page, /Allowed with enhanced review/i);
    assert.ok(!/refused outright/i.test(page), 'subject funding is not an automatic refusal');
  });

  it('prohibits paid favourable coverage and undisclosed sponsored content', () => {
    assert.match(page, /Paid favourable coverage/i);
    assert.match(page, /undisclosed sponsored content/i);
  });

  it('explains that historical evidentiary basis is preserved', () => {
    assert.match(page, /History is not rewritten/i);
  });
});
