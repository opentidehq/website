'use client';
import { createSearch, type Piece, type SearchPage } from '@/lib/search';
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from 'fumadocs-ui/components/dialog/search';
import { useDocsSearch, type SearchClient } from 'fumadocs-core/search/client';
import type { ReactSortedResult } from 'fumadocs-core/search';

let index: Promise<ReturnType<typeof createSearch>> | undefined;

/** The docs' text, loaded at the first search and kept. A failed load is tried again. */
function loadIndex() {
  index ??= fetch('/api/search')
    .then((response) => {
      if (!response.ok) throw new Error(`/api/search answered ${response.status}`);
      return response.json() as Promise<SearchPage[]>;
    })
    .then(createSearch)
    .catch((error: unknown) => {
      index = undefined;
      throw error;
    });
  return index;
}

function Marked({ pieces }: { pieces: Piece[] }) {
  return pieces.map(([text, hit], at) => (hit ? <mark key={at}>{text}</mark> : text));
}

function Entry({ title, text }: { title: Piece[]; text: Piece[] }) {
  return (
    <span className="block [overflow-wrap:anywhere] [&_mark]:bg-transparent [&_mark]:text-fd-primary [&_mark]:underline [&_mark]:underline-offset-2">
      <Marked pieces={title} />
      {text.length > 0 ? (
        <span className="mt-0.5 block font-normal text-fd-muted-foreground">
          <Marked pieces={text} />
        </span>
      ) : null}
    </span>
  );
}

async function find(query: string): Promise<ReactSortedResult[]> {
  const search = await loadIndex();
  return search(query).flatMap((page) => [
    { id: page.url, url: page.url, type: 'page' as const, breadcrumbs: page.trail, content: <Entry title={page.title} text={page.text} /> },
    ...page.sections.map((section) => ({
      id: section.url,
      url: section.url,
      type: 'heading' as const,
      content: <Entry title={section.title} text={section.text} />,
    })),
  ]);
}

// Fumadocs types a client's results as Markdown strings, and its list renders nodes as well.
const client = { deps: [], search: find } as unknown as SearchClient;

export default function DefaultSearchDialog(props: SharedProps) {
  const { search, setSearch, query } = useDocsSearch({ client });

  return (
    <SearchDialog search={search} onSearchChange={setSearch} isLoading={query.isLoading} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput placeholder="Search, or paste an error" />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList items={query.data !== 'empty' ? query.data : null} />
      </SearchDialogContent>
    </SearchDialog>
  );
}
