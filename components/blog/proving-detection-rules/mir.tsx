'use client';

import { useState } from 'react';
import { Code } from './code';
import { Parts } from './parts';
import { QUERIES } from './queries';
import { Player, Turns, useStory } from './story';
import styles from './figures.module.css';

/**
 * One count in three query languages, and the MIR that each lowers to. The parts in yellow are what a
 * language decides and a query does not say. They are why the three queries are not the same rule.
 */
type Language = 'kql' | 'spl' | 'esql';
type Part = 'alert' | 'enough' | 'reduce' | 'edges' | 'missing' | 'failure' | 'letters' | 'source' | 'slot';

interface Lowered {
  name: string;
  lines: (typeof QUERIES)['countKql' | 'countSpl' | 'countEsql'];
  /** The lines of the query that a part comes from. */
  from: Partial<Record<Part, number[]>>;
  letters: string;
  missing: string;
  say: { letters: string; missing: string };
}

const LANGUAGES: Record<Language, Lowered> = {
  kql: {
    name: 'KQL',
    lines: QUERIES.countKql,
    from: { source: [0], failure: [1], letters: [1], reduce: [2, 3], edges: [3], missing: [3], slot: [3], enough: [4] },
    letters: 'exact letters',
    missing: 'one group, ""',
    say: {
      letters: 'In KQL, == compares letter by letter, so “failure” in lower case does not match.',
      missing: 'A string is never null in KQL. Failures without a user name all land in one group with an empty name, and together they can reach 20.',
    },
  },
  spl: {
    name: 'SPL',
    lines: QUERIES.countSpl,
    from: { source: [0], failure: [0], letters: [0], reduce: [1, 2], edges: [1], missing: [2], slot: [1], enough: [3] },
    letters: 'any case',
    missing: 'event dropped',
    say: {
      letters: 'Splunk’s search command ignores case, so “Failure” and “FAILURE” match too.',
      missing: 'stats leaves out an event that has no value for a BY field. Failures without a user name are never counted.',
    },
  },
  esql: {
    name: 'ES|QL',
    lines: QUERIES.countEsql,
    from: { source: [0], failure: [1], letters: [1], reduce: [2, 3], edges: [3], missing: [3], slot: [3], enough: [4] },
    letters: 'exact letters',
    missing: 'one group, null',
    say: {
      letters: 'In ES|QL, == compares letter by letter, so “Failure” with a capital does not match.',
      missing: 'Failures without a user name form a group of their own, whose key is null, and together they can reach 20.',
    },
  },
};

const code = (l: Lowered) => `alert  «alert:Schedule { every: 1h, reads: 70m }
       Trigger { rows > 0 }»
plan   «enough:Filter(enough)»
       └ «reduce:Reduce { count by user, every 10m»
                  «edges!:edge: in the later slot»
                  «missing!:no user: ${l.missing}» }
         └ «failure:Filter(failure)»
           └ «source:Source(sign-ins)»
pred   «failure:failure = Str(outcome, equals, "failure",»
                     «letters!:${l.letters}»)
       «enough:enough  = Cmp(count >= 20)»
term   «slot:slot    = Bin(time, 600s)»`;

const say = (part: Part, l: Lowered): [string, string] =>
  ({
    alert: ['When rows become alerts', 'This comes from the rule file and not from the query: run every hour, read the last 70 minutes, alert when a row comes back. It decides what is detected, so it is part of the proof.'],
    enough: ['Keep the groups that reach the threshold', 'A test on one number. All three languages mean the same here.'],
    reduce: ['Count for each user and each slot', 'summarize, stats and STATS all become this one node. It also says which folds can pass through it.'],
    edges: ['A failure at exactly 10:10', 'It belongs to the slot that starts at 10:10. No query says so, and a proof cannot leave it open.'],
    missing: ['A failure with no user name', l.say.missing],
    failure: ['Keep the failed sign-ins', 'A yes-or-no test on one event.'],
    letters: ['Upper and lower case', l.say.letters],
    source: ['Where the events come from', 'Each platform has its own tables and field names. The MIR has one name for each.'],
    slot: ['A value worked out from one event', 'The start of the ten-minute slot that the event falls in, as arithmetic on its time.'],
  })[part] as [string, string];

/** What each beat points at. The two yellow parts are shown in every language in which they differ. */
const BEATS: readonly { language: Language; part: Part; name: string; seconds: number }[] = [
  { language: 'kql', part: 'reduce', name: 'KQL: the count', seconds: 6 },
  { language: 'kql', part: 'missing', name: 'KQL: no user name', seconds: 7 },
  { language: 'spl', part: 'missing', name: 'SPL: no user name', seconds: 7 },
  { language: 'esql', part: 'missing', name: 'ES|QL: no user name', seconds: 6 },
  { language: 'esql', part: 'letters', name: 'ES|QL: upper and lower case', seconds: 6 },
  { language: 'spl', part: 'letters', name: 'SPL: upper and lower case', seconds: 6 },
];
const IDS = Object.keys(LANGUAGES) as Language[];
const PARTS: readonly Part[] = ['alert', 'enough', 'reduce', 'edges', 'missing', 'failure', 'letters', 'source', 'slot'];

export function Mir() {
  const [box, story] = useStory<HTMLDivElement>(BEATS.length, 1);
  const [own, setOwn] = useState<Part | null>(null);
  const { language } = BEATS[story.beat];
  const part = (story.waiting && own) || BEATS[story.beat].part;
  const l = LANGUAGES[language];
  return (
    <div
      ref={box}
      className={styles.mir}
      onPointerLeave={(e) => {
        if (e.pointerType === 'touch' || !own) return;
        setOwn(null);
        story.hold(false);
      }}
    >
      <div>
        <div className={`${styles.beside} ${styles.top}`}>
          <div className={styles.tabs} role="group" aria-label="Query language">
            {IDS.map((id) => (
              <button key={id} type="button" aria-pressed={id === language} onClick={() => story.go(BEATS.findIndex((b) => b.language === id && b.part === 'missing'))}>
                {LANGUAGES[id].name}
              </button>
            ))}
          </div>
        </div>
        <Turns on={IDS.indexOf(language)}>
          {IDS.map((id) => (
            <Code key={id} lines={LANGUAGES[id].lines} marked={LANGUAGES[id].from[part]} label={`The query in ${LANGUAGES[id].name}`} />
          ))}
        </Turns>
        <div className={styles.note}>
          <Turns on={IDS.indexOf(language) * PARTS.length + PARTS.indexOf(part)}>
            {IDS.flatMap((id) =>
              PARTS.map((p) => {
                const [title, text] = say(p, LANGUAGES[id]);
                return (
                  <div key={id + p}>
                    <h4>{title}</h4>
                    <p>{text}</p>
                  </div>
                );
              }),
            )}
          </Turns>
        </div>
        <Player story={story} beats={BEATS.map((b) => [b.name, b.seconds] as const)} />
      </div>
      <div>
        <p className={`${styles.top} ${styles.name}`}>
          The MIR <span>In yellow: what the query leaves unsaid</span>
        </p>
        <Parts
          key={language}
          code={code(l)}
          active={part}
          onPick={(id) => {
            setOwn(id as Part);
            story.hold(true);
          }}
          label={`The MIR of the ${l.name} query`}
        />
      </div>
    </div>
  );
}
