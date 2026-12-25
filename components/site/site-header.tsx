'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PYPI_JSON_URL, parsePypiProjectPayload } from '@/lib/pypi';
import { currentTab, library, siteTabs } from '@/lib/site/links';
import { CratesLogo, GitHubLogo, Mark, MenuIcon, OutIcon, PyPILogo, SearchIcon } from './icons';

export type Reader = 'human' | 'agent';

const outside = { target: '_blank', rel: 'noopener' };

const ways = [
  { name: 'GitHub', href: 'https://github.com/opentidehq/opentide', Logo: GitHubLogo },
  { name: 'PyPI', href: 'https://pypi.org/project/opentide/', Logo: PyPILogo },
  { name: 'crates.io', href: 'https://crates.io/crates/opentide', Logo: CratesLogo },
];

function LibraryLink() {
  return (
    <a className="lib" href={library.href} {...outside} aria-label="Library, opens in a new window" aria-describedby="library-note">
      {library.label}
      <OutIcon />
      <span className="lib-n" id="library-note" role="tooltip">
        <b>{library.title}</b>
        {library.text}
        <i>Opens in a new window.</i>
      </span>
    </a>
  );
}

type HeaderProps = {
  version: string | null;
  reader: Reader;
  onReader: (reader: Reader) => void;
  onSearch: () => void;
  onMenu: () => void;
};

export function SiteHeader({ version, reader, onReader, onSearch, onMenu }: HeaderProps) {
  const pathname = usePathname();
  const tab = currentTab(pathname);
  const section = siteTabs.find(({ href }) => href === tab);
  const [mac, setMac] = useState(false);
  const [latest, setLatest] = useState(version);
  const asked = useRef(false);
  // The build's version until someone points at the links; then PyPI's, once a visit.
  const refresh = () => {
    if (asked.current) return;
    asked.current = true;
    fetch(PYPI_JSON_URL)
      .then((answer) => (answer.ok ? answer.json() : null))
      .then((project) => setLatest((shown) => parsePypiProjectPayload(project) ?? shown))
      .catch(() => {
        // Offline or blocked: the version of the build stays.
      });
  };
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the platform is only known in the browser
  useEffect(() => setMac(/Mac|iP(hone|ad)/.test(navigator.platform)), []);

  // The bar is part of a page's blue top until that has scrolled away.
  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('[data-hero]');
    const mark = () => document.body.toggleAttribute('data-past', !!hero && hero.getBoundingClientRect().bottom < 90);
    mark();
    addEventListener('scroll', mark, { passive: true });
    return () => removeEventListener('scroll', mark);
  }, [pathname]);

  return (
    <header className="bar">
      <div className="wrap">
        <div className="brand">
          <Link className="home" href="/" aria-label="opentide home">
            <Mark />
            <span>opentide</span>
          </Link>
          {section && (
            <Link className="section" href={section.href} aria-current="true">
              {section.label.toLowerCase()}
            </Link>
          )}
        </div>
        <nav className="site-nav" aria-label="Site">
          {/* The section that is open is named beside the logo, so its tab would say it twice. */}
          {siteTabs
            .filter(({ href }) => href !== tab)
            .map(({ label, href }) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          <LibraryLink />
        </nav>
        <div className="tools">
          <div className="who" role="group" aria-label="Read this page as">
            {(['human', 'agent'] as const).map((who) => (
              <button key={who} type="button" aria-pressed={reader === who} onClick={() => onReader(who)}>
                {who === 'human' ? 'Human' : 'Agent'}
              </button>
            ))}
          </div>
          <div className="seek">
            <button className="find" type="button" aria-label="Search the docs" onClick={onSearch}>
              <SearchIcon />
              <span>Search the docs</span>
              <kbd>{mac ? '⌘ K' : 'Ctrl K'}</kbd>
            </button>
            <nav className="ways" aria-label="opentide elsewhere" onPointerEnter={refresh} onFocus={refresh}>
              {ways.map(({ name, href, Logo }) => (
                <a
                  key={name}
                  href={href}
                  {...outside}
                  aria-label={`opentide on ${name}${latest ? `, latest release ${latest}` : ''}, opens in a new window`}
                >
                  <Logo />
                  <span>
                    <b>{name}</b> {latest && <i>{latest}</i>}
                  </span>
                </a>
              ))}
            </nav>
          </div>
          <button className="icon menu" type="button" aria-label="Menu" onClick={onMenu}>
            <MenuIcon />
          </button>
        </div>
      </div>
    </header>
  );
}

/** The header's links on a small screen, with the page's own menu under them. */
export function MenuSheet({ version, onClose }: { version: string | null; onClose: () => void }) {
  const tab = currentTab(usePathname());
  const [sections, setSections] = useState('');

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the docs' menu is read from the page as it is now
    setSections(document.querySelector('[data-side-nav]')?.innerHTML ?? '');
    document.body.style.overflow = 'hidden';
    const back = document.activeElement as HTMLElement | null;
    const key = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = '';
      removeEventListener('keydown', key);
      back?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div
      className="sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      onClick={(event) => {
        if ((event.target as Element).closest('a')) onClose();
      }}
    >
      <div className="x">
        <b>Menu</b>
        <button className="btn ghost" type="button" autoFocus onClick={onClose}>
          Close
        </button>
      </div>
      <h4>Site</h4>
      {siteTabs.map(({ label, href }) => (
        <Link key={href} href={href} aria-current={href === tab ? 'true' : undefined}>
          {label}
        </Link>
      ))}
      <a href={library.href} {...outside}>
        {library.label}
      </a>
      {ways.map(({ name, href }) => (
        <a className="m-out" key={name} href={href} {...outside}>
          {name}
          <i>{version}</i>
        </a>
      ))}
      {sections && <div className="sheet-side" dangerouslySetInnerHTML={{ __html: sections }} />}
    </div>
  );
}
