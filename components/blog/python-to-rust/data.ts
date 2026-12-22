/**
 * Where each number comes from (all in opentidehq/opentide):
 * - DAYS: `git ls-tree` of the migration branch's last commit of each day (UTC). Python is every
 *   `.py` under `src/`; Rust every `.rs` of `crates/` and `bindings/` outside `tests/` and
 *   `benches/`; ledger the `[[diff]]` entries of `tests/golden/APPROVED_DIFFS.toml`.
 * - pull-requests.json: the pull requests merged into `integration/unified-core` and its two 0.28
 *   catch-up branches, from the GitHub API: number, day of November, kind (0 feature, 1 fix,
 *   2 anything else), title.
 * - RACES: the `bench-python` artifact of Actions run 43748171977 (opentide 0.23.0) and the
 *   `bench-rust` artifact of run 46299092602 (development, 29 November). Medians of 5 runs, both
 *   on an Intel Xeon Platinum 8573C runner with 4 vCPUs.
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
  { day: 8, python: 89697, rust: 52466, ledger: 0, note: 'The editor’s Rust engine moves in, with its history.' },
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
