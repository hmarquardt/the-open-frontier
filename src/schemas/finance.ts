import { z } from 'zod';
import {
  EntityIdSchema,
  EvidenceRefsSchema,
  IsoDateSchema,
  RevisionTrailSchema,
  Text,
} from './primitives.ts';

/**
 * Money records.
 *
 * Two rules keep these honest:
 *
 *  - **`amount` is `null` when the figure is not published**, with a mandatory
 *    `amountNote` explaining the gap. Zero is not used as a stand-in for
 *    unknown, because "they gave nothing" and "we could not find it" are
 *    different findings.
 *  - **Fiscal periods are explicit.** A disclosure without a period cannot be
 *    compared to anything, so the schema refuses to store one.
 */

export const AmountSchema = z
  .object({
    label: Text(2, 160),
    /** USD-normalised value. `null` means "not disclosed", never zero. */
    amount: z.number().min(0).nullable(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/, 'ISO-4217 code, e.g. USD')
      .default('USD'),
    category: z.enum([
      'lobbying',
      'grant',
      'investment',
      'donation',
      'contract',
      'compensation',
      'revenue',
      'expense',
      'other',
    ]),
    /** Required when `amount` is null. */
    amountNote: Text(8, 300).optional(),
  })
  .strict()
  .superRefine((amount, ctx) => {
    if (amount.amount === null && !amount.amountNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountNote'],
        message: 'Explain why the amount is not disclosed instead of leaving it blank',
      });
    }
    if (amount.amount !== null && amount.amountNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountNote'],
        message: 'amountNote only applies when the amount is undisclosed',
      });
    }
  });

export const FinancialDisclosureSchema = z
  .object({
    id: EntityIdSchema,
    subjectKind: z.enum(['organization', 'person']),
    subjectId: EntityIdSchema,
    disclosureType: z.enum([
      'form_990',
      'sec_filing',
      'state_lobbying_report',
      'federal_lobbying_report',
      'annual_report',
      'campaign_finance',
      'other',
    ]),
    periodStart: IsoDateSchema,
    periodEnd: IsoDateSchema,
    filedDate: IsoDateSchema.optional(),
    amounts: z.array(AmountSchema).min(1),
    /** Where the filing itself can be read; distinct from citing articles about it. */
    filingUrl: z.string().url().optional(),
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((disclosure, ctx) => {
    if (disclosure.periodEnd < disclosure.periodStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['periodEnd'],
        message: 'The reporting period ends before it starts',
      });
    }
    if (disclosure.filedDate && disclosure.filedDate < disclosure.periodEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['filedDate'],
        message: 'A filing cannot be submitted before the period it covers ends',
      });
    }
  });

export type FinancialDisclosure = z.infer<typeof FinancialDisclosureSchema>;

export const GrantInstrumentSchema = z.enum([
  'grant',
  'equity_investment',
  'convertible_note',
  'donation',
  'sponsorship',
  'prize',
  'in_kind_support',
]);

export const GrantInvestmentSchema = z
  .object({
    id: EntityIdSchema,
    funderId: EntityIdSchema,
    recipientId: EntityIdSchema,
    instrument: GrantInstrumentSchema,
    amount: z.number().min(0).nullable(),
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/, 'ISO-4217 code, e.g. USD')
      .default('USD'),
    announcedDate: IsoDateSchema,
    /** Stated purpose in neutral terms. Motivation is not asserted here. */
    purpose: Text(10, 500),
    /** Required when `amount` is null. */
    amountNote: Text(8, 300).optional(),
    evidence: EvidenceRefsSchema,
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((grant, ctx) => {
    if (grant.funderId === grant.recipientId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recipientId'],
        message: 'A funder cannot be its own recipient',
      });
    }
    if (grant.amount === null && !grant.amountNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountNote'],
        message: 'Say that the amount is undisclosed rather than implying zero',
      });
    }
    if (grant.amount !== null && grant.amountNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amountNote'],
        message: 'amountNote only applies when the amount is undisclosed',
      });
    }
  });

export type GrantInvestment = z.infer<typeof GrantInvestmentSchema>;
