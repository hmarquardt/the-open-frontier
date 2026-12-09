import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EvidenceRecordSchema, tierForKind } from '../src/schemas/evidence.ts';
import { GrantInvestmentSchema, FinancialDisclosureSchema } from '../src/schemas/finance.ts';
import { RelationshipSchema, RelationTypeSchema } from '../src/schemas/organizations.ts';
import {
  ClaimTypeSchema,
  IsoDateSchema,
  RevisionTrailSchema,
} from '../src/schemas/primitives.ts';
import { DossierItemSchema } from '../src/schemas/dossier.ts';
import { ArticleFrontmatterSchema } from '../src/schemas/article.ts';

/**
 * Schema invariants.
 *
 * These tests exist because the schemas are the enforcement mechanism, not
 * documentation. Each one pins a rule the project has publicly promised, so that
 * weakening a rule becomes a failing test rather than a quiet edit.
 */

const revisions = [
  { revision: 1, date: '2026-12-01', summary: 'Initial retrieval and verification' },
];

const evidence = (overrides: Record<string, unknown> = {}) => ({
  id: 'EV-0001',
  title: 'A primary document',
  kind: 'regulatory_filing',
  publisher: 'An agency',
  sourceUrl: 'https://example.gov/rule/1',
  publicationDate: '2026-11-01',
  retrievalDate: '2026-12-01',
  summary: 'The filing establishes that a rule was proposed on the stated date.',
  verificationStatus: 'verified_primary',
  revisions,
  ...overrides,
});

describe('evidence records', () => {
  it('accepts a well-formed primary filing', () => {
    assert.equal(EvidenceRecordSchema.safeParse(evidence()).success, true);
  });

  it('derives tier from kind rather than trusting the caller', () => {
    assert.equal(tierForKind('regulatory_filing'), 'primary');
    assert.equal(tierForKind('financial_disclosure'), 'primary');
    assert.equal(tierForKind('news_report'), 'secondary');
    assert.equal(tierForKind('social_media_post'), 'secondary');
  });

  it('refuses to verify a news report as primary', () => {
    const result = EvidenceRecordSchema.safeParse(
      evidence({ kind: 'news_report', verificationStatus: 'verified_primary' }),
    );
    assert.equal(result.success, false);
    assert.match(JSON.stringify(result.error?.issues), /secondary source/);
  });

  it('refuses to verify a social media post as primary', () => {
    const result = EvidenceRecordSchema.safeParse(
      evidence({ kind: 'social_media_post', verificationStatus: 'verified_primary' }),
    );
    assert.equal(result.success, false);
  });

  it('allows a social media post as attributed evidence', () => {
    const result = EvidenceRecordSchema.safeParse(
      evidence({
        kind: 'social_media_post',
        verificationStatus: 'attributed',
        sourceUrl: 'https://social.example/post/1',
      }),
    );
    assert.equal(result.success, true);
  });

  it('requires a reason for a retraction and keeps the record', () => {
    assert.equal(
      EvidenceRecordSchema.safeParse(evidence({ verificationStatus: 'retracted' })).success,
      false,
    );
    assert.equal(
      EvidenceRecordSchema.safeParse(
        evidence({
          verificationStatus: 'retracted',
          retractionNote: 'Publisher withdrew the page.',
        }),
      ).success,
      true,
    );
  });

  it('rejects a retrieval date before the publication date', () => {
    const result = EvidenceRecordSchema.safeParse(
      evidence({ publicationDate: '2026-12-05', retrievalDate: '2026-12-01' }),
    );
    assert.equal(result.success, false);
  });

  it('requires https sources', () => {
    assert.equal(
      EvidenceRecordSchema.safeParse(evidence({ sourceUrl: 'http://example.gov/rule/1' }))
        .success,
      false,
    );
  });

  it('rejects unknown fields rather than silently dropping them', () => {
    const result = EvidenceRecordSchema.safeParse(evidence({ confidence: 'high' }));
    assert.equal(result.success, false);
  });
});

describe('primitives', () => {
  it('rejects impossible calendar dates', () => {
    assert.equal(IsoDateSchema.safeParse('2026-02-31').success, false);
    assert.equal(IsoDateSchema.safeParse('2026-02-28').success, true);
    assert.equal(IsoDateSchema.safeParse('2026-2-1').success, false);
  });

  it('requires revision trails to start at 1 and increase by one', () => {
    assert.equal(RevisionTrailSchema.safeParse([]).success, false);
    assert.equal(
      RevisionTrailSchema.safeParse([
        { revision: 2, date: '2026-12-01', summary: 'Starting at two is not allowed' },
      ]).success,
      false,
    );
    assert.equal(
      RevisionTrailSchema.safeParse([
        { revision: 1, date: '2026-12-01', summary: 'First pass at this record' },
        { revision: 3, date: '2026-12-02', summary: 'Skipped a revision number here' },
      ]).success,
      false,
    );
  });

  it('never lets revisions travel backwards in time', () => {
    const result = RevisionTrailSchema.safeParse([
      { revision: 1, date: '2026-12-05', summary: 'Later first, earlier second' },
      { revision: 2, date: '2026-12-01', summary: 'This date moves backwards' },
    ]);
    assert.equal(result.success, false);
  });

  it('keeps the claim vocabulary closed', () => {
    assert.deepEqual(ClaimTypeSchema.options, [
      'verified_fact',
      'attributed_statement',
      'disputed_claim',
      'research_hypothesis',
      'editorial_interpretation',
      'unknown',
    ]);
  });
});

describe('relationships do not encode affiliation as coordination', () => {
  const relationship = (overrides: Record<string, unknown> = {}) => ({
    id: 'acme-to-institute',
    subjectKind: 'organization',
    subjectId: 'acme',
    objectKind: 'organization',
    objectId: 'institute',
    relationType: 'board_seat',
    description: 'A named individual held a documented board seat at both organisations.',
    assertion: 'documented',
    corroboration: 'primary_document',
    applicableFrom: '2026-01-01',
    evidence: ['EV-0001'],
    revisions,
    ...overrides,
  });

  it('accepts a documented relationship with a primary source', () => {
    assert.equal(RelationshipSchema.safeParse(relationship()).success, true);
  });

  it('has no relation type for affinity, ideology or coordination', () => {
    const forbidden = /align|ideolog|affiliat|coordinat|sympath/i;
    const offenders = RelationTypeSchema.options.filter((value: string) =>
      forbidden.test(value),
    );
    assert.deepEqual(offenders, []);
  });

  it('rejects a documented relationship resting on one secondary source', () => {
    const result = RelationshipSchema.safeParse(
      relationship({ corroboration: 'single_secondary_source' }),
    );
    assert.equal(result.success, false);
  });

  it('requires a named party when a link is only attributed or hypothesised', () => {
    assert.equal(
      RelationshipSchema.safeParse(relationship({ assertion: 'hypothesized' })).success,
      false,
    );
    assert.equal(
      RelationshipSchema.safeParse(
        relationship({ assertion: 'hypothesized', assertedBy: 'A named commentator' }),
      ).success,
      true,
    );
  });

  it('rejects a relationship that points at the same entity twice', () => {
    assert.equal(
      RelationshipSchema.safeParse(relationship({ objectId: 'acme' })).success,
      false,
    );
  });

  it('requires at least one evidence record', () => {
    assert.equal(RelationshipSchema.safeParse(relationship({ evidence: [] })).success, false);
  });
});

describe('money records never conflate unknown with zero', () => {
  it('requires a note when an amount is undisclosed', () => {
    const result = FinancialDisclosureSchema.safeParse({
      id: 'acme-q1-lobbying',
      subjectKind: 'organization',
      subjectId: 'acme',
      disclosureType: 'federal_lobbying_report',
      periodStart: '2026-01-01',
      periodEnd: '2026-03-31',
      amounts: [{ label: 'Total lobbying', amount: null, category: 'lobbying' }],
      evidence: ['EV-0001'],
      revisions,
    });
    assert.equal(result.success, false);
    assert.match(JSON.stringify(result.error?.issues), /not disclosed/);
  });

  it('accepts a disclosed amount with a filing period', () => {
    const result = FinancialDisclosureSchema.safeParse({
      id: 'acme-q1-lobbying',
      subjectKind: 'organization',
      subjectId: 'acme',
      disclosureType: 'federal_lobbying_report',
      periodStart: '2026-01-01',
      periodEnd: '2026-03-31',
      amounts: [{ label: 'Total lobbying', amount: 120000, category: 'lobbying' }],
      evidence: ['EV-0001'],
      revisions,
    });
    assert.equal(result.success, true);
  });

  it('rejects a funder funding itself', () => {
    const result = GrantInvestmentSchema.safeParse({
      id: 'self-dealing',
      funderId: 'acme',
      recipientId: 'acme',
      instrument: 'grant',
      amount: 1000,
      announcedDate: '2026-05-01',
      purpose: 'A grant whose funder and recipient are the same organisation',
      evidence: ['EV-0001'],
      revisions,
    });
    assert.equal(result.success, false);
  });
});

describe('dossier items cannot claim findings they do not have', () => {
  const item = (overrides: Record<string, unknown> = {}) => ({
    id: 'an-inquiry',
    sequence: 1,
    title: 'A line of inquiry worth stating',
    rationale:
      'This matters because the rules governing capability distribution affect everyone.',
    status: 'not_started',
    questions: ['What does the primary document actually say?'],
    recordTypes: ['legislation'],
    claims: [],
    counterEvidenceNote:
      'A documented exemption for small developers would weaken the hypothesis.',
    evidence: [],
    lastReviewed: '2026-12-01',
    ...overrides,
  });

  it('accepts an open inquiry with no evidence', () => {
    assert.equal(DossierItemSchema.safeParse(item()).success, true);
  });

  it('rejects an item marked documented with no evidence', () => {
    assert.equal(DossierItemSchema.safeParse(item({ status: 'documented' })).success, false);
  });

  it('requires a settling test for every hypothesis and unknown', () => {
    const result = DossierItemSchema.safeParse(
      item({
        claims: [
          {
            id: 'C-001',
            text: 'A hypothesis offered without stating how it could be tested.',
            claimType: 'research_hypothesis',
            evidence: [],
          },
        ],
      }),
    );
    assert.equal(result.success, false);
  });

  it('requires evidence for fact-type claims', () => {
    const result = DossierItemSchema.safeParse(
      item({
        claims: [
          {
            id: 'C-001',
            text: 'A claim labelled as verified fact but citing nothing at all.',
            claimType: 'verified_fact',
            evidence: [],
          },
        ],
      }),
    );
    assert.equal(result.success, false);
  });
});

describe('article frontmatter', () => {
  const front = (overrides: Record<string, unknown> = {}) => ({
    title: 'A piece of writing',
    description:
      'A description comfortably longer than forty characters so it satisfies the metadata rule.',
    pubDate: '2026-12-09',
    section: 'statement',
    author: 'The Open Frontier editorial desk',
    epistemicNote:
      'This is a statement of position rather than a finding, and it asserts nothing about any third party.',
    sources: [],
    ...overrides,
  });

  it('defaults to draft so nothing publishes by accident', () => {
    assert.equal(ArticleFrontmatterSchema.parse(front()).draft, true);
  });

  it('enforces the 40-320 character description rule', () => {
    assert.equal(
      ArticleFrontmatterSchema.safeParse(front({ description: 'Too short.' })).success,
      false,
    );
    assert.equal(
      ArticleFrontmatterSchema.safeParse(front({ description: 'x'.repeat(321) })).success,
      false,
    );
  });

  it('requires an epistemic note on every piece', () => {
    assert.equal(
      ArticleFrontmatterSchema.safeParse(front({ epistemicNote: 'Shorter.' })).success,
      false,
    );
  });
});
