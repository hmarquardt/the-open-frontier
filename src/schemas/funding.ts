import { z } from 'zod';
import {
  EntityIdSchema,
  EvidenceIdSchema,
  IsoDateSchema,
  RevisionTrailSchema,
  Text,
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
    evidence: z.array(EvidenceIdSchema).default([]),
    revisions: RevisionTrailSchema,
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
  });

export type FundingContribution = z.infer<typeof FundingContributionSchema>;
