import Link from 'next/link';
import { Frame } from '@/components/proofs/parts';
import { bars, stepCode, STEPS, stepSays, STILL } from '@/lib/proofs/example';
import { sampleHtml } from '@/lib/proofs/code';
import { number, shares, strata, strataSays } from '@/lib/proofs/html';
import { proofsMetadata } from '@/lib/proofs/metadata';

export const metadata = proofsMetadata(
  'Proofs',
  'What is proved about opentide’s code with formal verification, from a plain sentence down to the contract and the code.',
  '/proofs/',
);

const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function Example() {
  const step = STEPS[STILL];
  return (
    <div className="fv" role="group" aria-label="How a proof finds a bug that tests miss" data-at={STILL}>
      <div className="fv-steps">
        {STEPS.map(({ tab }, index) => (
          <button key={tab} type="button" aria-pressed={index === STILL}>
            {tab}
          </button>
        ))}
      </div>
      <div className="fv-main">
        <figure className="code">
          <pre tabIndex={0} role="region" aria-label="The example’s code">
            <code dangerouslySetInnerHTML={{ __html: stepCode(step) }} />
          </pre>
          <p className="out">{step.out}</p>
        </figure>
        <div className="fv-chart">
          <p className="axis">Wait before the next try</p>
          <div className="plot">
            <span className="y" style={{ bottom: '100%' }}>
              2 min
            </span>
            <span className="y" style={{ bottom: '50%' }}>
              1 min
            </span>
            <span className="y" style={{ bottom: 0 }}>
              0
            </span>
            <div className="bars45" aria-hidden="true" dangerouslySetInnerHTML={{ __html: bars() }} />
          </div>
          <p className="axis x">
            <span>Retry 0</span>
            <span>30</span>
            <span>44</span>
          </p>
          <p className="legend">
            <span>
              <i className="w" />
              What the contract says
            </span>
            <span>
              <i className="g" />
              What the code does
            </span>
            <span>
              <i className="r" />
              Wrong
            </span>
          </p>
        </div>
      </div>
      <div className="fv-say">
        <div dangerouslySetInnerHTML={{ __html: stepSays(step) }} />
        <button type="button" className="pause" hidden />
      </div>
    </div>
  );
}

const Gains = () => (
  <ul className="gains">
    <li>
      <svg viewBox="0 0 240 110" aria-hidden="true" className="g-all">
        {Array.from({ length: 84 }, (_, i) => {
          const [column, row] = [i % 14, Math.floor(i / 14)];
          return (
            <rect
              key={i}
              x={12 + column * 15.6}
              y={10 + row * 15.6}
              width="12"
              height="12"
              style={{ '--w': column * 90 + row * 60 } as React.CSSProperties}
            />
          );
        })}
      </svg>
      <b>Every input</b>
      <span>Code that breaks its contract is refused, also when it breaks it at an input nobody thought of.</span>
    </li>
    <li>
      <svg viewBox="0 0 240 110" aria-hidden="true" className="g-gate">
        <path d="M16 55H224" className="ln" />
        <path d="M150 22V88" className="gt" />
        <circle r="8" cy="55" className="ok a" />
        <circle r="8" cy="55" className="ok b" />
        <circle r="8" cy="55" className="no" />
      </svg>
      <b>Every change</b>
      <span>A pull request proves again whatever it reaches. One that breaks a contract can’t merge.</span>
    </li>
    <li>
      <svg viewBox="0 0 240 110" aria-hidden="true" className="g-stack">
        <rect x="20" y="78" width="200" height="22" />
        <rect x="45" y="50" width="150" height="22" />
        <rect x="75" y="22" width="90" height="22" />
      </svg>
      <b>Built on each other</b>
      <span>Code that calls a proved function relies on its contract, so small proofs add up to large ones.</span>
    </li>
    <li>
      <svg viewBox="0 0 240 110" aria-hidden="true" className="g-cost">
        <path d="M30 24H150M30 72H190M30 88H120" />
        <path className="gone" d="M46 40H176M46 56H140" />
      </svg>
      <b>No cost when it runs</b>
      <span>Contracts and proofs are erased from the build. What ships is ordinary code.</span>
    </li>
  </ul>
);

export default function Page() {
  return (
    <Frame tab="overview" front>
      {(index) => {
        const { counts, crates, sample } = index;
        const titles = crates.map(({ title }) => title);
        return (
          <>
            <div className="shero phero">
              <div className="wrap">
                <div className="shero-say">
                  <h1>What opentide can promise.</h1>
                  <div>
                    <p className="lead">
                      A test checks the cases someone thought of. A proof checks every case there is. Read what we have proved, from a plain sentence down to the
                      code.
                    </p>
                    <p className="go">
                      <Link className="yes" href="/proofs/list/">
                        Browse the proofs
                      </Link>
                      <Link href="/proofs/contracts/">Read the contracts</Link>
                    </p>
                  </div>
                </div>
                <p className="case" />
                <div
                  className="strata"
                  role="group"
                  aria-label="The parts of opentide that have proofs"
                  data-says={JSON.stringify(strataSays(index))}
                  dangerouslySetInnerHTML={{ __html: strata(index) }}
                />
                <p className="key">
                  One square is one module that our list of proofs names: {number(index.modules.length)} of the {number(counts.modules)} that hold a contract. The
                  part in yellow uses the lighter ones.{index.schemas.some(({ modules }) => modules.length === 0) && ' An empty square is a field schema without a proof yet.'} <button type="button" className="pause" hidden />
                </p>
              </div>
            </div>

            <section className="wrap how">
              <h2>What formal verification does.</h2>
              <p className="lead">
                A test runs the code and looks at one answer. Formal verification reads the code as mathematics. It shows that every answer is what the contract
                says, or it refuses the code.
              </p>
              <Example />
              <p className="note">
                An example made for this page, with a first wait of 500 ms. The code runs: the bars, the test result and the checker’s answers are its real output
                in a release build. Only the steps of the proof itself are left out.
              </p>
              <Gains />
            </section>

            <section className="wrap how">
              <h2>One contract, explained.</h2>
              <p className="lead">A contract says what a function promises. Every one here is explained from the code’s own documentation.</p>
              <div className="sample" data-titles={JSON.stringify(titles)} data-open={sample.h}>
                <div className="acts2 top">
                  <button type="button" hidden>
                    Show another
                  </button>
                  <a href={sample.h}>Open it</a>
                </div>
                <div className="shown" dangerouslySetInnerHTML={{ __html: sampleHtml(sample, titles) }} />
              </div>
            </section>

            <section className="wrap how">
              <h2>How much is proved.</h2>
              <p className="lead">
                Of every hundred functions in the parts that have proofs, {counts.share} have a proved contract. Counted in the nightly run of {day(index.date)}.
              </p>
              <div className="bars" dangerouslySetInnerHTML={{ __html: shares(index) }} />
              <p className="legend">
                <span>
                  <i className="a" />
                  Proved contract
                </span>
                <span>
                  <i className="b" />
                  Contract assumed
                </span>
                <span>
                  <i className="c" />
                  No contract
                </span>
              </p>
            </section>
            <div className="tail" />
          </>
        );
      }}
    </Frame>
  );
}
