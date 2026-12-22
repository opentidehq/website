'use client';

import { useRouter } from 'next/navigation';
import { type RefObject, useEffect, useState } from 'react';
import { agentPage, weight } from '@/lib/site/agent-page';
import { markdownAddress } from '@/lib/site/markdown-address';
import { copyText } from '@/lib/site/toast';

type Loaded = { pathname: string; markdown: string } | { pathname: string; failed: true };

/** The page as an agent reads it: a request, then its Markdown as it arrives. */
export function AgentView({ pathname, textRef }: { pathname: string; textRef: RefObject<HTMLPreElement | null> }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [share, setShare] = useState(0);
  const current = loaded?.pathname === pathname ? loaded : null;
  const markdown = current && 'markdown' in current ? current.markdown : null;

  useEffect(() => {
    const controller = new AbortController();
    fetch(markdownAddress(pathname), { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.text();
      })
      .then((body) => setLoaded({ pathname, markdown: body }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ pathname, failed: true });
      });
    return () => controller.abort();
  }, [pathname]);

  useEffect(() => {
    const pre = textRef.current;
    if (!pre || markdown === null) return;
    // Written by hand: the animation splits the text into words, and React must not own them.
    pre.innerHTML = agentPage(markdown);
    scrollTo(0, 0);
    let end: (() => void) | undefined;
    let left = false;
    void import('@/lib/motion/pour').then(({ pour }) => {
      if (!left) end = pour(pre, setShare);
    });
    return () => {
      left = true;
      end?.();
    };
  }, [markdown, textRef]);

  const { bytes, tokens } = weight(markdown ?? '');
  const size =
    share < 1
      ? `${Math.round(tokens * share).toLocaleString('en')} tokens`
      : `${(bytes / 1024).toFixed(1)} KB, about ${tokens.toLocaleString('en')} tokens`;

  return (
    <div className="mdview">
      <div className="agent-head">
        <div className="wrap">
          <b>GET {markdownAddress(pathname, true)}</b>
          <span>{markdown === null ? '' : size}</span>
          <button
            className="btn"
            type="button"
            disabled={markdown === null}
            onClick={() => void copyText(markdown ?? '', 'Copied as Markdown.')}
          >
            Copy Markdown
          </button>
          <a className="btn ghost" href="/llms.txt">
            llms.txt
          </a>
        </div>
      </div>
      <div className="wrap">
        {current && 'failed' in current && (
          <p className="mdview-none">This page has no Markdown of its own. llms.txt lists every page that has.</p>
        )}
        <pre
          ref={textRef}
          tabIndex={0}
          onClick={(event) => {
            const link = (event.target as Element).closest('a');
            const href = link?.getAttribute('href');
            if (!href?.startsWith('/') || event.metaKey || event.ctrlKey) return;
            event.preventDefault();
            router.push(href);
          }}
        />
      </div>
    </div>
  );
}
