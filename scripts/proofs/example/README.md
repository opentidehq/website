# The example on /proofs/

`wait` as someone first writes it (`before.rs`), and as the proof accepts it (`after.rs`). The page shows this code and these results.

| File | Made by |
|------|---------|
| `before.out`, `after.out` | `verus before.rs`, `verus after.rs` |
| `before.ran`, `after.ran` | the programs themselves: `verus --compile --no-verify before.rs -o before -- -O`, then `./before`; `verus --compile after.rs -o after -- -O`, then `./after` |
| `tests.out` | `rustc --test tests.rs -o tests -O`, then `./tests` |

Verus 0.2026.11.29. `lib/proofs/example.test.ts` holds the page to these files.
