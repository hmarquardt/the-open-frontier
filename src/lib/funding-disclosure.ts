import type { Corpus } from './corpus-types.ts';
import type { FundingContribution } from '../schemas/funding.ts';

/**
 * Page-level funding disclosure.
 *
 * The policy requires that a funding relationship is disclosed not only in the
 * registry but on the research and editorial pages that concern that supporter.
 * These helpers resolve "which funding relationships touch this page" from the
 * evidence graph rather than from hand-maintained lists, so a page cannot quietly
 * stop disclosing a relationship that still exists.
 */

/** Organizations that the given evidence records refer to. */
export const organizationsInEvidence = (
  corpus: Corpus,
  evidenceIds: readonly string[],
): Set<string> => {
  const index = new Map(corpus.evidence.map((record) => [record.id, record]));
  const organizations = new Set<string>();
  for (const id of evidenceIds) {
    const record = index.get(id);
    if (!record) continue;
    for (const related of record.relatedRecords) {
      if (related.recordType === 'organization') organizations.add(related.id);
    }
  }
  return organizations;
};

/** Funding relationships whose contributor is one of the given organizations. */
export const fundingForOrganizations = (
  corpus: Corpus,
  organizationIds: Iterable<string>,
): FundingContribution[] => {
  const wanted = new Set(organizationIds);
  return corpus.funding.filter(
    (record) => record.contributorId !== undefined && wanted.has(record.contributorId),
  );
};

/**
 * Filter to relationships that are actually held. A declined or returned
 * contribution is recorded in the registry for audit, but it is not a current
 * financial relationship and must not be disclosed as one on an article.
 */
export const activeFunding = (records: FundingContribution[]): FundingContribution[] =>
  records.filter((record) => record.status === 'current' || record.status === 'pledged');

/** The disclosure set for a page that cites the given evidence records. */
export const fundingDisclosuresForEvidence = (
  corpus: Corpus,
  evidenceIds: readonly string[],
): FundingContribution[] =>
  activeFunding(fundingForOrganizations(corpus, organizationsInEvidence(corpus, evidenceIds)));
