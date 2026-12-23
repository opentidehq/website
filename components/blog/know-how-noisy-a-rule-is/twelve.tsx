'use client';

import { useEffect, useRef, useState } from 'react';
import { useCalm, useFirstSight } from '../python-to-rust/stage';
import styles from './post.module.css';

/** Minutes after 08:00. The twelve attempts came between 09:11:42 and 09:12:06 on 18 December. */
const START = 10;
const END = 150;
const TRIED = 71.7;
const RUNS = Array.from({ length: 15 }, (_, i) => 70 + i * 5);
const NAMES = ['arbab', 'admin', 'vyatta', 'log', 'debug', 'default', 'karaf', 'PlcmSpIp', 'pi', 'xbian', 'xbmc', 'dreamer'];
const x = (minute: number) => `${((minute - START) / (END - START)) * 100}%`;
const clock = (minute: number) => `${String(8 + Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const sees = (run: number) => TRIED < run && TRIED >= run - 60;

/** One address, twelve attempts, and every run of the rule that reads them. */
export function Twelve() {
  const root = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const end = RUNS.length - 1;
  const at = RUNS[step];
  const raised = RUNS.slice(0, step + 1).filter(sees);

  useFirstSight(root, () => (calm ? setStep(end) : setPlaying(true)), 0.5);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => (step < end ? setStep(step + 1) : setPlaying(false)), 620);
    return () => clearTimeout(timer);
  }, [playing, step, end]);

  const lanes = [
    { name: 'Elastic', text: 'remembers what it has already alerted on', runs: raised.slice(0, 1) },
    { name: 'Graylog', text: 'raises an event on every run that matches', runs: raised },
  ];
  return (
    <div ref={root} className={styles.panel}>
      <div className={styles.names} aria-label="The twelve names it tried">
        {NAMES.map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div className={styles.time}>
        <div className={styles.read} style={{ left: x(at - 60), width: `${(60 / (END - START)) * 100}%` }} data-sees={sees(at) || undefined}>
          <span>The run at {clock(at)} reads this hour</span>
        </div>
        <div className={styles.burst} style={{ left: x(TRIED) }}>
          <i />
          <span>12 attempts, 09:12</span>
        </div>
      </div>
      {lanes.map((lane) => (
        <div key={lane.name} className={styles.lane}>
          <p>
            <b>{lane.name}</b> <span>{lane.text}</span>
          </p>
          <p className={styles.count}>
            {lane.runs.length} {lane.runs.length === 1 ? 'alert' : 'alerts'}
          </p>
          <div className={styles.rail}>
            {lane.runs.map((run) => (
              <i key={run} style={{ left: x(run) }} />
            ))}
          </div>
        </div>
      ))}
      <div className={styles.play}>
        <input
          type="range"
          className={styles.scrub}
          min={0}
          max={end}
          value={step}
          onChange={(event) => {
            setPlaying(false);
            setStep(Number(event.target.value));
          }}
          aria-label="The run"
          aria-valuetext={`The run at ${clock(at)}`}
        />
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            if (!playing && step === end) setStep(0);
            setPlaying(!playing);
          }}
        >
          {playing ? 'Pause' : step === end ? 'Play again' : 'Play'}
        </button>
      </div>
    </div>
  );
}
