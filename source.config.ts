import { defineConfig, defineCollections, defineDocs, frontmatterSchema } from 'fumadocs-mdx/config';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { remarkMdxMermaid, remarkNpm, remarkSteps } from 'fumadocs-core/mdx-plugins';
import { z } from 'zod';
import { rehypeCliOutput } from './lib/mdx/cli-output.mjs';
import { rehypeCodeOptions } from './lib/mdx/code-options';

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema.extend({
      status: z.string().optional(),
      rfc: z.string().optional(),
    }),
    postprocess: {
      includeProcessedMarkdown: true,
    },
  },
  meta: {
    schema: metaSchema,
  },
});

export const blogPosts = defineCollections({
  type: 'doc',
  dir: 'content/blog',
  schema: frontmatterSchema.extend({
    author: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).optional(),
    image: z.string().optional(),
  }),
});

export default defineConfig({
  mdxOptions: {
    remarkPlugins: [
      remarkMdxMermaid,
      remarkSteps,
      [remarkNpm, { persist: { id: 'package-manager' } }],
    ],
    // Before rehype-code: CLI output samples are highlighted as `ansi`.
    rehypePlugins: (plugins) => [rehypeCliOutput, ...plugins],
    rehypeCodeOptions,
  },
});
