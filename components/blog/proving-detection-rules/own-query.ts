import { QUERIES, type Line } from './queries.ts';
import type { Query } from './sign-ins.ts';

const { mfa1, mfa2, mfa3, mfaIam } = QUERIES;
/** The lines that each choice puts in the query. */
export const LINES: { [K in keyof Query]: Record<Query[K], readonly Line[]> } = {
  outcome: { any: [], success: [mfa3[2]] },
  mfa: { all: [mfa1[3]], iam: [mfaIam[3]], loose: mfa2.slice(4, 6), strict: mfa3.slice(4, 6) },
  leave: { nobody: [], lab: [mfa1[4]], scanner: [mfa3[6]] },
  show: { name: [mfa1[5]], arn: [mfa3[7]] },
};

/** The query that the choices make, and the lines that one of the choices put there. */
export function write(query: Query, last?: keyof Query): { lines: Line[]; marked: number[] } {
  const parts: [keyof Query | undefined, readonly Line[]][] = [
    [undefined, mfa1.slice(0, 2)],
    ['outcome', LINES.outcome[query.outcome]],
    [undefined, [mfa1[2]]],
    ['mfa', LINES.mfa[query.mfa]],
    ['leave', LINES.leave[query.leave]],
    ['show', LINES.show[query.show]],
  ];
  const lines: Line[] = [];
  const marked: number[] = [];
  for (const [choice, part] of parts) {
    for (const line of part) {
      if (choice && choice === last) marked.push(lines.length);
      lines.push(line);
    }
  }
  return { lines, marked };
}
