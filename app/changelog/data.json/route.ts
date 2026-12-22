import { getChangelog } from '@/lib/changelog';

export const dynamic = 'force-static';

/** Every release, for the page to search and filter. It is loaded after the page, which already lists them. */
export const GET = async () => Response.json(await getChangelog());
