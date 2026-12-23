'use client';

import { HOW, obligations, outcome, reason, WHO, type Outcome, type Query, type SignIn } from './sign-ins';
import styles from './figures.module.css';

const SAYS: Record<Outcome, string> = { caught: 'alert', nameless: 'alert, no name', missed: 'missed', false: 'false alert', silent: '' };
const VERDICTS: Record<Outcome, string> = {
  caught: 'It alerts, as it should.',
  nameless: 'It alerts, but names nobody.',
  missed: 'It should alert, and doesn’t.',
  false: 'It alerts, and shouldn’t.',
  silent: 'No alert, as it should be.',
};
/** One kind of sign-in: a row of the table and a column. */
export type At = readonly [who: number, how: number];
export const signIn = ([r, c]: At): SignIn => ({ who: WHO[r], success: HOW[c].success, mfa: HOW[c].mfa });

/** What the query does with every kind of sign-in. With `pick`, the reader chooses the one to look at. */
export function Kinds({ query, now, pick }: { query: Query; now: At; pick?: (at: At) => void }) {
  const Cell = pick ? 'button' : 'span';
  return (
    <div className={styles.grid}>
      <span />
      {HOW.map((h) => (
        <b key={h.name}>{h.name}</b>
      ))}
      {WHO.map((who, r) => (
        <div key={who.name}>
          <p>
            <strong>{who.name}</strong>
            <span>{who.note}</span>
          </p>
          {HOW.map((h, c) => {
            const o = outcome(query, signIn([r, c]));
            const here = now[0] === r && now[1] === c;
            return (
              <Cell
                key={h.name}
                {...(pick ? { type: 'button' as const, onClick: () => pick([r, c]), 'aria-pressed': here } : { role: 'img' })}
                data-o={o}
                data-now={here || undefined}
                aria-label={`${who.name}, ${h.name.toLowerCase()}: ${SAYS[o] || 'no alert, as it should be'}`}
                style={{ transitionDelay: `${(r + c) * (pick ? 25 : 70)}ms` }}
              >
                {SAYS[o]}
              </Cell>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** The event of one sign-in, and why the query does what it does with it. */
export function Record({ query, at }: { query: Query; at: At }) {
  const event = signIn(at);
  const what = outcome(query, event);
  return (
    <div className={styles.record}>
      <dl>
        {[
          ['UserIdentityType', event.who.type],
          ['UserIdentityArn', event.who.arn],
          ['ConsoleLogin', event.success ? 'Success' : 'Failure'],
          ['MFAUsed', event.mfa ? 'Yes' : 'No'],
        ].map(([field, value]) => (
          <div key={field}>
            <dt>{field}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p data-o={what}>
        <strong>{VERDICTS[what]}</strong> {reason(query, event)}
      </p>
    </div>
  );
}

/** The verdict on a query, and what the contract asks, with what holds and what doesn't. */
export function Verdict({ query }: { query: Query }) {
  const checks = obligations(query);
  const refuted = checks.some((c) => c.broken.length > 0);
  return (
    <div className={styles.answers}>
      <section data-c={refuted ? 'foe' : 'sun'} aria-live="polite">
        <p className={styles.big}>{refuted ? 'Refuted' : 'Proved'}</p>
        <ul>
          {checks.map((c) => (
            <li key={c.asks} data-broken={c.broken.length ? '' : undefined}>
              <Tick ok={!c.broken.length} />
              {c.asks}
            </li>
          ))}
        </ul>
      </section>
      <p style={{ visibility: refuted ? 'hidden' : undefined }}>This assumes that AWS records MFAUsed on every sign-in, and the report says so.</p>
    </div>
  );
}

function Tick({ ok }: { ok: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={ok ? 'Holds' : 'Broken'}>
      <path d={ok ? 'M3 8.5 6.5 12 13 4.5' : 'M4 4l8 8M12 4l-8 8'} />
    </svg>
  );
}
