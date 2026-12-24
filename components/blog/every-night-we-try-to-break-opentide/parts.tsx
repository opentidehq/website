'use client';

import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Controls, typed, typingTime, useStepClock, type Player } from '../figure';
import s from './post.module.css';

/** Which step is on, and which time: it changes whenever a step begins, also the same one again. */
export const turnOf = ({ visit, step }: Player) => `${visit}/${step}`;

/** The shared controls, with what the step shows beside them. */
export function Bar({ player, name, children }: { player: Player; name: string; children?: ReactNode }) {
  return (
    <div className={s.bar}>
      <p>{children}</p>
      <Controls player={player} name={name} />
    </div>
  );
}

/** A canvas figure's own time: seconds since the step began, which stand still in a pause. */
export interface Clock {
  step: number;
  turn: string;
  since: number;
  live: boolean;
}
export function useClock(player: Player): RefObject<Clock> {
  const { step, moves } = player;
  const turn = turnOf(player);
  const clock = useRef<Clock>({ step, turn, since: 0, live: moves });
  useEffect(() => {
    const now = clock.current;
    if (now.turn !== turn) now.since = 0;
    Object.assign(now, { step, turn, live: moves });
  }, [step, turn, moves]);
  return clock;
}

/** A pause before the first key. */
const REACH = 350;

/**
 * Text that is typed when the player reaches step `at`, and whether it has all been typed. The
 * whole text always takes its place, so typing moves nothing.
 */
export function useTyping(player: Player, at: number, text: string): [ReactNode, boolean] {
  const until = REACH + typingTime(text);
  const ms = useStepClock(player, at, until);
  if (ms >= until) return [text, true];
  const n = typed(text, Math.max(0, ms - REACH));
  const shown = (
    <>
      <span aria-hidden="true">{text.slice(0, n)}</span>
      <span aria-hidden="true" className={s.caret} />
      <span aria-hidden="true" className={s.ahead}>
        {text.slice(n)}
      </span>
      <span className={s.said}>{text}</span>
    </>
  );
  return [shown, false];
}
