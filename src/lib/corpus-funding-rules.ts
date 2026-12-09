import type { Corpus, ValidationIssue } from './corpus-types.ts';

/**
 * Funding policy rules that need the whole corpus to evaluate.
 *
 * A single funding record can validate on its own and still break the publication's
 * stated policy — for example by holding money from a company the dossier covers
 * without a documented conflict review. Those checks live here.
 *
 * Inclusion of a contributor in the research dossier is a **potential conflict of
 * interest**, not a disqualification. What the policy requires is that the conflict
 * be disclosed, reviewed, and mitigated before funds are held.
 */
export const checkFundingRules = (corpus: Corpus): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const covered = new Set(corpus.organizations.map((organization) => organization.id));

  for (const record of corpus.funding) {
    const isSubject = record.contributorId !== undefined && covered.has(record.contributorId);

    // Subject funding requires an enhanced review with owner approval.
    if (isSubject) {
      if (!record.conflictReview) {
        issues.push({
          scope: 'funding',
          path: record.id,
          message: `Contributor ${record.contributorId} is a subject of coverage; a conflictReview with safeguards and owner approval is required`,
        });
      } else if (!record.conflictReview.ownerApproved) {
        issues.push({
          scope: 'funding',
          path: record.id,
          message:
            'Subject funding may not be held until the owner has approved that specific arrangement',
        });
      }
    }

    // No money may be held under a review the owner has not approved, whatever
    // the contributor's relationship to coverage.
    if (
      record.conflictReview &&
      !record.conflictReview.ownerApproved &&
      (record.status === 'current' || record.status === 'pledged')
    ) {
      issues.push({
        scope: 'funding',
        path: record.id,
        message:
          'A current or pledged contribution requires owner approval on its conflict review',
      });
    }

    // Advertising is not currently accepted. If it is ever recorded as active it
    // must at minimum carry owner approval and separation terms.
    if (record.sourceKind === 'advertising' && record.status === 'current') {
      if (!record.conflictReview?.ownerApproved) {
        issues.push({
          scope: 'funding',
          path: record.id,
          message:
            'Active advertising requires explicit owner approval recorded on the contribution',
        });
      }
      if (!record.separationTerms || record.separationTerms.length === 0) {
        issues.push({
          scope: 'funding',
          path: record.id,
          message:
            'Active advertising requires separation terms keeping it out of editorial content',
        });
      }
    }
  }

  return issues;
};
