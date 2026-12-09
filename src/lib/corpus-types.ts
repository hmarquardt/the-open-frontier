import type { DossierItem, SourceRegistryEntry } from '../schemas/dossier.ts';
import type { EvidenceRecord } from '../schemas/evidence.ts';
import type { FinancialDisclosure, GrantInvestment } from '../schemas/finance.ts';
import type { FundingContribution } from '../schemas/funding.ts';
import type { Organization, Person, Relationship } from '../schemas/organizations.ts';
import type {
  CorporatePolicy,
  Legislation,
  RegulatoryEvent,
  ResearchRestriction,
} from '../schemas/policy.ts';

/** Version of the on-disk dataset envelope format. */
export const CORPUS_SCHEMA_VERSION = 1;

export interface DatasetEnvelope<T> {
  schema_version: number;
  records: T[];
}

/** Untyped dataset inputs, before validation. */
export interface RawCorpus {
  organizations: unknown;
  people: unknown;
  legislation: unknown;
  corporatePolicies: unknown;
  financialDisclosures: unknown;
  grantsInvestments: unknown;
  relationships: unknown;
  researchRestrictions: unknown;
  regulatoryEvents: unknown;
  funding: unknown;
  evidence: unknown;
  dossierItems: unknown;
  sources: unknown;
}

/** Validated corpus. Every array may legitimately be empty. */
export interface Corpus {
  organizations: Organization[];
  people: Person[];
  legislation: Legislation[];
  corporatePolicies: CorporatePolicy[];
  financialDisclosures: FinancialDisclosure[];
  grantsInvestments: GrantInvestment[];
  relationships: Relationship[];
  researchRestrictions: ResearchRestriction[];
  regulatoryEvents: RegulatoryEvent[];
  funding: FundingContribution[];
  evidence: EvidenceRecord[];
  dossierItems: DossierItem[];
  sources: SourceRegistryEntry[];
}

export interface ValidationIssue {
  scope: string;
  path: string;
  message: string;
}
