import { links } from '@/lib/docs-markdown';
import { appDescription, appName, siteUrl } from '@/lib/shared';
import { source } from '@/lib/source';
import { llms } from 'fumadocs-core/source';

export const revalidate = false;

/** https://llmstxt.org: what the project is, then every docs page, linked as Markdown. */
export function GET() {
  const pages = llms(source).index().replace(/^# .*\n+/, '');

  return new Response(`# ${appName}

> ${appDescription}

Every page below is Markdown. Put \`.md\` at the end of any docs address to get it, such as ${siteUrl}/docs/cli/validate.md.
All of them in one file: ${siteUrl}/llms-full.txt

${links(pages, siteUrl)}
`);
}
