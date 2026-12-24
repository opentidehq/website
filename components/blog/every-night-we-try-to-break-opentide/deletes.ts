/**
 * A small model of one rule on one tenant that production and pull requests share, for the four
 * platforms the six bugs of 24 December 2026 were on. deletes.rs is the same model for Verus.
 */
export const PLATFORMS = ['Carbon Black Cloud', 'Sysdig', 'CrowdStrike', 'Bitdefender'] as const;
export type Platform = (typeof PLATFORMS)[number];

/** What a pull request can do in one run. */
export const RUNS = ['update', 'rename', 'stop bound', 'disable', 'remove', 'close'] as const;
export type Run = (typeof RUNS)[number];

export interface World {
  platform: Platform;
  /** Production's own record of the rule has been saved. */
  saved: boolean;
  /** What the pull request's record points at. */
  holds: 'nothing' | 'production’s' | 'own';
  /** Production's rule is on the tenant. */
  alive: boolean;
}

/** The six bugs, in the order the figure closes them. */
export const BUGS = [4748, 4749, 4750, 4751, 4752, 4763] as const;

/** One run, in an opentide that has the fixes of `fixed`. */
export function next(world: World, run: Run, fixed: (bug: number) => boolean): World {
  const { platform, saved, holds, alive } = world;
  // The one state in which production's rule could be taken for the pull request's own.
  const unsaved = holds === 'production’s' && !saved;
  const inPlace = holds === 'own' ? 'own' : 'production’s';
  if (platform === 'Carbon Black Cloud') {
    if (run === 'rename') return { ...world, alive: alive && fixed(4748) };
    if (run === 'disable') return { ...world, alive: alive && fixed(4749) };
    return world;
  }
  if (run === 'close') return { ...world, alive: alive && (!unsaved || fixed(4750)), holds: 'nothing' };
  if (platform === 'Sysdig' && run === 'rename') return { ...world, alive: alive && (!unsaved || fixed(4751)), holds: 'own' };
  if (platform === 'CrowdStrike' && run === 'stop bound') {
    const deletes = unsaved && !fixed(4752);
    return { ...world, alive: alive && !deletes, holds: deletes ? 'own' : inPlace };
  }
  if (run === 'remove') return { ...world, alive: alive && (!unsaved || fixed(4763)), holds: 'nothing' };
  return { ...world, holds: inPlace };
}

/** How many runs a history has, and how many histories that makes on one platform in one state. */
export const LENGTH = 4;
export const ORDERS = RUNS.length ** LENGTH;

/** The runs of history `order`, the first run first. */
export function runsOf(order: number): Run[] {
  const runs: Run[] = [];
  for (let i = LENGTH - 1; i >= 0; i--) runs.push(RUNS[Math.floor(order / RUNS.length ** i) % RUNS.length]);
  return runs;
}

/** Whether production still has its rule after a history, with the first `closed` bugs fixed. */
export function survives(platform: Platform, saved: boolean, order: number, closed: number): boolean {
  const fixed = (bug: number) => BUGS.indexOf(bug as (typeof BUGS)[number]) < closed;
  let world: World = { platform, saved, holds: 'nothing', alive: true };
  for (const run of runsOf(order)) world = next(world, run, fixed);
  return world.alive;
}

/** For every history: how many of the bugs have to be fixed, in order, before it is safe. */
export function safeFrom(platform: Platform, saved: boolean): Uint8Array {
  return Uint8Array.from({ length: ORDERS }, (_, order) => {
    let closed = 0;
    while (!survives(platform, saved, order, closed)) closed++;
    return closed;
  });
}
