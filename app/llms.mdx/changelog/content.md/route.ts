import { changelogMarkdown, getChangelog } from '@/lib/changelog';
import { links } from '@/lib/docs-markdown';
import { siteUrl } from '@/lib/shared';

export const dynamic = 'force-static';

export const GET = async () =>
  new Response(links(`# Changelog\n\n${changelogMarkdown(await getChangelog())}\n`, siteUrl), {
    headers: { 'Content-Type': 'text/markdown' },
  });
