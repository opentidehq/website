/** Someone who guesses passwords, and what the post's two rules make of them. */
export interface Attack {
  attempts: number;
  addresses: number;
  hours: number;
}

const HOUR = 3600;
const EVERY = 300;
/** A day, and the hour in which the last attempts leave the window. */
export const RUNS = (25 * HOUR) / EVERY;
export const PER_ADDRESS = 10;
export const ADDRESSES = 15;

export interface Seen {
  /** Every attempt: seconds from the start, and its address. */
  tries: { at: number; from: number }[];
  /** For each run of the first and the second rule, whether it matches. */
  first: boolean[];
  second: boolean[];
  /** The most that one run saw: attempts from one address, and addresses. */
  most: number;
  many: number;
}

/** The attempts are spread evenly over the time, and the addresses take turns. */
export function attack({ attempts, addresses, hours }: Attack): Seen {
  const tries = Array.from({ length: attempts }, (_, i) => ({ at: (i * hours * HOUR) / attempts, from: i % addresses }));
  const first: boolean[] = [];
  const second: boolean[] = [];
  let most = 0;
  let many = 0;
  for (let run = 0; run < RUNS; run++) {
    const now = run * EVERY;
    const count = new Map<number, number>();
    for (const { at, from } of tries) if (at >= now - HOUR && at < now) count.set(from, (count.get(from) ?? 0) + 1);
    const top = Math.max(0, ...count.values());
    first.push(top >= PER_ADDRESS);
    second.push(count.size >= ADDRESSES);
    most = Math.max(most, top);
    many = Math.max(many, count.size);
  }
  return { tries, first, second, most, many };
}
