import { Find, Frame, Menu } from '@/components/proofs/parts';
import { crateList, number, sideNav } from '@/lib/proofs/html';
import { proofsMetadata } from '@/lib/proofs/metadata';

export const metadata = proofsMetadata('Contracts', 'The functions opentide’s proofs are about, each with its documentation, its contract and its code.', '/proofs/contracts/');

export default function Page() {
  return (
    <Frame tab="contracts">
      {(index) => (
        <div className="docs two wrap">
          <Menu className="cside" label="Parts of opentide" html={sideNav(index, { module: -1 })} />
          <article className="doc">
            <h1>Contracts</h1>
            <p className="lead">
              The functions our proofs are about, each with its documentation, its contract and its code. These are {number(index.counts.shown)} of the{' '}
              {number(index.counts.proved)} functions with a proved contract. Private helpers, lemmas and the modules our list of proofs does not name are left out.
            </p>
            <div className="body">
              <Find label="Find a function or a module" />
              <div data-names="" aria-live="polite" />
              <div data-parts="" dangerouslySetInnerHTML={{ __html: crateList(index) }} />
            </div>
          </article>
        </div>
      )}
    </Frame>
  );
}
