'use client';

import { useRef } from 'react';
import { ALERTS, CELLS, CHECKS, LIMIT, MISSING, MUTANTS, ROWS, caseOf, caughtBy, cell, changed, original, type Mutant } from './guardrail.ts';
import { usePlayer } from '../figure';
import { Bar } from './parts.tsx';
import s from './post.module.css';

type End = 'caught' | 'survived';
const n = (value: number) => value.toLocaleString('en');

/** What a check asks, as a sentence says it. */
function describe(index: number): string {
  const { alerts } = caseOf(index);
  return `${n(alerts)} alerts, ${ROWS[Math.floor(index / ALERTS.length)].label}`;
}

function Source({ mutant }: { mutant: Mutant | null }) {
  const spot = (part: Mutant['part'], text: string, tone = s.k) =>
    mutant?.part === part ? <span className={`${s.spot} ${s.hit}`}>{mutant.now}</span> : <span className={`${s.spot} ${tone}`}>{text}</span>;
  const body = mutant?.part === 'body';
  return (
    <pre tabIndex={0} aria-label="The function, with the planted bug">
      <span className={s.k}>fn</span> <span className={s.f}>guardrail_crossed</span>(model: <span className={s.t}>&amp;AlertModel</span>,{'\n'}
      {'\t'}interval: <span className={s.t}>&amp;SampleInterval</span>) -&gt; <span className={s.t}>bool</span> {'{'}{'\n'}
      {body && <>{'\t'}<span className={`${s.spot} ${s.hit}`}>{mutant.now}</span>{'\n'}</>}
      <span className={body ? s.gone : undefined}>
        {'\t'}model.guardrail.<span className={s.f}>is_some_and</span>(|guardrail| {'{'}{'\n'}
        {'\t\t'}guardrail.verified{'\n'}
        {'\t\t\t'}{spot('and1', '&&')} guardrail.per {spot('eq', '==')} <span className={s.t}>Duration</span>::<span className={s.f}>from_hours</span>(<span className={s.n}>24</span>){'\n'}
        {'\t\t\t'}{spot('and2', '&&')} interval.daily_peak.high{'\n'}
        {'\t\t\t\t'}{spot('gt', '>')} <span className={s.t}>f64</span>::<span className={s.f}>from</span>(guardrail.outcomes){'\n'}
        {'\t'}{'}'}){!body && '\n'}
      </span>
      {body && '\n'}{'}'}
    </pre>
  );
}

/** The function as it is, its eight bugs, and the last one again with the check it asked for. */
const HOLDS = [2200, ...MUTANTS.map((_, i) => (i < 2 ? 2400 : i === MUTANTS.length - 1 ? 4200 : 1900))];

/** Cargo-mutants' eight bugs planted in a real function one by one, and the checks that catch them. */
export function PlantABug() {
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const { step, done } = player;
  const at = step === 0 ? null : Math.min(step, MUTANTS.length) - 1;
  const checks = done ? [...CHECKS, MISSING] : CHECKS;
  const mutant = at === null ? null : MUTANTS[at];
  const wrong = mutant ? changed(mutant) : [];
  const caught = mutant ? caughtBy(mutant, checks) : undefined;
  const ends = MUTANTS.map((m): End => (caughtBy(m, checks) === undefined ? 'survived' : 'caught'));

  return (
    <div className={`${s.fig} ${s.plantBox}`} ref={root}>
      <div className={s.plant}>
        <div className={s.source}>
          <Source mutant={mutant} />
          <ul className={s.bugs} aria-label="The eight bugs">
            {MUTANTS.map((m, i) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-pressed={i === at}
                  aria-label={`Change ${m.was} to ${m.now}${i < step ? `: ${ends[i]}` : ''}`}
                  data-end={i < step ? ends[i] : undefined}
                  onClick={() => player.go(i + 1)}
                >
                  <i />
                  {m.part === 'body' ? `{ ${m.now} }` : `${m.was} to ${m.now}`}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className={s.table}>
          <p className={s.ask}>
            A platform switches a rule off when it sends too many alerts. Does this one go over? Alerts on the busiest day run across, the platform&rsquo;s limit runs down.
          </p>
          <div className={s.grid}>
            <span />
            {ALERTS.map((alerts) => (
              <span className={s.head} key={alerts}>
                {n(alerts)}
              </span>
            ))}
            {ROWS.map((row, r) => [
              <span key={row.label}>{row.label}</span>,
              ...ALERTS.map((_, c) => {
                const index = cell(r, c);
                const isWrong = wrong.includes(index);
                const answer = (mutant?.run ?? original)(caseOf(index));
                const checked = checks.includes(index);
                return (
                  <span
                    key={index}
                    className={s.cell}
                    role="img"
                    aria-label={`${describe(index)}: ${answer ? 'over the limit' : 'fine'}${isWrong ? ', wrong' : ''}${checked ? ', checked' : ''}`}
                    data-check={checked || undefined}
                    data-on={answer || undefined}
                    data-wrong={isWrong || undefined}
                    data-caught={(isWrong && checked) || undefined}
                  >
                    <i />
                  </span>
                );
              }),
            ])}
          </div>
          <p className={s.key}>
            <span>
              <i className={s.on} /> over the limit
            </span>
            <span>
              <i /> fine
            </span>
            <span>
              <i className={s.bad} /> wrong because of the bug
            </span>
            <span>
              <i className={s.ring} /> a check
            </span>
          </p>
          <div className={s.verdict} aria-live={player.playing ? 'off' : 'polite'}>
            {mutant === null ? (
              <p>
                <b>{checks.length} checks, 8 bugs</b>This is the code as it should be. Now we plant the bugs, one at a time.
              </p>
            ) : done ? (
              <p>
                <b>Caught</b>
                With the check we added on 17 December, at exactly {LIMIT} alerts, all eight are caught.
              </p>
            ) : caught !== undefined ? (
              <p>
                <b>Caught</b>
                The check for {describe(caught)} now gets the wrong answer.
              </p>
            ) : (
              <p>
                <b style={{ color: 'var(--red)' }}>Survived</b>
                The answer is wrong at exactly {LIMIT} alerts, and no check looks there.
              </p>
            )}
          </div>
        </div>
      </div>
      <Bar player={player} name="The eight bugs">{done ? 'With the fifth check' : !mutant ? 'The code as it is' : mutant.part === 'body' ? `Only ${mutant.now}` : `${mutant.was} to ${mutant.now}`}</Bar>
    </div>
  );
}
