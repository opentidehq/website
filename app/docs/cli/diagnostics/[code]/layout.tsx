import { baseOptions } from '@/lib/layout.shared';
import { diagnosticFamilies, diagnosticsRoute, diagnosticUrl } from '@/lib/diagnostics';
import { getDiagnostics } from '@/lib/source';
import { DocsRootSwitcher } from '@/components/docs/docs-root-switcher';
import type { Root } from 'fumadocs-core/page-tree';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';

/**
 * A code's page lists the codes of its family beside it, not the whole manual: the docs' tree is
 * in the HTML of every page that shows it, and there are hundreds of these.
 */
export default async function Layout({ children, params }: LayoutProps<'/docs/cli/diagnostics/[code]'>) {
  const { code } = await params;
  const { diagnostics } = await getDiagnostics();
  const family = diagnosticFamilies(diagnostics).find((candidate) => candidate.diagnostics.some((diagnostic) => diagnostic.code === code));
  const tree: Root = {
    $id: 'diagnostics',
    name: 'Diagnostic codes',
    children: [
      { type: 'page', name: 'All codes', url: diagnosticsRoute },
      { type: 'separator', name: family?.name ?? 'Codes' },
      ...(family?.diagnostics ?? []).map((diagnostic) => ({
        type: 'page' as const,
        name: diagnostic.code.startsWith(`${family?.name}_`) ? diagnostic.code.slice(`${family?.name}_`.length) : diagnostic.code,
        url: diagnosticUrl(diagnostic.code),
      })),
    ],
  };

  return (
    <DocsLayout tree={tree} {...baseOptions('docs')} tabs={false} sidebar={{ banner: <DocsRootSwitcher />, prefetch: false }}>
      {children}
    </DocsLayout>
  );
}
