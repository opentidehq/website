import type { ReactNode } from 'react';
import { DocsMenu, SideNav } from '@/components/docs/side-nav';
import { diagnosticFamilies, diagnosticsRoute, diagnosticUrl } from '@/lib/diagnostics';
import { docsNav } from '@/lib/docs-nav';
import { getDiagnostics, source } from '@/lib/source';

type Props = { children: ReactNode; params: Promise<{ code: string }> };

/**
 * A code's page lists the codes of its family beside it, not the whole manual: the menu is in the
 * HTML of every page that shows it, and there are hundreds of these.
 */
export default async function Layout({ children, params }: Props) {
  const { code } = await params;
  const { diagnostics } = await getDiagnostics();
  const family = diagnosticFamilies(diagnostics).find((candidate) => candidate.diagnostics.some((diagnostic) => diagnostic.code === code));
  const prefix = `${family?.name}_`;
  const groups = [
    { title: 'Error codes', items: [{ name: 'All codes', url: diagnosticsRoute }] },
    {
      title: family?.name ?? 'Codes',
      items: (family?.diagnostics ?? []).map((diagnostic) => ({
        name: diagnostic.code.startsWith(prefix) ? diagnostic.code.slice(prefix.length) : diagnostic.code,
        url: diagnosticUrl(diagnostic.code).replace(/\/$/, ''),
        code: true,
      })),
    },
  ];
  const tabs = docsNav(source.getPageTree()).map((tab) => ({ ...tab, groups: [] }));

  return (
    <>
      <DocsMenu nav={tabs} />
      <div className="docs wrap">
        <SideNav groups={groups} label="Error codes" />
        {children}
      </div>
    </>
  );
}
