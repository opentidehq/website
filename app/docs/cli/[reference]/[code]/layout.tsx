import type { ReactNode } from 'react';
import { DocsMenu, SideNav } from '@/components/docs/side-nav';
import { codeUrl, diagnosticFamilies, referenceNames, referenceRoute } from '@/lib/diagnostics';
import { docsNav } from '@/lib/docs-nav';
import { getReferences, source } from '@/lib/source';

type Props = { children: ReactNode; params: Promise<{ reference: string; code: string }> };

const NAMES = { diagnostics: { title: 'Error codes', all: 'All codes' }, 'lint-rules': { title: 'Lint rules', all: 'All lints' } };

/**
 * A code's page lists the codes of its family beside it, not the whole manual: the menu is in the
 * HTML of every page that shows it, and there are hundreds of these.
 */
export default async function Layout({ children, params }: Props) {
  const { reference, code } = await params;
  const name = referenceNames.find((candidate) => candidate === reference) ?? 'diagnostics';
  const { diagnostics } = (await getReferences())[name];
  const family = diagnosticFamilies(diagnostics).find((candidate) => candidate.diagnostics.some((diagnostic) => diagnostic.code === code));
  const prefix = `${family?.name}_`;
  const { title, all } = NAMES[name];
  const groups = [
    { title, items: [{ name: all, url: referenceRoute(name) }] },
    {
      title: family?.name ?? 'Codes',
      items: (family?.diagnostics ?? []).map((diagnostic) => ({
        name: diagnostic.code.startsWith(prefix) ? diagnostic.code.slice(prefix.length) : diagnostic.code,
        url: codeUrl(name, diagnostic.code).replace(/\/$/, ''),
        code: true,
      })),
    },
  ].filter(({ items }) => items.length > 0);
  const tabs = docsNav(source.getPageTree()).map((tab) => ({ ...tab, groups: [] }));

  return (
    <>
      <DocsMenu nav={tabs} />
      <div className="docs wrap">
        <SideNav groups={groups} label={title} />
        {children}
      </div>
    </>
  );
}
