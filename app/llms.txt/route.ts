import { appDescription, appName, siteUrl } from '@/lib/shared';
import { getDocsIndexText } from '@/lib/source';

export const revalidate = false;

/** https://llmstxt.org: what the project is, then every docs page, linked as Markdown. */
export function GET() {
  return new Response(`# ${appName}

> ${appDescription}

Start with ${siteUrl}/agents.md: what to run, how to read the result, and where to stop for a person.
Every page below is Markdown. Put \`.md\` at the end of any docs address to get it, such as ${siteUrl}/docs/cli/validate.md.
All of them in one file: ${siteUrl}/llms-full.txt
Every release and what breaks: ${siteUrl}/changelog.md
What is proved about opentide's code, down to each contract: ${siteUrl}/proofs.md
Our talks and workshop, page by page: ${siteUrl}/presentations.md

${getDocsIndexText()}
`);
}
