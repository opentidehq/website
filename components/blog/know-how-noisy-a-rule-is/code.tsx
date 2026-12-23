import styles from './post.module.css';

/** Tones: key, string, number, dim, good, bad. */
export type Part = string | ['k' | 's' | 'n' | 'd' | 'g' | 'r', string];

export const key = (indent: string, name: string, ...value: Part[]): Part[] => [indent, ['k', name], ':', ...(value.length ? [' ', ...value] : [])];

export const plain = (parts: Part[]) => parts.map((part) => (typeof part === 'string' ? part : part[1])).join('');

/** The line in its colours, or its first `n` characters while it is typed. The rest keeps its room. */
export function draw(parts: Part[], n = Infinity) {
  let left = n;
  return parts.map((part, i) => {
    const text = typeof part === 'string' ? part : part[1];
    const shown = text.slice(0, Math.max(0, left));
    const rest = text.slice(shown.length);
    left -= text.length;
    return (
      <span key={i} className={typeof part === 'string' ? undefined : styles[`tone-${part[0]}`]}>
        {shown}
        {rest && <span className={styles.rest}>{rest}</span>}
      </span>
    );
  });
}
