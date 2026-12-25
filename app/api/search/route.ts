import { codeUrl, plainMeaning, referenceNames } from '@/lib/diagnostics';
import { searchText, type SearchPage, type SearchSection } from '@/lib/search';
import { getReferences, referenceOf, source } from '@/lib/source';
import { getBreadcrumbItems } from 'fumadocs-core/breadcrumb';

export const revalidate = false;

/** The docs' text for `lib/search.ts`, which the search dialog loads once and scans. */
export async function GET() {
  const references = await getReferences();
  const tree = source.getPageTree();
  const pages = source.getPages().map((page): SearchPage => {
    const trail = getBreadcrumbItems(page.url, tree, { includePage: false }).flatMap(({ name }) => (typeof name === 'string' ? name : []));
    const { headings, contents } = page.data.structuredData;
    const sections: SearchSection[] = [
      { id: '', title: '', text: page.data.description ?? '' },
      ...headings.map(({ id, content }) => ({ id, title: searchText(content), text: '' })),
    ];
    const byId = new Map(sections.map((section) => [section.id, section]));
    // A page of codes lists every code, and each has its own entry below.
    if (!referenceOf(page)) {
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
      sections: referenceOf(page) ? sections.slice(0, 1) : sections.filter(({ title, text }) => title || text),
    };
  });

  const codes = referenceNames.flatMap((name) =>
    references[name].diagnostics.map(
      ({ code, meaning }): SearchPage => ({
        url: codeUrl(name, code),
        title: code,
        trail: ['CLI', name === 'lint-rules' ? 'Lint rules' : 'Diagnostic codes'],
        code: true,
        sections: [{ id: '', title: '', text: plainMeaning(meaning) }],
      }),
    ),
  );
  return Response.json([...pages, ...codes]);
}
