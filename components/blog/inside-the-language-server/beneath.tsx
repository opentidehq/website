'use client';

import { useRef } from 'react';
import { SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { Code, type Part } from './code';
import { between, usePlay, useDrawing } from './play';
import { part } from './strokes';
import styles from './post.module.css';

/** The step of the MIR that a line of a query becomes. */
type Of = 'where' | 'group' | 'more' | '';

/** One idea in three languages. What each leaves out is what `opentide explain query` answers for it. */
const QUERIES: { language: string; lines: [Of, Part[]][] }[] = [
  {
    language: 'KQL',
    lines: [
      ['', ['SigninLogs']],
      ['where', ['| ', ['k', 'where'], ' ResultType != ', ['s', '"0"']]],
      ['where', ['    ', ['k', 'and'], ' UserPrincipalName != ', ['s', '"admin"']]],
      ['group', ['| ', ['k', 'summarize'], ' Failures = ', ['f', 'count'], '()']],
      ['group', ['    ', ['k', 'by'], ' IPAddress']],
      ['more', ['| ', ['k', 'where'], ' Failures > ', ['n', '10']]],
    ],
  },
  {
    language: 'SPL',
    lines: [
      ['', ['index=auth']],
      ['where', ['    action=', ['s', 'failure']]],
      ['where', ['    user!=', ['s', 'admin']]],
      ['group', ['| ', ['k', 'stats'], ' ', ['f', 'count'], ' ', ['k', 'AS'], ' failures']],
      ['group', ['    ', ['k', 'by'], ' src_ip']],
      ['more', ['| ', ['k', 'where'], ' failures > ', ['n', '10']]],
    ],
  },
  {
    language: 'ES|QL',
    lines: [
      ['', [['k', 'FROM'], ' logs-*']],
      ['where', ['| ', ['k', 'WHERE'], ' event.outcome == ', ['s', '"failure"']]],
      ['where', ['    ', ['k', 'AND'], ' user.name != ', ['s', '"admin"']]],
      ['group', ['| ', ['k', 'STATS'], ' failures = ', ['f', 'COUNT'], '(*)']],
      ['group', ['    ', ['k', 'BY'], ' source.ip']],
      ['more', ['| ', ['k', 'WHERE'], ' failures > ', ['n', '10']]],
    ],
  },
];
interface Layer {
  of: Of | 'keep';
  says: string;
  /** What the queries leave out, one entry for each language. */
  unsaid: string[][];
}
const LAYERS: Layer[] = [
  {
    of: 'where',
    says: 'where the logon failed and user != "admin"',
    unsaid: [
      ['no user: kept', 'Admin: kept'],
      ['no user: dropped', 'Admin: dropped'],
      ['no user: dropped', 'Admin: kept'],
    ],
  },
  { of: 'group', says: 'group by address, failures = count()', unsaid: [['no address: a group'], ['no address: dropped'], ['no address: a group']] },
  { of: 'more', says: 'where failures > 10', unsaid: [[], [], []] },
  { of: 'keep', says: 'keep', unsaid: [['every row'], ['every row'], ['1,000 rows, any']] },
];
const SAYS = [
  'Which addresses failed to log on more than ten times, admin aside? Three languages, one question.',
  'Below the surface, the three filters become one. So do the counting and the threshold.',
  'Then the MIR adds what the queries don’t say. Everything in yellow changes the result, and none of it is in the text above.',
  'A check reads this layer only. Written once, it finds both queries that lose a logon without a user.',
];
const ENDS = [3.5, 10, 16, 21];
const LANDS = [4, 6, 8, 11.5];
const UNSAID = 11;
const CHECK = 17;

/** Three queries above the surface, and the one layer that they share beneath it. */
export function Beneath() {
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const view = (at: number) =>
    [
      LANDS.findLastIndex((from) => at >= from && at < from + 1.8),
      LANDS.map((from) => at >= from),
      LAYERS.map((_, layer) => at >= UNSAID + layer * 0.8),
      at >= CHECK,
    ] as const;
  const play = usePlay(root, ENDS, view);
  const { step } = play;
  const [landing, landed, told, checked] = view(play.at);
  useDrawing(surface, play, (g, width, height, at) => {
    const gap = 13;
    g.lineWidth = 3;
    g.lineCap = 'round';
    for (let row = 0; row < 4; row++) {
      for (let x = part(row, 5) * gap; x < width; x += gap) {
        // A layer that goes under sends one wave along the surface.
        const wave = LANDS.reduce((sum, from) => {
          const gone = between(at, from - 0.4, from + 1.4);
          return sum + Math.sin(gone * Math.PI) * Math.exp(-(((x / width - gone) * 6) ** 2));
        }, 0);
        const y = height * (0.3 + row * 0.17) - wave * height * 0.24 + Math.sin(x / 46 + row * 1.7 + at * 1.3) * 2.4;
        g.strokeStyle = wave > 0.35 && row === 0 ? SUN : `rgba(174,188,255,${0.95 - row * 0.22})`;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + gap * 0.55, y);
        g.stroke();
      }
    }
  });
  return (
    <div className={`${styles.code} ${styles.beneath}`} ref={root}>
      <ul className={styles.above}>
        {QUERIES.map(({ language, lines }) => (
          <li key={language}>
            <b>{language}</b>
            <pre>
              {lines.map(([of, parts], i) => (
                <span key={i} data-sinks={(of && of === LAYERS[landing]?.of) || undefined}>
                  <Code parts={parts} />
                </span>
              ))}
            </pre>
          </li>
        ))}
      </ul>
      <canvas ref={surface} aria-hidden="true" />
      <ol className={styles.below}>
        {LAYERS.map(({ of, says, unsaid }, layer) => (
          <li key={of} data-on={landed[layer] || undefined}>
            <code>{says}</code>
            {unsaid.some(({ length }) => length > 0) && (
              <ul data-on={told[layer] || undefined}>
                {unsaid.map((notes, i) => (
                  <li key={QUERIES[i].language}>
                    <b>{QUERIES[i].language}</b>
                    {notes.map((note) => (
                      <em key={note} data-found={(checked && note === 'no user: dropped') || undefined}>
                        {note}
                      </em>
                    ))}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className={styles.note}>{SAYS[step]}</p>
      <Controls player={play} />
    </div>
  );
}
