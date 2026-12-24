import { detection, escapeHtml } from '@/lib/site/tint';

/* The layer under everything the language server reads today: the MIR (specs/mir.md of opentidehq/specifications).
   One query, written in two languages, lies above the one meaning both have. Every line hangs right over the step it
   becomes, so the threads between them are plain drops. The queries and the steps are in lib/home/mir.json. */

const LINE = 24;
const PAD = 8;
const NOTED = 48;
const NOTE = 7.1;
const FIRST = 0.7;
const EVERY = 0.42;
const DROP = 0.5;
const COLOUR = {
  source: '#4fe3c1',
  filter: '#7ab8ff',
  map: '#d9a5ff',
  group: '#ff9e64',
  keep: '#ff7ab8',
  join: '#a8e06c',
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (v) => 1 - (1 - v) ** 3;
const longest = (texts, unit) => Math.max(0, ...texts.map((text) => (text || '').length * unit));
const colour = (text) => COLOUR[text.trim().split(' ')[0]];

export function mirScene(stage) {
  const cam = document.createElement('div');
  cam.className = 'xr-cam xr-mir';
  stage.appendChild(cam);

  let data = null;
  let ch = 9;
  let narrow = null;
  let side = 0;
  let go = 0;
  let hot = null;
  let W = 0;
  let H = 0;
  let tops = [];
  let ends = [];
  let rows = [];
  let swapped = false;

  const total = () => FIRST + data.rows.length * EVERY + DROP;
  const grown = (row) => ease(clamp((go - FIRST - row * EVERY) / DROP, 0, 1));
  /* the row that is being read: the one under the pointer, or the one the walk is at */
  const lit = () => {
    if (hot !== null) return hot;
    const at = Math.floor((go - FIRST) / EVERY);
    return go < total() - DROP / 2 && at >= 0 && at < data.rows.length ? at : null;
  };

  function plate(name, label, width, html) {
    return `<div class="pl on ${name}" style="width:${width}px;height:${H}px;margin-top:${-H / 2}px">${html}<u>${label}</u></div>`;
  }

  function layout() {
    const { rows: steps, say } = data;
    const two = say.length > 1;
    const lines = (at, row) => say[at][2].filter((line) => line[0] === row).map((line) => line[1]);
    const heights = steps.map((step, row) =>
      Math.max(Math.max(...say.map((_, at) => lines(at, row).length), 1) * LINE + PAD, (two || narrow) && (step[1] || (narrow && step[2])) ? NOTED : 0),
    );
    tops = heights.map((_, row) => heights.slice(0, row).reduce((a, b) => a + b, 0));
    const rest = say.map((_, at) => lines(at, -1));
    H = tops.at(-1) + heights.at(-1) + (rest.some((left) => left.length) ? LINE + PAD : 0);

    const widths = say.map((language) => longest(language[2].map((line) => line[1]), ch));
    /* the threads of the second language drop at its right edge, clear of its longest line */
    if (two && !narrow) widths[1] += 40;
    const text = longest(steps.map((step) => step[0]), ch);
    const left = two && !narrow ? longest(steps.map((step) => step[2]), NOTE) + 24 : 0;
    const right = narrow ? 0 : longest(steps.map((step) => (two ? step[3] : step[1])), NOTE) + 24;
    W = Math.max(left + text + right, narrow || !two ? Math.max(...widths) : widths[0] + widths[1] + 100);
    const from = two && !narrow ? left + (W - left - text - right) / 2 : 0;

    const block = (row, extra, html) =>
      `<div class="ml ${extra}" data-r="${row}" style="top:${tops[row]}px;height:${heights[row]}px;--k:${colour(steps[row][0])};">${html}<i></i>${extra.endsWith('both') ? '<i></i>' : ''}</div>`;
    const plates = say.map((language, at) => {
      const width = narrow || !two ? W : widths[at];
      const html = steps.map((_, row) => {
        const own = lines(at, row);
        return own.length ? block(row, two && at && !narrow ? 'r' : '', own.map(detection).join('\n')) : '';
      });
      if (rest[at].length)
        html.push(`<div class="ml rest" style="top:${H - LINE - PAD}px">${rest[at].map(detection).join('\n')}<em>the order of the rows changes nothing here</em></div>`);
      return plate(`say s${at}`, language[0], width, html.join(''));
    });
    const meaning = steps.map((step, row) => {
      const [, indent, kind, tail] = step[0].match(/^(\s*)(\S+)(.*)$/);
      const differs = two && step[2];
      const note = step[1] ? `<em>${step[1]}</em>` : '';
      const aside = (name, place, text) => (text ? `<em class="${name}" style="${place}px">${text}</em>` : '');
      const end = from + text + 24;
      /* a note both languages share stands under the step, and one they do not share stands on the side of its language */
      const [under, beside] = narrow
        ? [differs ? `<em class="d n0">${step[2]}</em><em class="d n1">${step[3]}</em>` : note, '']
        : two
          ? [note, differs ? aside('d', `right:${W - from + 24}`, step[2]) + aside('d', `left:${end}`, step[3]) : '']
          : ['', aside('', `left:${end}`, step[1])];
      return block(
        row,
        two && !narrow ? 'm both' : 'm',
        `<span style="left:${from}px">${indent}<b>${kind}</b>${escapeHtml(tail)}${under}</span>${beside}`,
      );
    });
    cam.innerHTML = plates.join('') + plate('mir', 'MIR <i>Coming soon</i>', W, meaning.join(''));
    const [first, second] = [...cam.querySelectorAll('.say')];
    const mir = cam.querySelector('.mir');
    first.style.marginLeft = mir.style.marginLeft = `${-W / 2}px`;
    if (second) second.style.marginLeft = `${narrow ? -W / 2 : W / 2 - widths[1]}px`;
    rows = steps.map((_, row) => [...cam.querySelectorAll(`[data-r="${row}"]`)]);
    ends = steps.map((step, row) =>
      [first, second].flatMap((from, at) => {
        const line = from?.querySelector(`[data-r="${row}"] > i`);
        return line ? [{ at, from: line, to: mir.querySelectorAll('.ml')[row].children, colour: colour(step[0]) }] : [];
      }),
    );
    face();
  }

  /* on a phone the two languages take turns in the same place */
  function face() {
    cam.classList.toggle('narrow', narrow);
    cam.dataset.side = side;
  }

  return {
    build(entry, unit) {
      data = entry;
      ch = unit;
      side = 0;
      go = 0;
      hot = null;
      swapped = false;
      narrow = null;
    },
    languages: () => data.say.map((language) => language[0]),
    side: () => side,
    turn(to) {
      side = to;
      swapped = true;
      face();
    },
    pick(row) {
      hot = row;
    },
    /* moves the walk on, and says whether there is more of it */
    step(dt, still) {
      go = still ? 99 : go + dt;
      if (narrow && !swapped && !still && data.say.length > 1 && go > total() + 1.2) {
        this.turn(1);
        return 'turned';
      }
      return go < total() + (narrow && !swapped && data.say.length > 1 ? 1.3 : 0);
    },
    rewind() {
      if (go && narrow) {
        side = 0;
        face();
      }
      go = 0;
      hot = null;
      swapped = false;
    },
    pose(box, free, deep, turnX, turnZ) {
      cam.style.visibility = deep > 0.01 ? 'visible' : 'hidden';
      if (deep <= 0.01) return;
      const small = box.width < 980;
      if (small !== narrow) {
        narrow = small;
        layout();
      }
      const rx = clamp((narrow ? 46 : 50) + turnX, 24, 72);
      const rz = (narrow ? -17 : -22) + turnZ;
      const [cx, sx] = [Math.cos((rx * Math.PI) / 180), Math.sin((rx * Math.PI) / 180)];
      const [cz, sz] = [Math.cos((rz * Math.PI) / 180), Math.abs(Math.sin((rz * Math.PI) / 180))];
      const gap = ((H + 60) * Math.cos((50 * Math.PI) / 180) + 46) / Math.sin((50 * Math.PI) / 180);
      const wide = (W + 60) * cz + (H + 44) * sz;
      const high = ((W + 60) * sz + (H + 60) * cz) * cx + gap * sx;
      const scale = Math.min(1.15, (free * (narrow ? 0.9 : 0.93)) / wide, (box.height * (narrow ? 0.86 : 0.8)) / high);
      const x = narrow ? 0 : (box.width - free) / 2 + 4;
      cam.style.opacity = deep.toFixed(3);
      cam.style.transform = `translate3d(${x.toFixed(1)}px,${((1 - deep) * 60 - (narrow ? 0 : 12)).toFixed(1)}px,0) scale(${scale.toFixed(4)}) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
      cam.querySelectorAll('.pl').forEach((p) => {
        p.style.transform = `translateZ(${(p.classList.contains('mir') ? -gap / 2 : gap / 2).toFixed(1)}px)`;
      });
      const now = lit();
      rows.forEach((parts, row) => {
        for (const part of parts) {
          part.classList.toggle('lit', row === now);
          if (part.classList.contains('m')) part.style.opacity = ends[row].length ? grown(row).toFixed(3) : clamp((go - FIRST - row * EVERY) / DROP, 0, 1);
        }
      });
    },
    /* the browser has already placed both ends, so the drops are drawn between where they are on the page */
    draw(g, box, deep) {
      if (deep < 0.3) return;
      const now = lit();
      const middle = (mark) => {
        const r = mark.getBoundingClientRect();
        return [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
      };
      ends.forEach((drops, row) => {
        const k = grown(row);
        if (!k) return;
        for (const drop of drops) {
          if (narrow && drop.at !== side) continue;
          const a = middle(drop.from);
          const marks = [...drop.to].filter((mark) => mark.tagName === 'I');
          const b = middle(marks[drop.at && !narrow ? 1 : 0]);
          const end = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
          g.globalAlpha = deep * (hot !== null && row !== now ? 0.18 : 0.95);
          g.strokeStyle = g.fillStyle = drop.colour;
          g.lineWidth = row === now ? 3 : 1.75;
          g.beginPath();
          g.moveTo(...a);
          g.lineTo(...end);
          g.stroke();
          for (const dot of [a, end]) {
            g.beginPath();
            g.arc(...dot, row === now ? 4 : 3, 0, 7);
            g.fill();
          }
        }
      });
      g.globalAlpha = 1;
    },
  };
}
