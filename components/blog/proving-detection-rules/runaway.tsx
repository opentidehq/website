'use client';

import { useEffect, useRef, useState } from 'react';
import { ceiling, judge } from './model';
import { Player, Turns, useStory } from './story';
import styles from './figures.module.css';

/**
 * A slot of file writes against a line drawn at its own mean plus three deviations. The slot is part of
 * the baseline, so the line climbs faster than the slot does. The last beat leaves the slot out.
 */
const TOP = 2000;
const QUIET = [2, 1, 3, 1, 2, 2, 1];
const SLOTS = QUIET.length + 1;
const BEATS = [
  ['The slot climbs to 900 files', 6],
  ['The slot climbs to 1,500 files', 6],
  ['The slot is left out of its own average', 7],
] as const;
const WRITES = [900, 1500, 1500];
const number = new Intl.NumberFormat('en');
const height = (value: number) => `${(value / TOP) * 100}%`;

export function Runaway() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, 1);
  const { beat, turn, calm, running } = story;
  const [climbed, setWrites] = useState(3);
  const now = useRef(3);
  const target = WRITES[beat];

  useEffect(() => {
    if (!running) return;
    let handle = 0;
    let start = 0;
    const from = beat === 0 && now.current >= target ? 3 : now.current;
    const climb = (time: number) => {
      start ||= time;
      const k = Math.min(1, (time - start) / 2400);
      now.current = Math.round(from + (target - from) * (1 - (1 - k) ** 3));
      setWrites(now.current);
      if (k < 1) handle = requestAnimationFrame(climb);
    };
    handle = requestAnimationFrame(climb);
    return () => cancelAnimationFrame(handle);
  }, [running, beat, turn, target]);

  const writes = calm ? target : climbed;
  const { threshold, alerts } = judge(QUIET, writes, beat === 2);
  return (
    <div ref={box} className={styles.panel} data-alerts={alerts || undefined}>
      <p className={styles.say}>
        <strong>{number.format(writes)} files written in five minutes.</strong>{' '}
        <span className={styles.verdict}>{alerts ? `Alert. The line is at ${number.format(Math.ceil(threshold))}.` : `No alert. The line is at ${number.format(Math.ceil(threshold))}.`}</span>
      </p>
      <div className={styles.bars}>
        {QUIET.map((value, i) => (
          <i key={i} style={{ height: height(value) }} />
        ))}
        <i className={styles.now} style={{ height: height(writes) }} />
        <span className={styles.threshold} style={{ bottom: height(Math.min(threshold, TOP)) }}>
          <em>mean + 3 deviations</em>
        </span>
      </div>
      <Turns on={beat} className={styles.fine}>
        {[
          <p key={0}>The red slot is one of the {SLOTS} values in the average, so it lifts the line that it has to pass.</p>,
          <p key={1}>
            The line climbs with it, forever. Among {SLOTS} values, none can be more than {ceiling(SLOTS).toFixed(2)} deviations above the mean, and the rule asks for 3.
          </p>,
          <p key={2}>Corrected: the slot is now compared with the other seven only. The line stays where they put it, and the rule alerts.</p>,
        ]}
      </Turns>
      <Player story={story} beats={BEATS} />
    </div>
  );
}
