/**
 * The function the proof figure is about, `lookback_minutes`
 * (crates/opentide-schema/src/objects/platform/splunk.rs), as it is and with the bug of #1928 put
 * back, and the two promises it is held to. A whole number of minutes, or null for the error.
 */
const MAX = 2n ** 63n - 1n;
export const UNITS = [
  { letter: 'm', name: 'minutes', per: 1n },
  { letter: 'h', name: 'hours', per: 60n },
  { letter: 'd', name: 'days', per: 1440n },
] as const;

export type Code = 'today' | 'bug';
/** `exact` is the promise opentide keeps; `calm` promises only that the code never crashes. */
export type Promised = 'exact' | 'calm';

/** Every whole count an i64 holds, in each of the three units. */
export const INPUTS = 3n * 2n ** 63n;

export const run = (code: Code, count: bigint, per: bigint): bigint | null => {
  const product = count * per;
  return product <= MAX ? product : code === 'bug' ? BigInt.asIntN(64, product) : null;
};
/** Whether one answer keeps the promise. The code returns for every input, so `calm` always holds. */
export const keeps = (promised: Promised, count: bigint, per: bigint, answer: bigint | null) =>
  promised === 'calm' || answer === (count * per <= MAX ? count * per : null);

/** Where a count sits on the figure's scale, 0 to 1: by its number of digits. */
const SPAN = 63 * Math.log10(2);
export const placeOf = (count: bigint) => Math.log10(Number(count) + 1) / SPAN;
/** The place past which a unit's minutes no longer fit. */
export const edgeOf = (per: bigint) => placeOf(MAX / per);

/** A random count, as likely to be short as long. */
export function anyCount(next: () => number): bigint {
  const bits = BigInt(Math.floor(next() * 63) + 1);
  const wide = (BigInt(Math.floor(next() * 2 ** 32)) << 32n) | BigInt(Math.floor(next() * 2 ** 32));
  return wide >> (64n - bits);
}

/** The counts opentide's own unit test tries (`splunk_lookbacks_are_bounded_by_what_deploy_converts`). */
export const TESTED: [string, number][] = [
  ['90', 0], ['5', 0], ['9223372036854775807', 0],
  ['1', 1], ['7', 1], ['153722867280912930', 1], ['153722867280912931', 1],
  ['30', 2], ['6405119470038038', 2], ['6405119470038039', 2], ['9999999999999999', 2],
];

/** `tried` of all inputs, in percent, with its first two digits that are not zero. */
export function share(tried: number): string {
  if (!tried) return '0';
  const percent = (tried / Number(INPUTS)) * 100;
  return percent.toFixed(Math.max(0, 1 - Math.floor(Math.log10(percent))));
}
