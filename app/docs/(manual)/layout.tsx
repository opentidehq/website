import type { ReactNode } from 'react';
import { DocsMenu, DocsSide } from '@/components/docs/side-nav';
import { docsNav } from '@/lib/docs-nav';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  const nav = docsNav(source.getPageTree());
  return (
    <>
      <DocsMenu nav={nav} />
      <div className="docs wrap">
        <DocsSide nav={nav} />
        {children}
      </div>
    </>
  );
}
