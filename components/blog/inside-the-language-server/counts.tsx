'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import counts from './counts.json';
import { Controls } from '../figure';
import { between, usePlay, useDrawing } from './play';
import styles from './post.module.css';

const RED = '#ff6b5e';
const FROM = Date.parse(counts.at[0]);
const TO = Date.parse(counts.at[counts.at.length - 1]);
const DAY = 86_400_000;
/** The share of the first count at the bottom and at the top. */
const LOW = 0.5;
const HIGH = 1.1;
/** A week at a time. */
const ENDS = [1.7, 3.2, 4.7, 6.5];
const NAMES: Record<string, string> = { exabeam: 'Exabeam', lucene: 'Lucene', datadog: 'Datadog' };

const LINES = Object.entries(counts.langs as Record<string, (number | null)[]>).map(([lang, values]) => {
  const first = values.find((value) => value !== null)!;
  const points = values.flatMap((value, i) => (value === null ? [] : [{ x: (Date.parse(counts.at[i]) - FROM) / (TO - FROM), y: value / first }]));
  return { lang, points, colour: lang === 'exabeam' ? SUN : lang === 'datadog' ? RED : lang === 'lucene' ? '#fff' : SKY };
}).sort((a, b) => Number(a.lang in NAMES) - Number(b.lang in NAMES));

/** The instructions one full analysis of the same public rules takes, by language, each against its first count. */
export function Counts() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const play = usePlay(root, ENDS);
  const shown = between(play.at, 0.3, 6);

  useDrawing(canvas, (g, width, height) => {
    const right = 104;
    const [top, bottom, left] = [14, 34, 52];
    const x = (share: number) => left + share * (width - left - right);
    const y = (value: number) => top + (1 - (value - LOW) / (HIGH - LOW)) * (height - top - bottom);
    g.font = '500 14px "Geist Variable", Geist, sans-serif';
    g.textBaseline = 'middle';
    for (const value of [0.5, 0.75, 1]) {
      g.fillStyle = 'rgba(255,255,255,.3)';
      g.fillRect(left, Math.round(y(value)), width - left - right, 1);
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.textAlign = 'right';
      g.fillText(`${value * 100}%`, left - 10, y(value));
    }
    g.textAlign = 'center';
    for (let at = FROM + 5 * DAY; at <= TO; at += (width < 560 ? 14 : 7) * DAY) {
      g.fillText(new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), x((at - FROM) / (TO - FROM)), height - 12);
    }
    g.textAlign = 'left';
    for (const { lang, points, colour } of LINES) {
      g.strokeStyle = colour;
      g.lineWidth = lang in NAMES ? 3 : 1.5;
      g.lineJoin = 'round';
      g.beginPath();
      let last = points[0];
      g.moveTo(x(last.x), y(last.y));
      for (const point of points) {
        if (point.x > shown) break;
        // A budget holds until the change that records the next one.
        g.lineTo(x(point.x), y(last.y));
        g.lineTo(x(point.x), y(point.y));
        last = point;
      }
      if (shown > last.x) g.lineTo(x(shown), y(last.y));
      g.stroke();
      if (!(lang in NAMES)) continue;
      g.fillStyle = colour;
      g.fillText(`${NAMES[lang]} ${Math.round(last.y * 100)}%`, x(shown) + 10, y(last.y));
    }
  });

  return (
    <div className={styles.panel} ref={root}>
      <canvas ref={canvas} className={styles.chart} role="img" aria-label="Since 25 November, Exabeam fell to 66% of its first count and Lucene to 85%. Datadog rose the most, to 105%." />
      <Controls player={play} />
    </div>
  );
}
