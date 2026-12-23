'use client';

import { useState } from 'react';
import { BUGS, entropy, entropyAlerts } from './bug-cases';
import { Code } from './code';
import { QUERIES } from './queries';
import styles from './figures.module.css';

/**
 * Bugs found in public rules. Each opens on the query as found, the log it gets wrong and what it should
 * have done. The answers are worked out by `bug-cases.ts`, for the query shown.
 */
export function Bugs() {
  const [id, setId] = useState(BUGS[0].id);
  const [corrected, setCorrected] = useState(false);
  const [name, setName] = useState('KxQv');
  const bug = BUGS.find((b) => b.id === id)!;
  const fixed = corrected ? bug.fixed : undefined;
  const typed = !bug.fixed;
  const answer = typed
    ? { text: entropyAlerts(name) ? 'Alert' : 'No alert', right: entropyAlerts(name) }
    : bug.answer(corrected);

  return (
    <div className={`${styles.panel} ${styles.bugs}`}>
      <div className={styles.kinds} role="group" aria-label="Kinds of bug">
        {BUGS.map((b) => (
          <button
            key={b.id}
            type="button"
            aria-pressed={b.id === id}
            onClick={() => {
              setId(b.id);
              setCorrected(false);
            }}
          >
            {b.name}
          </button>
        ))}
      </div>
      <div className={styles.bug}>
        <div className={styles.bughead}>
          <p>
            <span>The contract asks</span>
            {bug.asks}
          </p>
          {bug.fixed && (
            <div className={styles.tabs} role="group" aria-label="The query shown">
              <button type="button" aria-pressed={!corrected} onClick={() => setCorrected(false)}>
                As found
              </button>
              <button type="button" aria-pressed={corrected} onClick={() => setCorrected(true)}>
                Corrected
              </button>
            </div>
          )}
        </div>
        <Code lines={QUERIES[fixed?.query ?? bug.found]} marked={fixed?.marked ?? bug.marked} label={`${bug.name}: the query${fixed ? ', corrected' : ''}`} />
        {typed ? (
          <div className={styles.typed}>
            <label>
              <span>Type a service name</span>
              <input value={name} maxLength={24} spellCheck={false} autoComplete="off" autoCapitalize="off" onChange={(e) => setName(e.target.value)} />
            </label>
            <p>
              <span>Letters</span>
              <b>{[...name].length}</b>
            </p>
            <p>
              <span>Entropy</span>
              <b>{entropy(name).toFixed(2)}</b>
            </p>
            <p>
              <span>Highest possible</span>
              <b>{Math.log2(Math.max(1, [...name].length)).toFixed(2)}</b>
            </p>
          </div>
        ) : (
          <div className={styles.log} tabIndex={0} role="region" aria-label="The log">
            <table key={id}>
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
                  <tr key={i} data-hot={bug.hot.includes(i) || undefined} style={{ animationDelay: `${i * 70}ms` }}>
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
        )}
        <dl className={styles.ends} aria-live="polite">
          <div>
            <dt>The right answer</dt>
            <dd>{bug.should}</dd>
          </div>
          <div data-c={answer.right ? 'sun' : 'foe'}>
            <dt>The rule’s answer</dt>
            <dd key={answer.text}>{answer.text}</dd>
          </div>
        </dl>
        <p className={styles.why}>{fixed ? fixed.why : bug.why}</p>
      </div>
    </div>
  );
}
