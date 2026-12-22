/* tslint:disable */
/* eslint-disable */

/**
 * The opentide language server (`opentide-lsp`), one JSON-RPC message at a
 * time: a worker hands [`LanguageServer::handle`] each message its client
 * posts and posts back what it returns (`serveLanguageServer` in
 * `@opentide/lsp-worker`). It is the server `--stdio` runs, with no stdio
 * and no filesystem: the client supplies the workspace on `initialize`
 * (`initializationOptions.workspace`, see `opentide::lsp::MessageSession`).
 */
export class LanguageServer {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * One JSON-RPC message in, as JSON text without a `Content-Length`
     * header; the messages the server sends back out, in order, each as JSON
     * text.
     */
    handle(message: string): string[];
    /**
     * A server before `initialize`, which is the first message it expects.
     */
    constructor();
    /**
     * Whether the client has sent `exit`: the session handles nothing more.
     */
    readonly closed: boolean;
}

/**
 * Highlight `language_id` source bytes. Usable without a full language client.
 */
export function highlight(language_id: string, bytes: Uint8Array): any;

/**
 * The semantic token legend: the HighlightSpec capture names, in the order
 * the token types' indices refer to.
 */
export function legend(): Array<any>;

/**
 * The engine's version: the crate version every `opentide-*` crate shares.
 */
export function version(): string;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_languageserver_free: (a: number, b: number) => void;
    readonly highlight: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly languageserver_closed: (a: number) => number;
    readonly languageserver_handle: (a: number, b: number, c: number, d: number) => void;
    readonly languageserver_new: () => number;
    readonly legend: () => number;
    readonly version: (a: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export4: (a: number, b: number, c: number) => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
