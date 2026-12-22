import Link from 'fumadocs-core/link';
import type { MDXComponents } from 'mdx/types';
import { RfcBanner } from '@/components/docs/rfc-banner';
import { RfcIndex } from '@/components/docs/rfc-index';
import { Pre } from '@/components/mdx/code';
import { Mermaid } from '@/components/mdx/mermaid';
import { Callout, Card, Cards, Figure, heading, Step, Steps, Table } from '@/components/mdx/parts';
import { Tab, Tabs } from '@/components/mdx/tabs';

/** What the docs, the specifications and the blog are written with. */
export function getMDXComponents(components: MDXComponents = {}) {
  return {
    a: Link as MDXComponents['a'],
    h1: heading('h1'),
    h2: heading('h2'),
    h3: heading('h3'),
    h4: heading('h4'),
    h5: heading('h5'),
    h6: heading('h6'),
    pre: Pre,
    table: Table,
    Callout,
    Card,
    Cards,
    Figure,
    Mermaid,
    RfcBanner,
    RfcIndex,
    Step,
    Steps,
    Tab,
    Tabs,
    ...(components as object),
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
