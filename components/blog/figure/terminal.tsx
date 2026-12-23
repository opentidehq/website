'use client';

import type { ReactNode } from 'react';
import { useStepClock, type Player } from './player';
import { typed, typingTime } from './typing';
import styles from './figure.module.css';

/** From the last key to the first line of output. */
const THINKS = 450;

/** How long a step with this command needs, before the reader has read any output. */
export const terminalTime = (command: string) => typingTime(command) + THINKS;

/**
 * A command that is typed when the player reaches step `at`, then its output, line by line.
 * Each child is one line. Its room is kept from the start, so that nothing on the page moves.
 */
export function Terminal({ player, at, command, prompt = '$', children }: { player: Player; at: number; command: string; prompt?: string; children?: ReactNode }) {
  const until = terminalTime(command);
  const ms = useStepClock(player, at, until);
  const n = typed(command, ms);
  const here = player.step === at && !player.calm;
  return (
    <pre tabIndex={0} className={styles.terminal} data-waits={player.step < at || undefined}>
      <span>
        <span className={styles.prompt}>{prompt} </span>
        {command.slice(0, n)}
        {here && ms < until && <i className={styles.cursor} aria-hidden="true" />}
        <span className={styles.rest}>{command.slice(n)}</span>
      </span>
      <span className={styles.output} data-waits={ms < until || undefined} data-fresh={here || undefined}>
        {children}
      </span>
    </pre>
  );
}
