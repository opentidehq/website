import { Find, Frame } from '@/components/proofs/parts';
import { assumptionList, many, number } from '@/lib/proofs/html';
import { proofsMetadata } from '@/lib/proofs/metadata';

export const metadata = proofsMetadata('What we assume', 'What opentide’s proofs start from and do not prove, each with the reason.', '/proofs/assumptions/');

export default function Page() {
  return (
    <Frame tab="assumptions">
      {({ counts, ...index }) => (
        <div className="wrap solo">
          <article className="doc">
            <h1>What we assume</h1>
            <p className="lead">
              Every proof starts from something it does not prove. These are the things ours start from. If one of them were wrong, the proofs that use it would no
              longer hold.
            </p>
            <div className="body">
              <div className="stack">
                <div className="lay" data-l="0">
                  <b>{number(counts.proved)} functions with a proved contract</b>
                  <span>They hold as long as everything below them does.</span>
                </div>
                <div className="lay" data-l="1">
                  <b>{number(counts.assumed)} of our own functions, assumed</b>
                  <span>
                    The checker does not read their code. For {number(counts.described)} of them we wrote down what they do, and it takes our word for it.
                  </span>
                </div>
                <div className="lay" data-l="2">
                  <b>{number(counts.std)} functions of Rust’s standard library, described</b>
                  <span>We wrote down what they do, so that the checker can reason about code that calls them.</span>
                </div>
                <div className="lay" data-l="3">
                  <b>The checker itself</b>
                  <span>Verus turns the code into logic, and the Z3 solver checks it. A mistake in either could let a wrong proof pass.</span>
                </div>
              </div>
              <p className="legend">
                <span>
                  <i className="a" />
                  Proved
                </span>
                <span>
                  <i className="b" />
                  Assumed: everything above rests on it
                </span>
              </p>
              <h2>The full list, with reasons</h2>
              <Find label="Find an assumption" />
              <p className="count" aria-live="polite">
                {many(index.assumptions.length, 'assumption', 'assumptions')}
              </p>
              <p className="wait" hidden />
              <div
                data-list={JSON.stringify(['assumption', 'assumptions', 'dl > div'])}
                dangerouslySetInnerHTML={{ __html: assumptionList({ counts, ...index }) }}
              />
            </div>
          </article>
        </div>
      )}
    </Frame>
  );
}
