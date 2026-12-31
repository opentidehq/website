import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { Frame, Html, Menu } from '@/components/proofs/parts';
import { allSlugs, crateUrl, findPage, getModule, getProofs, moduleName, moduleUrl, schemasUrl } from '@/lib/proofs/data';
import { aboutOf, crateBody, moduleBody, moduleContents, plain, schemaList, schemasSay, sideNav } from '@/lib/proofs/html';
import { proofsMetadata } from '@/lib/proofs/metadata';
import type { Index } from '@/lib/proofs/types';

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;

/** A checkout without the data still builds: an export needs one page of a route. */
const NONE = [{ slug: ['none'] }];
export const generateStaticParams = () => {
  const index = getProofs();
  return index ? allSlugs(index).map((slug) => ({ slug })) : NONE;
};

const find = (index: Index, slug: string[]) => findPage(index, slug) ?? notFound();

function CratePage({ index, crate }: { index: Index; crate: number }) {
  const { title, group } = index.crates[crate];
  const about = aboutOf(index.crates[crate]);
  return (
    <div className="docs two wrap">
      <Menu className="pside" label="Parts of opentide" html={sideNav(index, { crate })} />
      <article className="doc">
        <p className="over">{index.groups[group]}</p>
        <h1>{title}</h1>
        {about && <p className="lead">{about}</p>}
        <Html className="body" html={crateBody(index, crate)} />
      </article>
    </div>
  );
}

const SchemasPage = ({ index }: { index: Index }) => (
  <div className="docs two wrap">
    <Menu className="pside" label="Parts of opentide" html={sideNav(index, { schemas: true })} />
    <article className="doc">
      <h1>Field schemas</h1>
      <p className="lead">The published schemas that log sources are normalised to. opentide knows their field names, and checks or completes them in a query. {schemasSay(index)}</p>
      <Html className="body" html={schemaList(index)} />
    </article>
  </div>
);

function ModulePage({ index, module }: { index: Index; module: number }) {
  const own = index.modules[module];
  const { id, title } = index.crates[own.crate];
  const page = getModule(index, own);
  return (
    <div className="docs wrap">
      <Menu className="cside" label="Modules" html={sideNav(index, { crate: own.crate, module })} />
      <article className="doc">
        <p className="crumb">
          <Link href="/proofs/contracts/">Contracts</Link> / <Link href={crateUrl(id)}>{title}</Link>
        </p>
        <h1 className="path">
          {moduleName(own)
            .split('::')
            .map((part, at) => (
              <Fragment key={at}>
                {at > 0 && (
                  <>
                    ::
                    <wbr />
                  </>
                )}
                {part}
              </Fragment>
            ))}
        </h1>
        <Html html={moduleBody(index, module, page)} />
      </article>
      <nav className="toc" aria-label="On this page" dangerouslySetInnerHTML={{ __html: moduleContents(page) }} />
    </div>
  );
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const index = getProofs();
  const found = index && find(index, slug);
  return (
    <Frame tab={found && 'module' in found ? 'contracts' : 'list'}>
      {(index) => {
        const found = find(index, slug);
        if ('schemas' in found) return <SchemasPage index={index} />;
        const { crate, module } = found;
        return module === undefined ? <CratePage index={index} crate={crate} /> : <ModulePage index={index} module={module} />;
      }}
    </Frame>
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const index = getProofs();
  if (!index) return { title: 'Proofs' };
  const found = find(index, slug);
  if ('schemas' in found) return proofsMetadata('Field schemas', 'The field schemas opentide knows, and what is proved about each.', schemasUrl);
  const { crate, module } = found;
  const { id, title, about } = index.crates[crate];
  if (module === undefined) return proofsMetadata(`Proofs: ${title}`, `What is proved about this part of opentide. ${about}`, crateUrl(id));
  const own = index.modules[module];
  return proofsMetadata(`${moduleName(own)}, ${title}`, plain(own.about) || `The contracts of ${moduleName(own)} in opentide-${id}.`, moduleUrl(index, own));
}
