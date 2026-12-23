'use client';

import styles from './post.module.css';

/** A setting with a few values. */
export function Pick({ name, options, value, onPick }: { name: string; options: readonly (readonly [string, number])[]; value: number; onPick(value: number): void }) {
  return (
    <div className={styles.control} role="group" aria-label={name}>
      <span>{name}</span>
      <div className={styles.toggle}>
        {options.map(([label, option]) => (
          <button key={option} type="button" aria-pressed={option === value} onClick={() => onPick(option)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A setting on a slider, which goes through `values`. */
export function Slide({ values, value, onSlide, before = '', unit, after = '' }: { values: readonly number[]; value: number; onSlide(value: number): void; before?: string; unit: [one: string, many: string]; after?: string }) {
  const says = `${value} ${value === 1 ? unit[0] : unit[1]}`;
  return (
    <label className={styles.control}>
      <span>
        {before} <b>{says}</b> {after}
      </span>
      <input type="range" className={styles.scrub} min={0} max={values.length - 1} step={1} value={values.indexOf(value)} onChange={(event) => onSlide(values[Number(event.target.value)])} aria-valuetext={says} />
    </label>
  );
}
