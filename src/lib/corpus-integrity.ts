import type { RecordKind } from '../schemas/evidence.ts';
import type { Corpus, ValidationIssue } from './corpus-types.ts';

/**
 * Layer two, part A: referential integrity.
 *
 * Checks that no record cites an id that does not exist. A broken citation is
 * treated as a build failure, because a dangling `EV-` reference on a published
 * page is indistinguishable from a fabricated one.
 */

/** Index of ids per record family, shared by both integrity layers. */
export const idIndex = (corpus: Corpus, kind: RecordKind): Set<string> => {
  const ids = (records: { id: string }[]) => new Set(records.map((record) => record.id));
  switch (kind) {
    case 'organization':
      return ids(corpus.organizations);
    case 'person':
      return ids(corpus.people);
    case 'legislation':
      return ids(corpus.legislation);
    case 'corporate_policy':
      return ids(corpus.corporatePolicies);
    case 'financial_disclosure':
      return ids(corpus.financialDisclosures);
    case 'grant_or_investment':
      return ids(corpus.grantsInvestments);
    case 'relationship':
      return ids(corpus.relationships);
    case 'research_restriction':
      return ids(corpus.researchRestrictions);
    case 'regulatory_event':
      return ids(corpus.regulatoryEvents);
    case 'funding_contribution':
      return ids(corpus.funding);
    case 'dossier_item':
      return ids(corpus.dossierItems);
    case 'article':
      // Articles are validated by the Astro content layer, not the JSON corpus.
      return new Set<string>();
  }
};

interface EvidenceRefCheck {
  scope: string;
  where: string;
  refs: readonly string[];
}

export interface EntityRefCheck {
  scope: string;
  where: string;
  kind: RecordKind;
  id: string;
}

/** Collect every evidence citation in the corpus, then resolve them in one pass. */
const collectEvidenceRefs = (corpus: Corpus): EvidenceRefCheck[] => {
  const refs: EvidenceRefCheck[] = [];
  const add = (scope: string, where: string, list: readonly string[]) => {
    if (list.length > 0) refs.push({ scope, where, refs: list });
  };

  for (const record of corpus.organizations) add('organizations', record.id, record.evidence);
  for (const record of corpus.people) {
    add('people', record.id, record.evidence);
    for (const role of record.roles) add('people', `${record.id}.roles`, role.evidence);
  }
  for (const record of corpus.legislation) {
    add('legislation', record.id, record.evidence);
    for (const sponsor of record.sponsors) {
      add('legislation', `${record.id}.sponsors`, sponsor.evidence);
    }
  }
  for (const record of corpus.corporatePolicies) {
    add('corporatePolicies', record.id, record.evidence);
  }
  for (const record of corpus.financialDisclosures) {
    add('financialDisclosures', record.id, record.evidence);
  }
  for (const record of corpus.grantsInvestments) {
    add('grantsInvestments', record.id, record.evidence);
  }
  for (const record of corpus.researchRestrictions) {
    add('researchRestrictions', record.id, record.evidence);
  }
  for (const record of corpus.regulatoryEvents) {
    add('regulatoryEvents', record.id, record.evidence);
  }
  for (const record of corpus.funding) {
    add('funding', record.id, record.evidence);
  }
  for (const record of corpus.dossierItems) {
    add('dossierItems', record.id, record.evidence);
    for (const claim of record.claims) {
      add('dossierItems', `${record.id}.${claim.id}`, claim.evidence);
    }
  }
  for (const record of corpus.relationships) {
    add('relationships', record.id, record.evidence);
  }

  return refs;
};

/** Collect every cross-record entity reference (roles, endpoints, filings). */
const collectEntityRefs = (corpus: Corpus): EntityRefCheck[] => {
  const entities: EntityRefCheck[] = [];

  for (const record of corpus.people) {
    for (const role of record.roles) {
      entities.push({
        scope: 'people',
        where: `${record.id}.roles`,
        kind: 'organization',
        id: role.organizationId,
      });
    }
  }
  for (const record of corpus.corporatePolicies) {
    entities.push({
      scope: 'corporatePolicies',
      where: record.id,
      kind: 'organization',
      id: record.organizationId,
    });
    for (const superseded of record.supersedes) {
      entities.push({
        scope: 'corporatePolicies',
        where: record.id,
        kind: 'corporate_policy',
        id: superseded,
      });
    }
  }
  for (const record of corpus.financialDisclosures) {
    entities.push({
      scope: 'financialDisclosures',
      where: record.id,
      kind: record.subjectKind === 'organization' ? 'organization' : 'person',
      id: record.subjectId,
    });
  }
  for (const record of corpus.grantsInvestments) {
    entities.push(
      {
        scope: 'grantsInvestments',
        where: record.id,
        kind: 'organization',
        id: record.funderId,
      },
      {
        scope: 'grantsInvestments',
        where: record.id,
        kind: 'organization',
        id: record.recipientId,
      },
    );
  }
  for (const record of corpus.researchRestrictions) {
    if (record.organizationId) {
      entities.push({
        scope: 'researchRestrictions',
        where: record.id,
        kind: 'organization',
        id: record.organizationId,
      });
    }
  }
  for (const record of corpus.funding) {
    if (record.contributorId) {
      entities.push({
        scope: 'funding',
        where: record.id,
        kind: 'organization',
        id: record.contributorId,
      });
    }
  }
  for (const record of corpus.regulatoryEvents) {
    for (const related of record.relatedLegislation) {
      entities.push({
        scope: 'regulatoryEvents',
        where: record.id,
        kind: 'legislation',
        id: related,
      });
    }
  }
  for (const record of corpus.relationships) {
    entities.push(
      {
        scope: 'relationships',
        where: record.id,
        kind: record.subjectKind === 'organization' ? 'organization' : 'person',
        id: record.subjectId,
      },
      {
        scope: 'relationships',
        where: record.id,
        kind: record.objectKind === 'organization' ? 'organization' : 'person',
        id: record.objectId,
      },
    );
  }
  for (const record of corpus.evidence) {
    for (const related of record.relatedRecords) {
      if (related.recordType === 'article') continue;
      entities.push({
        scope: 'evidence',
        where: `${record.id}.relatedRecords`,
        kind: related.recordType,
        id: related.id,
      });
    }
  }

  return entities;
};

export const checkReferentialIntegrity = (corpus: Corpus): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const evidenceIds = new Set(corpus.evidence.map((record) => record.id));

  // 1. Ids must be unique inside each collection.
  const collections: [string, readonly { id: string }[]][] = [
    ['organizations', corpus.organizations],
    ['people', corpus.people],
    ['legislation', corpus.legislation],
    ['corporatePolicies', corpus.corporatePolicies],
    ['financialDisclosures', corpus.financialDisclosures],
    ['grantsInvestments', corpus.grantsInvestments],
    ['relationships', corpus.relationships],
    ['researchRestrictions', corpus.researchRestrictions],
    ['regulatoryEvents', corpus.regulatoryEvents],
    ['funding', corpus.funding],
    ['evidence', corpus.evidence],
    ['dossierItems', corpus.dossierItems],
    ['sources', corpus.sources],
  ];
  for (const [scope, records] of collections) {
    const seen = new Set<string>();
    for (const item of records) {
      if (seen.has(item.id)) issues.push({ scope, path: item.id, message: 'Duplicate id' });
      seen.add(item.id);
    }
  }

  // 2. Every citation must resolve to a real evidence record.
  for (const check of collectEvidenceRefs(corpus)) {
    for (const ref of check.refs) {
      if (!evidenceIds.has(ref)) {
        issues.push({
          scope: check.scope,
          path: check.where,
          message: `Unknown evidence reference ${ref}`,
        });
      }
    }
  }

  // 3. Every entity reference must resolve, using one id index per record family.
  const referenced = collectEntityRefs(corpus);
  const pools = new Map<RecordKind, Set<string>>();
  for (const check of referenced) {
    let pool = pools.get(check.kind);
    if (!pool) {
      pool = idIndex(corpus, check.kind);
      pools.set(check.kind, pool);
    }
    if (!pool.has(check.id)) {
      issues.push({
        scope: check.scope,
        path: check.where,
        message: `Unknown ${check.kind} ${check.id}`,
      });
    }
  }

  // 4. Dossier ordering must be 1..n with no gaps or duplicates.
  corpus.dossierItems
    .map((item) => item.sequence)
    .sort((a, b) => a - b)
    .forEach((sequence, index) => {
      if (sequence !== index + 1) {
        issues.push({
          scope: 'dossierItems',
          path: String(sequence),
          message: 'Dossier sequences must run 1..n without gaps or duplicates',
        });
      }
    });

  return issues;
};
