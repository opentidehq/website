'use client';

import { useEffect, useRef, useState } from 'react';
import { buildUrl, spawnLane } from './builds.ts';
import type { AskRequest, Finding, LaneEvent } from './fuzz.worker.ts';
import { tintKql } from './tint.tsx';
import s from './post.module.css';

const USUAL = 'SigninLogs\n| where ResultType != 0\n| summarize Failed = count() by UserPrincipalName';
const TYPO = 'SigninLogs\n| where ResultType != 0\n| sumarize Failed = count() by UserPrincipalName';
const CRASH = 'T|summarize n=arg_max(';

type Answer = { text: string; crashed: boolean; findings: Finding[] };

/** The reader's own query, answered by both released builds, again at every change. */
export function YourQuery({ versions, crash = CRASH }: { versions: readonly [string, string]; crash?: string }) {
  const [text, setText] = useState(USUAL);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [received, setReceived] = useState<[number, number]>([0, 0]);
  const [answers, setAnswers] = useState<[Answer | null, Answer | null]>([null, null]);
  const workers = useRef<Worker[]>([]);

  const stop = () => {
    for (const worker of workers.current) worker.terminate();
    workers.current = [];
  };
  useEffect(() => stop, []);

  const ask = (query: string) =>
    workers.current.forEach((worker, i) => worker.postMessage({ type: 'ask', base: buildUrl(versions[i]), text: query } satisfies AskRequest));

  const start = () => {
    stop();
    setState('loading');
    setReceived([0, 0]);
    setAnswers([null, null]);
    const failed = () => {
      stop();
      setState('failed');
    };
    workers.current = versions.map((_, i) => {
      const put = <T,>(value: T) => (before: [T, T]): [T, T] => (i ? [before[0], value] : [value, before[1]]);
      const worker = spawnLane();
      worker.onerror = failed;
      worker.onmessage = ({ data }: MessageEvent<LaneEvent>) => {
        if (data.type === 'progress') setReceived(put(data.received));
        else if (data.type === 'answer') {
          setAnswers(put<Answer | null>(data));
          setState('ready');
        } else if (data.type === 'failed') failed();
      };
      return worker;
    });
    ask(text);
  };

  const write = (query: string) => {
    setText(query);
    ask(query);
  };

  return (
    <div className={s.yours}>
      <h4>Your turn: write a query, and try to break it</h4>
      <div className={s.write}>
        {/* The space keeps a last empty line as tall as in the field. */}
        <pre aria-hidden="true">{tintKql(text)} </pre>
        <textarea value={text} maxLength={2000} rows={4} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label="Your KQL query" onChange={(event) => write(event.target.value)} />
      </div>
      <div className={s.ideas}>
        <button type="button" onClick={() => write(USUAL)}>
          A normal query
        </button>
        <button type="button" onClick={() => write(TYPO)}>
          With a typo
        </button>
        <button type="button" onClick={() => write(crash)}>
          The one that crashed
        </button>
        {(state === 'idle' || state === 'failed') && (
          <button type="button" className={s.btn} onClick={start}>
            Run it on both versions
          </button>
        )}
      </div>
      <dl className={s.answers} aria-live="polite">
        {versions.map((version, i) => {
          const answer = answers[i];
          return (
            <div key={version} data-crashed={answer?.crashed || undefined}>
              <dt>opentide {version}</dt>
              <dd>
                {!answer ? (
                  state === 'loading' ? (
                    `Downloading: ${(received[i] / 1e6).toFixed(0)} of ${i ? 16 : 14} MB`
                  ) : state === 'failed' ? (
                    'It could not start in this browser.'
                  ) : i ? (
                    'After that it answers as you type, and nothing you write leaves your computer.'
                  ) : (
                    'The first run downloads both versions, 30 MB.'
                  )
                ) : answer.crashed ? (
                  <>
                    <b>Crashed</b>The whole analysis died on this query.
                  </>
                ) : answer.findings.length ? (
                  <>
                    <b>
                      {answer.findings.length} {answer.findings.length === 1 ? 'finding' : 'findings'}
                    </b>
                    {answer.findings[0].message}
                  </>
                ) : (
                  <>
                    <b>No findings</b>
                    {answer.text.trim() ? 'opentide sees nothing wrong with it.' : 'There is no query yet.'}
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
