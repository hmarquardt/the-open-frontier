import { z } from 'zod';
import {
  EntityIdSchema,
  EvidenceIdSchema,
  IsoDateSchema,
  RevisionSchema,
  Text,
  applyRevisionTrailChecks,
} from './primitives.ts';

/**
 * Funding disclosure registry.
 *
 * One record per funding relationship, whatever its shape: founder capital, a
 * one-off donation, a sponsorship, a grant, or in-kind support. Adding a future
 * contribution means adding a record, never changing the architecture.
 *
 * Design commitments, enforced here rather than promised in prose:
 *
 *  - **Independence is a required field, not a sentiment.** Every record must
 *    state the editorial independence terms it is accepted under and the
 *    prohibitions the funder accepts, or it will not validate.
 *  - **Conflicts must be stated explicitly.** `conflictsStatement` cannot be
 *    omitted, so "no overlap" is a written claim that can be checked rather than
 *    an empty array that vanishes from the page.
 *  - **Declarations are labelled.** `basis` distinguishes a publisher's own
 *    statement from a filing, a receipt or a third-party report. A
 *    self-declaration may stand without supporting evidence; anything stronger
 *    must cite it. This is how the founder's confirmation is recorded honestly
 *    today and how a future audited donation slots in unchanged.
 *  - **Unknown is not zero.** An undisclosed amount carries a note; zero is never
 *    used to mean "we could not find out".
 */

export const FundingSourceKindSchema = z.enum([
  'founder',
  'individual_donation',
  'organizational_donation',
  'sponsorship',
  'grant',
  'in_kind_support',
  /**
   * Advertising is representable so a future arrangement can be recorded without
   * a schema change. It is **not currently accepted**; see FUNDING_POLICY.md.
   */
  'advertising',
  'other',
]);

export const FundingStatusSchema = z.enum([
  /** Active support, currently held. */
  'current',
  /** Committed but not yet received. */
  'pledged',
  /** Received and fully spent or closed out. */
  'completed',
  /** Offered and refused. Recorded so refusals are auditable too. */
  'declined',
  /** Received, then returned to protect independence. */
  'returned',
]);

/** How we know about this funding. Determines what evidence is required. */
export const FundingBasisSchema = z.enum([
  'self_declaration',
  'filing',
  'receipt',
  'third_party_report',
]);

/**
 * A funding revision records the evidentiary basis in force at that moment.
 *
 * This is what lets a record be *upgraded* rather than rewritten: when a
 * self-declaration is later supported by a receipt, the earlier revision keeps
 * `basis: 'self_declaration'` and stays in the trail. Historical records are never
 * restated as if they had always been better supported than they were.
 */
export const FundingRevisionSchema = RevisionSchema.extend({
  basis: FundingBasisSchema,
});

export const FundingRevisionTrailSchema = z
  .array(FundingRevisionSchema)
  .min(1, 'Every funding record needs at least one revision entry')
  .superRefine(applyRevisionTrailChecks);

/**
 * Enhanced review for a contributor who is also a subject of coverage.
 *
 * Inclusion in the research dossier is a potential conflict of interest. It is not
 * a disqualification: it requires this review, documented safeguards, and owner
 * approval before the contribution may be held.
 */
export const ConflictReviewSchema = z
  .object({
    /** Why the contributor appears in the dossier, e.g. "subject of dossier item 4". */
    subjectNote: Text(10, 400),
    reviewedOn: IsoDateSchema,
    reviewedBy: Text(2, 120),
    /** Concrete safeguards that apply to coverage of this contributor. */
    safeguards: z.array(Text(10, 300)).min(1),
    /** Residual risk accepted, stated plainly. */
    residualRisk: Text(10, 400),
    ownerApproved: z.boolean(),
  })
  .strict();

export type ConflictReview = z.infer<typeof ConflictReviewSchema>;

export const FundingContributionSchema = z
  .object({
    id: EntityIdSchema,
    sourceKind: FundingSourceKindSchema,
    status: FundingStatusSchema,
    contributorName: Text(2, 200),
    contributorKind: z.enum(['individual', 'organization', 'anonymous']),
    /** Links to an organization record when the contributor is in the corpus. */
    contributorId: EntityIdSchema.optional(),
    amount: z.number().min(0).nullable(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/, 'ISO-4217 code, e.g. USD')
      .default('USD'),
    /** Required when `amount` is null; forbidden when an amount is disclosed. */
    amountNote: Text(8, 300).optional(),
    periodStart: IsoDateSchema,
    periodEnd: IsoDateSchema.optional(),
    purpose: Text(10, 400),
    basis: FundingBasisSchema,
    /** What the publication keeps, regardless of who is paying. */
    independenceTerms: z.array(Text(10, 300)).min(1),
    /** What the funder forgoes as a condition of support. */
    prohibitions: z.array(Text(10, 300)).min(1),
    /** Explicit statement of overlap with anyone we cover, or that there is none. */
    conflictsStatement: Text(10, 500),
    disclosedOn: IsoDateSchema,
    /**
     * Required when the contributor is also a subject of coverage. Presence of a
     * review never substitutes for disclosure; it is recorded alongside it.
     */
    conflictReview: ConflictReviewSchema.optional(),
    /**
     * Required for advertising: how paid material is identified and separated from
     * editorial content. Advertising is not currently accepted.
     */
    separationTerms: z.array(Text(10, 300)).optional(),
    evidence: z.array(EvidenceIdSchema).default([]),
    revisions: FundingRevisionTrailSchema,
  })
  .strict()
  .superRefine((record, ctx) => {
    if (record.amount === null && !record.amountNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountNote'],
        message: 'State why the amount is not disclosed instead of leaving it blank',
      });
    }
    if (record.amount !== null && record.amountNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountNote'],
        message: 'amountNote only applies when the amount is undisclosed',
      });
    }
    if (record.periodEnd && record.periodEnd < record.periodStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['periodEnd'],
        message: 'A funding period cannot end before it starts',
      });
    }
    if (record.basis !== 'self_declaration' && record.evidence.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['evidence'],
        message:
          'A "basis" stronger than self_declaration must cite the document that supports it',
      });
    }
    if (record.status === 'declined' && record.amount !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amount'],
        message: 'A declined offer has no amount received; record it as undisclosed',
      });
    }
    if (
      record.contributorKind === 'anonymous' &&
      record.status === 'current' &&
      record.amount === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amount'],
        message:
          'Anonymous current support must disclose its amount; anonymity is not a reason to hide the sum',
      });
    }

    // Advertising is representable but conditional: it must state how it is
    // labelled and separated from editorial content before it may be recorded.
    if (
      record.sourceKind === 'advertising' &&
      (!record.separationTerms || record.separationTerms.length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['separationTerms'],
        message:
          'Advertising requires separationTerms describing how it is identified and kept separate from editorial content',
      });
    }

    // The record's current basis must match its newest revision, and a change of
    // basis is only legitimate if it was recorded as a new revision. This is what
    // preserves the original evidentiary basis when verification improves.
    const newest = record.revisions[record.revisions.length - 1];
    if (newest && newest.basis !== record.basis) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['revisions'],
        message: `Newest revision records basis "${newest.basis}" but the record claims "${record.basis}"`,
      });
    }
    const oldest = record.revisions[0];
    if (oldest && oldest.basis !== record.basis && record.revisions.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['revisions'],
        message:
          'A change of evidentiary basis must be recorded as a new revision; the original basis is preserved',
      });
    }
  });

export type FundingContribution = z.infer<typeof FundingContributionSchema>;
