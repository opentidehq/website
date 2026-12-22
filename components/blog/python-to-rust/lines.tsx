import { Fragment } from 'react';
import styles from './python-to-rust.module.css';

/** Error, good, dim, string, mark, property: the colours of the terminal. */
type Tone = 'e' | 'k' | 'd' | 's' | 'm' | 'p';
export type Line = (string | [Tone, string])[];

export function Lines({ lines }: { lines: Line[] }) {
  return lines.map((line, i) => (
    <Fragment key={i}>
      {line.map((part, j) =>
        typeof part === 'string' ? (
          part
        ) : (
          <span key={j} className={styles[`tone-${part[0]}`]}>
            {part[1]}
          </span>
        ),
      )}
      {i < lines.length - 1 && '\n'}
    </Fragment>
  ));
}
