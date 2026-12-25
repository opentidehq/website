/** The arithmetic of a drum with `count` names on it. A position is a number of names, and may be any real number. */

/** How far name `at` is from the front, the short way round: from -count/2 to count/2. Positive is above. */
export function away(at: number, position: number, count: number): number {
  const turned = (((at - position) % count) + count) % count;
  return turned > count / 2 ? turned - count : turned;
}

/** Where a drum let go at `velocity` (names a second) comes to rest: on a name, never between two. */
export function rest(position: number, velocity: number, glide = 0.32, furthest = 9): number {
  return Math.round(position + Math.max(-furthest, Math.min(furthest, velocity * glide)));
}

/**
 * One frame of a critically damped spring: it reaches `target` without going past it, from any speed, and gives
 * the same path whatever the length of a frame.
 */
export function settle(position: number, velocity: number, target: number, pull: number, seconds: number): [number, number] {
  const off = position - target;
  const push = velocity + pull * off;
  const left = Math.exp(-pull * seconds);
  return [target + (off + push * seconds) * left, (velocity - pull * push * seconds) * left];
}
