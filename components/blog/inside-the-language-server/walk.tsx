'use client';

import { useRef } from 'react';
import { Control, usePlay } from './play';
import styles from './post.module.css';

interface Node {
  x: number;
  y: number;
  up?: number;
  label: string;
  /** What the walk does here. */
  does: string;
  /** Leaves have a place in the query, and the colour of their kind. */
  text?: string;
  tone?: string;
  bad?: boolean;
}

/** The tree of the query, in the order the walk visits it. */
const NODES: Node[] = [
  { x: 330, y: 30, label: 'query', does: 'The query starts. No columns are known yet.' },
  { x: 90, y: 104, up: 0, label: 'table', does: 'A table comes next.' },
  { x: 90, y: 190, up: 1, label: 'SigninLogs', text: 'SigninLogs', tone: '#79d0ff', does: 'Known table, colour it. From here on, its 97 columns are in scope.' },
  { x: 460, y: 104, up: 0, label: 'where', does: 'A filter. It keeps the columns it was given.' },
  { x: 260, y: 190, up: 3, label: 'where', text: 'where', tone: '#d9a5ff', does: 'A keyword, colour it.' },
  { x: 560, y: 190, up: 3, label: '==', does: 'A comparison. Both sides need a type.' },
  { x: 430, y: 276, up: 5, label: 'UserPrincipalNme', text: 'UserPrincipalNme', tone: '#ff7d7d', bad: true, does: 'Not one of the 97 columns. Report it, and suggest UserPrincipalName.' },
  { x: 570, y: 276, up: 5, label: '==', text: '==', tone: '#e4e7ee', does: 'An operator, colour it.' },
  { x: 680, y: 276, up: 5, label: '"ana"', text: '"ana"', tone: '#a8e06c', does: 'A string, colour it. The walk is over.' },
];
const depth = (up?: number): number => (up === undefined ? 0 : 1 + depth(NODES[up].up));
const FIRST = 1;
const EACH = 1.5;

/** One walk over the tree of a query gives its colours and its findings. */
export function OneWalk() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, FIRST + EACH * NODES.length);
  const now = Math.min(NODES.length - 1, Math.floor((play.at - FIRST) / EACH));
  const word = (text: string) => {
    const i = NODES.findIndex((node) => node.text === text);
    const seen = i <= now;
    return (
      <i style={{ color: seen ? NODES[i].tone : undefined }} data-under={(seen && NODES[i].bad) || undefined}>
        {text}
      </i>
    );
  };
  return (
    <div className={styles.code} ref={root}>
      <p className={styles.query}>
        {word('SigninLogs')} <span>|</span> {word('where')} {word('UserPrincipalNme')} {word('==')} {word('"ana"')}
      </p>
      <svg className={styles.tree} viewBox="0 0 760 306" role="img" aria-label="The syntax tree of the query, visited from top to bottom and left to right">
        {NODES.map(({ x, y, up }, i) =>
          up === undefined ? null : <path key={i} d={`M${NODES[up].x} ${NODES[up].y + 17}L${x} ${y - 17}`} stroke={i <= now ? '#fff' : '#3a3d45'} strokeWidth="2" />,
        )}
        {NODES.map(({ x, y, label, text, tone, bad }, i) => {
          const wide = label.length * 10.2 + 26;
          const seen = i <= now;
          return (
            <g key={i}>
              <rect
                x={x - wide / 2}
                y={y - 17}
                width={wide}
                height="34"
                rx="8"
                fill={i === now && !play.done ? '#ffcc00' : seen ? (bad ? '#4a1c20' : '#24262c') : '#141518'}
                stroke={seen ? (bad ? '#ff7d7d' : '#8a8f9b') : '#3a3d45'}
              />
              <text x={x} y={y + 6} textAnchor="middle" fill={i === now && !play.done ? '#0a0a0b' : seen ? (text ? tone : '#fff') : '#8a8f9b'}>
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      <ol className={styles.outline}>
        {NODES.map(({ up, label, text, tone, bad }, i) => (
          <li key={i} style={{ marginLeft: `${depth(up) * 26}px`, color: i > now ? undefined : text ? tone : '#fff' }} data-now={(i === now && !play.done) || undefined} data-bad={(bad && i <= now) || undefined}>
            {label}
          </li>
        ))}
      </ol>
      <p className={styles.note}>{now < 0 ? 'The parsed query, before the walk.' : play.done ? 'Nine steps gave every colour, the mistake and its fix.' : NODES[now].does}</p>
      <Control play={play} />
    </div>
  );
}
