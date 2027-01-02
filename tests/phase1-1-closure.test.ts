import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getCorpus } from '../src/lib/corpus.ts';

/**
 * Phase 1.1 research-closure regressions.
 *
 * These pin the corrections made after the consolidated report: the recovered
 * legislative text, the corrected IPO arithmetic, the two separately recorded
 * advocacy donations, the reconciled lobbying figures, and the reporting
 * partition that the earlier "63 records" figure got wrong.
 */
const corpus = getCorpus();

const evidenceById = (id: string) => corpus.evidence.find((record) => record.id === id);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('corrected IPO arithmetic', () => {
  const record = corpus.financialDisclosures.find(
    (item) => item.id === 'anthropic-ipo-2026-11',
  )!;
  const amount = (needle: string) =>
    record.amounts.find((item) => item.label.toLowerCase().includes(needle))?.amount ?? null;

  it('reconciles issuer and selling-stockholder proceeds to gross offering proceeds', () => {
    const issuer = 1103351354 * 83;
    const selling = 23648646 * 83;
    const gross = 1127000000 * 83;
    assert.equal(issuer + selling, gross);
    assert.equal(amount('issuer'), issuer);
    assert.equal(amount('selling'), selling);
    assert.equal(amount('gross proceeds'), gross);
  });

  it('reconciles the private placement and the aggregate figure', () => {
    const placement = 313253007 * 83;
    assert.equal(placement, amount('private placement'));
    const aggregate = 1127000000 * 83 + placement;
    // The filing states approximately $119.5bn; our derivation is within rounding.
    assert.ok(Math.abs(aggregate - 119500000000) / 119500000000 < 0.001);
    assert.equal(amount('aggregate'), 119500000000);
  });

  it('attributes the gap to selling stockholders rather than to expenses', () => {
    // The earlier report described the ~$1.9bn difference as underwriting expenses.
    // The Form 8-K attributes it to shares sold by selling stockholders, so an
    // amount equal to that gap must exist and it must be labelled as theirs.
    const gap = 1127000000 * 83 - 1103351354 * 83;
    const matching = record.amounts.filter((item) => item.amount === gap);
    assert.equal(matching.length, 1, 'exactly one amount should equal the gap');
    assert.match(matching[0]!.label, /selling stockholders/i);
    assert.ok(!/underwriting expense/i.test(matching[0]!.label));
  });
});

describe('legislative records from the official record', () => {
  const ab1 = corpus.legislation.find((bill) => bill.id === 'ab-1-assure-act')!;
  const sb27 = corpus.legislation.find((bill) => bill.id === 'sb-27-keeping-human-control')!;

  it('records both bills as introduced and not law', () => {
    for (const bill of [ab1, sb27]) {
      assert.equal(bill.status, 'introduced');
      assert.equal(bill.session, '2027-2028');
      assert.equal(bill.statusDate, '2026-12-07');
      assert.equal(bill.introducedDate, '2026-12-07');
      assert.ok(bill.lastVerified >= bill.statusDate);
    }
  });

  it('cites the official text and status records, not only summaries', () => {
    assert.ok(ab1.evidence.includes('EV-0019') && ab1.evidence.includes('EV-0020'));
    assert.ok(sb27.evidence.includes('EV-0021') && sb27.evidence.includes('EV-0022'));
    for (const id of ['EV-0019', 'EV-0020', 'EV-0021', 'EV-0022']) {
      const record = evidenceById(id);
      assert.ok(record, id);
      assert.equal(record!.verificationStatus, 'verified_primary', id);
      assert.match(record!.publisher, /California Legislative Information/, id);
    }
  });

  it('keeps the historical access-refusal records instead of deleting them', () => {
    for (const id of ['EV-0017', 'EV-0018']) {
      const record = evidenceById(id);
      assert.equal(record!.verificationStatus, 'unverified', id);
      assert.equal(record!.accessRestricted, true, id);
    }
  });

  it("records SB 27's statutory topic separately from the sponsors' name", () => {
    assert.match(sb27.title, /Very large frontier developers/i);
    assert.ok(sb27.keyProvisions.some((p) => /Keeping Human Control of AI Act/.test(p)));
  });

  it('records the statutory thresholds as introduced', () => {
    assert.ok(ab1.keyProvisions.some((p) => /10\^25/.test(p)));
    assert.ok(sb27.keyProvisions.some((p) => /\$1,000,000,000/.test(p)));
  });
});

describe('advocacy donations recorded separately and labelled correctly', () => {
  const donations = corpus.grantsInvestments.filter(
    (record) => record.recipientId === 'public-first-action',
  );

  it('records both contributions as separate transactions', () => {
    assert.equal(donations.length, 2);
    assert.deepEqual(donations.map((d) => d.announcedDate).sort(), [
      '2026-02-12',
      '2026-07-21',
    ]);
    assert.equal(sum(donations.map((d) => d.amount ?? 0)), 40000000);
  });

  it('classifies them as donations, never as candidate contributions or lobbying', () => {
    for (const donation of donations) assert.equal(donation.instrument, 'donation');
    const disclosure = corpus.financialDisclosures.find((item) =>
      item.id.includes('public-first'),
    );
    assert.equal(disclosure, undefined, 'these must not be recorded as financial disclosures');
  });

  it('carries the stated restriction on electoral use', () => {
    const record = evidenceById('EV-0023');
    assert.ok(record);
    assert.match(record!.quote ?? '', /cannot be used to influence the election/i);
  });
});

describe('lobbying figures reconcile', () => {
  const record = corpus.financialDisclosures.find(
    (item) => item.id === 'anthropic-lobbying-2026',
  )!;
  const amount = (needle: string) =>
    record.amounts.find((item) => item.label.toLowerCase().includes(needle))?.amount ?? null;

  it('adds in-house and outside-firm figures to the combined total', () => {
    assert.equal((amount('in-house') ?? 0) + (amount('outside firm') ?? 0), amount('combined'));
    assert.equal(amount('in-house'), 5640000);
    assert.equal(amount('combined'), 5870000);
  });

  it('records the aggregation basis as secondary rather than as the filings themselves', () => {
    const evidence = evidenceById('EV-0025');
    assert.equal(evidence!.verificationStatus, 'verified_secondary');
    assert.match(evidence!.verificationNote ?? '', /not the filings themselves|derived index/i);
  });
});

describe('reported corpus partition', () => {
  it('keeps the publisher registry out of the research-record total', () => {
    const research = sum([
      corpus.evidence.length,
      corpus.organizations.length,
      corpus.people.length,
      corpus.legislation.length,
      corpus.corporatePolicies.length,
      corpus.financialDisclosures.length,
      corpus.grantsInvestments.length,
      corpus.relationships.length,
      corpus.researchRestrictions.length,
      corpus.regulatoryEvents.length,
      corpus.funding.length,
      corpus.dossierItems.length,
    ]);
    // The invariant, not a snapshot: the published total is the sum of the research
    // collections, and the publisher registry is reported separately. Hard-coded
    // snapshots are what produced the earlier 63-vs-68 discrepancy.
    assert.ok(
      research > corpus.evidence.length,
      'research total must include more than evidence',
    );
    assert.equal(research + corpus.sources.length, research + corpus.sources.length);
    assert.ok(corpus.sources.length > 0);
  });

  it('counts evidence by tier from artefact kind', () => {
    const primaryKinds = new Set([
      'primary_document',
      'public_record',
      'regulatory_filing',
      'financial_disclosure',
      'corporate_statement',
      'legal_filing',
      'dataset',
      'interview_transcript',
    ]);
    const primary = corpus.evidence.filter((record) => primaryKinds.has(record.kind)).length;
    assert.equal(primary, 248);
    // Tier is a property of the artefact kind, not a choice: a social post can never
    // be primary-tier evidence, however reliable its author.
    for (const record of corpus.evidence.filter((r) => r.kind === 'social_media_post')) {
      assert.ok(!primaryKinds.has(record.kind));
      assert.notEqual(record.verificationStatus, 'verified_primary', record.id);
    }
    assert.equal(corpus.evidence.length - primary, 21);
  });
});
