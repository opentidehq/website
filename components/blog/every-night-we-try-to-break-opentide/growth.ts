/**
 * opentide's repository month by month in 2026, up to 22 December: pull requests merged (GitHub),
 * the features among them (titles that start with `feat`), releases (final `v` tags), and lines of
 * Rust and Python on `development` at the month's end, tests included.
 */
export const MONTHS = [
  { name: 'June', merged: 57, features: 19, releases: 0, lines: 40_381 },
  { name: 'July', merged: 10, features: 3, releases: 0, lines: 42_498 },
  { name: 'August', merged: 9, features: 1, releases: 0, lines: 43_701 },
  { name: 'September', merged: 121, features: 16, releases: 21, lines: 80_678 },
  { name: 'October', merged: 152, features: 33, releases: 19, lines: 172_820 },
  { name: 'November', merged: 1269, features: 160, releases: 14, lines: 663_779 },
  { name: 'December', merged: 1120, features: 215, releases: 5, lines: 1_391_363 },
] as const;
