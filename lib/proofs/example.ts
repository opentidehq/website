import { escapeHtml } from '../site/tint.ts';
import { rust } from './code.ts';

/**
 * The example of the overview: `wait`, which doubles the wait before each retry. The code is
 * scripts/proofs/example/before.rs and after.rs, and what it prints and what Verus says of it are the `.out` files
 * beside them; lib/proofs/example.test.ts holds this file to them.
 */
export const HEAD = [
  'pub fn wait(base: u32, retry: u32) -> (ms: u32)',
  '    ensures',
  '        ms == min(base * pow2(retry as nat), LONGEST as int),',
  '{',
];
export const BEFORE = ['    let ms = base << retry;', '    if ms < LONGEST { ms } else { LONGEST }'];
export const AFTER = [
  '    let by = if retry < 31 { retry } else { 31 };',
  '    let ms = (base as u64) << by;',
  '    if ms < LONGEST as u64 { ms as u32 } else { LONGEST }',
];
export const PASSED = 'test result: ok. 5 passed; 0 failed';
export const REFUSED = 'error: postcondition not satisfied\nerror: possible bit shift underflow/overflow';
export const PROVED = 'verification results:: 7 verified, 0 errors';

const LONGEST = 120_000;
export const RETRIES = 45;
/** The wait in milliseconds after a first one of 500, as the contract has it. */
export const wanted = (retry: number) => Math.min(500 * 2 ** retry, LONGEST);
/** And as the first version of the code gives it: a shift in 32 bits. */
export const given = (retry: number) => Math.min(Number((500n << BigInt(retry % 32)) & 0xffff_ffffn), LONGEST);

type Step = { tab: string; title: string; text: string; code: string[]; mark: number[]; out: string };
export const STEPS: Step[] = [
  {
    tab: 'The contract',
    title: 'Say what must hold',
    text: 'Each wait is twice the one before, up to two minutes. Written as a contract, a machine can check it.',
    code: BEFORE,
    mark: [1, 2],
    out: '',
  },
  { tab: 'The tests', title: 'Tests try a few inputs', text: 'Five tests, five right answers. The code looks finished.', code: BEFORE, mark: [4], out: PASSED },
  {
    tab: 'The proof',
    title: 'The proof covers all of them',
    text: 'From retry 24 on, the number is too big for 32 bits and its top is cut off. At retry 30 nothing is left: the wait is zero, and a client that should back off sends at once. The checker refuses the code.',
    code: BEFORE,
    mark: [4],
    out: REFUSED,
  },
  {
    tab: 'The fix',
    title: 'Now it holds for every input',
    text: 'There are 18,446,744,073,709,551,616 ways to call this function. Trying them all, a billion a second, would take 584 years. The proof takes about a second.',
    code: AFTER,
    mark: [4, 5, 6],
    out: PROVED,
  },
  {
    tab: 'The next change',
    title: 'And it stays that way',
    text: 'A year later someone simplifies the line again. The proof runs on the pull request, fails, and the change can’t merge.',
    code: BEFORE,
    mark: [4],
    out: REFUSED,
  },
];
/** The step a page shows before its script runs, or without motion. */
export const STILL = 2;

export const stepCode = ({ code, mark }: Step) =>
  [...HEAD, ...code, '}'].map((line, index) => `<span class="l"${mark.includes(index) ? ' data-on' : ''}>${rust(line)}</span>`).join('');
export const stepSays = ({ title, text }: Step) => `<b>${escapeHtml(title)}</b>${escapeHtml(text)}`;
export const bars = () =>
  Array.from(
    { length: RETRIES },
    (_, retry) =>
      `<i style="--r:${retry};--h:${wanted(retry) / 1200}%;--o:${given(retry) / 1200}%"${given(retry) === wanted(retry) ? '' : ' data-w'}${retry < 5 ? ' data-t' : ''}><u></u><s></s><em></em></i>`,
  ).join('');
