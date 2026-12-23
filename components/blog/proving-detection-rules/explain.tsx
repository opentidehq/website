'use client';

import { useState, type ReactNode } from 'react';
import { Parts } from './parts';
import { Player, Turns, useStory } from './story';
import styles from './figures.module.css';

/** Code beside what each part means. It walks through the parts, and waits while the reader points at one. */
export interface Meaning {
  title: string;
  text: string;
  /** What there was before a fold, and what is left after it. */
  from?: string;
  to?: string;
}

const SECONDS = 5;

export function Explain({ code, meanings, label, picture }: { code: string; meanings: Record<string, Meaning>; label: string; picture?: (id: string) => ReactNode }) {
  const ids = Object.keys(meanings);
  const [box, story] = useStory<HTMLDivElement>(ids.length, 0);
  const [own, setOwn] = useState<string | null>(null);
  const id = (story.waiting && own) || ids[story.beat];
  return (
    <div
      ref={box}
      className={styles.explain}
      onPointerLeave={(e) => {
        if (e.pointerType === 'touch' || !own) return;
        setOwn(null);
        story.hold(false);
      }}
    >
      <Parts
        code={code}
        active={id}
        onPick={(picked) => {
          setOwn(picked);
          story.hold(true);
        }}
        label={label}
      />
      <div className={styles.meaning}>
        {picture?.(id)}
        <Turns on={ids.indexOf(id)}>
          {ids.map((k) => {
            const { title, text, from, to } = meanings[k];
            return (
              <div key={k}>
                {to && (
                  <p className={styles.change}>
                    <span>{from}</span>
                    <b>{to}</b>
                  </p>
                )}
                <h4>{title}</h4>
                <p>{text}</p>
              </div>
            );
          })}
        </Turns>
        <Player story={story} beats={ids.map((k) => [meanings[k].title, SECONDS] as const)} />
      </div>
    </div>
  );
}
