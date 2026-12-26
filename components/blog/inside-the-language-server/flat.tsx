'use client';

import { useRef, type CSSProperties } from 'react';
import { Controls } from '../figure';
import { between, usePlay } from './play';
import styles from './post.module.css';

/**
 * The values of a small rule in the order opentide's loader writes their records: a value's parts
 * come before it. `kids` are the numbers of the records it holds. `at` is where it might have
 * landed in memory as an allocation of its own, in hundredths of the stage.
 */
const VALUES = [
  { says: 'name', at: [30, 6] },
  { says: 'Password spray', at: [76, 58] },
  { says: 'techniques', at: [3, 45] },
  { says: 'T1110.003', at: [52, 84] },
  { says: 'list', kids: [3], at: [30, 66] },
  { says: 'severity', at: [77, 8] },
  { says: 'High', at: [3, 86] },
  { says: 'rule', kids: [0, 1, 2, 4, 5, 6], at: [50, 32] },
];
const KIDS = VALUES.flatMap(({ kids = [] }) => kids);
const TEXTS = VALUES.filter(({ kids }) => !kids);
/** The order in which a check reads them: the rule, then each part. */
const READ = [7, 0, 1, 2, 4, 3, 5, 6];

const SAYS = [
  'A rule, the usual way. Each value gets a place of its own in memory, wherever there is room.',
  'To read it, the processor follows the links. Each jump can mean waiting for memory.',
  'opentide writes the same rule as records of 40 bytes, side by side. A link is only the number of a record.',
  'Reading goes from one record to its neighbour, and the processor has already fetched that one.',
];
const ENDS = [2.6, 8, 12, 15.5];
/** The size of a value on the stage, in hundredths of it. */
const BOX = [21, 13];

/** One small rule in memory: as eight scattered values, then as three rows. */
export function Flat() {
  const root = useRef<HTMLDivElement>(null);
  /** Whether the values lie in rows yet, which one is being read, and which have been read. */
  const memory = (at: number) => {
    const flat = at > ENDS[1] + 0.3;
    const jumps = between(at, ENDS[0] + 0.2, ENDS[1] - 0.4) * READ.length;
    const sweep = between(at, ENDS[2] + 0.3, ENDS[2] + 1.7) * VALUES.length;
    const reading = flat ? (sweep > 0 && sweep < VALUES.length ? Math.floor(sweep) : -1) : jumps > 0 && jumps < READ.length ? READ[Math.floor(jumps)] : -1;
    return [flat, reading, VALUES.map((_, i) => (flat ? sweep > i : jumps > READ.indexOf(i)))] as const;
  };
  const play = usePlay(root, ENDS, memory);
  const { step } = play;
  const [flat, reading, read] = memory(play.at);
  const met = (i: number) => read[i];
  const centre = (i: number) => [VALUES[i].at[0] + BOX[0] / 2, VALUES[i].at[1] + BOX[1] / 2];
  return (
    <div className={styles.code} ref={root}>
      <div className={styles.flat} data-flat={flat || undefined} role="img" aria-label="Eight values scattered in memory move into three rows: records, children and text">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {VALUES.flatMap(({ kids = [] }, i) =>
            kids.map((kid) => {
              const [[x, y], [toX, toY]] = [centre(i), centre(kid)];
              return <path key={`${i}-${kid}`} d={`M${x} ${y}L${toX} ${toY}`} data-met={met(kid) || undefined} />;
            }),
          )}
        </svg>
        <p>Records</p>
        {VALUES.map(({ says, kids, at: [x, y] }, i) => (
          <span key={says} className={styles.cell} data-list={!!kids || undefined} data-now={reading === i || undefined} data-met={met(i) || undefined} style={{ '--x': x, '--y': y / 100, '--i': i } as CSSProperties}>
            <small>{i}</small>
            <b>{flat ? (i === READ[0] ? 'map' : kids ? 'list' : 'text') : says}</b>
          </span>
        ))}
        <p>Which record holds which</p>
        <div>
          {KIDS.map((kid, i) => (
            <i key={i}>{kid}</i>
          ))}
        </div>
        <p>Text</p>
        <div>
          {TEXTS.map(({ says }) => (
            <i key={says}>{says}</i>
          ))}
        </div>
      </div>
      <p className={styles.note}>{SAYS[step]}</p>
      <Controls player={play} />
    </div>
  );
}
