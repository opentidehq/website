//! A small model of one rule on one tenant that production and pull requests
//! share, for the four kinds of platform the bugs of 24 December 2026 were on.
//! It is the model of deletes.ts, step for step, and not opentide's own code.
//! Check it with `verus deletes.rs`.
use vstd::prelude::*;

verus! {

pub enum Platform { CarbonBlack, Sysdig, CrowdStrike, Bitdefender }

/// What a pull request's record points at.
pub enum Holds { Nothing, Productions, Own }

pub enum Step { Update, Rename, StopBound, Disable, Remove, Close }

pub struct World {
    pub platform: Platform,
    /// Production's own record of the rule has been saved.
    pub saved: bool,
    pub holds: Holds,
    /// Production's rule is on the tenant.
    pub alive: bool,
}

/// Every fix is in. With a bug's number in place of 0 its fix is out, and the proof fails.
pub open spec fn fixed(issue: int) -> bool { issue != 0 }

/// A run that uses the rule in place: it finds production's by its marker.
pub open spec fn in_place(w: World) -> World {
    World { holds: if w.holds is Own { Holds::Own } else { Holds::Productions }, ..w }
}

pub open spec fn next(w: World, step: Step) -> World {
    let unsaved = w.holds is Productions && !w.saved;
    match (w.platform, step) {
        (Platform::CarbonBlack, Step::Rename) => World { alive: w.alive && fixed(4748), ..w },
        (Platform::CarbonBlack, Step::Disable) => World { alive: w.alive && fixed(4749), ..w },
        (Platform::CarbonBlack, _) => w,
        (_, Step::Close) => World { alive: w.alive && (!unsaved || fixed(4750)), holds: Holds::Nothing, ..w },
        (Platform::Sysdig, Step::Rename) => World { alive: w.alive && (!unsaved || fixed(4751)), holds: Holds::Own, ..w },
        (Platform::CrowdStrike, Step::StopBound) => {
            let deletes = unsaved && !fixed(4752);
            World { alive: w.alive && !deletes, holds: if deletes { Holds::Own } else { in_place(w).holds }, ..w }
        },
        (_, Step::Remove) => World { alive: w.alive && (!unsaved || fixed(4763)), holds: Holds::Nothing, ..w },
        _ => in_place(w),
    }
}

pub open spec fn run(w: World, steps: Seq<Step>) -> World
    decreases steps.len(),
{
    if steps.len() == 0 { w } else { next(run(w, steps.drop_last()), steps.last()) }
}

/// However many runs, of however many pull requests, in whatever order:
/// production's rule is still there.
pub proof fn production_keeps_its_rule(w: World, steps: Seq<Step>)
    requires
        w.alive,
    ensures
        run(w, steps).alive,
    decreases steps.len(),
{
    if steps.len() > 0 {
        production_keeps_its_rule(w, steps.drop_last());
    }
}

fn main() {}

} // verus!
