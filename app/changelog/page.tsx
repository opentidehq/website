import type { Metadata } from 'next';
import { Changelog } from '@/components/changelog/changelog';
import { getChangelog } from '@/lib/changelog';
import { escapeHtml } from '@/lib/site/tint';
import '@/styles/changelog.css';

export const metadata: Metadata = {
  title: 'Changelog',
  description: 'Every release of opentide, its engine crates, the VS Code extension and the Explorer: what is new, what breaks, and how to upgrade.',
  alternates: { types: { 'text/markdown': '/changelog.md' } },
};

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const plain = (text: string) => escapeHtml(text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/[`*]/g, ''));

export default async function Page() {
  const { projects, releases } = await getChangelog();
  const names = new Map(projects.map(({ id, name }) => [id, name]));
  const log = releases
    .map(
      ({ p, v, d, s }) =>
        `<article class="cl-rel" id="${p}-${v}"><header><div><p class="cl-p">${names.get(p)}</p><h2${v.endsWith('.0') ? '' : ' class="is-patch"'}><a href="#${p}-${v}">${v}</a></h2><p class="cl-date"><time datetime="${d}">${day(d)}</time></p></div></header><div class="cl-body"><p class="cl-s">${plain(s)}</p></div></article>`,
    )
    .join('');
  return <Changelog log={log} />;
}
