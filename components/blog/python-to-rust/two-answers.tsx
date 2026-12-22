'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { useFirstSight } from './stage';
import styles from './python-to-rust.module.css';

/** The first parity run, 7 November 2026: 16 kinds of fault, planted in 5 files each. */
const GROUPS = [
  {
    count: 61,
    kind: 'same',
    label: 'Same answer',
    text: 'The command line and the editor reported the same problem, under the same name.',
  },
  {
    count: 8,
    kind: 'names',
    label: 'Two names for one problem',
    text: 'Both saw it, and each called it something else. Looking up the editor’s code told you nothing about the pipeline’s.',
  },
  {
    count: 6,
    kind: 'one',
    label: 'Only one of them saw it',
    text: 'Clean in one place, broken in the other. You found out after you pushed.',
  },
  {
    count: 5,
    kind: 'none',
    label: 'Neither saw it',
    text: 'A Sentinel rule set to run “hourly”, which Sentinel can’t read. Both let it through.',
  },
] as const;

/** A fixed scatter, so the server and the browser agree on it. */
function spread(n: number, seed: number) {
  const value = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return Math.round((value - Math.floor(value) - 0.5) * 100) / 100;
}

export function TwoAnswers() {
  const root = useRef<HTMLDivElement>(null);
  const [sorted, setSorted] = useState(false);
  const [open, setOpen] = useState(0);
  useFirstSight(root, () => setSorted(true));

  return (
    <div ref={root} className={styles.panel} data-sorted={sorted || undefined}>
      <p className={styles.key} aria-hidden="true">
        <span>
          <i className={styles.fault} data-kind="same">
            <b />
            <b />
          </i>
          One fault: what the command line said, and what the editor said
        </span>
      </p>
      <div className={styles.faults}>
        {GROUPS.map((group, g) => (
          <button
            key={group.kind}
            type="button"
            className={styles.group}
            aria-pressed={open === g}
            onClick={() => setOpen(g)}
            onPointerEnter={(event) => event.pointerType !== 'touch' && setOpen(g)}
          >
            <span className={styles.count}>{group.count}</span>
            <span className={styles.groupName}>{group.label}</span>
            <span className={styles.marks} aria-hidden="true">
              {Array.from({ length: group.count }, (_, i) => (
                <i
                  key={i}
                  className={styles.fault}
                  data-kind={group.kind}
                  style={
                    {
                      '--x': `${spread(i + g * 90, 1) * 460}px`,
                      '--y': `${spread(i + g * 90, 2) * 300}px`,
                      '--a': `${spread(i + g * 90, 3) * 300}deg`,
                      '--d': `${Math.round((spread(i + g * 90, 4) + 0.5) * 500)}ms`,
                    } as CSSProperties
                  }
                >
                  <b />
                  <b />
                </i>
              ))}
            </span>
          </button>
        ))}
      </div>
      <p className={styles.say} aria-live="polite">
        {GROUPS[open].text}
      </p>
    </div>
  );
}
