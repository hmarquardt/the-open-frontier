import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'zod';

import { ArticleFrontmatterSchema } from './schemas/article.ts';

/**
 * Editorial content collections.
 *
 * Only the Markdown body lives in the content layer. Structured research data
 * stays in `src/data/*.json` and is validated by `src/lib/corpus.ts`, because a
 * record that fails validation must break the build rather than disappear from
 * the output.
 */
const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  // Astro requires a plain object schema for collections; the refined
  // cross-field checks live in ArticleFrontmatterSchema and are asserted by
  // tests/article.test.ts against the same shape.
  schema: ArticleFrontmatterSchema.innerType().extend({
    socialImage: z
      .string()
      .regex(/^\/social\/[a-z0-9-]+\.png$/)
      .optional(),
  }),
});

export const collections = { articles };
