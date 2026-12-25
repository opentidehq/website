'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { between, usePlay, useDrawing } from './play';
import { ease } from './strokes';
import styles from './post.module.css';

type Piece = [text: string, colour?: string];
const [BLUE, PINK, SKY, WHITE, GREEN, RED, DIM] = ['#4fd1b5', '#ff7ab2', '#79d0ff', '#e4e7ee', '#5ee08a', '#ff7d7d', '#939aa8'];
/** What lies on each sheet. Pieces in one place on two sheets are the same words, one step further. */
const LAYERS: { name: string; does: string; gives: Piece[]; boxed?: boolean }[] = [
  { name: 'logos', does: 'Cuts the text into words.', boxed: true, gives: [['SigninLogs', BLUE], ['|', DIM], ['where', PINK], ['Acounts', SKY], ['>', WHITE], ['20', WHITE]] },
  { name: 'Our grammar', does: 'Groups the words by hand-written rules, even when some are missing.', boxed: true, gives: [['table', BLUE], ['where', PINK], ['comparison', SKY]] },
  { name: 'rowan', does: 'Holds the result as a tree that keeps every character.', gives: [['query', WHITE], ['└ where', PINK], ['└ Acounts > 20', SKY]] },
  { name: 'ungrammar', does: 'Gives every part of the tree a Rust type.', boxed: true, gives: [['WhereOperator', PINK], ['.predicate()', WHITE], ['Expr', SKY]] },
  { name: 'Our one walk', does: 'Finds the colours and the mistakes.', boxed: true, gives: [['Acounts', RED], ['→', DIM], ['Accounts', GREEN]] },
  { name: 'lsp-server', does: 'Speaks to your editor.', boxed: true, gives: [['VS Code', WHITE], ['Neovim', WHITE], ['browser', WHITE]] },
];
const EACH = 1.6;
const ENDS = LAYERS.map((_, i) => 0.3 + EACH * (i + 1));

/** Six sheets, one under the other. One small query falls through them, and each does one thing to it. */
export function Stack() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const play = usePlay(root, ENDS);
  const { at } = play;

  useDrawing(canvas, (g, width) => {
    const top = canvas.current!.getBoundingClientRect().top;
    const slots = [...list.current!.querySelectorAll('i')].map((slot) => slot.getBoundingClientRect());
    if (!slots.length) return;
    const wide = slots[0].width;
    // The sheet lies on its side: across it goes down a little, and its depth goes back to the right.
    const lean = 34;
    const deep = Math.min(58, slots[0].height * 0.62);
    const across = wide - lean - 4;
    const place = slots.map((box) => box.top - top + box.height / 2 - deep / 2);
    // The letters are as large as the fullest sheet allows.
    const face = (size: number) => `500 ${size}px "JetBrains Mono Variable", "JetBrains Mono", monospace`;
    g.font = face(10);
    const fullest = Math.max(...LAYERS.map(({ gives, boxed }) => gives.reduce((sum, [text]) => sum + g.measureText(text).width / 10 + (boxed ? 1.5 : 0.8), 1)));
    const font = Math.min(17, across / fullest);
    g.font = face(font);
    g.textBaseline = 'middle';
    const spots = LAYERS.map(({ gives, boxed }) => {
      const gap = boxed ? font * 1.5 : font * 0.8;
      let x = font;
      return gives.map(([text]) => {
        const w = g.measureText(text).width;
        const spot = { x, w };
        x += w + gap;
        return spot;
      });
    });
    // From the last sheet up, so that the grains fall behind the sheet in front of them.
    LAYERS.forEach(({ gives, boxed }, i) => {
      const from = 0.3 + i * EACH;
      const land = ease(between(at, from, from + 0.45));
      const y = place[i] - (1 - land) * 26;
      const under = place[i + 1];
      const falls = between(at, from + EACH * 0.62, from + EACH + 0.25);
      g.globalAlpha = 0.16 + 0.84 * land;
      g.setTransform(g.getTransform().a, 0, 0, g.getTransform().d, 0, 0);
      g.save();
      g.transform(1, 0, -lean / deep, 1, lean, y);
      g.fillStyle = '#1c1e24';
      g.fillRect(0, 0, across, deep);
      g.fillStyle = i === play.step && !play.done ? '#ffcc00' : '#3a3e49';
      g.fillRect(0, deep, across, 3);
      gives.forEach(([text, colour], n) => {
        const { x, w } = spots[i][n];
        g.globalAlpha = land * between(at, from + 0.3 + n * 0.08, from + 0.5 + n * 0.08);
        if (boxed) {
          g.fillStyle = '#2f323b';
          g.fillRect(x - font * 0.45, deep / 2 - font * 0.95, w + font * 0.9, font * 1.9);
        }
        g.fillStyle = colour ?? WHITE;
        g.fillText(text, x, deep / 2 + 1);
      });
      g.restore();
      if (under === undefined || !falls || falls === 1) return;
      gives.forEach(([, colour], n) => {
        const { x, w } = spots[i][n];
        g.fillStyle = colour ?? WHITE;
        for (let s = 0; s * 9 < w; s++) {
          const k = between(falls, 0.05 * (s % 5), 0.75 + 0.05 * (s % 5));
          if (!k || k === 1) continue;
          g.globalAlpha = 0.9;
          g.fillRect(x + s * 9 + 8, y + deep + 4 + k * k * (under - y - deep + 14), 2, 9);
        }
      });
    });
    g.globalAlpha = 1;
    void width;
  });

  return (
    <div className={styles.code} ref={root}>
      <p className={styles.query}>SigninLogs | where Acounts &gt; 20</p>
      <div className={styles.sheets}>
        <ol ref={list}>
          {LAYERS.map(({ name, does }, i) => (
            <li key={name} data-on={at > 0.3 + i * EACH || undefined}>
              <i />
              <p>
                <b>{name}</b> {does}
              </p>
            </li>
          ))}
        </ol>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <Controls player={play} />
    </div>
  );
}
