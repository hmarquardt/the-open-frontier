import { z } from 'zod';
import { RecordKindSchema } from './evidence.ts';
import { ClaimSchema } from './organizations.ts';
import {
  EntityIdSchema,
  EvidenceIdSchema,
  HttpsUrlSchema,
  IsoDateSchema,
  Text,
} from './primitives.ts';

/**
 * A dossier work item: a declared line of inquiry, not a finding.
 *
 * Dossier items exist so the project can publish *what it is looking into* and
 * *what it has not yet established* without implying results. `status` is a
 * statement about our research progress, never about the subject.
 *
 * `counterEvidenceNote` is required on every item. An inquiry that cannot name
 * the evidence that would disprove it is not research, it is advocacy.
 */
export const DossierItemSchema = z
  .object({
    id: EntityIdSchema,
    sequence: z.number().int().min(1).max(99),
    title: Text(6, 200),
    /** Why this line of inquiry matters to the publication's stated purpose. */
    rationale: Text(20, 900),
    status: z.enum(['not_started', 'collecting', 'documented']),
    questions: z.array(Text(10, 400)).min(1),
    /** Record families this item is expected to produce. */
    recordTypes: z.array(RecordKindSchema).min(1),
    claims: z.array(ClaimSchema).default([]),
    /** The evidence that would falsify or weaken the working hypothesis. */
    counterEvidenceNote: Text(20, 600),
    evidence: z.array(EvidenceIdSchema).default([]),
    lastReviewed: IsoDateSchema,
    /** True when the item was named in the owner's preliminary research brief. */
    originatedWithOwner: z.boolean().default(true),
  })
  .strict()
  .superRefine((item, ctx) => {
    if (item.status === 'documented' && item.evidence.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['evidence'],
        message: 'An item cannot be marked documented without evidence',
      });
    }
    const hypothesisWithoutSettlingTest = item.claims.some(
      (claim) =>
        (claim.claimType === 'research_hypothesis' || claim.claimType === 'unknown') &&
        !claim.testNote,
    );
    if (hypothesisWithoutSettlingTest) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['claims'],
        message: 'Every hypothesis or unknown must state what would settle it',
      });
    }
  });

export type DossierItem = z.infer<typeof DossierItemSchema>;

/**
 * The source registry: a standing assessment of publishers we rely on.
 *
 * Registering a publisher is not endorsement. `limits` records what a source
 * cannot establish, so a filing's self-reported figures are never treated as an
 * independent finding.
 */
export const SourceRegistryEntrySchema = z
  .object({
    id: EntityIdSchema,
    publisher: Text(2, 200),
    domain: z
      .string()
      .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Expected a bare hostname such as example.gov'),
    category: z.enum([
      'government_record',
      'legislature',
      'regulator',
      'court',
      'corporate_disclosure',
      'corporate_primary',
      'nonprofit_filing',
      'academic',
      'journalism',
      'advocacy',
      'technical_documentation',
      'other',
    ]),
    tier: z.enum(['primary', 'secondary']),
    /** What this source is authoritative for. */
    useFor: Text(10, 400),
    /** What it cannot establish on its own. */
    limits: Text(10, 400),
    accessNotes: Text(4, 300).optional(),
    url: HttpsUrlSchema.optional(),
  })
  .strict();

export type SourceRegistryEntry = z.infer<typeof SourceRegistryEntrySchema>;
