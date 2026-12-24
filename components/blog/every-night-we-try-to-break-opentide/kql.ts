import { random } from './stage.ts';

/** Two ways to make up a query: any characters at all, and text that follows KQL's shape. */
export interface Generators {
  noise(): string;
  shaped(): string;
}

const TABLES = ['DeviceProcessEvents', 'DeviceNetworkEvents', 'DeviceFileEvents', 'DeviceLogonEvents', 'SecurityEvent', 'SigninLogs', 'AuditLogs', 'DeviceEvents'];
const COLUMNS = ['FileName', 'ProcessCommandLine', 'DeviceName', 'AccountName', 'Timestamp', 'RemoteIP', 'RemotePort', 'ActionType', 'TimeGenerated', 'EventID', 'InitiatingProcessFileName', 'ProcessId'];
const AGGREGATES = ['count', 'countif', 'dcount', 'sum', 'max', 'min', 'avg', 'arg_max', 'arg_min', 'make_set', 'make_list', 'percentile', 'stdev', 'take_any'];
const FUNCTIONS = ['tolower', 'strlen', 'split', 'ago', 'bin', 'iff', 'extract', 'parse_json', 'tostring', 'toint', 'isempty', 'strcat', 'now', 'datetime_diff', 'ipv4_is_private', 'hash_sha256', 'base64_decode_tostring', 'todatetime'];
const STRINGS = ['"lsass.exe"', '"powershell"', "'-enc'", '@"C:\\Windows"', '""', '"\\u0000"', 'h"s3cret"', '"a', '"(["'];
const NUMBERS = ['0', '1', '-1', '3', '4624', '1.5', '0x1F', '1d', '5m', '99999999999999999999999', '1e309', '90d'];
const COMPARISONS = ['==', '!=', '=~', 'has', 'contains', 'startswith', '>', '<', '>=', 'in~', 'matches regex', '!has'];
const DAMAGE = ['(', ')', '|', '"', '\u0000', 'é', '[', '', '  ', ';'];

export function generators(seed: number): Generators {
  const next = random(seed);
  const below = (n: number) => Math.floor(next() * n);
  const pick = <T,>(from: readonly T[]) => from[below(from.length)];
  const chance = (p: number) => next() < p;
  const many = (n: number, make: () => string) => Array.from({ length: n }, make).join(', ');
  const column = () => pick(COLUMNS);
  const number = () => pick(NUMBERS);

  let depth = 0;
  const expression = (): string => {
    if (depth > 6 || chance(0.35)) return pick([column, () => pick(STRINGS), number, column])();
    depth++;
    const text = pick([
      () => `${expression()} ${pick(COMPARISONS)} ${expression()}`,
      () => `${expression()} ${pick(['and', 'or'])} ${expression()}`,
      () => `(${expression()})`,
      () => `not(${expression()})`,
      () => `${pick(FUNCTIONS)}(${many(below(4), expression)})`,
      () => `${expression()} ${pick(['+', '-', '*', '/', '%'])} ${expression()}`,
      () => `${column()} in (${expression()}, ${expression()})`,
      () => `${column()}[${expression()}]`,
      () => `${expression()} between (${number()} .. ${number()})`,
    ])();
    depth--;
    return text;
  };
  const aggregate = () => {
    const name = chance(0.6) ? `${pick(['n', 'Total', 'a', 'Seen', column()])} = ` : '';
    return `${name}${pick(AGGREGATES)}(${many(below(3), expression)})`;
  };
  const by = () => (chance(0.6) ? ` by ${column()}${chance(0.4) ? `, bin(${column()}, ${number()})` : ''}` : '');
  const stage = (): string =>
    pick([
      () => `where ${expression()}`,
      () => `summarize ${aggregate()}${chance(0.4) ? `, ${aggregate()}` : ''}${by()}`,
      () => `extend ${pick(['x', 'Total', column()])} = ${expression()}`,
      () => `project ${column()}, ${column()}`,
      () => `project-away ${column()}`,
      () => `top ${number()} by ${column()}`,
      () => `take ${number()}`,
      () => `sort by ${column()} ${pick(['asc', 'desc', ''])}`,
      () => `join kind=${pick(['inner', 'leftouter', 'leftanti', 'iner'])} (${pick(TABLES)} | ${chance(0.6) ? stage() : 'take 5'}) on ${column()}`,
      () => `union ${pick(TABLES)}`,
      () => `distinct ${column()}`,
      () => `mv-expand ${column()}`,
      () => `parse ${column()} with * ${pick(STRINGS)} y`,
      () => `make-series ${aggregate()} on ${column()} step ${number()}`,
      () => 'count',
      () => 'getschema',
    ])();

  return {
    noise() {
      let text = '';
      for (let n = 1 + below(70); n > 0; n--) text += String.fromCharCode(32 + below(95));
      return text;
    },
    shaped() {
      depth = 0;
      let text = (chance(0.12) ? `let w = ${expression()};\n` : '') + pick(TABLES);
      for (let n = 1 + below(4); n > 0; n--) text += `\n| ${stage()}`;
      if (chance(0.2)) {
        const at = below(text.length);
        text = text.slice(0, at) + pick(DAMAGE) + text.slice(at + below(3));
      }
      return text;
    },
  };
}

/** How far a query got: 0 not KQL, 1 a name opentide does not know, 2 something else is wrong, 3 clean. */
export type Depth = 0 | 1 | 2 | 3;
export function depthOf(codes: readonly string[]): Depth {
  if (codes.includes('kql_parse_error')) return 0;
  if (codes.some((code) => /unknown|misspelt|wildcard|unsupported/.test(code))) return 1;
  return codes.length ? 2 : 3;
}

/**
 * The smallest text that still crashes: drop ever smaller runs of tokens for as long as the crash
 * survives. `step` hears of every text that still did.
 */
export function shrink(text: string, crashes: (candidate: string) => boolean, step: (smaller: string) => void): string {
  let best = text;
  const attempt = (candidate: string) => {
    if (candidate === best || !crashes(candidate)) return false;
    best = candidate;
    step(best);
    return true;
  };
  for (let again = true; again; ) {
    again = false;
    const tokens = best.match(/\s+|\w+|"[^"\n]*"?|'[^'\n]*'?|[^\s\w]/g) ?? [];
    for (let size = Math.ceil(tokens.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) {
      for (let at = 0; at < tokens.length; ) {
        if (attempt([...tokens.slice(0, at), ...tokens.slice(at + size)].join(''))) {
          tokens.splice(at, size);
          again = true;
        } else at += size;
      }
    }
  }
  return best;
}
