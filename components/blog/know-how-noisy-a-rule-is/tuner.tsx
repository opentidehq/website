'use client';

import { useEffect, useRef } from 'react';
import { SUN, useStage, type Stage } from '../python-to-rust/stage';
import { TIMES } from './log';
import { BUDGET, DAYS, HOUR, MINUTE, replay, within, type Replay } from './replay';
import { Control, useShow } from './show';
import styles from './post.module.css';

const RED = '#ff6b5e';
/** The rule as it is changed, one setting at a time. */
const RULES = [
  { atLeast: 3, every: 5 * MINUTE, tries: '3 attempts', runs: 'every 5 minutes' },
  { atLeast: 10, every: 5 * MINUTE, tries: '10 attempts', runs: 'every 5 minutes' },
  { atLeast: 10, every: HOUR, tries: '10 attempts', runs: 'every hour' },
].map((rule) => ({ ...rule, result: replay(TIMES, { every: rule.every, window: HOUR, atLeast: rule.atLeast }) }));
const HOLDS = [4500, 4500];
const ADDRESSES = 902;
const count = new Intl.NumberFormat('en');

function verdict(result: Replay) {
  const mean = result.total / DAYS > BUDGET.mean;
  const peak = Math.max(...result.daily) > BUDGET.peak;
  if (mean && peak) return 'Over budget, on the average and on the busiest day.';
  if (mean) return `Over budget: the average is above ${BUDGET.mean} a day.`;
  if (peak) return `Over budget: one day is above ${BUDGET.peak}.`;
  return 'Within budget. This rule could be merged.';
}

/** The rule is tuned in two changes, and the two weeks are replayed for each. */
export function Tuner() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const show = useShow(root, HOLDS);
  const { result } = RULES[show.step];
  const shared = useRef<{ daily: number[]; stage: Stage | null }>({ daily: result.daily, stage: null });
  const good = within(result);
  const busiest = Math.max(...result.daily);

  useEffect(() => {
    shared.current.daily = result.daily;
    shared.current.stage?.wake();
  }, [result]);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    shared.current.stage = stage;
    const shown = Array<number>(DAYS).fill(0);
    let top = 60;
    let W = 0;
    let H = 0;
    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(seconds) {
        const goal = shared.current.daily;
        const ease = calm ? 1 : 1 - Math.exp(-seconds * 7);
        const ceiling = Math.max(36, Math.max(...goal) * 1.06);
        let moving = Math.abs(ceiling - top) > 0.2;
        // The scale moves by its ratio, so that a fall from 2,000 to 20 is as smooth as one from 40 to 20.
        top = moving ? top * (ceiling / top) ** ease : ceiling;
        for (let d = 0; d < DAYS; d++) {
          shown[d] += (goal[d] - shown[d]) * ease;
          if (Math.abs(goal[d] - shown[d]) > 0.05) moving = true;
          else shown[d] = goal[d];
        }

        const foot = 28;
        const head = 24;
        const small = W < 560;
        const pitch = W / DAYS;
        const wide = pitch * (small ? 0.68 : 0.62);
        const y = (alerts: number) => H - foot - (alerts / top) * (H - foot - head);
        const line = y(BUDGET.peak);
        g.clearRect(0, 0, W, H);
        g.textAlign = 'center';
        for (let d = 0; d < DAYS; d++) {
          const x = d * pitch + (pitch - wide) / 2;
          const height = y(shown[d]);
          g.fillStyle = '#fff';
          const from = Math.max(height, line);
          g.fillRect(x, from, wide, H - foot - from);
          if (height < line) {
            g.fillStyle = RED;
            g.fillRect(x, height, wide, line - height);
          }
          g.fillStyle = 'rgba(255,255,255,.78)';
          g.font = `500 ${small ? 12.5 : 14}px ${family}`;
          if (!small || d % 2 === 0) g.fillText(d === 0 && !small ? '9 Dec' : String(9 + d), x + wide / 2, H - 7);
          if (!small || goal[d] === Math.max(...goal)) {
            g.fillStyle = '#fff';
            g.font = `600 ${small ? 13 : 14}px ${family}`;
            // A number that would sit on the budget's line goes above it.
            const under = height - 7 > line - 5 && height - 20 < line;
            g.fillText(count.format(Math.round(shown[d])), x + wide / 2, under ? line - 7 : height - 7);
          }
        }
        g.fillStyle = 'rgba(255,255,255,.5)';
        g.fillRect(0, H - foot, W, 1);
        g.strokeStyle = SUN;
        g.lineWidth = 2;
        g.setLineDash([6, 5]);
        g.beginPath();
        g.moveTo(0, line);
        g.lineTo(W, line);
        g.stroke();
        g.setLineDash([]);
        return !moving;
      },
      stop() {
        shared.current.stage = null;
      },
    };
  });

  return (
    <div ref={root} className={styles.panel}>
      <div className={styles.head}>
        <p className={styles.big} data-over={!good || undefined}>
          {(result.total / DAYS).toFixed(1)}
        </p>
        <p className={styles.verdict} aria-live="polite">
          <strong>alerts a day, {count.format(busiest)} on the busiest one</strong>
          <br />
          {verdict(result)}
        </p>
        <p className={styles.side}>
          <strong>
            {result.caught.size} of {ADDRESSES}
          </strong>
          <br />
          addresses raise one
        </p>
      </div>
      <canvas
        ref={canvas}
        className={styles.days}
        role="img"
        aria-label={`Alerts on each day from 9 to 22 December: ${result.daily.join(', ')}. The budget is ${BUDGET.peak} on any day.`}
      />
      <p className={styles.budget}>
        <i aria-hidden="true" /> The budget for one day: {BUDGET.peak} alerts
      </p>
      <ol className={styles.steps}>
        {RULES.map((rule, i) => (
          <li key={i} data-on={i === show.step || undefined} data-later={i > show.step || undefined}>
            <span data-new={i === 1 || undefined}>{rule.tries} in an hour</span>
            <span data-new={i === 2 || undefined}>checked {rule.runs}</span>
            <strong>{count.format(rule.result.total)} alerts</strong>
          </li>
        ))}
      </ol>
      <Control show={show} />
    </div>
  );
}
