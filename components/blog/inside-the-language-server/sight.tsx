'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, usePlay, useDrawing } from './play';
import { RULE } from './sight-rule';
import { ease, RED } from './strokes';
import styles from './post.module.css';

/** What opentide 1.5.2 reports on the rule, by line, and the words it underlines. */
const FOUND = [
  { line: 20, word: 'T1059.01', kind: 'ATT&CK', says: 'no such technique' },
  { line: 21, word: '00000000-0000-4000-8002-000000000002', kind: 'Repository', says: 'no objective has this id' },
  { line: 32, word: 'ProcessCommandLne', kind: 'KQL', says: 'not a column' },
  { line: 35, word: 'PT30M', kind: 'Sentinel', says: 'looks back less than it waits' },
  { line: 48, word: 'wehre', kind: 'SPL', says: 'not a command' },
  { line: 59, word: 'KEP', kind: 'ES|QL', says: 'not a command' },
  { line: 67, word: 'gropBy', kind: 'CQL', says: 'not a function' },
  { line: 78, word: 'comand_line', kind: 'YARA-L', says: 'not a field' },
  { line: 84, word: 'proc.nme', kind: 'Falco', says: 'not a field' },
];
/** What each tool reads, first and last line, when it is handed its part of the file. */
const TOOLS: { name: string; sees: [number, number][]; says: string }[] = [
  { name: 'A YAML editor', sees: [], says: 'On its own, it sees the YAML. Every query is one long string to it.' },
  { name: 'Kusto Explorer', sees: [[30, 32]], says: 'Reads KQL, once you copy the query into a file of its own.' },
  { name: 'Elastic’s parser', sees: [[56, 59]], says: 'Reads ES|QL, and checks how it is written.' },
  { name: 'opentide', sees: [[1, 85]], says: 'Reads the whole rule, six query languages in it, and the repository around it.' },
];
const STARTS = [0, 2.6, 5.2, 7.8];
const ENDS = [2.6, 5.2, 7.8, 15];
const SWEEP = 5.2;

/** One rule file, every word a stroke, and how much of it each tool can read. */
export function Sight() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const play = usePlay(root, ENDS);
  const { at } = play;
  const now = play.step;
  /** How far down the file opentide has read, in lines. */
  const read = between(at, STARTS[3] + 0.4, STARTS[3] + 0.4 + SWEEP) * RULE.length;
  const caught = FOUND.filter(({ line }) => read >= line).length;

  useDrawing(canvas, (g, width, height) => {
    const wide = width < 560;
    const step = height / RULE.length;
    const thick = step * 0.52;
    const char = Math.min(6.4, (width * (wide ? 0.98 : 0.6)) / 82);
    const lit = ease(between(at, STARTS[now], STARTS[now] + 0.6));
    const sees = (line: number) => (now === 3 ? line <= read : TOOLS[now].sees.some(([from, to]) => line >= from && line <= to));
    RULE.forEach((text, i) => {
      const line = i + 1;
      const y = i * step + step / 2 - thick / 2;
      for (const { 0: word, index } of text.matchAll(/\S+/g)) {
        const key = /^[\w-]+:$/.test(word);
        g.globalAlpha = sees(line) ? 0.24 + 0.76 * (now === 3 ? 1 : lit) : now === 0 && key ? 0.24 + 0.5 * lit : 0.24;
        g.fillStyle = sees(line) && !key ? '#fff' : SKY;
        g.fillRect(index * char, y, word.length * char - char * 0.35, thick);
      }
    });
    g.globalAlpha = 1;
    if (now === 3 && read < RULE.length && read > 0) {
      g.fillStyle = SUN;
      g.fillRect(0, read * step, width * (wide ? 1 : 0.62), 2);
    }
    FOUND.forEach(({ line, word }, i) => {
      if (now < 3 || read < line) return;
      const age = ((read - line) / RULE.length) * SWEEP + (at - Math.min(at, STARTS[3] + 0.4 + SWEEP));
      const turn = ease(between(age, 0.25, 0.7));
      const x = RULE[line - 1].indexOf(word) * char;
      const y = (line - 0.5) * step;
      const w = word.length * char;
      g.fillStyle = turn ? SUN : RED;
      g.fillRect(x - 1, y - step * 0.55, w + 2, step * 1.1);
      if (wide) return;
      // A line from the words to what is said about them.
      const reach = ease(between(age, 0.2, 0.7));
      const to = [width * 0.68, ((i + 0.5) * height) / FOUND.length];
      const from = [x + w + 6, y];
      const bend = (to[0] - from[0]) * 0.5;
      g.strokeStyle = SUN;
      g.lineWidth = 1.5;
      g.save();
      g.beginPath();
      g.rect(0, 0, from[0] + (to[0] - from[0]) * reach, height);
      g.clip();
      g.beginPath();
      g.moveTo(from[0], from[1]);
      g.bezierCurveTo(from[0] + bend, from[1], to[0] - bend, to[1], to[0], to[1]);
      g.stroke();
      g.restore();
    });
  });

  return (
    <div className={styles.panel} ref={root}>
      <ol className={styles.tools}>
        {TOOLS.map(({ name }, i) => (
          <li key={name} data-now={i === now || undefined}>
            {name}
          </li>
        ))}
      </ol>
      <p className={styles.sees}>{TOOLS[now].says}</p>
      <div className={styles.sight}>
        <canvas ref={canvas} role="img" aria-label="A rule of 85 lines. A YAML editor sees its keys, Kusto Explorer three lines, Elastic’s parser four, and opentide all of them." />
        <ul>
          {FOUND.map(({ line, kind, says }) => (
            <li key={line} data-on={(now === 3 && read >= line + 6) || (now === 3 && play.done) || undefined}>
              <b>{kind}</b> <span>{says}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className={styles.count}>
        {now === 1 || now === 2 ? 'At most ' : ''}
        <strong>{[0, 1, 1, caught][now]}</strong> of the 9 mistakes in this file
      </p>
      <Controls player={play} />
    </div>
  );
}
