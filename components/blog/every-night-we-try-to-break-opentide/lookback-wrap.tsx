'use client';

import { useEffect, useRef, useState } from 'react';
import { LONGEST, before, payload, today } from './lookback.ts';
import { startStage, type Frame, type Stage } from './stage.ts';
import s from './post.module.css';

/**
 * The slider runs over the number of digits, 10^0 to 10^18.9 days, with more room for the long
 * ones: a place is between 0 and 1.
 */
const TOP = 18.9;
const placeOf = (power: number) => (power / TOP) ** 1.8;
const powerAt = (place: number) => TOP * place ** (1 / 1.8);
const EDGE = Math.log10(Number(LONGEST));
const FULL = 63 * Math.log10(2);
const START = 15.99999999999999;

/** A lookback in days for a place on the slider: a round number, nines where the bug was found. */
export function daysAt(power: number): bigint {
  if (Math.abs(power - 16) < 0.04) return 9999999999999999n;
  const digits = Math.floor(power);
  const lead = Math.max(100, Math.min(999, Math.round(10 ** (power - digits + 2))));
  return digits < 2 ? BigInt(Math.max(1, Math.round(10 ** power))) : BigInt(lead) * 10n ** BigInt(digits - 2);
}

/** Minutes on a scale that keeps the sign: -1 to 1. */
const scale = (minutes: bigint) => {
  const value = Number(minutes);
  return value === 0 ? 0 : (Math.sign(value) * Math.max(0, Math.log10(Math.abs(value)))) / FULL;
};

const DOTS = 1500;
/** Every dot is one lookback; the ones past the edge land wherever the wrapped number falls. */
const dots = Array.from({ length: DOTS }, (_, i) => {
  const place = (i + 0.5) / DOTS;
  const power = powerAt(place);
  const days = BigInt(Math.floor(10 ** (power % 1) * 1e9)) * 10n ** BigInt(Math.floor(power)) / 1_000_000_000n;
  const fits = today(days) !== null;
  // A log scale hides how evenly wrapped numbers spread, so past the edge the scale is even.
  return { x: place, y: fits ? scale(days * 1440n) * 0.92 : Number(before(days)) / 2 ** 63, fits };
});

export function LookbackWrap() {
  const [power, setPower] = useState(START);
  const [fixed, setFixed] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const state = useRef({ power: START, shown: START, fixed: 0, aim: 0, own: false });

  useEffect(() => {
    if (!canvas.current) return;
    const draw = ({ g, w, h, t, dt, calm }: Frame) => {
      const now = state.current;
      const ease = calm || !dt ? 1 : 1 - Math.exp(-dt * 5);
      now.fixed += (now.aim - now.fixed) * ease;
      now.shown += (now.power - now.shown) * (calm || !dt ? 1 : 1 - Math.exp(-dt * 18));
      const pad = Math.min(22, w * 0.05);
      const X = (x: number) => pad + x * (w - pad * 2);
      const zero = h * 0.56;
      const Y = (y: number) => zero - y * h * 0.36;
      const edge = X(placeOf(EDGE));
      const at = placeOf(now.shown);

      g.strokeStyle = '#aebcff';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(pad, zero);
      g.lineTo(w - pad, zero);
      g.moveTo(edge, 34);
      g.lineTo(edge, h - 30);
      g.stroke();
      g.font = '500 13px "Geist Variable", Geist, system-ui, sans-serif';
      g.fillStyle = '#4051a3';
      g.textBaseline = 'alphabetic';
      g.textAlign = 'right';
      g.fillText('the largest number that fits', edge - 9, 44);
      const marks: [number, string][] = w < 520 ? [[0, '1 day'], [12, 'a trillion']] : [[0, '1 day'], [6, 'a million'], [12, 'a trillion days']];
      for (const [p, label] of marks) {
        g.textAlign = p ? 'center' : 'left';
        g.fillText(label, X(placeOf(p)), h - 12);
      }

      const lane = Y(0.92);
      for (let i = 0; i < DOTS; i++) {
        const d = dots[i];
        const px = X(d.x);
        let py = Y(d.y);
        let r = 1.7;
        if (!d.fits) {
          const late = (((i * 7919) % 97) / 97) * 0.45;
          const u = Math.max(0, Math.min(1, (now.fixed - late) / 0.55));
          const e = u * u * (3 - 2 * u);
          const wobble = calm ? 0 : Math.sin(t * 1.6 + i * 2.4) * 2.4 * (1 - e);
          py = (py + wobble) * (1 - e) + lane * e;
          r = 2.1;
          g.fillStyle = e > 0.6 ? '#ffcc00' : '#e5352b';
        } else g.fillStyle = '#001489';
        g.beginPath();
        g.arc(px, py, r, 0, 7);
        g.fill();
      }

      const days = daysAt(now.shown);
      const fits = today(days) !== null;
      const wrapped = fits ? scale(days * 1440n) * 0.92 : Number(before(days)) / 2 ** 63;
      const y = fits ? Y(wrapped) : Y(wrapped) * (1 - now.fixed) + lane * now.fixed;
      g.strokeStyle = '#001489';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(X(at), 34);
      g.lineTo(X(at), h - 30);
      g.stroke();
      g.fillStyle = fits ? '#001489' : now.fixed > 0.5 ? '#ffcc00' : '#e5352b';
      g.beginPath();
      g.arc(X(at), y, 9, 0, 7);
      g.fill();
      g.stroke();
    };
    const running = startStage(canvas.current, draw);
    stage.current = running;
    return () => running.dispose();
  }, []);

  const move = (value: number) => {
    setPower(value);
    state.current.power = value;
    stage.current?.poke();
  };
  const choose = (value: boolean) => {
    setFixed(value);
    state.current.aim = value ? 1 : 0;
    stage.current?.poke();
  };

  const days = daysAt(power);
  const fits = today(days) !== null;
  return (
    <div className={`${s.fig} ${s.look}`}>
      <div className={s.lookTop}>
        <p>Drag to change the lookback</p>
        <div className={s.seg} role="group" aria-label="Which opentide">
          <button type="button" aria-pressed={!fixed} onClick={() => choose(false)}>
            Before the fix
          </button>
          <button type="button" aria-pressed={fixed} onClick={() => choose(true)}>
            Today
          </button>
        </div>
      </div>
      <div className={s.plot}>
        <canvas ref={canvas} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={placeOf(power)}
          aria-label="Lookback, from 1 day up"
          aria-valuetext={`${days} days`}
          onChange={(event) => move(powerAt(Number(event.target.value)))}
        />
      </div>
      <pre className={s.wire} aria-live="polite">
        <span className={s.m}># the rule</span>
        {'\n'}
        <span className={s.f}>lookback</span>: <span className={s.n}>{String(days)}d</span>
        {'\n'}
        {fixed && !fits ? (
          <>
            <span className={s.m}># opentide validate</span>
            {'\n'}
            <span className={s.good}>Lookback &quot;{String(days)}d&quot; is too long to express in minutes</span>
          </>
        ) : (
          <>
            <span className={s.m}># what opentide would send Splunk</span>
            {'\n'}
            <span className={s.s}>&quot;dispatch.earliest_time&quot;</span>: <span className={fits ? s.s : s.bad}>&quot;{fixed ? `-${days * 1440n}m@m` : payload(days)}&quot;</span>
          </>
        )}
      </pre>
    </div>
  );
}
