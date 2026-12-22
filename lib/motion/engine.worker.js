/**
 * The opentide language server (`opentide-wasm`, the server `opentide lsp start` runs), in a
 * worker. The page asks in plain messages; this file speaks LSP to the server and times it.
 * The engine is fetched at build time into public/engine/ by scripts/fetch-engine.mjs.
 */
let server;
let glue;
let requests = 0;
const versions = {};
const encoder = new TextEncoder();
const notes = [];

const speak = (message) => server.handle(JSON.stringify(message)).map((answer) => JSON.parse(answer));

function request(method, params) {
  const id = ++requests;
  let result = null;
  for (const message of speak({ jsonrpc: '2.0', id, method, params })) {
    if (message.id === id && !message.method) result = message.result ?? null;
    else notes.push(message);
  }
  return result;
}

const notify = (method, params) => notes.push(...speak({ jsonrpc: '2.0', method, params }));

/** Opens or changes a document. Returns the diagnostics the server publishes for it. */
function put(uri, languageId, text) {
  if (versions[uri]) {
    notify('textDocument/didChange', { textDocument: { uri, version: ++versions[uri] }, contentChanges: [{ text }] });
  } else {
    versions[uri] = 1;
    notify('textDocument/didOpen', { textDocument: { uri, languageId, version: 1, text } });
  }
  const published = notes.filter(({ method, params }) => method === 'textDocument/publishDiagnostics' && params.uri === uri);
  notes.length = 0;
  return published.at(-1)?.params.diagnostics ?? [];
}

/** Runs `work` and adds how long it took to what it returns. */
function timed(work) {
  const start = performance.now();
  const answer = work();
  return { ...answer, ms: performance.now() - start };
}

const tokens = (language, text) => glue.highlight(language, encoder.encode(text)).tokens || [];
const at = ({ uri, at: position }) => ({ textDocument: { uri }, position });
const editsOf = (edit) => Object.values(edit?.changes || {})[0] || [];

const operations = {
  open: ({ uri, lang, text }) => ({ ...timed(() => ({ diags: put(uri, lang, text) })), tokens: tokens(lang, text) }),
  complete: (message) =>
    timed(() => {
      const answer = request('textDocument/completion', at(message));
      return {
        items: (answer?.items ?? answer ?? []).map((item) => ({
          label: item.label,
          detail: item.detail || '',
          kind: item.kind,
          text: item.textEdit?.newText ?? item.insertText ?? item.label,
          range: item.textEdit?.range || null,
          sort: item.sortText || item.label,
        })),
      };
    }),
  hover: (message) =>
    timed(() => {
      const answer = request('textDocument/hover', at(message));
      return { text: answer?.contents?.value || answer?.contents || '', range: answer?.range || null };
    }),
  fix: ({ uri, diag }) =>
    timed(() => {
      const answer =
        request('textDocument/codeAction', { textDocument: { uri }, range: diag.range, context: { diagnostics: [diag] } }) || [];
      return { actions: answer.filter(({ edit }) => edit).map(({ title, edit }) => ({ title, edits: editsOf(edit) })) };
    }),
  call: (message) =>
    timed(() => {
      const answer = request('textDocument/signatureHelp', at(message));
      const signature = answer?.signatures?.[answer.activeSignature || 0];
      return {
        sig: signature
          ? {
              label: signature.label,
              doc: signature.documentation?.value || signature.documentation || '',
              params: signature.parameters || [],
              at: answer.activeParameter || 0,
            }
          : null,
      };
    }),
  rename: (message) => timed(() => ({ edits: editsOf(request('textDocument/rename', { ...at(message), newName: message.to })) })),
  format: ({ uri }) =>
    timed(() => ({
      edits: request('textDocument/formatting', { textDocument: { uri }, options: { tabSize: 4, insertSpaces: true } }) || [],
    })),
  links: ({ uri }) => timed(() => ({ links: request('textDocument/documentLink', { textDocument: { uri } }) || [] })),
  paint: ({ lang, text }) => ({ tokens: tokens(lang, text) }),
};

async function fetched(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response;
}

async function load(base) {
  // Written beside the engine: its version, and the module's size, which a compressed response does not say.
  const { version, wasmBytes } = await (await fetched(`${base}engine.json`)).json();
  // The bundler must not resolve the glue: it is a file of the site, not of the bundle.
  const loading = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${base}opentide_wasm.js?v=${version}`);
  const reader = (await fetched(`${base}opentide_wasm_bg.wasm?v=${version}`)).body.getReader();
  const parts = [];
  let got = 0;
  let told = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    parts.push(part.value);
    got += part.value.length;
    if (got - told > 300_000) {
      told = got;
      postMessage({ progress: Math.min(1, got / wasmBytes) });
    }
  }
  const start = performance.now();
  glue = await loading;
  await glue.default({ module_or_path: await WebAssembly.compile(await new Blob(parts).arrayBuffer()) });
  server = new glue.LanguageServer();
  request('initialize', {
    processId: null,
    rootUri: null,
    capabilities: {
      textDocument: {
        completion: { completionItem: { documentationFormat: ['markdown'] } },
        hover: { contentFormat: ['markdown'] },
        codeAction: { codeActionLiteralSupport: { codeActionKind: { valueSet: ['quickfix'] } } },
        publishDiagnostics: {},
      },
    },
  });
  notify('initialized', {});
  notes.length = 0;
  postMessage({ ready: glue.version(), ms: performance.now() - start });
}

let ready;
onmessage = async ({ data }) => {
  if (data.start) {
    ready = load(data.start);
    ready.catch((error) => postMessage({ failed: String(error?.message ?? error) }));
    return;
  }
  try {
    await ready;
    postMessage({ id: data.id, res: operations[data.op](data) });
  } catch (error) {
    postMessage({ id: data.id, err: String(error?.message ?? error) });
  }
};
