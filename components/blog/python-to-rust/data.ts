/**
 * Where each number comes from (all in opentidehq/opentide):
 * - DAYS: `git ls-tree` of the migration branch's last commit of each day (UTC). Python is every
 *   `.py` under `src/`; Rust every `.rs` of `crates/` and `bindings/` outside `tests/` and
 *   `benches/`; ledger the `[[diff]]` entries of `tests/golden/APPROVED_DIFFS.toml`.
 * - pull-requests.json: the pull requests merged into `integration/unified-core` and its two 0.28
 *   catch-up branches, from the GitHub API: number, day of November, kind (0 feature, 1 fix,
 *   2 anything else), title, then when it was opened and merged, in minutes since 7 November,
 *   00:00 UTC.
 * - MERGED_AFTER: the pull requests among them merged in the 19 h 33 min after #1416 was opened,
 *   in minutes since then.
 * - CI: every run of ci.yml for a pull request that passed at its first attempt, by UTC day: the
 *   median and the 90th percentile of the minutes from its start to its end. 5 November and
 *   20 December are left out: one run and four.
 * - RACES: the `bench-python` artifact of Actions run 43748171977 (opentide 0.23.0) and the
 *   `bench-rust` artifact of run 46299092602 (development, 29 November). Medians of 5 runs, both
 *   on an Intel Xeon Platinum 8573C runner with 4 vCPUs.
 * - Bugs per 10,000 lines, in the post itself: issues labelled `bug` opened before the migration (120)
 *   and from 1.0.0 to 23 December 2026, 05:06 UTC (272), over the lines at the end of each period
 *   without tests, fuzzers and generated files: 88,852 of `src/opentide`, and 588,811 of `crates/`,
 *   `bindings/` and `src/opentide`. Added in each period: 60,399 and 311,718.
 */
export interface Day {
  day: number;
  python: number;
  rust: number;
  ledger: number;
  note?: string;
}

export const DAYS: Day[] = [
  { day: 7, python: 89698, rust: 0, ledger: 0, note: 'The plan is written: one core, in Rust, for everything.' },
  { day: 8, python: 89697, rust: 52466, ledger: 0, note: 'The editor’s Rust code moves in, with its history.' },
  { day: 9, python: 90553, rust: 73162, ledger: 0, note: 'Python’s answers are recorded: 1,188 command runs.' },
  { day: 10, python: 91591, rust: 128395, ledger: 41, note: 'The first commands run on Rust, and the first differences are written down.' },
  { day: 11, python: 92743, rust: 164863, ledger: 865, note: 'validate, lint and the language server run on Rust.' },
  { day: 12, python: 94885, rust: 216018, ledger: 1078, note: 'Rust deploys to real platforms.' },
  { day: 13, python: 1997, rust: 244701, ledger: 4201, note: 'One pull request removes the Python version.' },
  { day: 14, python: 2117, rust: 281003, ledger: 4593, note: 'The judge moves up to 0.28.1, the last Python release.' },
  { day: 15, python: 2135, rust: 285773, ledger: 4624, note: 'The busiest day: 117 pull requests merged.' },
  { day: 16, python: 2135, rust: 344039, ledger: 4624, note: 'The query languages get new parsers, all in Rust.' },
  { day: 17, python: 2257, rust: 344836, ledger: 0, note: 'The judge retires. Its recordings are deleted.' },
  { day: 18, python: 2272, rust: 352320, ledger: 0, note: 'A day of speed work: validate now meets its memory budget.' },
  { day: 19, python: 2297, rust: 359982, ledger: 0, note: 'A smoke test against real products finds what the comparison couldn’t.' },
  { day: 20, python: 2297, rust: 366515, ledger: 0, note: 'The first release candidate.' },
  { day: 21, python: 2297, rust: 368317, ledger: 0, note: 'Release candidate 2, and the coin miner.' },
  { day: 22, python: 2297, rust: 373707, ledger: 0, note: 'Release candidate 3.' },
  { day: 23, python: 2277, rust: 381040, ledger: 0, note: 'Release candidate 4.' },
  { day: 24, python: 2277, rust: 385979, ledger: 0, note: 'Release candidate 5.' },
  { day: 25, python: 2361, rust: 388705, ledger: 0, note: 'The branch lands, and opentide 1.0.0 is out.' },
];

export interface Race {
  name: string;
  command: string;
  python: number;
  rust: number;
}

export const RACES: Race[] = [
  { name: 'Check everything', command: 'opentide validate', python: 4.013, rust: 0.182 },
  { name: 'Check one file', command: 'opentide validate --file rule.yaml', python: 1.999, rust: 0.056 },
  { name: 'Preview a deploy', command: 'opentide deploy --dry-run --all', python: 2.993, rust: 0.147 },
  { name: 'Lint', command: 'opentide lint', python: 4.801, rust: 0.233 },
  { name: 'Write the docs', command: 'opentide generate docs', python: 17.733, rust: 0.375 },
];

export const MERGED_AFTER = [
  42, 42, 42, 42, 42, 42, 42, 42, 42, 42, 42, 59, 60, 63, 67, 68,
  75, 78, 78, 92, 92, 107, 111, 119, 128, 130, 152, 155, 156, 290, 314, 318,
  318, 319, 338, 379, 379, 380, 410, 436, 447, 456, 469, 469, 469, 473, 489, 492,
  504, 509, 531, 538, 558, 605, 609, 614, 617, 623, 626, 627, 654, 654, 654, 654,
  654, 659, 669, 672, 676, 677, 679, 686, 992, 992, 992, 992, 992, 1006, 1010, 1019,
  1019, 1023, 1028, 1032, 1034, 1034, 1043, 1049, 1056, 1060, 1062, 1084, 1084, 1086, 1086,
];

/** Day (1 is 1 November, 31 is 1 December), median, 90th percentile. */
export const CI: [day: number, median: number, slow: number][] = [
  [2, 10.7, 11],
  [3, 11, 12.1],
  [4, 11.4, 12.3],
  [6, 11.6, 12.8],
  [7, 12, 12.6],
  [8, 12.4, 13.8],
  [9, 12.9, 14.2],
  [10, 14.2, 19.6],
  [11, 18.4, 23],
  [12, 19.4, 34.3],
  [13, 18.2, 43.5],
  [14, 7.3, 13.3],
  [15, 7.8, 14.8],
  [16, 13.2, 17.2],
  [17, 9.8, 17.5],
  [18, 10.7, 17.4],
  [19, 11.9, 18.6],
  [20, 13.4, 18.8],
  [21, 14, 18.9],
  [22, 15.2, 18.9],
  [23, 10.7, 16.7],
  [24, 15.9, 19.6],
  [25, 8.8, 16.6],
  [26, 13.9, 26.4],
  [27, 15.4, 27.2],
  [28, 22.4, 29.1],
  [29, 10.3, 16.7],
  [30, 8.8, 16.4],
  [31, 8.5, 18.7],
  [32, 9.8, 19.1],
  [33, 10.6, 23.2],
  [34, 23.5, 27.5],
  [35, 15.5, 26.4],
  [36, 11.4, 27],
  [37, 12.6, 26.8],
  [38, 16, 30.1],
  [39, 22.2, 34.9],
  [40, 27.8, 36.8],
  [41, 17.1, 35.9],
  [42, 11.8, 14.7],
  [43, 10.1, 12.8],
  [44, 10.6, 13.2],
  [45, 11.3, 13],
  [46, 11.6, 14],
  [47, 11.2, 13.7],
  [48, 12.4, 16.8],
  [49, 12.1, 13.1],
  [51, 12.8, 15.8],
  [52, 13.3, 16.1],
];

export const CI_CHANGES = [
  {
    day: 8,
    name: 'Every answer, every time',
    text: 'Each pull request replays Python’s recordings, builds on several systems and compiles the workspace again in nearly every job. By the 13th that is about 35 jobs, and up to 45 minutes.',
  },
  {
    day: 14,
    name: 'Only what changed',
    text: 'One required check. It builds once, on Linux, and tests only the crates a change can reach. Other systems and packages move to the night. The median falls from 18 minutes to 7.',
  },
  {
    day: 37,
    name: 'Fuzzing, on everything',
    text: 'The robots that throw broken queries at opentide now run on every pull request, and it waits for them.',
  },
  {
    day: 38,
    name: 'And mutation testing',
    text: 'Every pull request must also show that its tests notice when the code is changed on purpose. Some wait hours to merge.',
  },
  {
    day: 42,
    name: 'Back to the night',
    text: 'Fuzzing and mutation testing move to the nightly run. The day before, one stale compiler cache and one big test job had gone too. The slow runs fall from 36 minutes to 15.',
  },
];
