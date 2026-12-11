import { tierForKind } from '../schemas/evidence.ts';
import type { Corpus, ValidationIssue } from './corpus-types.ts';

/**
 * Layer two, part B: evidentiary strength rules.
 *
 * A schema can insist that an assertion cites *something*. Only the corpus as a
 * whole can insist that the citation is strong enough for the assertion's
 * strength. These are the rules that make `documented` and `verified_fact` mean
 * something, and they are the direct implementation of the project's promise not
 * to upgrade affiliation or funding into proof of coordination.
 */
export const checkEvidentiaryRules = (corpus: Corpus): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const evidenceById = new Map(corpus.evidence.map((record) => [record.id, record]));

  const hasPrimarySource = (refs: readonly string[]): boolean =>
    refs.some((ref) => {
      const item = evidenceById.get(ref);
      return item ? tierForKind(item.kind) === 'primary' : false;
    });

  // A bill's official-record link must be the document it cites. The reader is
  // told the link is the source; if the citation resolves somewhere else, that
  // statement is false even when both URLs are plausible.
  for (const record of corpus.legislation) {
    const cited = record.officialRecord.evidence.map((ref) => evidenceById.get(ref));
    if (!cited.some((item) => item && item.sourceUrl === record.officialRecord.url)) {
      issues.push({
        scope: 'legislation',
        path: `${record.id}.officialRecord`,
        message: 'The official record URL must match one of its cited evidence records',
      });
    }
  }

  // A documented relationship must rest on at least one primary-tier source.
  // Two secondary sources that quote each other are not corroboration.
  for (const record of corpus.relationships) {
    if (record.assertion === 'documented' && !hasPrimarySource(record.evidence)) {
      issues.push({
        scope: 'relationships',
        path: record.id,
        message: 'A documented relationship requires at least one primary-tier source',
      });
    }

    // A hypothesized link must not be dressed as a documented one in its own text.
    if (record.assertion !== 'documented') {
      const overclaim = /\b(proves|proven|confirmed|undeniabl[ey]|conclusive)\b/i;
      if (overclaim.test(record.description)) {
        issues.push({
          scope: 'relationships',
          path: record.id,
          message: `A "${record.assertion}" relationship may not use conclusive language`,
        });
      }
    }
  }

  // A verified fact must rest on at least one primary-tier source.
  for (const record of corpus.dossierItems) {
    for (const claim of record.claims) {
      if (claim.claimType === 'verified_fact' && !hasPrimarySource(claim.evidence)) {
        issues.push({
          scope: 'dossierItems',
          path: `${record.id}.${claim.id}`,
          message: 'A verified fact requires a primary-tier source',
        });
      }
    }
  }

  return issues;
};
