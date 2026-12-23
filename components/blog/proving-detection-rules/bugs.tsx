'use client';

import { BUGS } from './bug-cases';
import { Code } from './code';
import { QUERIES } from './queries';
import { Player, Turns, useStory } from './story';
import styles from './figures.module.css';

/**
 * Bugs found in public rules, one after the other: the query as found with the log it gets wrong, then the
 * correction on the same log. The answers are worked out by `bug-cases.ts`, for the query shown.
 */
const BEATS = BUGS.flatMap((b) => [[b.name, 9] as const, [`${b.name}, corrected`, 5.5] as const]);

export function Bugs() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, 0);
  const current = story.beat >> 1;
  return (
    <div ref={box} className={`${styles.panel} ${styles.bugs}`}>
      <div className={styles.kinds} role="group" aria-label="Kinds of bug">
        {BUGS.map((b, i) => (
          <button key={b.id} type="button" aria-pressed={i === current} onClick={() => story.go(i * 2, i * 2 + 1)}>
            {b.name}
          </button>
        ))}
      </div>
      <Turns on={story.beat}>
        {BUGS.flatMap((bug) =>
          [false, true].map((corrected) => {
            const answer = bug.answer(corrected);
            const [from, to] = bug.part ?? [0, 99];
            const marked = corrected ? bug.fixed.marked : bug.marked;
            return (
              <div key={`${bug.id} ${corrected}`} className={styles.bug} data-corrected={corrected || undefined}>
                <h4>{bug.name}</h4>
                <p className={styles.asks}>
                  <span>The contract asks</span>
                  {bug.asks}
                </p>
                <div className={styles.query}>
                  <p>{corrected ? 'Corrected' : 'As found'}</p>
                  <Code
                    lines={QUERIES[corrected ? bug.fixed.query : bug.found].slice(from, to)}
                    marked={marked.map((i) => i - from)}
                    tone={corrected ? 'right' : 'wrong'}
                    label={`${bug.name}: the query${corrected ? ', corrected' : ' as found'}`}
                  />
                </div>
                <div className={styles.log} tabIndex={0} role="region" aria-label="The log">
                  <table>
                    <thead>
                      <tr>
                        {bug.columns.map((c) => (
                          <th key={c} scope="col">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bug.rows.map((row, i) => (
                        <tr key={i} data-hot={bug.hot.includes(i) || undefined} style={{ animationDelay: `${300 + i * 110}ms` }}>
                          {row.map((cell, k) => (
                            <td key={k}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                      {bug.more && (
                        <tr>
                          <td colSpan={bug.columns.length}>{bug.more}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <dl className={styles.ends}>
                  <div>
                    <dt>The right answer</dt>
                    <dd>{bug.should}</dd>
                  </div>
                  <div data-c={answer.right ? 'sun' : 'foe'}>
                    <dt>The rule’s answer</dt>
                    <dd>{answer.text}</dd>
                  </div>
                </dl>
                <p className={styles.why}>{corrected ? bug.fixed.why : bug.why}</p>
              </div>
            );
          }),
        )}
      </Turns>
      <Player story={story} beats={BEATS} />
    </div>
  );
}
