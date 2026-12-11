import { z } from 'zod';
import { ArticleFrontmatterSchema, RightOfReplySchema } from './article.ts';
import { EvidenceRecordSchema, RecordKindSchema } from './evidence.ts';
import { ClaimSchema } from './organizations.ts';
import { EvidenceRefsSchema, IsoDateSchema, IsoDateTimeSchema, Text } from './primitives.ts';

export const StoryKey = z
  .string()
  .min(3)
  .max(72)
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
const article = ArticleFrontmatterSchema.innerType().shape;
export const Handoff = z
  .object({
    schemaVersion: z.literal(1),
    storyId: StoryKey,
    revision: z.number().int().min(1).max(9999),
    revisionNote: Text(8, 500),
    // Date precision is explicit when the source gives no time of day.
    eventAt: z.union([IsoDateSchema, IsoDateTimeSchema]),
    discoveredAt: IsoDateTimeSchema,
    category: z.enum([
      'legislation',
      'regulation',
      'finance',
      'institutional',
      'open-weight-research',
    ]),
    disposition: z.enum(['news_dispatch', 'research_investigation', 'verification_queue']),
    headline: article.title,
    slug: StoryKey,
    summary: article.description,
    epistemicNote: article.epistemicNote,
    // Each paragraph is a repository-native claim, including citations and its epistemic label.
    body: z.array(ClaimSchema).min(1).max(60),
    evidence: z.array(EvidenceRecordSchema).max(40),
    anchorEvidence: z
      .string()
      .regex(/^EV-\d{4,6}$/)
      .nullable(),
    recordUpdates: z
      .array(
        z
          .object({
            recordType: RecordKindSchema,
            recordKey: StoryKey,
            proposedChange: Text(10, 600),
            evidence: EvidenceRefsSchema,
          })
          .strict(),
      )
      .max(40),
    relatedStories: z.array(StoryKey).max(30),
    knownLimitations: z.array(Text(10, 500)).max(30),
    unresolvedQuestions: z.array(Text(10, 500)).max(30),
    adverseClaims: z.array(Text(10, 500)).max(30),
    rightOfReply: RightOfReplySchema.extend({
      note: Text(10, 400),
      recipients: z.array(Text(2, 120)).max(20),
    }).strict(),
    socialCard: z.object({ title: Text(6, 100) }).strict(),
    distributionCopy: z
      .array(z.object({ channel: Text(1, 60), text: Text(10, 1000) }).strict())
      .max(10),
    civicResponse: article.civicResponse,
    publicDisclosureConfirmed: z.literal(true),
  })
  .strict();
