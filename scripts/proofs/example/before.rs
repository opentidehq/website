#![cfg_attr(verus_keep_ghost, feature(proc_macro_hygiene))]
#[allow(unused_imports)]
use vstd::prelude::*;
#[allow(unused_imports)]
use vstd::arithmetic::power2::*;
verus! {
pub open spec fn min(a: int, b: int) -> int { if a <= b { a } else { b } }
pub const LONGEST: u32 = 120_000;
/// The wait before a retry, in milliseconds: doubled each time, at most two minutes.
pub fn wait(base: u32, retry: u32) -> (ms: u32)
    ensures ms == min(base * pow2(retry as nat), LONGEST as int),
{
    let ms = base << retry;
    if ms < LONGEST { ms } else { LONGEST }
}
}
fn main() { for r in 0..=44u32 { println!("{} {}", r, wait(std::hint::black_box(500), std::hint::black_box(r))); } }
