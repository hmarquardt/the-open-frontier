import { z } from 'zod';

/**
 * Shared schema primitives for The Open Frontier research corpus.
 *
 * These types carry the project's epistemic discipline. Two rules are structural
 * rather than editorial:
 *
 *  1. Every claim must be labelled with one of a **closed** set of claim types
 *     (`ClaimType`). There is no "miscellaneous" bucket, so an unlabelled
 *     assertion cannot be represented in the data at all.
 *  2. Every record carries a **revision trail** whose first entry is revision 1
 *     and whose numbers increase by one. Changing a record without recording the
 *     change is therefore a validation failure, not a style question.
 */

/** `YYYY-MM-DD`. */
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** RFC 3339 UTC instant, second or millisecond precision, e.g. `2026-12-09T00:50:38Z`. */
export const ISO_DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

const isRealCalendarDate = (value: string): boolean => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Rejects roll-over dates such as 2026-02-31 that JS would silently accept.
  return parsed.toISOString().slice(0, 10) === value;
};

export const IsoDateSchema = z
  .string()
  .regex(ISO_DATE_PATTERN, 'Expected a calendar date in YYYY-MM-DD form')
  .refine(isRealCalendarDate, 'Expected a real calendar date');

export const IsoDateTimeSchema = z
  .string()
  .regex(ISO_DATE_TIME_PATTERN, 'Expected a UTC instant in YYYY-MM-DDTHH:MM:SSZ form')
  .refine(
    (value) => !Number.isNaN(new Date(value).getTime()),
    'Expected a parseable UTC instant',
  );

/**
 * Stable entity identifier. Lowercase slug, assigned once and never reused or
 * renamed, because other records and published URLs point at it.
 */
export const EntityIdSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,7}$/,
    'Expected a stable slug id (lowercase, hyphen separated)',
  );

/**
 * Stable evidence identifier, e.g. `EV-0001`. Opaque and permanent: it is the
 * citation key used by every other record, by article footnotes, and by the
 * published corrections log.
 */
export const EvidenceIdSchema = z
  .string()
  .regex(/^EV-\d{4,6}$/, 'Expected an evidence id such as EV-0001');

/** HTTPS URL pinned to an absolute address. Plain `http` is rejected. */
export const HttpsUrlSchema = z
  .string()
  .url()
  .refine((value) => value.startsWith('https://'), 'Sources must use https://');

/**
 * The honest status of a claim. Deliberately unordered and non-hierarchical:
 * `attributed` is not a weaker `verified`, it is a different kind of statement.
 */
export const ClaimTypeSchema = z.enum([
  /** Confirmed directly against a primary document or record we have read. */
  'verified_fact',
  /** A person or institution said this. We report that they said it. */
  'attributed_statement',
  /** Credible sources conflict, or the claim is contested by a named party. */
  'disputed_claim',
  /** Our stated analytical conjecture, offered to be tested. */
  'research_hypothesis',
  /** Editorial judgement or framing, explicitly ours. */
  'editorial_interpretation',
  /** Materially unknown, uncollected, or unverifiable at time of publication. */
  'unknown',
]);
export type ClaimType = z.infer<typeof ClaimTypeSchema>;

/**
 * How far a source has been checked. Kept separate from `ClaimType`: a document
 * can be independently verified while the claim drawn from it remains disputed.
 */
export const VerificationStatusSchema = z.enum([
  'verified_primary',
  'verified_secondary',
  'attributed',
  'disputed',
  'unverified',
  'retracted',
]);
export type VerificationStatus = z.infer<typeof VerificationStatusSchema>;

/**
 * Corroboration level. `single_secondary_source` is an explicitly weak state and
 * cannot support a `documented` assertion elsewhere in the corpus.
 */
export const CorroborationSchema = z.enum([
  'primary_document',
  'multiple_independent_sources',
  'single_secondary_source',
]);

export const RevisionSchema = z
  .object({
    revision: z.number().int().min(1),
    date: IsoDateSchema,
    summary: z.string().min(8).max(600),
    /** Optional status at the time; lets a record show its own verification history. */
    verificationStatus: VerificationStatusSchema.optional(),
  })
  .strict();

export type Revision = z.infer<typeof RevisionSchema>;

/** A revision trail must start at 1 and increase by exactly one. */
export interface RevisionLike {
  revision: number;
  date: string;
}

/**
 * Shared revision-trail checks.
 *
 * Exported so domain-specific trail schemas (the funding registry records the
 * evidentiary basis in force at each revision) can reuse exactly these rules
 * rather than reimplementing them.
 */
export const applyRevisionTrailChecks = (
  trail: readonly RevisionLike[],
  ctx: z.RefinementCtx,
): void => {
  trail.forEach((entry, index) => {
    const expected = index + 1;
    if (entry.revision !== expected) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'revision'],
        message: `Expected revision ${expected}, found ${entry.revision}`,
      });
    }
    const previous = trail[index - 1];
    if (previous && entry.date < previous.date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [index, 'date'],
        message: 'Revision dates must not move backwards',
      });
    }
  });
};

export const RevisionTrailSchema = z
  .array(RevisionSchema)
  .min(1, 'Every record needs at least one revision entry')
  .superRefine(applyRevisionTrailChecks);

/** Non-empty citation list: at least one evidence record must support a claim. */
export const EvidenceRefsSchema = z
  .array(EvidenceIdSchema)
  .min(1, 'At least one evidence record is required')
  .superRefine((refs, ctx) => {
    const seen = new Set<string>();
    refs.forEach((ref, index) => {
      if (seen.has(ref)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index],
          message: `Duplicate evidence reference ${ref}`,
        });
      }
      seen.add(ref);
    });
  });

/** Trimmed, non-empty display string with a length ceiling. */
export const Text = (min: number, max: number) => z.string().trim().min(min).max(max);
