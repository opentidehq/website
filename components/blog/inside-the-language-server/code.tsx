/** Tones: key, string, function or keyword, number, what is wrong, what replaces it. */
export type Part = string | ['k' | 's' | 'f' | 'n' | 'x' | 'y', string];

/** A line of code in its colours. */
export function Code({ parts }: { parts: Part[] }) {
  return parts.map((part, i) =>
    typeof part === 'string' ? (
      part
    ) : (
      <i key={i} data-tone={part[0]}>
        {part[1]}
      </i>
    ),
  );
}
