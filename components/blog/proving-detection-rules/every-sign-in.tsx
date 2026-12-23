'use client';

import { Code } from './code';
import { QUERIES } from './queries';
import { alertsOn, HOW, names, obligations, outcome, owed, WHO, type Outcome, type SignIn, type Try } from './sign-ins';
import { Player, Turns, useStory } from './story';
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

/** One sign-in at a time: the version of the query, the kind of user, how it went, and the seconds to read it. */
const BEATS: readonly { version: Try; who: number; how: number; name: string; seconds: number }[] = [
  { version: 0, who: 1, how: 2, name: 'First try: a failed sign-in', seconds: 7 },
  { version: 0, who: 4, how: 0, name: 'First try: a company login', seconds: 6 },
  { version: 0, who: 2, how: 0, name: 'First try: collab-admin', seconds: 6 },
  { version: 0, who: 0, how: 0, name: 'First try: the root user', seconds: 6 },
  { version: 1, who: 0, how: 1, name: 'Second try: the root user with MFA', seconds: 9 },
  { version: 2, who: 0, how: 1, name: 'Third try: proved', seconds: 8 },
];
const at = (r: number, c: number): SignIn => ({ who: WHO[r], success: HOW[c].success, mfa: HOW[c].mfa });

export function EverySignIn() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, 0);
  const { version, who: row, how: column } = BEATS[story.beat];
  const checks = obligations(version);
  const refuted = checks.some((c) => c.broken.length > 0);

  return (
    <div ref={box} className={styles.rounds}>
      <ol className={styles.tries}>
        {TRIES.map((t, i) => (
          <li key={t.name}>
            <button type="button" aria-current={i === version ? 'step' : undefined} onClick={() => story.go(BEATS.findIndex((b) => b.version === i))}>
              <b>{t.name}</b>
              <span>{t.does}</span>
              <i />
            </button>
          </li>
        ))}
      </ol>
      <div className={styles.split}>
        <Turns on={version}>
          {TRIES.map((t) => (
            <Code key={t.name} lines={QUERIES[t.query]} marked={t.marked} tone={t.name === 'Third try' ? 'right' : undefined} label={`${t.name}: ${t.does}`} />
          ))}
        </Turns>
        <div className={styles.answers}>
          <section data-c={refuted ? 'foe' : 'sun'}>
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
      </div>
      <div className={`${styles.panel} ${styles.every}`}>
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
                const o = outcome(version, at(r, c));
                return (
                  <span
                    key={h.name}
                    role="img"
                    data-o={o}
                    data-now={(row === r && column === c) || undefined}
                    aria-label={`${who.name}, ${h.name.toLowerCase()}: ${SAYS[o] || 'no alert, as it should be'}`}
                    style={{ transitionDelay: `${(r + c) * 70}ms` }}
                  >
                    {SAYS[o]}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <Turns on={story.beat}>
          {BEATS.map((b) => {
            const event = at(b.who, b.how);
            const what = outcome(b.version, event);
            return (
              <div key={b.name} className={styles.record}>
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
                <p data-o={what}>
                  <strong>{verdict(what)}</strong> {reason(b.version, event)}
                </p>
              </div>
            );
          })}
        </Turns>
        <Player story={story} beats={BEATS.map((b) => [b.name, b.seconds] as const)} />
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
