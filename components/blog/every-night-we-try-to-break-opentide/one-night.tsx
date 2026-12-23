'use client';

import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '../figure';
import { Bar, turnOf, useClock } from './parts.tsx';
import { BUG, MIST, SKY, SUN, startStage, type Frame, type Stage } from './stage.ts';
import s from './post.module.css';

/** A job of the night: group, name, first and last second, whether it failed, its mutant shard or -1. */
type Job = [number, string, number, number, number, number];
/** A planted bug: the second its verdict came, the verdict, its file, line and what was changed. */
type Planted = [number, Verdict, number, number, string];
type Verdict = 0 | 1 | 2;
interface Night {
  sha: string;
  files: string[];
  jobs: Job[];
  mutants: Planted[][];
}
interface Dot {
  row: number;
  at: number;
  jitter: number;
  planted: Planted;
}

const GROUPS = ['Planted bugs', 'Fuzzing', 'Vendors’ parsers', 'Real platforms', 'opentide itself', 'Packages'];
const VERDICTS = ['Caught', 'Survived', 'Did not compile'];
const LONG = 16_260;
/** When the last job ended. */
const END = 16_250;
/** The replay's length, in seconds. */
const REPLAY = 18;
/** The replay goes hour by hour, and then rests on the whole night. The first job ran at 01:21. */
const FROM = [0, 39, 99, 159, 219].map((minutes) => minutes * 60);
const HOLDS = FROM.map((second, i) => (((FROM[i + 1] ?? LONG) - second) / LONG) * REPLAY * 1000);
const n = (value: number) => value.toLocaleString('en');
const clock = (second: number) => {
  const minutes = 81 + Math.floor(second / 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

interface Layout {
  left: number;
  right: number;
  rows: { job: Job; y: number; shard: number }[];
  labels: { text: string; y: number }[];
  shardStep: number;
}
function lay(night: Night, w: number, h: number): Layout {
  const small = w < 620;
  const left = small ? 16 : 158;
  const groups = GROUPS.map((_, k) => night.jobs.filter((job) => job[0] === k).sort((a, b) => a[2] - b[2] || a[3] - b[3]));
  const gap = small ? 26 : 16;
  const others = groups.slice(1).reduce((sum, jobs) => sum + jobs.length, 0);
  const thin = small ? 3 : 3.6;
  const top = small ? 34 : 14;
  const shardStep = (h - top - 34 - gap * 5 - others * thin - (groups[0].length - 16) * thin) / 16;
  const rows: Layout['rows'] = [];
  const labels: Layout['labels'] = [];
  let y = top;
  groups.forEach((jobs, k) => {
    labels.push({ text: GROUPS[k], y: small ? y - 9 : y + (k ? 3 : shardStep / 2) });
    for (const job of jobs) {
      const step = job[5] >= 0 ? shardStep : thin;
      rows.push({ job, y: y + step / 2, shard: job[5] });
      y += step;
    }
    y += gap;
  });
  return { left, right: w - (small ? 16 : 24), rows, labels, shardStep };
}

/** The night of 21 December 2026, replayed: every job, and every planted bug with its verdict. */
export function OneNight() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [night, setNight] = useState<Night | null>(null);
  const [failed, setFailed] = useState(false);
  const [counts, setCounts] = useState({ second: 0, verdicts: [0, 0, 0] });
  const [picked, setPicked] = useState<Planted | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const player = usePlayer(root, HOLDS);
  const time = useClock(player);
  const replay = useRef<{ poke: () => void; pick: (x: number, y: number) => void }>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    // The night is 126 kB: fetch it when the figure comes near.
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        import('./night.json').then(
          (module) => setNight(module.default as unknown as Night),
          () => setFailed(true),
        );
      },
      { rootMargin: '900px' },
    );
    near.observe(element);
    return () => near.disconnect();
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !night) return;
    let layout = lay(night, 1000, 640);
    let dots: Dot[] = [];
    let width = 0;
    let at = 0;
    let told = -1;
    let chosen: Dot | null = null;
    const X = (second: number) => layout.left + (second / LONG) * (layout.right - layout.left);

    const place = (w: number, h: number) => {
      width = w;
      layout = lay(night, w, h);
      dots = layout.rows.flatMap((row, index) =>
        row.shard < 0 ? [] : night.mutants[row.shard].map((planted, i) => ({ row: index, at: planted[0], jitter: ((i * 5) % 9) / 8 - 0.5, planted })),
      );
      // Survivors last, so that no caught bug covers one.
      dots.sort((a, b) => Number(a.planted[1] === 1) - Number(b.planted[1] === 1));
    };
    const spot = (dot: Dot) => ({ x: X(dot.at), y: layout.rows[dot.row].y + dot.jitter * layout.shardStep * 0.66 });

    const draw = ({ g, w, h, t, dt, calm }: Frame) => {
      const small = w < 620;
      const now = time.current;
      if (now.live) now.since += dt;
      const until = FROM[now.step + 1] ?? LONG;
      at = calm || now.step === FROM.length ? until : Math.min(until, FROM[now.step] + (now.since / REPLAY) * LONG);
      const head = X(at);
      g.font = `500 ${small ? 12.5 : 14}px "Geist Variable", Geist, system-ui, sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillStyle = SKY;
      for (const label of layout.labels) g.fillText(label.text, small ? 16 : 24, label.y);
      g.textAlign = 'center';
      for (let hour = 2; hour <= 5; hour++) {
        const x = X((hour * 60 - 81) * 60);
        g.fillText(`${hour}:00`, x, h - 14);
        g.fillRect(x, h - 28, 1, 6);
      }

      for (const { job, y, shard } of layout.rows) {
        if (job[2] > at) continue;
        const running = job[3] > at;
        g.strokeStyle = job[4] && !running ? BUG : shard >= 0 ? '#2f45b5' : running ? '#fff' : MIST;
        g.lineWidth = shard >= 0 ? 1 : 1.6;
        g.beginPath();
        g.moveTo(X(job[2]), y);
        g.lineTo(Math.max(X(job[2]) + 1.5, X(Math.min(job[3], at))), y);
        g.stroke();
      }
      const size = small ? 1.7 : 2.4;
      for (const dot of dots) {
        if (dot.at > at) continue;
        const verdict = dot.planted[1];
        const { x, y } = spot(dot);
        // A dot lands: it drops the last few pixels and settles.
        const age = calm ? 1 : Math.min(1, ((at - dot.at) / LONG) * REPLAY * 2.6);
        const land = (1 - age) ** 3;
        const r = (verdict === 1 ? size * 1.55 : size) * (1 + land * 1.6);
        g.beginPath();
        g.arc(x, y - land * 14, r, 0, 7);
        if (verdict === 2) {
          g.strokeStyle = MIST;
          g.lineWidth = 1;
          g.stroke();
        } else {
          g.fillStyle = verdict ? BUG : SUN;
          g.fill();
        }
      }
      if (at < LONG) {
        g.fillStyle = '#fff';
        g.fillRect(head, 6, 1.5, h - 34);
      }
      if (chosen && chosen.at <= at) {
        const { x, y } = spot(chosen);
        g.strokeStyle = '#fff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 8 + (calm ? 0 : Math.sin(t * 4)), 0, 7);
        g.stroke();
      }
      const second = Math.round(at);
      if (Math.abs(second - told) > 120 || (at === LONG && told !== LONG)) {
        told = second;
        const verdicts = [0, 0, 0];
        for (const dot of dots) if (dot.at <= at) verdicts[dot.planted[1]]++;
        setCounts({ second, verdicts });
      }
    };
    const stage: Stage = startStage(element, draw, place);
    replay.current = {
      poke: () => stage.poke(),
      pick(x, y) {
        let best = width < 620 ? 22 : 15;
        let found: Dot | null = null;
        for (const dot of dots) {
          if (dot.at > at) continue;
          const p = spot(dot);
          const distance = Math.hypot(p.x - x, p.y - y) - (dot.planted[1] === 1 ? 3 : 0);
          if (distance < best) {
            best = distance;
            found = dot;
          }
        }
        if (!found || found === chosen) return;
        chosen = found;
        setPicked(found.planted);
        stage.poke();
      },
    };
    return () => stage.dispose();
  }, [night, time]);
  const turn = turnOf(player);
  useEffect(() => replay.current?.poke(), [turn]);

  const pick = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    replay.current?.pick(event.clientX - box.left, event.clientY - box.top);
  };
  const file = picked && night ? night.files[picked[2]] : '';
  const over = counts.second >= LONG;
  return (
    <div className={`${s.fig} ${s.night}`} ref={root}>
      <dl className={s.tally}>
        <div>
          <dt>{over ? 'over at' : 'the time, UTC'}</dt>
          <dd>{clock(Math.min(END, counts.second))}</dd>
        </div>
        {([[0, SUN, 'caught'], [1, BUG, 'survived'], [2, 'transparent', 'did not compile']] as const).map(([verdict, colour, label]) => (
          <div key={label}>
            <dt>
              <i style={{ background: colour, border: verdict === 2 ? `1px solid ${SKY}` : undefined }} />
              {label}
            </dt>
            <dd>{n(counts.verdicts[verdict])}</dd>
          </div>
        ))}
      </dl>
      <div className={s.sky}>
        <canvas
          ref={canvas}
          role="img"
          aria-label="The night of 21 December 2026: 105 jobs from 01:21 to 05:51 UTC. Of 1,624 planted bugs, 1,260 were caught, 169 survived and 195 did not compile."
          onPointerMove={(event) => event.pointerType !== 'touch' && pick(event)}
          onPointerDown={pick}
        />
      </div>
      <div className={s.detail}>
        {picked ? (
          <div>
            <small>
              {VERDICTS[picked[1]]} at {clock(picked[0])}
            </small>
            <code>{picked[4]}</code>
            <small>
              <a href={`https://github.com/opentidehq/opentide/blob/${night?.sha}/${file}#L${picked[3]}`}>
                {file.replace('crates/', '')}, line {picked[3]}
              </a>
            </small>
          </div>
        ) : (
          <p>{failed ? 'The night could not be loaded.' : 'Every dot is one planted bug. Point at one to see what was changed, and where.'}</p>
        )}
      </div>
      <Bar player={player} name="The night">{player.done ? 'The whole night' : `From ${clock(FROM[player.step])}`}</Bar>
    </div>
  );
}
