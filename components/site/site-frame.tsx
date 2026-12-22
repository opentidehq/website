'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { onToast } from '@/lib/site/toast';
import { AgentView } from './agent-view';
import { SearchPalette } from './search-palette';
import { SiteFooter } from './site-footer';
import { MenuSheet, type Reader, SiteHeader } from './site-header';

const READ_AS = 'opentide:reader';

/** Shows this page as its Markdown, from a button anywhere on it. */
export const readAsAgent = () => window.dispatchEvent(new Event(READ_AS));

const SEARCH = 'opentide:search';

/** Opens the search, from a button anywhere on a page. */
export const openSearch = () => window.dispatchEvent(new Event(SEARCH));

function Toast() {
  const [text, setText] = useState('');
  const [on, setOn] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const stop = onToast((said) => {
      setText(said);
      setOn(true);
      clearTimeout(timer);
      timer = setTimeout(() => setOn(false), 2600);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className="toast" role="status" data-on={on ? '' : undefined}>
      {text}
    </div>
  );
}

/** What is around every page: the header, the search, the menu, the agent's view of it, and the footer. */
export function SiteFrame({ version, children }: { version: string | null; children: ReactNode }) {
  const pathname = usePathname();
  const [reader, setReader] = useState<Reader>('human');
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState(false);
  const text = useRef<HTMLPreElement>(null);
  const agent = reader === 'agent';

  const read = useCallback(async (next: Reader) => {
    if (next === 'human' && text.current) await (await import('@/lib/motion/pour')).drain(text.current);
    setReader(next);
    scrollTo(0, 0);
  }, []);

  useEffect(() => {
    document.body.toggleAttribute('data-machine', agent);
  }, [agent]);

  useEffect(() => {
    const show = () => void read('agent');
    const search = () => setSearching(true);
    const key = (event: KeyboardEvent) => {
      const typing = (event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]');
      const command = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (!command && (event.key !== '/' || typing)) return;
      event.preventDefault();
      setSearching((open) => (command ? !open : true));
    };
    addEventListener(READ_AS, show);
    addEventListener(SEARCH, search);
    addEventListener('keydown', key);
    return () => {
      removeEventListener(READ_AS, show);
      removeEventListener(SEARCH, search);
      removeEventListener('keydown', key);
    };
  }, [read]);

  return (
    <>
      <a className="skip" href="#main">
        Skip to the content
      </a>
      <SiteHeader
        version={version}
        reader={reader}
        onReader={(next) => void read(next)}
        onSearch={() => setSearching(true)}
        onMenu={() => setMenu(true)}
      />
      <main id="main" tabIndex={-1} hidden={agent}>
        {children}
      </main>
      {agent && <AgentView pathname={pathname} textRef={text} />}
      {!agent && <SiteFooter />}
      {searching && <SearchPalette onClose={() => setSearching(false)} />}
      {menu && <MenuSheet version={version} onClose={() => setMenu(false)} />}
      <Toast />
    </>
  );
}
