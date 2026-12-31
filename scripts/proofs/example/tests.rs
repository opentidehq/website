// The five tests of the page's example, run on the code of before.rs as it is.
const LONGEST: u32 = 120_000;
fn wait(base: u32, retry: u32) -> u32 {
    let ms = base << retry;
    if ms < LONGEST { ms } else { LONGEST }
}
#[test] fn first_try() { assert_eq!(wait(500, 0), 500); }
#[test] fn second_try() { assert_eq!(wait(500, 1), 1_000); }
#[test] fn third_try() { assert_eq!(wait(500, 2), 2_000); }
#[test] fn fourth_try() { assert_eq!(wait(500, 3), 4_000); }
#[test] fn at_most_two_minutes() { assert_eq!(wait(500, 10), 120_000); }
