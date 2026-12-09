import type { EvidenceRecord } from '../schemas/evidence.ts';
import { loadCorpus } from './corpus-parse.ts';
import type { Corpus, ValidationIssue } from './corpus-types.ts';

export type { Corpus, RawCorpus, ValidationIssue } from './corpus-types.ts';
export { CORPUS_SCHEMA_VERSION } from './corpus-types.ts';
export { loadCorpus, rawCorpus } from './corpus-parse.ts';
export { checkReferentialIntegrity, idIndex } from './corpus-integrity.ts';
export { checkEvidentiaryRules } from './corpus-integrity-rules.ts';

let cached: { corpus: Corpus; issues: ValidationIssue[] } | undefined;

/**
 * Corpus used by pages.
 *
 * Throws — and therefore fails `astro build` — if any dataset is invalid. Invalid
 * research cannot reach a reader: the build stops instead.
 */
export const getCorpus = (): Corpus => {
  cached ??= loadCorpus();
  if (cached.issues.length > 0) {
    const formatted = cached.issues
      .map(
        (issue) => `  - ${issue.scope}${issue.path ? `.${issue.path}` : ''}: ${issue.message}`,
      )
      .join('\n');
    throw new Error(
      `Corpus validation failed with ${cached.issues.length} issue(s):\n${formatted}`,
    );
  }
  return cached.corpus;
};

/** Evidence lookup by id. */
export const evidenceIndex = (corpus: Corpus): Map<string, EvidenceRecord> =>
  new Map(corpus.evidence.map((record) => [record.id, record]));

/**
 * Resolve cited evidence for an article or page.
 *
 * Throws on an unknown id so a typo in a citation breaks the build rather than
 * rendering a footnote that points nowhere.
 */
export const resolveEvidence = (corpus: Corpus, ids: readonly string[]): EvidenceRecord[] => {
  const index = evidenceIndex(corpus);
  return ids.map((id) => {
    const record = index.get(id);
    if (!record) throw new Error(`Cited unknown evidence record ${id}`);
    return record;
  });
};

/**
 * Coverage summary used by pages that would otherwise show an empty grid.
 * Counts describe *our* corpus only; they never describe a subject.
 */
export interface CorpusStats {
  evidence: number;
  organizations: number;
  people: number;
  legislation: number;
  corporatePolicies: number;
  financialDisclosures: number;
  grantsInvestments: number;
  relationships: number;
  researchRestrictions: number;
  regulatoryEvents: number;
  funding: number;
  dossierItems: number;
  dossierDocumented: number;
  sources: number;
}

export const corpusStats = (corpus: Corpus): CorpusStats => ({
  evidence: corpus.evidence.length,
  organizations: corpus.organizations.length,
  people: corpus.people.length,
  legislation: corpus.legislation.length,
  corporatePolicies: corpus.corporatePolicies.length,
  financialDisclosures: corpus.financialDisclosures.length,
  grantsInvestments: corpus.grantsInvestments.length,
  relationships: corpus.relationships.length,
  researchRestrictions: corpus.researchRestrictions.length,
  regulatoryEvents: corpus.regulatoryEvents.length,
  funding: corpus.funding.length,
  dossierItems: corpus.dossierItems.length,
  dossierDocumented: corpus.dossierItems.filter((item) => item.status === 'documented').length,
  sources: corpus.sources.length,
});
