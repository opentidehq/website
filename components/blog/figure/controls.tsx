'use client';

import type { Player } from './player';
import styles from './figure.module.css';

/** What the controls need: a figure with a clock of its own can give these without `usePlayer`. */
export type Playable = Pick<Player, 'step' | 'steps' | 'playing' | 'done' | 'toggle' | 'next' | 'previous'>;

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Back, pause or play, forward, and where the figure is. Takes its colour from the text around it. */
export function Controls({ player, name = 'Animation' }: { player: Playable; name?: string }) {
  const { step, steps, playing, done } = player;
  return (
    <div className={styles.controls} role="group" aria-label={name}>
      <span className={styles.where}>
        {step + 1} of {steps}
      </span>
      <button type="button" onClick={player.previous} disabled={step === 0} aria-label="Previous step">
        <Icon d="M12 4 6 10l6 6" />
      </button>
      <button type="button" className={styles.main} onClick={player.toggle}>
        {done ? 'Play again' : playing ? 'Pause' : 'Play'}
      </button>
      <button type="button" onClick={player.next} disabled={done} aria-label="Next step">
        <Icon d="m8 4 6 6-6 6" />
      </button>
    </div>
  );
}
