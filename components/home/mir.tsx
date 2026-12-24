import Link from 'next/link';
import { Live } from './live';

/** The four events every query below is given, by the user each one names. */
const EVENTS = ['alice', 'admin', 'ADMIN', 'no user'];

/**
 * One idea in four queries, and what each does with the two things its text does not say. Written by hand from
 * specs/mir.md of opentidehq/specifications; `keeps` is what its reference evaluator (scripts/mir_reference.py) returns
 * for the four modules on the four events.
 */
const QUERIES = [
  {
    language: 'ES|QL',
    code: ['|', 'where', 'user', '!=', '"admin"'],
    letters: 'as written',
    absent: 'dropped',
    keeps: ['alice', 'ADMIN'],
  },
  {
    language: 'SPL',
    code: ['', 'search', 'user', '!=', 'admin'],
    letters: 'ignored',
    absent: 'dropped',
    keeps: ['alice'],
  },
  {
    language: 'SPL, with NOT',
    code: ['', 'search NOT', 'user', '=', 'admin'],
    letters: 'ignored',
    absent: 'kept',
    keeps: ['alice', 'no user'],
  },
  {
    language: 'KQL',
    code: ['|', 'where', 'user', '!=', '"admin"'],
    letters: 'as written',
    absent: 'kept',
    keeps: ['alice', 'ADMIN', 'no user'],
  },
];

/** The layer beneath the syntax. It is not in a release: the section says so before anything else. */
export function Mir() {
  return (
    <Live part="mir" className="sec mir" id="mir">
      <div className="wrap">
        <p className="mir-soon">Coming soon</p>
        <div className="head">
          <h2>Beneath the syntax, what the query means.</h2>
          <p className="lead">
            The MIR is one small language beneath the query languages. It writes out what a query means, so one check can cover them all.
            It is being built, and is not in a release yet.
          </p>
        </div>
        <h3 className="mir-q">Everyone except admin. Four queries that say it, and four different answers.</h3>
        <div className="mir-g">
          <p className="mir-n">
            <b>MIR</b> <span>The test is in the query. The other two lines are not, and the MIR writes them down.</span>
          </p>
          {QUERIES.map(({ language, code: [pipe, command, field, operator, value], letters, absent, keeps }) => (
            <article data-mir-q key={language}>
              <div className="mir-c">
                <h4>{language}</h4>
                <code>
                  {pipe && <span className="xp">{pipe} </span>}
                  <span className="xk">{command}</span> <span className="xc">{field}</span>
                  {pipe ? ` ${operator} ` : operator}
                  <span className="xs">{value}</span>
                </code>
              </div>
              <dl className="mir-m">
                <div>
                  <dt>Test</dt>
                  <dd>user is not admin</dd>
                </div>
                <div>
                  <dt>Letter case</dt>
                  <dd>{letters}</dd>
                </div>
                <div>
                  <dt>No user</dt>
                  <dd>{absent}</dd>
                </div>
              </dl>
              <ul className="mir-e" aria-label={`Events the ${language} query returns`}>
                {EVENTS.map((event) => (
                  <li data-kept={keeps.includes(event) || undefined} key={event}>
                    {event}
                    <span className="vh">{keeps.includes(event) ? ': returned' : ': not returned'}</span>
                  </li>
                ))}
              </ul>
              <i className="mir-d" aria-hidden="true" />
            </article>
          ))}
        </div>
        <div className="mir-f">
          <p>
            Each query gets the same four events. Yellow ones come back. We wrote these four out by hand from{' '}
            <Link href="/docs/specifications/specs/mir/">the MIR specification</Link>. opentide will do this for you.
          </p>
          <button type="button" className="btn ghost" data-mir-play>
            Play again
          </button>
        </div>
        <div className="laws">
          <div>
            <h3>One lint, many languages</h3>
            <p>
              A filter an attacker can walk around looks different in KQL and SPL, but it means the same. On the MIR, the lint that finds it
              will be written once.
            </p>
          </div>
          <div>
            <h3>Proof of what a rule catches</h3>
            <p>
              A <Link href="/docs/specifications/rfcs/0040-query-contracts/">query contract</Link> states the behaviour a rule has to catch.
              The proof will read the MIR, whatever language the query is in.
            </p>
          </div>
          <div>
            <h3>What a move changed</h3>
            <p>When a rule goes from Splunk to Sentinel, you will be able to compare what the two queries detect, not only how they are written.</p>
          </div>
        </div>
      </div>
    </Live>
  );
}
