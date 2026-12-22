import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DocPage } from '@/components/docs/doc-page';
import { pageComponents } from '@/components/docs/page-components';
import { DocsTabs, SideNav } from '@/components/docs/side-nav';
import { RfcStrip } from '@/components/specs/rfc-strip';
import { SpecFacts, SpecLinks } from '@/components/specs/spec-facts';
import { SpecMap } from '@/components/specs/spec-map';
import { getGithubUrl } from '@/lib/docs-github-url';
import { neighbours } from '@/lib/docs-nav';
import { docMetadata, getDiagnostics, source } from '@/lib/source';
import { getSpecs, rfcGroups, rfcName, specsRoute } from '@/lib/specs';

type Props = { params: Promise<{ slug?: string[] }> };

export const dynamicParams = false;

const find = (slug: string[] = []) => source.getPage(['specifications', ...slug]) ?? notFound();

/** The groups of the map, in columns of about the same height. The biggest gets one to itself, last. */
function columnsOf<T extends { specs: unknown[] }>(groups: T[]): T[][] {
  const biggest = groups.reduce((most, group) => (group.specs.length > most.specs.length ? group : most));
  const [first, ...rest] = groups.filter((group) => group !== biggest);
  return [[first], rest, [biggest]].filter((column) => column.length > 0);
}

export default async function Page({ params }: Props) {
  const { slug = [] } = await params;
  const page = find(slug);
  const { groups, specs, rfcs } = await getSpecs();
  const { diagnostics } = await getDiagnostics();
  const components = pageComponents(page, new Set(diagnostics.map(({ code }) => code)));
  const Body = page.data.body;
  const onRfcs = slug[0] === 'rfcs';
  const tabs = [
    { id: 'overview', title: 'Overview', url: specsRoute, on: slug.length === 0 },
    { id: 'specs', title: 'Specs', url: `${specsRoute}/SPECS`, on: slug.length > 0 && !onRfcs },
    { id: 'rfcs', title: 'RFCs', url: `${specsRoute}/rfcs`, on: onRfcs },
  ];

  if (slug.length === 0) {
    const ids = new Map(specs.map(({ url }, id) => [url, id]));
    const idsOf = (urls: string[]) => urls.flatMap((url) => ids.get(url) ?? []);
    const mapped = groups
      .map(({ title, items }) => ({
        title,
        specs: specs
          .filter(({ url }) => items.some((item) => item.url === url))
          .map(({ url, name, version, text, cites, citedBy }) => ({
            id: ids.get(url) ?? 0,
            url,
            name,
            version,
            text,
            cites: idsOf(cites),
            citedBy: idsOf(citedBy),
          })),
      }))
      .filter((group) => group.specs.length > 0);
    return (
      <div className="front" data-hero>
        <DocsTabs label="Specifications" tabs={tabs} />
        <div className="shero">
          <div className="wrap">
            <div className="shero-say">
              <h1>The contract behind every detection.</h1>
              <p className="lead">Every object, platform and language opentide reads is written down here first, each with its own version. Point at one to see what it leans on.</p>
            </div>
            <SpecMap columns={columnsOf(mapped)} />
          </div>
        </div>
        <section className="wrap how">
          <h2>Nothing changes without a proposal.</h2>
          <p className="lead">A change starts as a request for comments, in the open. Once it is accepted, the spec moves, and opentide follows.</p>
          <RfcStrip rfcs={rfcs} />
        </section>
        <div className="wrap intro">
          <article className="doc">
            <h2>Read this first</h2>
            <div className="body">
              <Body components={components} />
            </div>
          </article>
        </div>
      </div>
    );
  }

  const spec = specs.find(({ url }) => url === page.url.replace(/\/+$/, ''));
  const menu = onRfcs ? rfcGroups(rfcs) : groups;
  const order = { id: '', title: '', url: '', groups: menu };
  const rfc = onRfcs && slug.length > 1 ? page.data.rfc : undefined;
  return (
    <>
      <DocsTabs label="Specifications" tabs={tabs} />
      <div className="docs wrap">
        <SideNav groups={menu} label={onRfcs ? 'RFCs' : 'Specs'} />
        <DocPage
          title={rfc ? rfcName(page.data.title) : (spec?.name ?? page.data.title)}
          over={rfc && rfc !== '0000' ? `RFC ${rfc}` : spec?.group}
          description={page.data.description}
          url={page.url}
          edit={getGithubUrl(page.slugs, page.path)}
          toc={page.data.toc}
          head={spec && <SpecFacts spec={spec} />}
          foot={spec && <SpecLinks spec={spec} specs={specs} />}
          {...neighbours(order, page.url)}
        >
          <Body components={components} />
        </DocPage>
      </div>
    </>
  );
}

export function generateStaticParams() {
  return source
    .getPages()
    .filter(({ slugs }) => slugs[0] === 'specifications')
    .map(({ slugs }) => ({ slug: slugs.slice(1) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return docMetadata(find((await params).slug));
}
