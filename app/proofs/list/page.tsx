import { Find, Frame, Menu } from '@/components/proofs/parts';
import { many, proofList, sideNav } from '@/lib/proofs/html';
import { proofsMetadata } from '@/lib/proofs/metadata';

export const metadata = proofsMetadata('All proofs', 'What holds in opentide’s code, one statement for each part that has a proof, with the contracts behind it.', '/proofs/list/');

export default function Page() {
  return (
    <Frame tab="list">
      {(index) => (
        <div className="docs two wrap">
          <Menu className="pside" label="Parts of opentide" html={sideNav(index, {})} />
          <article className="doc">
            <h1>Proofs</h1>
            <p className="lead">What holds, one statement for each part of the code that has a proof. Each opens the contracts behind it.</p>
            <div className="body">
              <Find label="Find a language, a platform, a word" />
              <p className="count" aria-live="polite">
                {many(index.proofs.length, 'proof', 'proofs')}
              </p>
              <p className="wait" hidden />
              <div data-list={JSON.stringify(['proof', 'proofs', '.plist > li'])} dangerouslySetInnerHTML={{ __html: proofList(index) }} />
            </div>
          </article>
        </div>
      )}
    </Frame>
  );
}
