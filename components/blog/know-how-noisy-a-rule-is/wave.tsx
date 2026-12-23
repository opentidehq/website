'use client';

import { useEffect, useRef } from 'react';
import { Controls, usePlayer } from '../figure';
import { SKY, SUN, useStage, type Stage } from '../python-to-rust/stage';
import { ATTEMPTS } from './log';
import { byAddress, DAY, HOUR, MINUTE, replay } from './replay';
import styles from './post.module.css';

const SPAN = 4 * DAY;
const WAVE = ATTEMPTS.filter(({ at }) => at >= 0 && at < SPAN);
/** Each address has a row, in the order they arrived. */
const ROWS = new Map([...new Set(WAVE.map(({ from }) => from))].map((from, row) => [from, row]));
const ONE = replay(byAddress(ATTEMPTS.filter(({ at }) => at < SPAN)), { every: 5 * MINUTE, window: HOUR, atLeast: 10 }).caught;
const CROWDED = Array.from({ length: SPAN / HOUR }, (_, hour) => new Set(WAVE.filter(({ at }) => Math.floor(at / HOUR) === hour).map(({ from }) => from)).size >= 15);
const DOTS = WAVE.map(({ at, from }) => ({ x: at / SPAN, y: ROWS.get(from)! / ROWS.size, one: ONE.has(from), many: CROWDED[Math.floor(at / HOUR)] }));
const SEEN = new Set(WAVE.filter(({ at }) => CROWDED[Math.floor(at / HOUR)]).map(({ from }) => from)).size;

const RULES = [
  { name: 'Ten attempts from one address', found: ONE.size, says: 'raised an alert', alerts: 3 },
  { name: 'Fifteen addresses in one hour', found: SEEN, says: 'were active when it raised one', alerts: 36 },
] as const;

/** The first rule while the addresses arrive, then the second. */
const HOLDS = [8500];

/** Four days, 771 addresses, and what each of the two rules sees of them. */
export function Wave() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const { step, moves, visit } = player;
  const shared = useRef<{ pick: number; moves: boolean; visit: number; stage: Stage | null }>({ pick: 0, moves: false, visit: 0, stage: null });
  useEffect(() => {
    Object.assign(shared.current, { pick: step, moves, visit });
    shared.current.stage?.wake();
  }, [step, moves, visit]);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    shared.current.stage = stage;
    let W = 0;
    let H = 0;
    let drawn = calm ? 1 : 0;
    let share = 0;
    let turn = 0;
    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(seconds) {
        const goal = shared.current.pick;
        if (turn !== shared.current.visit) {
          turn = shared.current.visit;
          drawn = goal || calm ? 1 : 0;
          share = 0;
        }
        // While the reader has paused it, or reads elsewhere, the days wait.
        if (shared.current.moves) drawn = Math.min(1, drawn + seconds / 5);
        share = calm ? goal : share + Math.max(-seconds / 0.9, Math.min(seconds / 0.9, goal - share));
        const foot = 28;
        const tall = H - foot;
        const edge = share * 1.15;
        const size = W < 560 ? 1.3 : 1.9;
        g.clearRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,255,255,.14)';
        CROWDED.forEach((crowded, hour) => {
          const x = hour / CROWDED.length;
          const left = Math.round(x * W);
          if (crowded && x < edge && x < drawn) g.fillRect(left, 0, Math.round(((hour + 1) / CROWDED.length) * W) - left, tall);
        });
        for (const lit of [false, true]) {
          g.fillStyle = lit ? SUN : SKY;
          g.beginPath();
          for (const dot of DOTS) {
            if (dot.x > drawn) break;
            const second = dot.x < edge && share > 0;
            if ((second ? dot.many : dot.one) !== lit) continue;
            const r = !lit ? size : second ? size * 1.35 : size * 2.4;
            const x = dot.x * W;
            const y = 4 + dot.y * (tall - 10);
            g.moveTo(x + r, y);
            g.arc(x, y, r, 0, 7);
          }
          g.fill();
        }
        g.font = `500 14px ${family}`;
        for (let day = 0; day < 4; day++) {
          g.fillStyle = 'rgba(255,255,255,.25)';
          if (day) g.fillRect((day / 4) * W, 0, 1, H);
          g.fillStyle = 'rgba(255,255,255,.78)';
          g.fillText(`${9 + day} Dec`, (day / 4) * W + (day ? 8 : 0), H - 7);
        }
        return (drawn >= 1 || !shared.current.moves) && share === goal;
      },
      stop() {
        shared.current.stage = null;
      },
    };
  });

  return (
    <div ref={root} className={styles.panel}>
      <div className={styles.rules}>
        {RULES.map((rule, i) => (
          <div key={rule.name} data-on={i === step || undefined} data-hidden={i > step || undefined}>
            <p>{rule.name}</p>
            <p className={styles.big}>{rule.found}</p>
            <p>
              <strong>
                of {ROWS.size} addresses {rule.says}
              </strong>
              <br />
              {rule.alerts} alerts in the four days
            </p>
          </div>
        ))}
      </div>
      <canvas
        ref={canvas}
        className={styles.wave}
        role="img"
        aria-label={`${ROWS.size} addresses arriving one after the other from the evening of 9 December to 12 December, most with three attempts each.`}
      />
      <Controls player={player} />
    </div>
  );
}
