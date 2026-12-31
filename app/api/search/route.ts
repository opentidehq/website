import { diagnosticUrl, plainMeaning } from '@/lib/diagnostics';
import { searchText, type SearchPage, type SearchSection } from '@/lib/search';
import { crateUrl, getProofs } from '@/lib/proofs/data';
import { plain } from '@/lib/proofs/html';
import { getDiagnostics, isDiagnosticsPage, source } from '@/lib/source';
import { getBreadcrumbItems } from 'fumadocs-core/breadcrumb';

export const revalidate = false;

/** The docs' text for `lib/search.ts`, which the search dialog loads once and scans. */
export async function GET() {
  const { diagnostics } = await getDiagnostics();
  const tree = source.getPageTree();
  const pages = source.getPages().map((page): SearchPage => {
    const trail = getBreadcrumbItems(page.url, tree, { includePage: false }).flatMap(({ name }) => (typeof name === 'string' ? name : []));
    const { headings, contents } = page.data.structuredData;
    const sections: SearchSection[] = [
      { id: '', title: '', text: page.data.description ?? '' },
      ...headings.map(({ id, content }) => ({ id, title: searchText(content), text: '' })),
    ];
    const byId = new Map(sections.map((section) => [section.id, section]));
    // The codes' page lists every code, and each has its own entry below.
    if (!isDiagnosticsPage(page)) {
      for (const { heading, content } of contents) {
        const section = byId.get(heading ?? '');
        const text = searchText(content);
        if (section && text) section.text += section.text ? `\n${text}` : text;
      }
    }
    return {
      url: page.url,
      title: page.data.title,
      trail,
      sections: isDiagnosticsPage(page) ? sections.slice(0, 1) : sections.filter(({ title, text }) => title || text),
    };
  });

  const codes = diagnostics.map(
    ({ code, meaning }): SearchPage => ({
      url: diagnosticUrl(code),
      title: code,
      trail: ['CLI', 'Diagnostic codes'],
      code: true,
      sections: [{ id: '', title: '', text: plainMeaning(meaning) }],
    }),
  );
  const proofs = getProofs();
  const proved = (proofs?.crates ?? []).flatMap(({ id, title, about }, crate): SearchPage[] => {
    const own = proofs?.proofs.filter(({ crates }) => crates[0] === crate) ?? [];
    return own.length
      ? [
          {
            url: crateUrl(id),
            title: `Proofs: ${title}`,
            trail: ['Proofs'],
            sections: [{ id: '', title: '', text: [about, ...own.map(({ says, rest }) => plain(`${says} ${rest}`).replace(/\s+/g, ' ').trim())].join('\n') }],
          },
        ]
      : [];
  });
  return Response.json([...pages, ...codes, ...proved]);
}
