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
    let by = if retry < 31 { retry } else { 31 };
    let ms = (base as u64) << by;
    proof {
        let n = if retry < 31 { retry as nat } else { 31 };
        lemma2_to64();
        lemma2_to64_rest();
        if retry > 31 { lemma_pow2_strictly_increases(31, retry as nat); }
        if n < 31 { lemma_pow2_strictly_increases(n, 31); }
        vstd::arithmetic::power2::lemma_pow2_pos(n);
        assert(base * pow2(n) <= 0xffff_ffff * 0x8000_0000) by (nonlinear_arith)
            requires 0 <= base <= 0xffff_ffff, 0 < pow2(n) <= 0x8000_0000;
        vstd::bits::lemma_u64_shl_is_mul(base as u64, by as u64);
        assert((base as u64) << by == (base as u64) << (by as u64)) by (bit_vector);
        assert(ms == base * pow2(n));
        if base == 0 { assert(base * pow2(retry as nat) == 0) by (nonlinear_arith) requires base == 0; }
        if retry > 31 && base > 0 {
            assert(base * pow2(31) >= 0x8000_0000) by (nonlinear_arith) requires base >= 1, pow2(31) == 0x8000_0000;
            assert(base * pow2(retry as nat) >= base * pow2(31)) by (nonlinear_arith) requires base >= 1, pow2(retry as nat) >= pow2(31);
        }
    }
    if ms < LONGEST as u64 { ms as u32 } else { LONGEST }
}
}
fn main() { for r in 0..=44u32 { println!("{} {}", r, wait(std::hint::black_box(500), std::hint::black_box(r))); } }
