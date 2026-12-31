/** What scripts/proofs/build.py writes. A string marked HTML is its own markup, with the text escaped. */
export type Crate = {
  id: string;
  title: string;
  /** Index into `groups`. */
  group: number;
  about: string;
  /** HTML */
  docs: string;
  /** The crates it stands on, as indices. */
  uses: number[];
  /** Functions with a proved contract, with an assumed one, and without any. */
  proved: number;
  assumed: number;
  bare: number;
};

export type Module = {
  crate: number;
  /** `backtest::plan`, or empty for the crate's root. */
  path: string;
  proved: number;
  theorems: number;
  definitions: number;
  assumed: number;
  /** How many helpers its page leaves out. */
  left: number;
  /** HTML */
  about: string;
};

/** A row of proofs.md. `says` and `rest` are HTML. */
export type Proof = { crates: number[]; about: string; says: string; rest: string; modules: number[] };

/** A row of proofs.md's trusted base, about crates (indices), the checker or the standard library. */
export type Assumption = { on: (number | 'tools' | 'std')[]; what: string; why: string; links: [name: string, href: string][] };

/** A field schema, from the table in opentide's crates/AGENTS.md. */
export type Schema = {
  id: string;
  title: string;
  languages: string[];
  /** The file that holds it, from the repository's root. */
  file: string;
  /** Its crate, when it is one of its own that has a page, or -1. */
  crate: number;
  proved: number;
  modules: number[];
  proofs: number[];
};

export type Clause = [keyword: string, lines: string[]];
/** A word of a contract, the first sentence of its definition's own docs (HTML), and its address if it has one. */
export type Word = [word: string, meaning: string, href: string];

/** A short contract for the overview. */
export type Sample = { c: number; h: string; n: string; s: string; k: Clause[]; d: string; w: Word[] };

export type Index = {
  sha: string;
  date: string;
  groups: string[];
  crates: Crate[];
  modules: Module[];
  proofs: Proof[];
  assumptions: Assumption[];
  /** Index into `groups`, or -1 when the data's commit has no table of schemas. */
  schemaGroup: number;
  schemas: Schema[];
  sample: Sample;
  counts: { modules: number; proved: number; shown: number; assumed: number; described: number; std: number; share: number };
};

/** A function, theorem or definition of a module: name, kind, signature, contract, body, docs, words, links. */
export type Item = {
  i: string;
  n: string;
  k: 'exec' | 'proof' | 'spec';
  s: string;
  c?: Clause[];
  b?: string;
  /** HTML */
  d?: string;
  w?: Word[];
  r?: Record<string, string>;
  /** Assumed, not proved. */
  t?: 1;
  /** A trait's method: a contract without a body. */
  o?: 1;
  /** Its source can be shown. */
  x?: 1;
  l: [number, number];
  p: string;
};
export type TypeItem = { i: string; n: string; k: string; s: string; d?: string; l: [number, number]; p: string };

export type ModulePage = {
  /** HTML */
  d: string;
  /** What uses what, as indices into `f`. */
  g: [from: number, to: number][];
  f: Item[];
  t: TypeItem[];
};
