'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls, typed, typingTime } from '../figure';
import { Code, type Part } from './code';
import { between, usePlay, useDrawing } from './play';
import { ease, part, RED } from './strokes';
import styles from './post.module.css';

/**
 * A session of 25 December 2026: Claude Haiku 5.5 wrote a YARA-L rule from memory and could only ask opentide
 * 1.5.2. These are the lines of its two drafts that changed, with the messages opentide printed.
 */
const COMMAND = 'opentide validate query --file spray.yaral';
const FIRST: { parts: Part[]; bad?: boolean }[] = [
  { parts: [['k', 'condition:']] },
  { parts: ['  $fail ', ['f', 'and'], ' $ok ', ['f', 'and'], ' #failed_user > ', ['n', '10']] },
  { parts: [['x', 'outcome:']], bad: true },
  { parts: ['  $risk_score = ', ['x', 'min'], '(', ['n', '100'], ', ', ['n', '40']], bad: true },
  { parts: ['    + (', ['x', '$distinct_accounts_failed'], ' * ', ['n', '2'], ')'], bad: true },
  { parts: ['    + (', ['x', '$is_admin_target'], ' * ', ['n', '30'], ')'], bad: true },
  { parts: ['    + (', ['x', '$source_countries'], ' * ', ['n', '5'], '))'], bad: true },
];
const SECOND: { parts: Part[]; good?: boolean }[] = [
  { parts: [['k', 'outcome:']], good: true },
  { parts: ['  $risk_score ='], good: true },
  { parts: ['    ', ['f', 'if'], '($is_admin_target = ', ['n', '1'], ', ', ['n', '60'], ', ', ['n', '30'], ')'], good: true },
  { parts: ['    + ', ['f', 'if'], '($distinct_accounts_failed > ', ['n', '20'], ', ', ['n', '20'], ', ', ['n', '10'], ')'], good: true },
  { parts: ['    + ', ['f', 'if'], '($source_countries > ', ['n', '1'], ', ', ['n', '10'], ', ', ['n', '0'], ')'], good: true },
  { parts: [['k', 'condition:']] },
  { parts: ['  $fail ', ['f', 'and'], ' $ok ', ['f', 'and'], ' #failed_user > ', ['n', '10']] },
];
const FINDINGS = [
  '`outcome` comes after `condition`: write it before',
  '`min` takes 1 argument, not 2',
  '`$distinct_accounts_failed` is already aggregated',
  '`$is_admin_target` is already aggregated',
  '`$source_countries` is already aggregated',
];

const TYPES = typingTime(COMMAND) / 1000;
const WROTE = 2.8;
const CHECKED = WROTE + TYPES + 0.4;
const SAID = CHECKED + FINDINGS.length * 0.45;
const REWROTE = SAID + 4;
const AGAIN = REWROTE + TYPES + 0.4;
const ENDS = [WROTE, SAID + 0.8, REWROTE, AGAIN + 2.6];

/** Where the draft is on its way round: 0 at the agent, 0.5 at opentide, 2 once it has left the loop. */
function way(at: number) {
  if (at < CHECKED) return ease(between(at, WROTE - 0.3, CHECKED - 0.1)) * 0.5;
  if (at < REWROTE) return 0.5 + ease(between(at, SAID, SAID + 1.6)) * 0.5;
  if (at < AGAIN + 0.5) return 1 + ease(between(at, REWROTE - 0.3, AGAIN - 0.1)) * 0.5;
  return 1.5 + ease(between(at, AGAIN + 0.5, AGAIN + 2)) * 0.5;
}

/** One rule goes round between an agent and opentide until nothing is wrong with it, and only then to a person. */
export function Loop() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = (at: number) => {
    const again = at >= REWROTE;
    return {
      second: at >= SAID + 1.8,
      again,
      told: again ? 0 : Math.floor(between(at, CHECKED, SAID) * FINDINGS.length + 0.01),
      passed: at >= AGAIN,
    };
  };
  /** Which lines of the draft are written, and how much of the command is typed. */
  const written = (at: number) => (state(at).second ? SECOND.map((_, i) => at >= SAID + 1.8 + i * 0.22) : FIRST.map((_, i) => at >= 0.3 + i * 0.32));
  const command = (at: number) => (at < WROTE ? '' : COMMAND.slice(0, typed(COMMAND, (at - (state(at).again ? REWROTE : WROTE)) * 1000)));
  const play = usePlay(root, ENDS, (at) => [Object.values(state(at)), written(at), command(at), at >= SAID, at > AGAIN + 1.2]);
  const { at } = play;
  const { second, again, told, passed } = state(at);
  const lines = written(at);

  useDrawing(canvas, play, (g, width, height, at) => {
    const { second, told, passed } = state(at);
    const narrow = width < 560;
    const [cx, cy, rx, ry] = [width * 0.37, height / 2, width * 0.34, height / 2 - 26];
    const out = width - 14;
    const point = (lap: number, off = 0): [number, number, number] => {
      if (lap > 1.5) return [cx + rx + (out - cx - rx) * (lap - 1.5) * 2, cy + off, 0];
      const angle = Math.PI + lap * 2 * Math.PI;
      const [x, y] = [cx + Math.cos(angle) * (rx + off), cy + Math.sin(angle) * (ry + off)];
      return [x, y, Math.atan2(Math.cos(angle) * ry, -Math.sin(angle) * rx)];
    };
    const stroke = ([x, y, turn]: [number, number, number], long: number) => {
      const [dx, dy] = [(Math.cos(turn) * long) / 2, (Math.sin(turn) * long) / 2];
      g.moveTo(x - dx, y - dy);
      g.lineTo(x + dx, y + dy);
    };
    // The track: the way round, and the one way out of it.
    g.lineCap = 'round';
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(174,188,255,.34)';
    g.beginPath();
    const tracks = narrow ? 5 : 7;
    const marks = narrow ? 46 : 84;
    for (let i = 0; i < marks * tracks; i++) {
      const track = (i % tracks) - (tracks - 1) / 2;
      stroke(point(((Math.floor(i / tracks) + part(i, 1) * 0.8) / marks + at * 0.012) % 1, track * 5), 7);
    }
    for (let i = 0; i < 60; i++) stroke(point(1.52 + ((i * 0.618 + at * 0.02) % 1) * 0.47, ((i % 5) - 2) * 5), 7);
    g.stroke();
    // The draft: a handful of strokes, one of them red for each mistake that opentide has named.
    const lap = way(at);
    const red = second ? Math.max(0, 5 - Math.floor(between(at, SAID + 1.8, REWROTE - 0.4) * 5)) : told;
    for (let i = 0; i < 15; i++) {
      const bad = i % 3 === 1 && Math.floor(i / 3) < red;
      const behind = ((i % 5) - 2) * (lap > 1.5 ? 0.02 : 0.011);
      const here = Math.max(0, Math.min(2, lap + behind));
      g.strokeStyle = bad ? RED : passed ? SUN : SKY;
      g.lineWidth = narrow ? 5 : 6;
      g.beginPath();
      stroke(point(here, (Math.floor(i / 5) - 1) * (narrow ? 9 : 11)), narrow ? 9 : 14);
      g.stroke();
    }
  });

  return (
    <div className={styles.code} ref={root}>
      <div className={styles.lap}>
        <canvas ref={canvas} role="img" aria-label="A draft goes from the agent to opentide, comes back with five mistakes, and leaves the loop once it has none" />
        <span>Agent</span>
        <span>opentide</span>
        <span data-on={at > AGAIN + 1.2 || undefined}>A person</span>
      </div>
      <div className={styles.bout}>
        <div>
          <p>{second ? 'Second draft' : 'First draft'}</p>
          <pre>
            {(second ? SECOND : FIRST).map((line, i) => {
              const { parts } = line;
              const bad = 'bad' in line && told > (i === 2 ? 0 : i - 2);
              return (
                <span key={`${second}${i}`} data-on={lines[i] || undefined} data-bad={bad || undefined} data-good={'good' in line || undefined}>
                  <Code parts={parts} />
                </span>
              );
            })}
          </pre>
        </div>
        <div>
          <p>What opentide says</p>
          <pre>
            <span data-on="">
              <b>$ </b>
              {command(at)}
            </span>
            {again ? (
              <span data-on={passed || undefined}>
                <strong>✓ 1 query valid</strong> in 0.03 s
              </span>
            ) : (
              <>
                {FINDINGS.map((finding, i) => (
                  <span key={finding} data-on={told > i || undefined}>
                    <em>error</em> {finding}
                  </span>
                ))}
                <span data-on={at >= SAID || undefined}>
                  <em>✗ 5 errors</em> in 0.05 s
                </span>
              </>
            )}
          </pre>
        </div>
      </div>
      <Controls player={play} />
    </div>
  );
}
