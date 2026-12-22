'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ALERTS, CELLS, CHECKS, LIMIT, MUTANTS, ROWS, caseOf, caughtBy, cell, changed, original, type Mutant } from './guardrail.ts';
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

/** The reader plants cargo-mutants' eight bugs in a real function, and moves the checks that catch them. */
export function PlantABug() {
  const [checks, setChecks] = useState<number[]>(CHECKS);
  const [at, setAt] = useState<number | null>(null);
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  const plant = useCallback((index: number) => {
    setAt(index);
    setTried((before) => new Set(before).add(MUTANTS[index].id));
  }, []);
  const playAll = useCallback(() => {
    setTried(new Set());
    setAt(null);
    setPlaying(true);
  }, []);

  // Once in view, the eight play through by themselves, unless the reader got there first.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const sight = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        sight.disconnect();
        if (touched.current) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setTried(new Set(MUTANTS.map(({ id }) => id)));
          setAt(MUTANTS.length - 1);
        } else playAll();
      },
      { threshold: 0.55 },
    );
    sight.observe(element);
    return () => sight.disconnect();
  }, [playAll]);

  useEffect(() => {
    if (!playing) return;
    const next = at === null ? 0 : at + 1;
    const timer = setTimeout(() => (next < MUTANTS.length ? plant(next) : setPlaying(false)), at === null ? 500 : 950);
    return () => clearTimeout(timer);
  }, [playing, at, plant]);

  const take = () => {
    touched.current = true;
    setPlaying(false);
  };
  const toggle = (index: number) => {
    take();
    setChecks((before) => (before.includes(index) ? before.filter((c) => c !== index) : [...before, index]));
  };

  const mutant = at === null ? null : MUTANTS[at];
  const wrong = mutant ? changed(mutant) : [];
  const caught = mutant ? caughtBy(mutant, checks) : undefined;
  const ends = MUTANTS.map((m): End => (caughtBy(m, checks) === undefined ? 'survived' : 'caught'));
  const score = MUTANTS.filter((m, i) => tried.has(m.id) && ends[i] === 'caught').length;

  return (
    <div className={`${s.fig} ${s.plant}`} ref={root}>
      <div className={s.source}>
        <Source mutant={mutant} />
        <ul className={s.bugs} aria-label="Bugs to plant">
          {MUTANTS.map((m, i) => (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={i === at}
                aria-label={`Change ${m.was} to ${m.now}${tried.has(m.id) ? `: ${ends[i]}` : ''}`}
                data-end={tried.has(m.id) ? ends[i] : undefined}
                onClick={() => {
                  take();
                  plant(i);
                }}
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
                <button
                  type="button"
                  key={index}
                  className={s.cell}
                  aria-pressed={checked}
                  aria-label={`${describe(index)}: ${answer ? 'over the limit' : 'fine'}${isWrong ? ', wrong' : ''}${checked ? ', checked' : ''}`}
                  data-on={answer || undefined}
                  data-wrong={isWrong || undefined}
                  data-caught={(isWrong && checked) || undefined}
                  onClick={() => toggle(index)}
                >
                  <i />
                </button>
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
            <i className={s.ring} /> a check, click to add or remove
          </span>
        </p>
        <div className={s.verdict} aria-live={playing ? 'off' : 'polite'}>
          {mutant === null ? (
            <p>
              <b>{checks.length} checks, 8 bugs</b>Pick a bug on the left to plant it.
            </p>
          ) : caught !== undefined ? (
            <p>
              <b>Caught</b>
              The check for {describe(caught)} now gets the wrong answer. {score === MUTANTS.length && !playing && 'All eight are caught.'}
            </p>
          ) : (
            <p>
              <b style={{ color: 'var(--red)' }}>Survived</b>
              {mutant.id === 'gt-ge'
                ? `The answer is wrong at exactly ${LIMIT} alerts, and no check looks there. Click that red dot to add one.`
                : `The answer is wrong in ${wrong.length} of the ${CELLS} cases, and no check looks there. Click a red dot to add one.`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
