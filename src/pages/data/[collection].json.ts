import type { APIRoute, GetStaticPaths } from 'astro';

import { getCorpus } from '../../lib/corpus.ts';

/**
 * Downloadable research datasets.
 *
 * Every collection is exposed as JSON at a stable URL, plus one combined corpus
 * file. The output is the *validated* corpus — the same objects the pages render —
 * so a download can never contain a record the site would refuse to display.
 *
 * Records carry their own evidence references, so a consumer can follow any claim
 * back to a dated, attributed source without scraping the HTML.
 */
const COLLECTIONS = [
  'evidence',
  'organizations',
  'people',
  'legislation',
  'corporate-policies',
  'financial-disclosures',
  'grants-investments',
  'relationships',
  'research-restrictions',
  'regulatory-events',
  'funding',
  'dossier',
  'sources',
  'corpus',
] as const;

export const getStaticPaths: GetStaticPaths = () =>
  COLLECTIONS.map((collection) => ({ params: { collection } }));

const payloadFor = (collection: string) => {
  const corpus = getCorpus();
  const pick = <T>(records: T[]) => records;

  switch (collection) {
    case 'evidence':
      return { collection, schema_version: 1, records: pick(corpus.evidence) };
    case 'organizations':
      return { collection, schema_version: 1, records: pick(corpus.organizations) };
    case 'people':
      return { collection, schema_version: 1, records: pick(corpus.people) };
    case 'legislation':
      return { collection, schema_version: 1, records: pick(corpus.legislation) };
    case 'corporate-policies':
      return { collection, schema_version: 1, records: pick(corpus.corporatePolicies) };
    case 'financial-disclosures':
      return { collection, schema_version: 1, records: pick(corpus.financialDisclosures) };
    case 'grants-investments':
      return { collection, schema_version: 1, records: pick(corpus.grantsInvestments) };
    case 'relationships':
      return { collection, schema_version: 1, records: pick(corpus.relationships) };
    case 'research-restrictions':
      return { collection, schema_version: 1, records: pick(corpus.researchRestrictions) };
    case 'regulatory-events':
      return { collection, schema_version: 1, records: pick(corpus.regulatoryEvents) };
    case 'funding':
      return { collection, schema_version: 1, records: pick(corpus.funding) };
    case 'dossier':
      return { collection, schema_version: 1, records: pick(corpus.dossierItems) };
    case 'sources':
      return { collection, schema_version: 1, records: pick(corpus.sources) };
    default:
      return {
        collection: 'corpus',
        schema_version: 1,
        generated: '2026-12-09',
        note: 'Validated research corpus for The Open Frontier. Each record carries its own evidence references.',
        evidence: corpus.evidence,
        organizations: corpus.organizations,
        people: corpus.people,
        legislation: corpus.legislation,
        corporatePolicies: corpus.corporatePolicies,
        financialDisclosures: corpus.financialDisclosures,
        grantsInvestments: corpus.grantsInvestments,
        relationships: corpus.relationships,
        researchRestrictions: corpus.researchRestrictions,
        regulatoryEvents: corpus.regulatoryEvents,
        funding: corpus.funding,
        dossierItems: corpus.dossierItems,
        sources: corpus.sources,
      };
  }
};

export const GET: APIRoute = ({ params }) => {
  const collection = params.collection ?? 'corpus';
  return new Response(`${JSON.stringify(payloadFor(collection), null, 2)}\n`, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `inline; filename="theopenfrontier-${collection}.json"`,
    },
  });
};
