import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const book = defineCollection({
  loader: glob({
    base: './content',
    pattern: '*.md',
    // 01-language-overview-1.md → language-overview-1
    generateId: ({ entry }) => entry.replace(/^\d+-/, '').replace(/\.md$/, ''),
  }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    order: z.number().default(0),
    source: z.url(),
  }),
});

export const collections = { book };
