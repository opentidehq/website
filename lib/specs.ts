import type { Root } from 'fumadocs-core/page-tree';
import { groupsOf, type NavGroup, type NavItem } from '@/lib/docs-nav';
import { source } from '@/lib/source';

export const specsRoute = '/docs/specifications';

type SpecData = { title: string; description?: string; version?: string; schema_id?: string | null; status?: string; rfc?: string };

export type Spec = NavItem & {
  group: string;
  title: string;
  text: string;
  version?: string;
  schema?: string;
  status?: string;
  /** The specs its text links to, and those that link to it. */
  cites: string[];
  citedBy: string[];
};

export type Rfc = { number: string; name: string; url: string; status: string; text: string };

const data = (url: string) => source.getPageByHref(url)?.page.data as (SpecData & { getText(kind: 'raw'): Promise<string> }) | undefined;

/** `Microsoft Sentinel (platform::sentinel::1.0)` is `Microsoft Sentinel`, and one of two revisions keeps its number. */
export function specName(title: string, url: string, urls: string[]): string {
  const name = title.replace(/\s*\([^)]*\)\s*$/, '');
  const [, base, revision] = url.match(/^(.*)-(\d+\.\d+)$/) ?? [];
  const revised = base !== undefined && urls.some((other) => other !== url && other.replace(/-\d+\.\d+$/, '') === base);
  return revised && !name.endsWith(revision) ? `${name} ${revision}` : name;
}

export const rfcName = (title: string) => title.replace(/^RFC\s+\d{4}\s*[:—–-]\s*/i, '').trim();

const specFolder = (tree: Root) => {
  const folder = tree.children.find(
    (node) => node.type === 'folder' && node.children.some((child) => child.type === 'page' && child.url.startsWith(specsRoute)),
  );
  return folder?.type === 'folder' ? folder.children : [];
};

const isRfc = (url: string) => url.startsWith(`${specsRoute}/rfcs`);

let read: Promise<{ groups: NavGroup[]; specs: Spec[]; rfcs: Rfc[] }> | undefined;

/** Every spec and every RFC, with what the specs say about each other. Read once per build. */
export function getSpecs() {
  read ??= (async () => {
    const children = specFolder(source.getPageTree());
    const listed = groupsOf(children, 'Start').map(({ title, items }) => ({ title, items: items.filter(({ url }) => !isRfc(url)) }));
    const specGroups = listed.filter(({ items }) => items.some(({ url }) => url.startsWith(`${specsRoute}/specs`)));
    const urls = specGroups.flatMap(({ items }) => items.map(({ url }) => url));

    const cites = new Map<string, string[]>();
    for (const url of urls) {
      const text = (await data(url)?.getText('raw')) ?? '';
      const found = [...text.matchAll(/\]\((\/docs\/specifications\/specs[^)#\s]*)/g)].map(([, href]) => href.replace(/\/+$/, ''));
      cites.set(
        url,
        [...new Set(found)].filter((href) => href !== url && urls.includes(href)),
      );
    }

    const specs = specGroups.flatMap(({ title: group, items }) =>
      items.map(({ url, name }): Spec => {
        const page = data(url);
        return {
          url,
          name: specName(page?.title ?? name, url, urls),
          group,
          title: page?.title ?? name,
          text: page?.description ?? '',
          version: page?.version,
          schema: page?.schema_id ?? undefined,
          status: page?.status,
          cites: cites.get(url) ?? [],
          citedBy: urls.filter((other) => cites.get(other)?.includes(url)),
        };
      }),
    );
    // The platforms are looked up by name; one that is gone comes after those that ship.
    const rank = (spec: Spec) => (spec.status === 'deprecated' ? 2 : spec.url === `${specsRoute}/specs/platforms` ? 0 : 1);
    specs.sort((a, b) => (a.group === 'Platforms' && b.group === 'Platforms' ? rank(a) - rank(b) || a.name.localeCompare(b.name) : 0));
    const names = new Map(specs.map(({ url, name }) => [url, name]));
    const about = listed.filter((group) => !specGroups.includes(group)).flatMap(({ items }) => items)
      .map((item) => (item.url === `${specsRoute}/SPECS` ? { ...item, name: 'All specs' } : item));
    const groups = [
      { title: 'About', items: about.filter(({ url }) => url !== specsRoute) },
      ...specGroups.map(({ title }) => ({ title, items: specs.filter(({ group }) => group === title).map(({ url }) => ({ url, name: names.get(url) ?? url })) })),
    ];

    const rfcs = source
      .getPages()
      .filter(({ url }) => isRfc(url) && (data(url)?.rfc ?? '0000') !== '0000')
      .map(({ url }): Rfc => {
        const page = data(url);
        return {
          number: page?.rfc ?? '',
          name: rfcName(page?.title ?? ''),
          url: url.replace(/\/+$/, ''),
          status: page?.status ?? '',
          text: page?.description ?? '',
        };
      })
      .sort((a, b) => a.number.localeCompare(b.number) || a.name.localeCompare(b.name));
    return { groups, specs, rfcs };
  })();
  return read;
}

/** The RFCs' menu: open ones first, the newest at the top of each. */
export function rfcGroups(rfcs: Rfc[]): NavGroup[] {
  const order = ['proposed', 'draft', 'accepted'];
  const statuses = [...new Set(rfcs.map(({ status }) => status))].sort((a, b) => ((order.indexOf(a) + 9) % 9) - ((order.indexOf(b) + 9) % 9));
  return [
    { title: 'About', items: [{ name: 'All RFCs', url: `${specsRoute}/rfcs` }] },
    ...statuses.map((status) => ({
      title: status.charAt(0).toUpperCase() + status.slice(1),
      items: rfcs
        .filter((rfc) => rfc.status === status)
        .reverse()
        .map(({ number, name, url }) => ({ name: `${number} ${name.split(/[:,]/)[0]}`, url })),
    })),
  ];
}
