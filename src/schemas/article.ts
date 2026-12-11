import { z } from 'zod';
import { CivicResponseSchema } from './civic.ts';
import { EvidenceIdSchema, IsoDateSchema, Text } from './primitives.ts';

/**
 * Frontmatter schema for Markdown editorial content.
 *
 * Articles are the only place the publication speaks in its own voice, so the
 * frontmatter forces that voice to declare itself: `section` names the register
 * (news analysis vs. declared position vs. briefing), and `epistemicNote`
 * requires an explicit statement of what in the piece is interpretation.
 *
 * `draft` defaults to **true**. A new Markdown file is unpublished until someone
 * deliberately flips it, which makes accidental publication the hard path.
 */
export const ArticleSectionSchema = z.enum([
  'statement',
  'analysis',
  'briefing',
  'methodology',
  'correction',
]);

export const PublicationStatusSchema = z.enum([
  'ready_for_owner_review',
  'pending_verification',
  'pending_right_of_reply',
  'continuing_investigation',
]);

/**
 * Right of reply is required for materially adverse *evidenced* claims, not for
 * every mention of an organisation. `required: false` is a positive finding that
 * the policy test was applied and not met, not an omission.
 */
export const RightOfReplySchema = z
  .object({
    required: z.boolean(),
    recipients: z.array(z.string().min(2).max(120)).default([]),
    status: z.enum(['not_required', 'draft_prepared', 'sent', 'responded', 'declined']),
    note: z.string().max(400).optional(),
  })
  .strict();

export type PublicationStatus = z.infer<typeof PublicationStatusSchema>;

export const ArticleFrontmatterSchema = z
  .object({
    title: Text(6, 160),
    /** 40-320 characters, matching the site-wide metadata standard. */
    description: Text(40, 320),
    pubDate: IsoDateSchema,
    updatedDate: IsoDateSchema.optional(),
    section: ArticleSectionSchema,
    author: Text(2, 120),
    /** Who, if anyone, reviewed the piece before publication. */
    reviewedBy: Text(2, 120).optional(),
    /** Required: names what in the article is interpretation rather than evidence. */
    epistemicNote: Text(40, 600),
    /** Evidence records cited by this article. */
    sources: z.array(EvidenceIdSchema).default([]),
    /** Optional bespoke 1200x630 card; falls back to the site default. */
    socialImage: z
      .string()
      .regex(/^\/social\/[a-z0-9-]+\.png$/)
      .optional(),
    draft: z.boolean().default(true),
    /**
     * Editorial clearance. Deliberately *not* called "approved": clearance by the
     * desk is not authorisation by the owner, and nothing here may be read as the
     * latter. Only `ready_for_owner_review` material is eligible for a build.
     */
    publicationStatus: PublicationStatusSchema.default('pending_verification'),
    /** Facts the article cannot yet establish, stated on the record. */
    knownLimitations: z.array(z.string().min(10).max(500)).default([]),
    /** Claims in the article that are adverse to an identified institution. */
    adverseClaims: z.array(z.string().min(10).max(500)).default([]),
    /** Corrections still owed before the piece is finished. */
    remainingCorrections: z.array(z.string().min(10).max(500)).default([]),
    rightOfReply: RightOfReplySchema.optional(),
    civicResponse: CivicResponseSchema.optional(),
  })
  .strict()
  .superRefine((front, ctx) => {
    if (front.updatedDate && front.updatedDate < front.pubDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['updatedDate'],
        message: 'updatedDate cannot precede pubDate',
      });
    }
  });

export type ArticleFrontmatter = z.infer<typeof ArticleFrontmatterSchema>;
