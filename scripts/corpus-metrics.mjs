#!/usr/bin/env node
/**
 * Reconciled corpus metrics (Phase 1.1, Task 11).
 *
 * Every published number is computed here from the validated corpus, never typed
 * by hand. The previous report's "63 records" figure was wrong because it did not
 * state which collections were being counted; this script therefore prints an
 * explicit partition rather than a single total.
 *
 * Definitions
 *   research records  = all collections except the publisher registry (`sources`)
 *   publisher registry = standing assessments of publishers, not findings
 *   grand total        = research records + publisher registry
 */
const { getCorpus, corpusStats } = await import('../src/lib/corpus.ts');

const corpus = getCorpus();
const stats = corpusStats(corpus);

const research = {
  evidence: corpus.evidence.length,
  organizations: corpus.organizations.length,
  people: corpus.people.length,
  legislation: corpus.legislation.length,
  corporate_policies: corpus.corporatePolicies.length,
  financial_disclosures: corpus.financialDisclosures.length,
  grants_investments: corpus.grantsInvestments.length,
  relationships: corpus.relationships.length,
  research_restrictions: corpus.researchRestrictions.length,
  regulatory_events: corpus.regulatoryEvents.length,
  funding: corpus.funding.length,
  dossier_items: corpus.dossierItems.length,
};

const researchTotal = Object.values(research).reduce((a, b) => a + b, 0);
const registry = corpus.sources.length;

const tier = (kind) =>
  [
    'primary_document',
    'public_record',
    'regulatory_filing',
    'financial_disclosure',
    'corporate_statement',
    'legal_filing',
    'dataset',
    'interview_transcript',
  ].includes(kind)
    ? 'primary'
    : 'secondary';

const by = (list, key) =>
  list.reduce((acc, item) => {
    const k = typeof key === 'function' ? key(item) : item[key];
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

const claims = corpus.dossierItems.flatMap((item) => item.claims);

const out = {
  generated_from: 'validated corpus (src/lib/corpus.ts)',
  research_records: { byCollection: research, total: researchTotal },
  publisher_registry: registry,
  grand_total: researchTotal + registry,
  evidence: {
    total: corpus.evidence.length,
    byKind: by(corpus.evidence, 'kind'),
    byTier: by(corpus.evidence, (e) => tier(e.kind)),
    byVerification: by(corpus.evidence, 'verificationStatus'),
    accessRestricted: corpus.evidence.filter((e) => e.accessRestricted).length,
    withArchiveUrl: corpus.evidence.filter((e) => e.archiveUrl).length,
  },
  claims: { total: claims.length, byType: by(claims, 'claimType') },
  relationships: {
    total: corpus.relationships.length,
    byAssertion: by(corpus.relationships, 'assertion'),
  },
  dossier: {
    total: corpus.dossierItems.length,
    byStatus: by(corpus.dossierItems, 'status'),
  },
  funding: { total: corpus.funding.length, byStatus: by(corpus.funding, 'status') },
  articles: stats.articleCount ?? undefined,
};

console.log(JSON.stringify(out, null, 2));
