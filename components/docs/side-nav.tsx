'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { type NavGroup, type NavTab, tabOf } from '@/lib/docs-nav';

/** The manual's sections, over every page of it. */
export function DocsTabs({ tabs, label }: { tabs: { id: string; title: string; url: string; on: boolean }[]; label: string }) {
  const row = useRef<HTMLDivElement>(null);
  const open = tabs.find(({ on }) => on)?.id;

  // On a phone the row is wider than the screen: it starts at the section that is open.
  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>('[aria-current]');
    if (row.current && current) row.current.scrollLeft = current.offsetLeft - (row.current.clientWidth - current.offsetWidth) / 2;
  }, [open]);

  return (
    <nav className="dtabs" aria-label={label}>
      <div className="wrap" ref={row}>
        {tabs.map(({ id, title, url, on }) => (
          <Link key={id} href={url} aria-current={on ? 'true' : undefined}>
            {title}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function SideNav({ groups, label }: { groups: NavGroup[]; label: string }) {
  const pathname = usePathname().replace(/\/+$/, '');
  const nav = useRef<HTMLElement>(null);

  // A long menu opens where the reader is.
  useEffect(() => {
    const menu = nav.current;
    const current = menu?.querySelector<HTMLElement>('[aria-current]');
    if (menu && current && (current.offsetTop < menu.scrollTop || current.offsetTop > menu.scrollTop + menu.clientHeight - 80))
      menu.scrollTop = current.offsetTop - menu.clientHeight / 3;
  }, [pathname]);

  return (
    <nav className="side" ref={nav} aria-label={label} data-side-nav>
      {groups.map(({ title, items }) => (
        <div key={title}>
          <h4>{title}</h4>
          {items.map(({ name, url, code }) => (
            <Link key={url} href={url} aria-current={url === pathname ? 'page' : undefined} prefetch={false}>
              {code ? <code>{name}</code> : name}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

/** The tabs and the menu of the docs, for the page that is open. */
export function DocsMenu({ nav }: { nav: NavTab[] }) {
  const current = tabOf(nav, usePathname());
  return <DocsTabs label="Docs sections" tabs={nav.map(({ id, title, url }) => ({ id, title, url, on: id === current?.id }))} />;
}
export function DocsSide({ nav }: { nav: NavTab[] }) {
  const current = tabOf(nav, usePathname());
  return <SideNav label={current?.title ?? 'Docs'} groups={current?.groups ?? []} />;
}
