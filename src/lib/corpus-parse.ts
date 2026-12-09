import corporatePoliciesRaw from '../data/corporate-policies.json' with { type: 'json' };
import dossierItemsRaw from '../data/dossier.json' with { type: 'json' };
import evidenceRaw from '../data/evidence.json' with { type: 'json' };
import financialDisclosuresRaw from '../data/financial-disclosures.json' with { type: 'json' };
import fundingRaw from '../data/funding.json' with { type: 'json' };
import grantsInvestmentsRaw from '../data/grants-investments.json' with { type: 'json' };
import legislationRaw from '../data/legislation.json' with { type: 'json' };
import organizationsRaw from '../data/organizations.json' with { type: 'json' };
import peopleRaw from '../data/people.json' with { type: 'json' };
import regulatoryEventsRaw from '../data/regulatory-events.json' with { type: 'json' };
import relationshipsRaw from '../data/relationships.json' with { type: 'json' };
import researchRestrictionsRaw from '../data/research-restrictions.json' with { type: 'json' };
import sourcesRaw from '../data/sources.json' with { type: 'json' };

import { DossierItemSchema, SourceRegistryEntrySchema } from '../schemas/dossier.ts';
import { EvidenceRecordSchema } from '../schemas/evidence.ts';
import { FinancialDisclosureSchema, GrantInvestmentSchema } from '../schemas/finance.ts';
import { FundingContributionSchema } from '../schemas/funding.ts';
import {
  OrganizationSchema,
  PersonSchema,
  RelationshipSchema,
} from '../schemas/organizations.ts';
import {
  CorporatePolicySchema,
  LegislationSchema,
  RegulatoryEventSchema,
  ResearchRestrictionSchema,
} from '../schemas/policy.ts';

import { checkEvidentiaryRules } from './corpus-integrity-rules.ts';
import { checkFundingRules } from './corpus-funding-rules.ts';
import { checkReferentialIntegrity } from './corpus-integrity.ts';
import type { Corpus, RawCorpus, ValidationIssue } from './corpus-types.ts';
import { CORPUS_SCHEMA_VERSION } from './corpus-types.ts';

/**
 * Corpus parsing: layer one of two.
 *
 * Each dataset is validated record-by-record against its published Zod schema.
 * Failures are collected rather than thrown so a single test run or build
 * reports every problem at once instead of only the first.
 */

export const rawCorpus: RawCorpus = {
  organizations: organizationsRaw,
  people: peopleRaw,
  legislation: legislationRaw,
  corporatePolicies: corporatePoliciesRaw,
  financialDisclosures: financialDisclosuresRaw,
  grantsInvestments: grantsInvestmentsRaw,
  relationships: relationshipsRaw,
  researchRestrictions: researchRestrictionsRaw,
  regulatoryEvents: regulatoryEventsRaw,
  funding: fundingRaw,
  evidence: evidenceRaw,
  dossierItems: dossierItemsRaw,
  sources: sourcesRaw,
};

const collectionSpecs = [
  ['organizations', OrganizationSchema],
  ['people', PersonSchema],
  ['legislation', LegislationSchema],
  ['corporatePolicies', CorporatePolicySchema],
  ['financialDisclosures', FinancialDisclosureSchema],
  ['grantsInvestments', GrantInvestmentSchema],
  ['relationships', RelationshipSchema],
  ['researchRestrictions', ResearchRestrictionSchema],
  ['regulatoryEvents', RegulatoryEventSchema],
  ['funding', FundingContributionSchema],
  ['evidence', EvidenceRecordSchema],
  ['dossierItems', DossierItemSchema],
  ['sources', SourceRegistryEntrySchema],
] as const;

const isEnvelope = (value: unknown): value is { schema_version: unknown; records: unknown[] } =>
  typeof value === 'object' &&
  value !== null &&
  'records' in value &&
  Array.isArray((value as { records?: unknown }).records);

export const loadCorpus = (
  raw: RawCorpus = rawCorpus,
): { corpus: Corpus; issues: ValidationIssue[] } => {
  const issues: ValidationIssue[] = [];
  const parsed: Record<string, unknown[]> = {};

  for (const [name, schema] of collectionSpecs) {
    const dataset = raw[name];
    if (!isEnvelope(dataset)) {
      issues.push({
        scope: name,
        path: '/',
        message: 'Dataset must be an object with "schema_version" and "records"',
      });
      parsed[name] = [];
      continue;
    }
    if (dataset.schema_version !== CORPUS_SCHEMA_VERSION) {
      issues.push({
        scope: name,
        path: '/schema_version',
        message: `Expected schema_version ${CORPUS_SCHEMA_VERSION}, found ${String(dataset.schema_version)}`,
      });
    }
    const accepted: unknown[] = [];
    dataset.records.forEach((record, index) => {
      const result = schema.safeParse(record);
      if (result.success) {
        accepted.push(result.data);
        return;
      }
      for (const problem of result.error.issues) {
        issues.push({
          scope: name,
          path: `[${index}]${problem.path.length ? `.${problem.path.join('.')}` : ''}`,
          message: problem.message,
        });
      }
    });
    parsed[name] = accepted;
  }

  const corpus = {
    organizations: parsed.organizations,
    people: parsed.people,
    legislation: parsed.legislation,
    corporatePolicies: parsed.corporatePolicies,
    financialDisclosures: parsed.financialDisclosures,
    grantsInvestments: parsed.grantsInvestments,
    relationships: parsed.relationships,
    researchRestrictions: parsed.researchRestrictions,
    regulatoryEvents: parsed.regulatoryEvents,
    funding: parsed.funding,
    evidence: parsed.evidence,
    dossierItems: parsed.dossierItems,
    sources: parsed.sources,
  } as unknown as Corpus;

  issues.push(
    ...checkReferentialIntegrity(corpus),
    ...checkEvidentiaryRules(corpus),
    ...checkFundingRules(corpus),
  );
  return { corpus, issues };
};
