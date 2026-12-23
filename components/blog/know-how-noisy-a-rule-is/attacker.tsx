'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Controls, usePlayer } from '../figure';
import { SKY, SUN, useStage, type Stage } from '../python-to-rust/stage';
import { attack, RUNS, type Attack, type Seen } from './attack';
import { Slide } from './controls';
import styles from './post.module.css';

/** One address in a hurry, then many of them, then many with patience. */
const ACTS: Attack[] = [
  { attempts: 120, addresses: 1, hours: 1 },
  { attempts: 120, addresses: 40, hours: 1 },
  { attempts: 120, addresses: 40, hours: 24 },
];
const HOLDS = [4500, 4500];
const ATTEMPTS = [10, 20, 40, 60, 80, 100, 120, 160, 200, 250, 300, 400];
const ADDRESSES = [1, 2, 3, 5, 8, 10, 12, 15, 20, 30, 40, 60, 100];
const HOURS = [1, 2, 3, 4, 6, 8, 12, 24];

function verdict({ first, second }: Seen) {
  const one = first.some(Boolean);
  const two = second.some(Boolean);
  if (one && two) return 'Both rules catch you';
  if (one) return 'The first rule catches you';
  if (two) return 'The second rule catches you';
  return 'Neither rule sees you';
}

/** The reader plays the attacker, against both rules. */
export function Attacker() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = usePlayer(root, HOLDS);
  const [own, setOwn] = useState<Attack | null>(null);
  const plan = own ?? ACTS[player.step];
  const seen = useMemo(() => attack(plan), [plan]);
  const change = (part: Partial<Attack>) => {
    player.hold();
    setOwn({ ...plan, ...part });
  };
  const back = (then: () => void) => () => {
    setOwn(null);
    then();
  };

  const shared = useRef<{ seen: Seen; addresses: number; stage: Stage | null }>({ seen, addresses: plan.addresses, stage: null });
  useEffect(() => {
    shared.current.seen = seen;
    shared.current.addresses = plan.addresses;
    shared.current.stage?.wake();
  }, [seen, plan]);

  useStage(canvas, (g, stage) => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family = getComputedStyle(canvas.current!).fontFamily;
    shared.current.stage = stage;
    let W = 0;
    let H = 0;
    /** Where each attempt is drawn, as shares of the width and the height. */
    let dots: { x: number; y: number }[] = [];
    return {
      resize(width, height) {
        W = width;
        H = height;
      },
      frame(seconds) {
        const { seen: now, addresses } = shared.current;
        const ease = calm ? 1 : 1 - Math.exp(-seconds * 6);
        let moving = false;
        dots = now.tries.map(({ at, from }, i) => {
          const goal = { x: at / (RUNS * 300), y: (from + 0.5) / addresses };
          const dot = dots[i] ?? { x: 0, y: 0.5 };
          const next = { x: dot.x + (goal.x - dot.x) * ease, y: dot.y + (goal.y - dot.y) * ease };
          if (Math.abs(goal.x - next.x) + Math.abs(goal.y - next.y) < 0.001) return goal;
          moving = true;
          return next;
        });
        const small = W < 560;
        const lane = 26;
        const field = H - 2 * (lane + 26) - 30;
        g.clearRect(0, 0, W, H);
        g.fillStyle = 'rgba(255,255,255,.09)';
        g.fillRect(0, 0, W, field);
        g.fillStyle = SKY;
        g.beginPath();
        const r = small ? 1.8 : 2.4;
        for (const { x, y } of dots) {
          const left = r + x * (W - 2 * r);
          const top = 8 + y * (field - 16);
          g.moveTo(left + r, top);
          g.arc(left, top, r, 0, 7);
        }
        g.fill();
        g.font = `500 ${small ? 13 : 14.5}px ${family}`;
        [now.first, now.second].forEach((runs, i) => {
          const y = field + 26 + i * (lane + 26);
          g.fillStyle = 'rgba(255,255,255,.78)';
          g.fillText(i ? 'Fifteen addresses in one hour' : 'Ten attempts from one address in one hour', 0, y - 7);
          const pitch = W / RUNS;
          g.fillStyle = 'rgba(255,255,255,.14)';
          g.fillRect(0, y, W, lane - 6);
          g.fillStyle = SUN;
          runs.forEach((match, run) => {
            if (match) g.fillRect(run * pitch, y, pitch + 0.3, lane - 6);
          });
        });
        g.fillStyle = 'rgba(255,255,255,.78)';
        for (const hour of small ? [0, 8, 16, 24] : [0, 6, 12, 18, 24]) {
          g.textAlign = hour === 24 ? 'right' : 'left';
          g.fillText(hour ? `${hour} ${small ? 'h' : 'hours'}` : 'Start', hour === 24 ? W : (hour / 25) * W, H - 6);
        }
        g.textAlign = 'left';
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
        <p className={styles.says} aria-live="polite">
          {verdict(seen)}
        </p>
        <p className={styles.verdict}>
          In your busiest hour, one address made {seen.most} {seen.most === 1 ? 'attempt' : 'attempts'}, and {seen.many} {seen.many === 1 ? 'address was' : 'addresses were'} active.
        </p>
      </div>
      <canvas ref={canvas} className={styles.attack} role="img" aria-label={`${plan.attempts} attempts from ${plan.addresses} addresses over ${plan.hours} hours. ${verdict(seen)}.`} />
      <div className={styles.controls}>
        <Slide before="Make" values={ATTEMPTS} value={plan.attempts} unit={['attempt', 'attempts']} onSlide={(attempts) => change({ attempts })} />
        <Slide before="from" values={ADDRESSES} value={plan.addresses} unit={['address', 'addresses']} onSlide={(addresses) => change({ addresses })} />
        <Slide before="over" values={HOURS} value={plan.hours} unit={['hour', 'hours']} onSlide={(hours) => change({ hours })} />
      </div>
      <Controls player={{ ...player, toggle: back(player.toggle), next: back(player.next), previous: back(player.previous) }} />
    </div>
  );
}
