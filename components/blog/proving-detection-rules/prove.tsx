'use client';

import { Terminal, terminalTime, typed, typingTime, useStepClock } from '../figure';
import { Player, typist, useStory } from './story';
import styles from './figures.module.css';

/**
 * The agent's second try at the AWS rule, refuted, then corrected and proved, as it looks in a terminal.
 * The layout follows RFC 0040, section 4, shortened: compare it with what `opentide prove` prints before
 * the post goes live.
 */
const COMMAND = 'opentide prove rules/aws-mfa.yaml';
type Verdict = 'refuted' | 'proved' | 'dim';
type Line = readonly (string | readonly [Verdict, string])[];

const REFUTED: readonly Line[] = [
  ['sentinel  exact(sign_in)    ', ['refuted', 'refuted']],
  ['  only: root signs in, with MFA'],
  [['dim', '    0s  user=root outcome=success mfa=Yes']],
  ['sentinel  every exclusion   ', ['proved', 'proved']],
];
const PROVED: readonly Line[] = [
  ['sentinel  exact(sign_in)    ', ['proved', 'proved']],
  ['sentinel  every exclusion   ', ['proved', 'proved']],
];
const OLD = ['| where UserIdentityType == "Root"', '    or UserIdentityType == "IAMUser" and MFA == "No"'];
const NEW = ['| where UserIdentityType in ("Root", "IAMUser")', '    and MFA == "No"'];
/** When each new line begins, once the old ones have been read. */
const STARTS = [1200, 1500 + typingTime(NEW[0])];
const EDITED = STARTS[1] + typingTime(NEW[1]);
const BEATS = [
  ['The second try is refuted', terminalTime(COMMAND) / 1000 + 6],
  ['The agent corrects the query', EDITED / 1000 + 2],
  ['The third try is proved', terminalTime(COMMAND) / 1000 + 4],
] as const;

const draw = (lines: readonly Line[]) =>
  lines.map((line, i) => <span key={i}>{line.map((part, k) => (typeof part === 'string' ? part : <span key={k} data-v={part[0]}>{part[1]}</span>))}</span>);

export function Prove() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length);
  const player = typist(story);
  const ms = useStepClock(player, 1, EDITED);
  return (
    <div ref={box} className={styles.prove}>
      <Terminal player={player} at={0} command={COMMAND}>
        {draw(REFUTED)}
      </Terminal>
      <pre className={styles.edit} data-waits={story.beat < 1 || undefined} tabIndex={0} aria-label="The agent corrects the query">
        {OLD.map((line) => (
          <span key={line} data-v="refuted">
            - {line}
          </span>
        ))}
        {NEW.map((line, i) => {
          const n = typed(line, ms - STARTS[i]);
          return (
            <span key={line} data-v="proved" data-waits={ms < STARTS[i] || undefined}>
              + {line.slice(0, n)}
              <span data-waits="">{line.slice(n)}</span>
            </span>
          );
        })}
      </pre>
      <Terminal player={player} at={2} command={COMMAND}>
        {draw(PROVED)}
      </Terminal>
      <Player story={story} beats={BEATS} />
    </div>
  );
}
