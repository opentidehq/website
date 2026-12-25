'use client';

import { useRef } from 'react';
import { SKY, SUN } from '../python-to-rust/stage';
import { Controls } from '../figure';
import { between, clamp, usePlay, useDrawing } from './play';
import styles from './post.module.css';

const COUNT = 5000;
const KEYS = 5;
const STEPS = [
  { from: 0, title: 'Open the folder', time: '1.0 s', text: 'Every object is read and checked once. In 1.4.1 it took 1.7 s.' },
  { from: 4, title: 'Type in one query', time: '13 ms a key', text: 'One object is checked again. In 1.4.1 it took 16 ms.' },
  { from: 10, title: 'Rename that rule in 1.4.1', time: '466 ms a key', text: 'Others may refer to it, so all are checked again.' },
  { from: 14, title: 'Rename it in 1.5.2', time: '19 ms a key', text: 'Only what the name can reach is checked. Here that is one rule.' },
];
const ENDS = [3.9, 9.9, 13.9, 19.5];

/** 5,000 objects, one square each, and which of them opentide reads again. */
export function Repository() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const later = (at: number) => STEPS.map(({ from }) => at < from);
  const play = usePlay(root, ENDS, later);
  const waits = later(play.at);
  /** What the squares are drawn from: how far the first read and the check of all are, and the one rule. */
  const read = (at: number) => {
    const key = at < 14 ? at - 4.6 : at - 14.4;
    return [
      between(at, 0.5, 3.2) * COUNT,
      at >= 10.6 ? between(at, 10.6, 11.6) * COUNT : 0,
      1 - between(at, 13.9, 14.4),
      at >= 4,
      key >= 0 && key < KEYS ? 1 - (key % 1) : 0,
    ] as const;
  };

  useDrawing(canvas, play, (g, width, height, at) => {
    const [opened, renamed, settle, typing, pulse] = read(at);
    const gap = width < 500 ? 1 : 2;
    let columns = 1;
    while ((width / columns) * Math.ceil(COUNT / columns) > height) columns++;
    const cell = Math.min(width / columns, height / Math.ceil(COUNT / columns));
    const size = Math.max(1, cell - gap);
    const left = (width - columns * cell) / 2;
    const mine = columns * Math.floor(COUNT / columns / 2.4) + Math.floor(columns * 0.62);
    const box = (i: number, grow = 0) => g.rect(left + (i % columns) * cell - grow, Math.floor(i / columns) * cell - grow, size + 2 * grow, size + 2 * grow);
    const fill = (colour: string, from: number, to: number) => {
      g.fillStyle = colour;
      g.beginPath();
      for (let i = Math.max(0, Math.floor(from)); i < Math.min(COUNT, to); i++) box(i);
      g.fill();
    };
    fill('rgba(255,255,255,.14)', opened, COUNT);
    fill(SKY, 0, opened);
    // What is being read right now.
    if (opened < COUNT) fill(SUN, opened - 160, opened);
    if (renamed) {
      g.globalAlpha = settle;
      fill(SUN, 0, renamed);
      g.globalAlpha = 1;
    }
    if (!typing) return;
    g.fillStyle = SUN;
    g.beginPath();
    box(mine, clamp(cell * 0.5, 3, 7) + pulse * 7);
    g.fill();
  }, read);

  return (
    <div className={styles.panel} ref={root}>
      <canvas ref={canvas} className={styles.field} role="img" aria-label="5,000 squares, one for each object. Only the squares that are checked again light up." />
      <ol className={styles.steps}>
        {STEPS.map(({ title, time, text }, i) => (
          <li key={title} data-later={waits[i] || undefined}>
            <span>{title}</span>
            <strong>{time}</strong>
            <span>{text}</span>
          </li>
        ))}
      </ol>
      <Controls player={play} />
    </div>
  );
}
