'use client';

import { useRef, type CSSProperties } from 'react';
import { Controls } from '../figure';
import { usePlay } from './play';
import styles from './post.module.css';

export const TONES = { table: '#4fd1b5', key: '#ff7ab2', op: '#e4e7ee', column: '#79d0ff', text: '#a8e06c', call: '#8fb4ff', mark: '#939aa8' };

interface Word {
  text: string;
  tone: keyof typeof TONES;
  /** Its place in the text: line and character. */
  line: number;
  char: number;
  /** Its place in the tree. A word without one falls away: the tree says what it said. */
  seat?: [x: number, row: number];
  /** What it turns out to be, and since which step that is known. */
  is?: string;
  known?: number;
}

const STAGE = 2.4;
const SIGN = 12.4;
const LEAF = 16;
/** Where each word goes, in the order of the query: a real query with one mistake, in its last line. */
export const WORDS: Word[] = [
  { text: 'DeviceEvents', tone: 'table', line: 0, char: 0, seat: [STAGE, 0], is: 'table' },
  { text: '|', tone: 'mark', line: 1, char: 0 },
  { text: 'where', tone: 'key', line: 1, char: 2, seat: [STAGE, 2.5] },
  { text: 'ActionType', tone: 'column', line: 1, char: 8, seat: [LEAF, 2], is: 'text' },
  { text: '==', tone: 'op', line: 1, char: 19, seat: [SIGN, 2.5] },
  { text: '"OpenProcessApiCall"', tone: 'text', line: 1, char: 22, seat: [LEAF, 3] },
  { text: '|', tone: 'mark', line: 2, char: 0 },
  { text: 'where', tone: 'key', line: 2, char: 2, seat: [STAGE, 4.5] },
  { text: 'FileName', tone: 'column', line: 2, char: 8, seat: [LEAF, 4], is: 'text' },
  { text: '=~', tone: 'op', line: 2, char: 17, seat: [SIGN, 4.5] },
  { text: '"lsass.exe"', tone: 'text', line: 2, char: 20, seat: [LEAF, 5] },
  { text: '|', tone: 'mark', line: 3, char: 0 },
  { text: 'summarize', tone: 'key', line: 3, char: 2, seat: [STAGE, 7.5] },
  { text: 'Opens', tone: 'column', line: 3, char: 12, seat: [LEAF, 6], is: 'number' },
  { text: '=', tone: 'op', line: 3, char: 18, seat: [SIGN, 6.5] },
  { text: 'count', tone: 'call', line: 3, char: 20, seat: [LEAF, 7], is: 'number' },
  { text: '(', tone: 'mark', line: 3, char: 25 },
  { text: ')', tone: 'mark', line: 3, char: 26 },
  { text: 'by', tone: 'key', line: 4, char: 4, seat: [SIGN, 8.5] },
  { text: 'DeviceName', tone: 'column', line: 4, char: 7, seat: [LEAF, 8], is: 'text' },
  { text: ',', tone: 'mark', line: 4, char: 17 },
  { text: 'InitiatingProcessFileName', tone: 'column', line: 4, char: 19, seat: [LEAF, 9], is: 'text' },
  { text: '|', tone: 'mark', line: 5, char: 0 },
  { text: 'where', tone: 'key', line: 5, char: 2, seat: [STAGE, 10.5] },
  { text: 'Opens', tone: 'column', line: 5, char: 8, seat: [LEAF, 10], is: 'number' },
  { text: '>', tone: 'op', line: 5, char: 14, seat: [SIGN, 10.5] },
  { text: '"3"', tone: 'text', line: 5, char: 16, seat: [LEAF, 11], is: 'text', known: 5 },
];
const WRONG = 25;

/** The stages of the query, and how many columns each leaves for the next. */
const STAGES = [
  { row: 0, columns: 72 },
  { row: 2.5, columns: 72 },
  { row: 4.5, columns: 72 },
  { row: 7.5, columns: 3 },
  { row: 10.5, columns: 3 },
];
/** From a word to the words it holds: where the line starts and ends. */
const BRANCHES: [number, number, number, number][] = [
  [7.8, 2.5, SIGN, 2.5],
  [7.8, 4.5, SIGN, 4.5],
  [11.6, 7.5, SIGN, 6.5],
  [11.6, 7.5, SIGN, 8.5],
  [7.8, 10.5, SIGN, 10.5],
  ...[2.5, 4.5, 6.5, 8.5, 10.5].flatMap((row): [number, number, number, number][] => [
    [SIGN + 2.4, row, LEAF, row - 0.5],
    [SIGN + 2.4, row, LEAF, row + 0.5],
  ]),
];

/** What each layer adds, and one mistake in this query that can't be seen without it. */
const LAYERS = [
  { name: 'Text', knows: '180 characters. To most tools, a query in a YAML file never becomes more than this.', mistake: null, says: 'Nothing to check yet' },
  { name: 'Words', knows: '27 words, and what kind each one is.', mistake: '"lsass.exe', says: 'a quote that never closes' },
  { name: 'Skeleton', knows: 'A tree. Pipes, commas and brackets have done their work and fall away. What holds what stays, whatever the words are.', mistake: 'where Opens >', says: 'nothing to compare with' },
  { name: 'Names', knows: 'Each name is looked up: a table, its columns, a function, and what they contain.', mistake: 'FileNme', says: 'did you mean FileName?' },
  { name: 'Columns', knows: 'What flows from one step to the next. 72 columns go into the summarize, and 3 come out.', mistake: 'where FileName', says: 'gone after the summarize' },
  { name: 'Types', knows: 'Opens is a number and "3" is text. Kusto would refuse this query. You know before you save it.', mistake: 'Opens > "3"', says: 'a number against a text' },
];
const STARTS = [0, 2, 5, 10, 14, 18];
const ENDS = [...STARTS.slice(1).map((from) => from - 0.05), 22];
const ROW = 1.78;
/** The size of the column counts, which their places are measured in. */
const SMALL = 0.8;
const place = (x: number, row: number): CSSProperties => ({ transform: `translate(${(x * 0.6).toFixed(2)}em, ${(row * ROW).toFixed(2)}em)` });

/** Words that touch in the text stand a little apart once they are words. */
const air = (i: number) => ({ 16: 0.45, 17: 0.9, 20: 0.45 })[i] ?? 0;

/** One query, taken down to its skeleton and built up again into something that can be checked. */
export function Peel() {
  const root = useRef<HTMLDivElement>(null);
  const layer = (at: number) => STARTS.findLastIndex((from) => at >= from);
  const play = usePlay(root, ENDS, layer);
  const step = layer(play.at);
  const tree = step >= 2;
  return (
    <div className={styles.code} ref={root}>
      <div className={styles.peel}>
        <div className={styles.stage} data-step={step} role="img" aria-label="A query of six lines turns into words, a tree, names, columns and types">
          <div style={{ height: `${12.4 * ROW}em` }}>
            <svg viewBox={`0 0 47 ${12.4 * ROW}`} preserveAspectRatio="none" data-on={tree || undefined}>
              <g transform={`translate(0 ${ROW / 2}) scale(1 ${ROW})`}>
                {STAGES.slice(1).map(({ row }, i) => (
                  <path key={row} d={`M0.8 ${STAGES[i].row}V${row}`} strokeWidth={step >= 4 ? Math.max(1.5, STAGES[i].columns / 9) : 1.5} data-flow={step >= 4 || undefined} />
                ))}
                {STAGES.map(({ row }) => (
                  <path key={row} d={`M0.8 ${row}H2`} strokeWidth="1.5" />
                ))}
                {BRANCHES.map(([x, row, toX, toRow], i) => (
                  <path key={i} d={`M${x} ${row}C${(x + toX) / 2} ${row} ${(x + toX) / 2} ${toRow} ${toX - 0.4} ${toRow}`} strokeWidth="1.5" />
                ))}
              </g>
            </svg>
            {WORDS.map(({ text, tone, line, char, seat, is, known = 3 }, i) => {
              const told = is && step >= known;
              return (
                <span
                  key={i}
                  className={styles.word}
                  data-boxed={step === 1 || undefined}
                  data-bare={(step === 2 && seat?.[0] === LEAF) || (step === 2 && i === 0) || undefined}
                  data-gone={(tree && !seat) || undefined}
                  data-wrong={(step === 5 && i >= WRONG - 1) || undefined}
                  style={{ ...(tree && seat ? place(...seat) : place(char + (step === 1 ? air(i) : 0), line * 2)), color: step ? TONES[tone] : undefined, transitionDelay: `${i * 18}ms` }}
                >
                  <b>{tone === 'call' && tree ? 'count()' : text}</b>
                  {is && <small data-on={told || undefined}>{is}</small>}
                </span>
              );
            })}
            {STAGES.map(({ row, columns }) => (
              <span key={row} className={styles.width} data-on={step >= 4 || undefined} data-few={columns < 72 || undefined} style={place(STAGE / SMALL, (row + 0.98) / SMALL)}>
                {columns} columns
              </span>
            ))}
          </div>
        </div>
        <ol className={styles.ladder}>
          {LAYERS.map(({ name, mistake, says }, i) => (
            <li key={name} data-on={i <= step || undefined} data-now={i === step || undefined}>
              <b>{name}</b>
              <p>
                {mistake && <code>{mistake}</code>} <span>{says}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
      <p className={styles.note}>{LAYERS[step].knows}</p>
      <Controls player={play} />
    </div>
  );
}
