'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ceiling, judge } from './model';
import { useSeen } from './use-seen';
import styles from './figures.module.css';

/**
 * "Try to set off this alert": a slot of file writes against a line drawn at its own mean plus three
 * deviations. The slot is part of the baseline, so the line climbs faster than the reader can.
 */
const MOST = 1500;
const TOP = 2400;
const QUIET = [2, 1, 3, 1, 2, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1];
const number = new Intl.NumberFormat('en');

export function Runaway() {
  const [box, seen] = useSeen<HTMLDivElement>();
  const plot = useRef<HTMLDivElement>(null);
  const [writes, setWrites] = useState(3);
  const [slots, setSlots] = useState(8);
  const [leaveOut, setLeaveOut] = useState(false);
  const touched = useRef(false);

  // The first time it is seen, the slot climbs on its own and the line runs away from it.
  useEffect(() => {
    if (!seen) return;
    let handle = 0;
    const start = performance.now();
    const climb = (now: number) => {
      if (touched.current) return;
      const k = seen === 'calm' ? 1 : Math.min(1, (now - start) / 1800);
      setWrites(Math.round(3 + 897 * (1 - (1 - k) ** 3)));
      if (k < 1) handle = requestAnimationFrame(climb);
    };
    handle = requestAnimationFrame(climb);
    return () => cancelAnimationFrame(handle);
  }, [seen]);

  const quiet = QUIET.slice(0, slots - 1);
  const { threshold, alerts } = judge(quiet, writes, leaveOut);
  const set = (value: number) => {
    touched.current = true;
    setWrites(Math.max(0, Math.min(MOST, Math.round(value))));
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = plot.current!.getBoundingClientRect();
    set(((rect.bottom - event.clientY) / rect.height) * TOP);
  };
  const height = (value: number) => `${(value / TOP) * 100}%`;

  return (
    <div ref={box} className={styles.panel} data-alerts={alerts || undefined}>
      <p className={styles.say} aria-live="polite">
        <strong>{number.format(writes)} files written in five minutes.</strong>{' '}
        <span className={styles.verdict}>
          {alerts ? 'Alert.' : `No alert. The line is at ${number.format(Math.ceil(threshold))}.`}
        </span>
      </p>
      <div ref={plot} className={styles.bars} onPointerDown={drag} onPointerMove={drag}>
        {quiet.map((value, i) => (
          <i key={i} style={{ height: height(value) }} />
        ))}
        <i className={styles.now} style={{ height: height(writes) }}>
          <b aria-hidden="true">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 7.5 10 3.5l4 4M6 12.5l4 4 4-4" />
            </svg>
          </b>
        </i>
        <span className={styles.threshold} style={{ bottom: height(Math.min(threshold, TOP)) }}>
          <em>mean + 3 deviations</em>
        </span>
      </div>
      <div className={styles.controls}>
        <label>
          <span>Files written in the last slot</span>
          <input type="range" min={0} max={MOST} value={writes} onChange={(e) => set(Number(e.target.value))} />
        </label>
        <label>
          <span>
            Slots in the baseline: <b>{slots}</b>
          </span>
          <input
            type="range"
            min={5}
            max={20}
            value={slots}
            onChange={(e) => {
              touched.current = true;
              setSlots(Number(e.target.value));
            }}
          />
        </label>
        <button type="button" className={styles.toggle} aria-pressed={leaveOut} onClick={() => setLeaveOut(!leaveOut)}>
          Leave the last slot out of the baseline
        </button>
      </div>
      <p className={styles.fine}>
        {leaveOut
          ? 'Now the slot is judged by the others alone, and the line stays where they put it.'
          : `Among ${slots} values, none can be more than ${ceiling(slots).toFixed(2)} deviations above the mean, whatever it is. The rule asks for 3${ceiling(slots) < 3 ? ', so it cannot fire' : ''}.`}
      </p>
    </div>
  );
}
