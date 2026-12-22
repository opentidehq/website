import { Fragment, type ReactNode } from 'react';
import styles from './figures.module.css';

/** Colours for the contract, the MIR, a proof and a little Rust, which no highlighter reads yet. */
const RULES: [RegExp, string][] = [
  [/"[^"]*"/, 's'],
  [/\/\/.*/, 'm'],
  [/#\[verus_spec|\b(?:pub|fn|ensures|forall|bool|true|false)\b|\bis(?= [A-Z])/, 'k'],
  [/(?<!\w )\b(?:rule|contract|spec|ensures|alert|plan|pred|term|proved|refuted|accepted)\b(?=:|\s|$)/, 'v'],
  [/\b(?:Schedule|Trigger|Filter|Reduce|Source|Str|Cmp|Bin|Trace|Env|Obligation|Certificate|Authentication)\b/, 't'],
  [/\b[a-z_]+(?=\()/, 'f'],
  [/\b\d+(?:[mhs]\b)?/, 'n'],
  [/&&|==>|==|>=|<=|[<>≥│└├─|]+/, 'o'],
];

const RULE = new RegExp(`${RULES.map(([rule]) => `(${rule.source})`).join('|')}|\\w+|[^]`, 'g');

export function Tint({ children }: { children: string }) {
  return [...children.matchAll(RULE)].map((m) => {
    const kind = RULES.findIndex((_, i) => m[i + 1] !== undefined);
    return kind < 0 ? (
      <Fragment key={m.index}>{m[0]}</Fragment>
    ) : (
      <span key={m.index} data-k={RULES[kind][1]}>
        {m[0]}
      </span>
    );
  });
}

/** A part that runs over several lines becomes one piece per line, so that its indentation stays outside. */
const perLine = (code: string) =>
  code.replace(/«(\w+!?):([^»]*)»/g, (_, id: string, text: string) =>
    text
      .split('\n')
      .map((line) => line.replace(/^( *)(.*)$/, `$1«${id}:$2»`))
      .join('\n'),
  );

/** Code in which some parts can be pointed at. `«id:text»` marks one, and `!` after the id a part to stress. */
export function Parts({ code, active, onPick, label }: { code: string; active: string; onPick: (id: string, own: boolean) => void; label: string }) {
  return (
    <pre className={`${styles.code} ${styles.parts}`} role="group" aria-label={label}>
      <code>
        {perLine(code).split('\n').map((line, i) => (
          <span key={i} className={styles.line}>
            {line.split(/(«[^»]*»)/).map((piece, k) => {
              const m = /^«(\w+)(!?):([^»]*)»$/.exec(piece);
              if (!m) return <Tint key={k}>{piece}</Tint>;
              const [, id, stress, text] = m;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={id === active}
                  data-stress={stress || undefined}
                  onPointerEnter={(e) => e.pointerType !== 'touch' && onPick(id, false)}
                  onFocus={() => onPick(id, true)}
                  onClick={() => onPick(id, true)}
                >
                  <Tint>{text}</Tint>
                </button>
              );
            })}
            {'\n'}
          </span>
        ))}
      </code>
    </pre>
  );
}
