'use client';

import { useRef, type ReactNode } from 'react';
import { Controls } from '../figure';
import { Code, type Part } from './code';
import { usePlay } from './play';
import styles from './post.module.css';

interface Kind {
  count: number;
  what: string;
  language: string;
  wrong: Part[];
  right: Part[];
  /** What the platform makes of it, and what the fix changes. */
  why: ReactNode;
  /** One event or query, and what becomes of it before and after. */
  seen: string;
  before: string;
  after: string;
}

/** The kinds of mistakes in the 30 public rules. The code is ours: it shows the kind, not a rule. */
const KINDS: Kind[] = [
  {
    count: 21,
    what: 'A wildcard that is only a star',
    language: 'EQL',
    wrong: ['process.args ', ['x', 'in'], ' (', ['s', '"-o*"'], ', ', ['s', '"--output*"'], ')'],
    right: ['process.args ', ['y', 'like'], ' (', ['s', '"-o*"'], ', ', ['s', '"--output*"'], ')'],
    why: (
      <>
        <code>in</code> compares character by character, so it waits for an argument that ends in a real star. <code>like</code> reads the star as “anything”.
      </>
    ),
    seen: '--output=/tmp/x',
    before: 'missed',
    after: 'found',
  },
  {
    count: 4,
    what: 'A value the field never has',
    language: 'KQL, on ASIM',
    wrong: [['f', 'where'], ' EventType != ', ['x', '"DeleteFile"']],
    right: [['f', 'where'], ' EventType != ', ['y', '"FileDeleted"']],
    why: (
      <>
        Microsoft’s ASIM schema calls it <code>FileDeleted</code>. No event ever says <code>DeleteFile</code>, so the condition leaves nothing out.
      </>
    ),
    seen: 'EventType: FileDeleted',
    before: 'still counted',
    after: 'left out',
  },
  {
    count: 2,
    what: 'A backslash that disappears',
    language: 'Kibana KQL',
    wrong: ['file.path: ', ['s', '"C:'], ['x', '\\t'], ['s', 'ools'], ['x', '\\n'], ['s', 'ew"']],
    right: ['file.path: ', ['s', '"C:'], ['y', '\\\\'], ['s', 'tools'], ['y', '\\\\'], ['s', 'new"']],
    why: (
      <>
        Inside quotes, <code>\t</code> is a tab and <code>\n</code> is a new line. The rule looks for a path that can’t exist. Two backslashes make a real one.
      </>
    ),
    seen: 'C:\\tools\\new',
    before: 'missed',
    after: 'found',
  },
  {
    count: 2,
    what: 'A query that can’t run',
    language: 'KQL',
    wrong: [['f', 'join'], ' kind=inner ', ['x', '(AuditLogs)']],
    right: [['f', 'join'], ' kind=inner (AuditLogs) ', ['y', 'on CorrelationId']],
    why: 'A join has to say which column the two tables share. Without it, Kusto refuses the whole query and the rule never runs.',
    seen: 'The rule',
    before: 'refused',
    after: 'runs',
  },
  {
    count: 1,
    what: 'A number compared as text',
    language: 'Kibana KQL, then ES|QL',
    wrong: ['user.id >= ', ['x', '1000']],
    right: [['f', 'WHERE'], ' ', ['y', 'TO_LONG('], 'user.id', ['y', ')'], ' >= ', ['n', '1000']],
    why: (
      <>
        Elastic stores <code>user.id</code> as text, and as text “33” comes after “1000”. Kibana KQL can’t convert it, so the test moves to ES|QL, which can.
      </>
    ),
    seen: 'user.id: 33, a system account',
    before: 'taken for a person',
    after: 'left out',
  },
];
const EACH = 4;
const FIX = 2.2;
const ENDS = KINDS.map((_, i) => (i + 1) * EACH);

/** Each kind of mistake: the code as it was written, why it is wrong, and the code that does what was meant. */
export function Fixes() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS, (at) => KINDS.map((_, i) => [at > i * EACH + 0.2, at > i * EACH + FIX]));
  const { at } = play;
  return (
    <div className={styles.code} ref={root}>
      <ol className={styles.fixes}>
        {KINDS.map(({ count, what, language, wrong, right, why, seen, before, after }, i) => {
          const met = at > i * EACH + 0.2;
          const fixed = at > i * EACH + FIX;
          return (
            <li key={what} data-on={met || undefined} data-fixed={fixed || undefined}>
              <div className={styles.kind}>
                <strong>{count}</strong>
                <p>
                  <b>{what}</b>
                  <span>{language}</span>
                </p>
              </div>
              <pre>
                <span data-line="wrong">
                  <Code parts={wrong} />
                </span>
                <span data-line="right">
                  <Code parts={right} />
                </span>
              </pre>
              <div className={styles.why}>
                <p>{why}</p>
                <p className={styles.seen}>
                  <code>{seen}</code>
                  <span>
                    <em>{before}</em>
                    <em>{after}</em>
                  </span>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <Controls player={play} />
    </div>
  );
}
