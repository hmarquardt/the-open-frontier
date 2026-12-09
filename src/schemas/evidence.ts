import { z } from 'zod';
import {
  EvidenceIdSchema,
  HttpsUrlSchema,
  IsoDateSchema,
  RevisionTrailSchema,
  Text,
  VerificationStatusSchema,
} from './primitives.ts';

/**
 * Evidence records are the atomic unit of this project. Every claim, relationship
 * and statistic elsewhere in the corpus resolves to one or more of these.
 *
 * Design decisions worth defending in review:
 *
 *  - **Tier is derived from `kind`, never asserted.** A record cannot claim to be
 *    primary while being a news report, so "primary" stops being a free-text
 *    compliment and becomes a property of the artefact itself.
 *  - **`social_media_post` can never be `verified_primary`.** Owner-supplied
 *    screenshots, threads and summaries are captured as evidence of *what was
 *    said*, never as proof of *what is true*. The schema rejects the attempt.
 *  - **Retractions stay in the corpus.** A retracted record is retained with a
 *    `retractionNote` so downstream citations keep resolving, matching the
 *    corrections policy.
 */

/** Every record family that an evidence item can be attached to. */
export const RecordKindSchema = z.enum([
  'organization',
  'person',
  'legislation',
  'corporate_policy',
  'financial_disclosure',
  'grant_or_investment',
  'relationship',
  'research_restriction',
  'regulatory_event',
  'funding_contribution',
  'article',
  'dossier_item',
]);
export type RecordKind = z.infer<typeof RecordKindSchema>;

export const EvidenceKindSchema = z.enum([
  'primary_document',
  'public_record',
  'regulatory_filing',
  'financial_disclosure',
  'corporate_statement',
  'legal_filing',
  'dataset',
  'interview_transcript',
  'news_report',
  'social_media_post',
  'other',
]);
export type EvidenceKind = z.infer<typeof EvidenceKindSchema>;

export type EvidenceTier = 'primary' | 'secondary';

const PRIMARY_KINDS: ReadonlySet<EvidenceKind> = new Set<EvidenceKind>([
  'primary_document',
  'public_record',
  'regulatory_filing',
  'financial_disclosure',
  'corporate_statement',
  'legal_filing',
  'dataset',
  'interview_transcript',
]);

/** Single source of truth for the primary/secondary distinction. */
export const tierForKind = (kind: EvidenceKind): EvidenceTier =>
  PRIMARY_KINDS.has(kind) ? 'primary' : 'secondary';

export const RelatedRecordSchema = z
  .object({
    recordType: RecordKindSchema,
    /** Stable id of the referenced record (entity id, `EV-…`, or article slug). */
    id: z.string().min(2).max(80),
  })
  .strict();

export const EvidenceRecordSchema = z
  .object({
    /** Permanent citation key. Never reused, never renumbered. */
    id: EvidenceIdSchema,
    title: Text(4, 300),
    kind: EvidenceKindSchema,
    /** Publishing organization or individual, not the hosting platform. */
    publisher: Text(2, 200),
    sourceUrl: HttpsUrlSchema,
    /** Date the source itself was published or issued. Omitted only when undiscoverable. */
    publicationDate: IsoDateSchema.optional(),
    /** Date we retrieved it. Required: an undated retrieval is unreproducible. */
    retrievalDate: IsoDateSchema,
    /** Verbatim excerpt. Kept short and exact; paraphrase belongs in `summary`. */
    quote: Text(8, 700).optional(),
    /** Neutral factual summary of what the source establishes. */
    summary: Text(20, 1200),
    verificationStatus: VerificationStatusSchema,
    /** Free-text note on how the source was checked, e.g. "read in full, PDF archived". */
    verificationNote: Text(8, 600).optional(),
    /** Archived or mirrored copy, used when the original may change or disappear. */
    archiveUrl: HttpsUrlSchema.optional(),
    language: z
      .string()
      .regex(/^[a-z]{2}(?:-[A-Z]{2})?$/, 'BCP-47 style, e.g. en or en-US')
      .default('en'),
    /** True when the underlying source sits behind a paywall or login. */
    accessRestricted: z.boolean().default(false),
    relatedRecords: z.array(RelatedRecordSchema).default([]),
    /** Required when `verificationStatus` is `retracted`. */
    retractionNote: Text(8, 600).optional(),
    revisions: RevisionTrailSchema,
  })
  .strict()
  .superRefine((record, ctx) => {
    const tier = tierForKind(record.kind);

    if (record.verificationStatus === 'verified_primary' && tier !== 'primary') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationStatus'],
        message: `A "${record.kind}" source cannot be verified_primary; it is a secondary source`,
      });
    }

    if (
      record.kind === 'social_media_post' &&
      record.verificationStatus === 'verified_primary'
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verificationStatus'],
        message:
          'Social media posts may document that something was said, never verify that it is true',
      });
    }

    if (record.verificationStatus === 'retracted' && !record.retractionNote) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['retractionNote'],
        message: 'A retracted record must state why it was retracted',
      });
    }

    if (record.retractionNote && record.verificationStatus !== 'retracted') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['retractionNote'],
        message: 'retractionNote is only meaningful when verificationStatus is retracted',
      });
    }

    if (record.publicationDate && record.publicationDate > record.retrievalDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['publicationDate'],
        message: 'Cannot retrieve a source before it was published',
      });
    }

    const lastRevision = record.revisions[record.revisions.length - 1];
    if (lastRevision && lastRevision.date < record.retrievalDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['revisions'],
        message: 'The newest revision cannot predate the retrieval date',
      });
    }
  });

export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;
