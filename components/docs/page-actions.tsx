'use client';

import { readAsAgent } from '@/components/site/site-frame';
import { markdownAddress } from '@/lib/site/markdown-address';
import { copyText, toast } from '@/lib/site/toast';

/** What a reader can do with a page's Markdown: take it, look at it, fetch it. */
export function PageActions({ url, edit }: { url: string; edit?: string }) {
  async function copy() {
    const response = await fetch(markdownAddress(url));
    if (!response.ok) return toast('The Markdown could not be loaded. Try again.');
    await copyText(await response.text(), 'Copied as Markdown.');
  }
  return (
    <div className="acts">
      <button type="button" onClick={() => void copy()}>
        Copy page
      </button>
      <button type="button" onClick={readAsAgent}>
        View as Markdown
      </button>
      {edit && (
        <a href={edit} target="_blank" rel="noopener">
          Edit on GitHub
        </a>
      )}
      <code>{markdownAddress(url, true)}</code>
    </div>
  );
}
