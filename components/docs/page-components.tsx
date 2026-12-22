import type { ComponentProps } from 'react';
import { diagnosticLink } from '@/components/docs/diagnostic-markdown';
import { getMDXComponents } from '@/components/mdx';
import { source } from '@/lib/source';

type Page = (typeof source)['$inferPage'];

/** A page's MDX components, with its links resolved from where the page is. */
export function pageComponents(page: Page, codes: ReadonlySet<string>) {
  const Link = diagnosticLink(codes);
  return getMDXComponents({
    a: ({ href, ...props }: ComponentProps<'a'>) => <Link href={href && source.resolveHref(href, page)} {...props} />,
  });
}
