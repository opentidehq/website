'use client';

import { Fragment, useState } from 'react';
import styles from './python-to-rust.module.css';

const VERDICTS = ['Rust is wrong', 'Python is wrong', 'Both are fine', 'Both are wrong'] as const;

type Tone = 'e' | 'k' | 'd' | 's' | 'm' | 'p';
type Line = (string | [Tone, string])[];

interface Case {
  title: string;
  file: Line[];
  python: Line[];
  rust: Line[];
  answer: number;
  why: string;
  link: { href: string; label: string };
}

const PR = 'https://github.com/opentidehq/opentide/pull/';
const ok = (text: string): Line => [['k', '✓'], ` ${text}`];

const CASES: Case[] = [
  {
    title: 'A Sentinel rule with part of its grouping missing',
    file: [
      [['p', 'grouping'], ':'],
      ['  ', ['p', 'event'], ': ', ['s', 'SingleAlert']],
    ],
    python: [
      [['e', 'error[compile_missing_field]']],
      ['configurations.sentinel.grouping.alert'],
      ['is missing'],
    ],
    rust: [ok('12 objects valid')],
    answer: 0,
    why: 'The new validate never tried to build the rule for Sentinel, so it passed here and would have failed on deploy. No test had caught it. We gave validate the compiler that deploy uses.',
    link: { href: `${PR}1059`, label: 'The fix' },
  },
  {
    title: 'A review date that doesn’t exist',
    file: [[['p', 'reviewed'], ': ', ['s', '2026-02-30']]],
    python: [
      [['e', 'error[yaml_parse]']],
      ['Could not parse object YAML:'],
      ["'2026-02-30' is not a valid date"],
      [['d', '2 objects checked · 0 queries']],
    ],
    rust: [
      [['e', 'error[schema_validation]']],
      ['metadata.reviewed is not a valid'],
      ['date or time'],
      [['d', '3 objects checked · 1 query']],
    ],
    answer: 1,
    why: 'Both noticed the date. But Python’s YAML reader threw the whole file away because of it, so nothing else in the rule was checked, its query included. Rust names the bad field and carries on.',
    link: { href: `${PR}871`, label: 'The new reader' },
  },
  {
    title: 'A file whose name doesn’t match its rule',
    file: [[['d', 'objects/rules/r.yaml']]],
    python: [
      [['m', 'warning[filename_mismatch]']],
      ['Filename ', ['s', "'r.yaml'"], ' does not match'],
      ['slugify(name)=', ['s', "'sentinel-kql-rule'"]],
    ],
    rust: [
      [['m', 'warning[filename_mismatch]']],
      ['Filename ', ['s', '"r.yaml"'], ' does not match'],
      ['slugify(name)=', ['s', '"sentinel-kql-rule"']],
    ],
    answer: 2,
    why: 'Look at the quotes. Python and Rust print text differently, and nobody’s detection depends on it. We kept Rust’s and wrote it down. That one decision became 2,399 entries in the ledger.',
    link: { href: `${PR}1068`, label: 'The change' },
  },
  {
    title: 'A comment inside a folded query',
    file: [
      [['p', 'query'], ': ', ['m', '>-']],
      ['  SecurityEvent'],
      ['  ', ['d', '// only failed handles']],
      ['  | ', ['m', 'where'], ' EventID == ', ['s', '4656']],
    ],
    python: [ok('1 object valid · 1 query')],
    rust: [ok('1 object valid · 1 query')],
    answer: 3,
    why: 'The >- joins the lines into one, so the comment swallows the filter after it. The deployed rule would match every security event. The engines agreed, and a comparison has nothing to say when they agree. A smoke test against real products found it. Today it’s an error.',
    link: { href: `${PR}1687`, label: 'The fix' },
  },
];

function Lines({ lines }: { lines: Line[] }) {
  return lines.map((line, i) => (
    <Fragment key={i}>
      {line.map((part, j) =>
        typeof part === 'string' ? (
          part
        ) : (
          <span key={j} className={styles[`tone-${part[0]}`]}>
            {part[1]}
          </span>
        ),
      )}
      {i < lines.length - 1 && '\n'}
    </Fragment>
  ));
}

export function Judge() {
  const [at, setAt] = useState(0);
  const [given, setGiven] = useState<(number | null)[]>(() => CASES.map(() => null));
  const now = CASES[at];
  const choice = given[at];
  const done = given.every((g) => g !== null);
  const right = given.filter((g, i) => g === CASES[i].answer).length;

  return (
    <div className={styles.judge}>
      <div className={styles.steps}>
        {CASES.map((c, i) => (
          <button
            key={c.title}
            type="button"
            aria-current={i === at ? 'step' : undefined}
            data-given={given[i] === null ? undefined : given[i] === c.answer ? 'right' : 'other'}
            aria-label={`Case ${i + 1}: ${c.title}`}
            onClick={() => setAt(i)}
          >
            {i + 1}
          </button>
        ))}
        <p>{now.title}</p>
      </div>

      <div key={at} className={styles.evidence}>
        <div className={styles.source}>
          <p className={styles.who}>The file</p>
          <pre>
            <Lines lines={now.file} />
          </pre>
        </div>
        <div>
          <p className={styles.who}>Python said</p>
          <pre>
            <Lines lines={now.python} />
          </pre>
        </div>
        <div>
          <p className={styles.who}>Rust said</p>
          <pre>
            <Lines lines={now.rust} />
          </pre>
        </div>
      </div>

      <div className={styles.verdicts} role="group" aria-label="Your verdict">
        {VERDICTS.map((verdict, i) => (
          <button
            key={verdict}
            type="button"
            disabled={choice !== null}
            data-state={choice === null ? undefined : i === now.answer ? 'answer' : i === choice ? 'yours' : 'rest'}
            onClick={() => setGiven((all) => all.map((g, k) => (k === at ? i : g)))}
          >
            {verdict}
          </button>
        ))}
      </div>

      <div className={styles.ruling} aria-live="polite">
        {choice === null ? (
          <p className={styles.quiet}>What would you have ruled?</p>
        ) : (
          <>
            <p>
              <strong>{choice === now.answer ? 'We ruled the same.' : `We ruled: ${VERDICTS[now.answer].toLowerCase().replace('rust', 'Rust').replace('python', 'Python')}.`}</strong>{' '}
              {now.why} <a className={styles.link} href={now.link.href}>{now.link.label}</a>
            </p>
            {at < CASES.length - 1 ? (
              <button type="button" className={styles.next} onClick={() => setAt(at + 1)}>
                Next case
              </button>
            ) : (
              done && (
                <p className={styles.score}>
                  You and the review agreed on {right} of {CASES.length}.
                </p>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
