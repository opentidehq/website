import { escapeHtml } from '@/lib/site/tint';

/* The layer under everything the language server reads today: the MIR (specs/mir.md of opentidehq/specifications).
   It is lowered from the syntax tree, so each of its words says which word of the tree it comes from. A row of
   lib/home/mir.json is the token its branch starts at, the text with those words as {text~token}, and what the query
   itself leaves unsaid. The text is written by hand, for the query without its mistake. */

const NOTE = 6.7;
const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);

/** Every word of a row with its line and column, and the token it is made of, if there is one. */
export function words(text) {
  return text.split('\n').flatMap((line, l) => {
    let c = 0;
    return [...line.matchAll(/\{(.+?)~(\d+)\}|[^{]+/g)].flatMap(([whole, word, token]) => {
      const t = word ?? whole;
      const at = c;
      c += t.length;
      return t.trim() ? [{ t, l, c: at, i: token === undefined ? null : +token }] : [];
    });
  });
}

/**
 * Gives every step its place: right under its own branch of the tree, or as near as the steps before it allow.
 * `seat` is where a token stands in the tree.
 */
export function lay(rows, { tree, W, H, seat }) {
  const TC = tree.TC;
  const line = tree.big ? 19 : 22;
  const steps = rows.map(([at, text, note]) => {
    const parts = words(text);
    const [x, y] = seat(at);
    const column = tree.trunk[1] && x > tree.trunk[1].x ? 1 : 0;
    const left = tree.trunk[column].x + 22;
    const right = column || !tree.trunk[1] ? W : tree.trunk[1].x - 14;
    const lines = parts.at(-1).l + 1;
    const last = parts.at(-1);
    const beside = left + (last.c + last.t.length) * TC + 14;
    const aside = note && beside + note.length * NOTE <= right;
    const height = lines * line + (note && !aside ? 17 : 0) + 7;
    return { parts, note, column, left, lines, aside, beside, height, top: y + 13 - height / 2 };
  });
  for (const column of [0, 1]) {
    const own = steps.filter((step) => step.column === column);
    let edge = -12;
    for (const step of own) {
      step.top = Math.max(step.top, edge);
      edge = step.top + step.height;
    }
    edge = H + 14;
    for (const step of own.toReversed()) {
      step.top = Math.min(step.top, edge - step.height);
      edge = step.top;
    }
  }
  const all = steps.flatMap((step, row) =>
    step.parts.map((part) => ({
      ...part,
      row,
      x: step.left + part.c * TC,
      y: step.top + part.l * line,
      width: part.t.length * TC,
    })),
  );
  const html =
    all
      .map(
        (word) =>
          `<span class="tk"${word.i === null ? '' : ` data-i="${word.i}"`} style="left:${word.x.toFixed(1)}px;top:${word.y.toFixed(1)}px">${escapeHtml(word.t)}</span>`,
      )
      .join('') +
    steps
      .map(({ note, aside, beside, left, top, lines }) => {
        if (!note) return '<em hidden></em>';
        const x = aside ? beside : left;
        const y = top + (aside ? lines - 1 : lines) * line + (aside ? 1 : -2);
        return `<em style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${escapeHtml(note)}</em>`;
      })
      .join('');
  return { words: all, rows: steps.length, html };
}

/* the steps come down one after the other, whatever their number, and the words of one step almost together */
const FALL = 1.1;
const SPREAD = 2.6;
export const LOWERED = SPREAD + FALL + 0.5;

/** How far a word has come down, from 0 in the tree to 1 in its place, `t` seconds after the first one let go. */
export function fallen(word, rows, t) {
  return smooth(clamp((t - (word.row / rows) * SPREAD - (word.c + word.l * 20) * 0.004) / FALL));
}
/** How much of what the query leaves unsaid can be read. */
export function noted(row, rows, t) {
  return clamp((t - (row / rows) * SPREAD - FALL) / 0.4);
}
