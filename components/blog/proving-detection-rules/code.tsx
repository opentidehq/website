import type { Line } from './queries';
import styles from './figures.module.css';

/** A query in the black code box, with the lines that matter marked. */
export function Code({ lines, marked = [], tone, label }: { lines: readonly Line[]; marked?: readonly number[]; tone?: 'wrong' | 'right'; label: string }) {
  return (
    <pre className={styles.code} aria-label={label} tabIndex={0}>
      <code>
        {lines.map((line, i) => (
          <span key={i} className={styles.line} data-marked={marked.includes(i) ? (tone ?? 'plain') : undefined}>
            {line.map(([kind, text], k) => (
              <span key={k} data-k={kind || undefined}>
                {text}
              </span>
            ))}
            {'\n'}
          </span>
        ))}
      </code>
    </pre>
  );
}
