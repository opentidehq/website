import type { ReactNode } from 'react';
import s from './post.module.css';

const OPERATORS = new Set('let where summarize extend project top take sort join union distinct count getschema on by kind and or not in between step with parse asc desc has contains startswith matches regex away mv expand make series'.split(' '));

/** Made-up KQL in the site's code colours. The text may be nonsense, so every character is kept. */
export function tintKql(text: string): ReactNode[] {
  const parts = text.match(/h?@?"[^"\n]*"?|'[^'\n]*'?|\b\d[\w.]*|\w+(?=\()|\w+|\s+|[^\s\w]/g) ?? [];
  let table = true;
  return parts.map((part, i) => {
    let tone: string | undefined;
    if (/^h?@?["']/.test(part)) tone = s.s;
    else if (/^\d/.test(part)) tone = s.n;
    else if (part === '|') tone = s.p;
    else if (OPERATORS.has(part)) tone = s.k;
    else if (/^\w/.test(part)) {
      tone = parts[i + 1] === '(' ? s.f : table ? s.t : s.c;
      table = false;
    } else if (/^[=<>!~+*/%-]$/.test(part)) tone = s.k;
    return tone ? (
      <span className={tone} key={i}>
        {part}
      </span>
    ) : (
      part
    );
  });
}
