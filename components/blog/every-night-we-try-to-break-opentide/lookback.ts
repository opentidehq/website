/**
 * What opentide made of a Splunk rule's `lookback` in days before the fix of #1928 and since.
 * Rust's i64 wraps in a release build, and the result went through an f64 on its way out.
 */
const MINUTES_A_DAY = 1440n;
const MAX = 2n ** 63n - 1n;
/** The longest lookback, in days, that still fits. */
export const LONGEST = MAX / MINUTES_A_DAY;

export const before = (days: bigint): bigint => BigInt(Number(BigInt.asIntN(64, days * MINUTES_A_DAY)));
export const payload = (days: bigint) => `-${before(days)}m@m`;
/** Today's minutes, or null when opentide refuses. */
export const today = (days: bigint): bigint | null => (days <= LONGEST ? days * MINUTES_A_DAY : null);
