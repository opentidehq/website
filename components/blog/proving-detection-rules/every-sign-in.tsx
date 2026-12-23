'use client';

import { useState } from 'react';
import { Code } from './code';
import { QUERIES } from './queries';
import { alertsOn, HOW, names, obligations, outcome, owed, WHO, type Outcome, type SignIn, type Try } from './sign-ins';
import styles from './figures.module.css';

/**
 * Every kind of sign-in that a query can tell apart, and what it does with each: an agent's three tries at
 * one rule, checked against all of them. The verdicts come from `sign-ins.ts`.
 */
const TRIES = [
  { name: 'First try', does: 'MFA was not used, and the user is not from the lab.', query: 'mfa1', marked: [3, 4, 5] },
  { name: 'Second try', does: 'Only successful sign-ins, and only the scanner left out.', query: 'mfa2', marked: [2, 4, 5, 6, 7] },
  { name: 'Third try', does: 'The same question about MFA for both kinds of user.', query: 'mfa3', marked: [4, 5] },
] as const;
const SAYS: Record<Outcome, string> = { caught: 'alert', nameless: 'alert, no name', missed: 'missed', false: 'false alert', silent: '' };

export function EverySignIn() {
  const [version, setVersion] = useState<Try>(0);
  const [picked, setPicked] = useState<[number, number]>([2, 0]);
  const { query, marked, name, does } = TRIES[version];
  const checks = obligations(version);
  const refuted = checks.some((c) => c.broken.length > 0);
  const at = (r: number, c: number): SignIn => ({ who: WHO[r], success: HOW[c].success, mfa: HOW[c].mfa });
  const event = at(...picked);
  const what = outcome(version, event);

  return (
    <div className={styles.rounds}>
      <ol className={styles.tries}>
        {TRIES.map((t, i) => (
          <li key={t.name}>
            <button type="button" aria-current={i === version ? 'step' : undefined} onClick={() => setVersion(i as Try)}>
              <b>{t.name}</b>
              <span>{t.does}</span>
              <i />
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.split}>
        <Code lines={QUERIES[query]} marked={marked} label={`${name}: ${does}`} />
        <div className={styles.answers}>
          <section data-c={refuted ? 'foe' : 'sun'}>
            <p className={styles.big} aria-live="polite">
              {refuted ? 'Refuted' : 'Proved'}
            </p>
            <ul>
              {checks.map((c) => (
                <li key={c.asks}>
                  <Tick ok={!c.broken.length} />
                  {c.asks}
                </li>
              ))}
            </ul>
          </section>
          {!refuted && <p>This assumes that AWS records MFAUsed on every sign-in, and the report says so.</p>}
        </div>
      </div>
      <div className={`${styles.panel} ${styles.every}`}>
        <div className={styles.grid} role="group" aria-label="Every kind of sign-in">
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
                const o = outcome(version, at(r, c));
                const on = picked[0] === r && picked[1] === c;
                return (
                  <button
                    key={h.name}
                    type="button"
                    data-o={o}
                    aria-pressed={on}
                    aria-label={`${who.name}, ${h.name.toLowerCase()}: ${SAYS[o] || 'no alert, as it should be'}`}
                    style={{ transitionDelay: `${(r + c) * 45}ms` }}
                    onClick={() => setPicked([r, c])}
                    onPointerEnter={(e) => e.pointerType !== 'touch' && setPicked([r, c])}
                  >
                    {SAYS[o]}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <div className={styles.record}>
          <dl>
            <div>
              <dt>UserIdentityType</dt>
              <dd>{event.who.type}</dd>
            </div>
            <div>
              <dt>UserIdentityArn</dt>
              <dd>{event.who.arn}</dd>
            </div>
            <div>
              <dt>ConsoleLogin</dt>
              <dd>{event.success ? 'Success' : 'Failure'}</dd>
            </div>
            <div>
              <dt>MFAUsed</dt>
              <dd>{event.mfa ? 'Yes' : 'No'}</dd>
            </div>
          </dl>
          <p data-o={what} aria-live="polite">
            <strong>{verdict(what)}</strong> {reason(version, event)}
          </p>
        </div>
      </div>
    </div>
  );
}

function verdict(o: Outcome): string {
  return {
    caught: 'It alerts, as it should.',
    nameless: 'It alerts, but names nobody.',
    missed: 'It should alert, and doesn’t.',
    false: 'It alerts, and shouldn’t.',
    silent: 'No alert, as it should be.',
  }[o];
}

function reason(version: Try, event: SignIn): string {
  const { who, success, mfa } = event;
  const alert = alertsOn(version, event);
  if (alert && !owed(event)) {
    if (version === 1) return 'In KQL, “and” binds before “or”. The query reads as: any root user, or an IAM user without MFA.';
    if (!success) return 'Nobody got in. The query never looks at whether the sign-in worked.';
    return 'AWS can’t see MFA that was checked by the company’s own login, so it records No.';
  }
  if (!alert && owed(event)) return 'The query leaves out every ARN with “lab” in it, and “collab” has it too.';
  if (alert && !names(version, event)) return 'AWS records no user name for the root user, and that is the only column the alert shows.';
  if (alert) return version === 0 ? 'The alert shows the user name.' : 'The alert shows the ARN, which every sign-in has.';
  if (!success) return 'Nobody got in.';
  if (who.type === 'AssumedRole') return 'The company’s own login is in charge of MFA here.';
  return who.name === 'lab-scanner' && !mfa ? 'This is the known exception.' : 'MFA was used.';
}

function Tick({ ok }: { ok: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={ok ? 'Holds' : 'Broken'}>
      <path d={ok ? 'M3 8.5 6.5 12 13 4.5' : 'M4 4l8 8M12 4l-8 8'} />
    </svg>
  );
}
