import { Live } from './live';

export function LanguageServer() {
  return (
    <Live part="editor" className="sec ls" id="language-server">
      <div className="wrap">
        <div className="head">
          <h2>To YAML, a query is a string. To opentide, it is a program.</h2>
          <p className="lead">
            opentide ships a language server that reads the query inside your rule in the platform&apos;s own language. It runs in this page.
            Type in it.
          </p>
        </div>
        <div className="ide">
          <div className="ide-b">
            <div className="langs" role="tablist" aria-label="Files and query languages" data-langs></div>
            <div data-editor></div>
            <aside className="lsp" data-lsp aria-label="What the language server says"></aside>
          </div>
        </div>
        <p className="same">
          Your editor, <code>opentide validate</code>, CI and the tools your agent calls all give this same answer. Start it anywhere with{' '}
          <code>opentide lsp start</code>.
        </p>
      </div>
    </Live>
  );
}
