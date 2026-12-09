import { z } from 'zod';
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
