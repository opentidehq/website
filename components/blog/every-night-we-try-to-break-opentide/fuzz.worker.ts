/// <reference lib="webworker" />
/**
 * One lane of the fuzzing figure: a real build of opentide (`opentide-wasm`), fed made-up KQL
 * until it is stopped. A crash is a trap in the module; the query is then shrunk to the smallest
 * text that still crashes.
 */
import { depthOf, generators, shrink, type Depth } from './kql.ts';

export type LaneRequest = {
  type: 'run';
  /** Where the build's two files are. */
  base: string;
  module?: WebAssembly.Module;
  lane: 'noise' | 'shaped';
  seed: number;
  /** Queries a second, or 0 for as many as this computer manages. */
  pace: number;
  /** Queries to try before any made-up ones. */
  first?: string[];
};
export type LaneEvent =
  | { type: 'progress'; received: number }
  | { type: 'ready'; module: WebAssembly.Module }
  | { type: 'tick'; ran: number; depths: [number, number, number, number]; samples: { text: string; depth: Depth }[] }
  | { type: 'crash'; ran: number; text: string }
  | { type: 'smaller'; text: string }
  | { type: 'shrunk'; text: string }
  | { type: 'failed'; message: string };

interface Server {
  handle(message: string): string[];
}
interface Glue {
  default(options: { module_or_path: WebAssembly.Module }): Promise<unknown>;
  LanguageServer: new () => Server;
}

declare const self: DedicatedWorkerGlobalScope;
const post = (event: LaneEvent) => self.postMessage(event);
const DOCUMENT = 'inmemory:///fuzz.kql';

async function download(url: string): Promise<WebAssembly.Module> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`the download answered ${response.status}`);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let told = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (performance.now() - told > 80) {
      told = performance.now();
      post({ type: 'progress', received });
    }
  }
  const bytes = new Uint8Array(received);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return WebAssembly.compile(bytes);
}

/** Open an empty KQL document in a new language server; the result analyses a text in it. */
function open(glue: Glue): (text: string) => string[] {
  const server = new glue.LanguageServer();
  const send = (method: string, params: unknown, id?: number) => server.handle(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
  send('initialize', { processId: null, rootUri: null, capabilities: {} }, 1);
  send('initialized', {});
  let version = 1;
  send('textDocument/didOpen', { textDocument: { uri: DOCUMENT, languageId: 'kql', version, text: '' } });
  return (text) => {
    const replies = send('textDocument/didChange', { textDocument: { uri: DOCUMENT, version: ++version }, contentChanges: [{ text }] });
    for (const reply of replies) {
      const message = JSON.parse(reply) as { method?: string; params: { diagnostics: { code: string }[] } };
      if (message.method === 'textDocument/publishDiagnostics') return message.params.diagnostics.map(({ code }) => code);
    }
    return [];
  };
}

async function run({ base, module: given, lane, seed, pace, first = [] }: LaneRequest) {
  // The build's glue is served as a file of its own: the bundler must not resolve it.
  const load: Promise<Glue> = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ new URL('opentide_wasm.js', base).href);
  const compiled = given ?? (await download(new URL('opentide_wasm_bg.wasm', base).href));
  const glue = await load;
  await glue.default({ module_or_path: compiled });
  if (!given) post({ type: 'ready', module: compiled });

  const make = generators(seed);
  let analyse = open(glue);
  const crashes = (text: string) => {
    try {
      analyse(text);
      return false;
    } catch {
      analyse = open(glue);
      return true;
    }
  };
  let ran = 0;
  for (;;) {
    const began = performance.now();
    const depths: [number, number, number, number] = [0, 0, 0, 0];
    const samples: { text: string; depth: Depth }[] = [];
    // One paced query, or 40 ms of them.
    do {
      const text = ran < first.length ? first[ran] : make[lane]();
      ran++;
      try {
        const depth = depthOf(analyse(text));
        depths[depth]++;
        if (samples.length < 3) samples.push({ text, depth });
      } catch {
        analyse = open(glue);
        post({ type: 'tick', ran, depths, samples });
        post({ type: 'crash', ran, text });
        post({ type: 'shrunk', text: shrink(text, crashes, (smaller) => post({ type: 'smaller', text: smaller })) });
        return;
      }
    } while (!pace && performance.now() - began < 40);
    post({ type: 'tick', ran, depths, samples });
    await new Promise((resolve) => setTimeout(resolve, pace ? Math.max(0, 1000 / pace - (performance.now() - began)) : 0));
  }
}

self.addEventListener('message', (event: MessageEvent<LaneRequest>) => {
  if (event.data.type === 'run') run(event.data).catch((error: unknown) => post({ type: 'failed', message: String(error) }));
});
