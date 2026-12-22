import { diagnosticHref } from '@/lib/diagnostics';
import { rehypeCliOutput } from '@/lib/mdx/cli-output.mjs';
import { rehypeTideYaml } from '@/lib/mdx/tide-yaml.mjs';
import { rehypeCodeOptions } from '@/lib/mdx/code-options';
import { getMDXComponents } from '@/components/mdx';
import { createMarkdownRenderer } from 'fumadocs-core/content/md';
import Link from 'fumadocs-core/link';
import { rehypeCode, remarkGfm, remarkHeading } from 'fumadocs-core/mdx-plugins';
import type { ComponentProps, FC, ReactNode } from 'react';

// A code's text is cut from its page's source, so it is rendered here with the plugins that page gets in `source.config.ts`.
const { MarkdownServer } = createMarkdownRenderer({
  remarkPlugins: [remarkGfm, remarkHeading],
  rehypePlugins: [rehypeCliOutput, rehypeTideYaml, [rehypeCode, rehypeCodeOptions]],
});

/** The site's link, with `/docs/cli/diagnostics/#<code>` taken to the code's own page. */
export function diagnosticLink(codes: ReadonlySet<string>): FC<ComponentProps<'a'>> {
  return function DiagnosticLink({ href, ...props }) {
    return <Link href={href && diagnosticHref(href, codes)} {...props} />;
  };
}

const Inline = ({ children }: { children?: ReactNode }) => <>{children}</>;

/** Markdown from the diagnostics page. `inline` leaves out the paragraph around a single line. */
export function DiagnosticMarkdown({ children, codes, inline }: { children: string; codes: ReadonlySet<string>; inline?: boolean }) {
  const components = getMDXComponents({ a: diagnosticLink(codes), ...(inline && { p: Inline }) });
  return <MarkdownServer components={components as ComponentProps<typeof MarkdownServer>['components']}>{children}</MarkdownServer>;
}
