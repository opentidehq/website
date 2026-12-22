import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const dynamic = 'force-static';

/** The home page for an agent: what to run, how to read the result, and where to stop. */
export const GET = async () =>
  new Response(await readFile(join(process.cwd(), 'content/agents.md'), 'utf8'), { headers: { 'Content-Type': 'text/markdown' } });
