import { defineConfig, defineCollections, defineDocs, frontmatterSchema } from 'fumadocs-mdx/config';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { remarkMdxMermaid, remarkSteps } from 'fumadocs-core/mdx-plugins';
import { z } from 'zod';
import { rehypeCliOutput } from './lib/mdx/cli-output.mjs';
import { rehypeTideYaml } from './lib/mdx/tide-yaml.mjs';
import { rehypeCodeOptions } from './lib/mdx/code-options';

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: pageSchema.extend({
      status: z.string().optional(),
      rfc: z.string().optional(),
      version: z.coerce.string().optional(),
      schema_id: z.string().nullish(),
      // The page's old anchors, and where each one's text is now.
      moved: z.record(z.string(), z.string()).optional(),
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
  postprocess: {
    includeProcessedMarkdown: true,
  },
});

export default defineConfig({
  mdxOptions: {
    remarkPlugins: [remarkMdxMermaid, [remarkSteps, { steps: 'steps', step: 'step' }]],
    // Before rehype-code: CLI output samples are highlighted as `ansi`, opentide's objects as `tide`.
    rehypePlugins: (plugins) => [rehypeCliOutput, rehypeTideYaml, ...plugins],
    rehypeCodeOptions,
  },
});
