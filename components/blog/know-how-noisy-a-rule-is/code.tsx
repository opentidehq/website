import styles from './post.module.css';

/** Tones: key, string, number, dim, good, bad. */
export type Part = string | ['k' | 's' | 'n' | 'd' | 'g' | 'r', string];

export const key = (indent: string, name: string, ...value: Part[]): Part[] => [indent, ['k', name], ':', ...(value.length ? [' ', ...value] : [])];

export const draw = (parts: Part[]) =>
  parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <span key={i} className={styles[`tone-${part[0]}`]}>
        {part[1]}
      </span>
    ),
  );
