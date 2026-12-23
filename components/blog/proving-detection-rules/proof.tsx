'use client';

import { Explain, type Meaning } from './explain';

/** A proof of the example's third query, one line for each step. The layout is ours: compare it with what `opentide prove` prints before the post goes live. */
const PROOF = `exact(guessed), first half: no attack is missed

  «runs:fold runs    keep the run with the attack»
  «keys:fold keys    both sides group by the user name»
  «events:fold events  keep the burst and the sign-in»
  «counts:fold counts  n failures within ten minutes»

  «must:contract     asks for an alert when n >= 20»
  «silent:query        is silent when n < 20»
  «closed:so           20 <= n <= 19, impossible»

«proved:proved»     «accepted:accepted by opentide-check»`;

const STEPS: Record<string, Meaning> = {
  runs: {
    from: 'any number of runs',
    to: 'one run',
    title: 'An attack is missed by the run that read it',
    text: 'The rule looks back far enough for one run to see the whole attack. What the other runs do cannot make up for that run’s silence.',
  },
  keys: {
    from: 'any number of accounts',
    to: 'one account',
    title: 'Other accounts cannot interfere',
    text: 'The contract and the query keep accounts apart in the same way. If the query grouped by IP address, this step would fail, and opentide would show an attack that comes from two addresses.',
  },
  events: {
    from: 'any number of events',
    to: 'the attack',
    title: 'Other events cannot hide it',
    text: 'This query has nothing that another event could switch off. If it had an exclusion, the event that sets off the exclusion would be kept as well.',
  },
  counts: {
    from: '20 failures, or 5,000',
    to: 'one number, n',
    title: 'Only the number of failures matters',
    text: 'The query looks back ten minutes from each failure, so it does not see where the failures lie. A threshold of 5,000 would be no harder to prove.',
  },
  must: { title: 'What the contract asks for', text: 'With 20 failures or more in ten minutes and a sign-in after them, there must be an alert.' },
  silent: { title: 'When the query says nothing', text: 'The query compares each failure with the one 19 before it. It is silent only when no 20 failures are that close together.' },
  closed: {
    title: 'The two cannot both be true',
    text: 'For the rule to miss an attack, n would have to be at least 20 and at most 19. Checking that takes one subtraction, which is why a small program can check a proof that took a long search to find.',
  },
  proved: { title: 'Proved on every trace', text: 'There is no attack of this kind that the query misses, with any number of runs, accounts or events.' },
  accepted: {
    title: 'A second program has checked every line',
    text: 'opentide-check goes through the steps again, on its own. Without its yes, there is no verdict.',
  },
};

export const Proof = () => <Explain code={PROOF} meanings={STEPS} label="A proof, step by step" />;

/** What Verus proves about the checker, shortened from section 11 of RFC 0040. */
const CHECKER = `#[verus_spec(ok =>
    ensures
        «ok:ok ==>» «every:forall|t: Trace, env: Env|»
            «admissible:admissible(ob@, t, env)»
                ==> «holds:holds(ob@, t, env)»
)]
«check:pub fn check(
    ob: &Obligation,
    proof: &Certificate,»
) -> «ok:bool»`;

const PROMISE: Record<string, Meaning> = {
  check: { title: 'The checker', text: 'It takes an obligation, which is one thing the contract asks of one query, and a proof. It answers yes or no.' },
  ok: { title: 'If the answer is yes …', text: 'Everything after the arrow is then true. Verus has proved that for every input, not only for the ones we tried.' },
  every: {
    title: '… then on every trace …',
    text: 'forall means all of them, of any length. env is what the query does not control, such as the rows of a lookup table, or which row a platform keeps when it may keep any.',
  },
  admissible: { title: '… that can happen …', text: 'Events are in time order, and what the contract assumes about the data is true.' },
  holds: { title: '… the rule does what its contract asks', text: 'holds is the meaning of the contract language, written down once. The prover, the checker and the evaluator are all proved against it.' },
};

export const Checker = () => <Explain code={CHECKER} meanings={PROMISE} label="What is proved about the checker" />;
