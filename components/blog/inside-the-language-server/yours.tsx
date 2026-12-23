'use client';

import { useEffect, useRef, useState } from 'react';
import { TONES, WORDS } from './peel';
import styles from './post.module.css';

interface Point {
  line: number;
  character: number;
}
interface Range {
  start: Point;
  end: Point;
}
interface Finding {
  code: string;
  message: string;
  range: Range;
  data?: { suggestion?: string | null };
}
interface Token {
  range: Range;
  capture: string;
}
interface Answer {
  text: string;
  tokens: Token[];
  findings: Finding[];
  ms?: number;
}

const GOOD = `DeviceEvents
| where ActionType == "OpenProcessApiCall"
| where FileName =~ "lsass.exe"
| summarize Opens = count()
    by DeviceName, InitiatingProcessFileName
| where Opens > 3`;
/** One mistake for each layer that can find one. */
const BREAKS = [
  { name: 'Leave a quote open', from: 'lsass.exe"', to: 'lsass.exe' },
  { name: 'Leave out a value', from: 'Opens > 3', to: 'Opens >' },
  { name: 'Misspell a column', from: 'FileName =~', to: 'FileNme =~' },
  { name: 'Use a lost column', from: 'where Opens > 3', to: 'where FileName == "a"' },
  { name: 'Mix up the types', from: '> 3', to: '> "3"' },
];
const LAYERS = ['Words', 'Skeleton', 'Names', 'Columns', 'Types'];
const FINE = ['words read', 'Everything has its place', 'Every name is known', 'Every column is still there', 'Everything fits together'];

const tone = (capture: string) =>
  capture.startsWith('keyword') ? TONES.key : capture === 'type' ? TONES.table : capture === 'property' || capture.startsWith('variable') ? TONES.column : capture === 'string' || capture === 'number' ? TONES.text : capture.startsWith('function') ? TONES.call : capture === 'operator' ? TONES.op : TONES.mark;

/** The colours of the first query, so that it doesn't have to wait for the language server. */
const FIRST: Answer = {
  text: GOOD,
  findings: [],
  tokens: WORDS.map(({ text, tone: kind, line, char }) => ({
    capture: { table: 'type', key: 'keyword', op: 'operator', column: 'property', text: 'string', call: 'function', mark: 'punctuation' }[kind],
    range: { start: { line, character: char }, end: { line, character: char + (text === '"3"' ? 1 : text.length) } },
  })),
};

const offset = (text: string, { line, character }: Point) =>
  text
    .split('\n')
    .slice(0, line)
    .reduce((sum, { length }) => sum + length + 1, 0) + character;

/** The layer that a finding needs: the first one at which it can be seen. */
function layerOf({ code, message, range }: Finding, text: string) {
  if (code === 'kql_parse_error') {
    const line = text.split('\n')[range.start.line] ?? '';
    return (line.match(/"/g)?.length ?? 0) % 2 ? 0 : 1;
  }
  if (message.includes('after `')) return 3;
  return code.includes('type') ? 4 : 2;
}

/** The text in pieces, each with its colour and whether it is underlined. */
function pieces({ text, tokens, findings }: Answer) {
  const marks = findings.map(({ range }) => [offset(text, range.start), offset(text, range.end)]);
  const spans = tokens.map(({ range, capture }) => ({ from: offset(text, range.start), to: offset(text, range.end), color: tone(capture) }));
  const cuts = [...new Set([0, text.length, ...marks.flat(), ...spans.flatMap(({ from, to }) => [from, to])])].filter((n) => n <= text.length).sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, i) => ({
    text: text.slice(from, cuts[i + 1]),
    color: spans.find((span) => span.from <= from && from < span.to)?.color,
    bad: marks.some(([start, end]) => start <= from && from < end),
  }));
}

/** The reader's own query, read by the language server that opentide ships, in this page. */
export function YourQuery() {
  const [text, setText] = useState(GOOD);
  const [answer, setAnswer] = useState(FIRST);
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const latest = useRef(text);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const check = async (next: string) => {
    latest.current = next;
    setText(next);
    try {
      const { engine } = await import('@/lib/motion/engine');
      if (engine.state.s === 'failed') return setState('failed');
      if (engine.state.s !== 'ready') {
        setState('loading');
        engine.boot();
        await new Promise<void>((resolve, reject) => {
          const stop = new AbortController();
          engine.on(stop.signal, ({ s }: { s: string }) => {
            if (s !== 'ready' && s !== 'failed') return;
            stop.abort();
            if (s === 'ready') resolve();
            else reject(new Error('The language server did not start.'));
          });
        });
      }
      if (latest.current !== next) return;
      const { diags, tokens, ms } = await engine.ask('open', { uri: 'file:///yours.kql', lang: 'kql', text: next });
      if (!alive.current || latest.current !== next) return;
      setState('idle');
      setAnswer({ text: next, tokens, findings: diags, ms });
    } catch {
      if (alive.current) setState('failed');
    }
  };

  const fresh = answer.text === text;
  const finding = fresh ? answer.findings[0] : undefined;
  const fix = finding?.data?.suggestion;
  const wrong = new Map(answer.findings.map((one) => [layerOf(one, answer.text), one]));
  const first = Math.min(LAYERS.length, ...wrong.keys());
  const repair = () => {
    if (finding && fix) check(text.slice(0, offset(text, finding.range.start)) + fix + text.slice(offset(text, finding.range.end)));
  };
  return (
    <div className={styles.code}>
      <div className={styles.breaks} role="group" aria-label="Change the query">
        {BREAKS.map(({ name, from, to }) => (
          <button key={name} type="button" onClick={() => check(GOOD.replace(from, to))}>
            {name}
          </button>
        ))}
        <button type="button" onClick={() => check(GOOD)}>
          Start again
        </button>
      </div>
      <div className={styles.peel}>
        <div className={styles.typing}>
          <pre aria-hidden="true">
            {fresh
              ? pieces(answer).map(({ text: piece, color, bad }, i) => (
                  <span key={i} style={{ color }} data-under={bad || undefined}>
                    {piece}
                  </span>
                ))
              : text}
            {'\n'}
          </pre>
          <textarea
            value={text}
            onChange={({ target }) => check(target.value)}
            aria-label="Your query"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
          />
        </div>
        <ol className={styles.ladder}>
          {LAYERS.map((name, i) => {
            const bad = wrong.get(i);
            // A query that can't be read has no names or columns to look at yet.
            const reached = first > 1 || i <= first;
            return (
              <li key={name} data-on={reached || undefined} data-now={!!bad || undefined}>
                <b>{name}</b>
                <p>{bad ? <code>{bad.message}</code> : reached ? <span data-fine>{i ? FINE[i] : `${answer.tokens.length} ${FINE[0]}`}</span> : <span>Not reached</span>}</p>
              </li>
            );
          })}
        </ol>
      </div>
      <div className={styles.answer} role="status">
        <p>
          {state === 'loading'
            ? 'Loading the language server into this page.'
            : state === 'failed'
              ? 'The language server could not start in this browser.'
              : finding
                ? answer.findings.length > 1
                  ? `${answer.findings.length} mistakes found.`
                  : 'One mistake found.'
                : 'No mistakes. Change anything you like.'}
        </p>
        {fix && (
          <button type="button" className={styles.fix} onClick={repair}>
            Change to {fix}
          </button>
        )}
        {answer.ms !== undefined && state === 'idle' && (
          <p className={styles.took}>
            {answer.ms < 10 ? answer.ms.toFixed(1) : Math.round(answer.ms)} ms <small>on your device</small>
          </p>
        )}
      </div>
    </div>
  );
}
