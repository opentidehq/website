import { CopyButton } from '@/components/site/copy-button';
import { editorInstall, extension } from '@/lib/site/links';
import { Live } from './live';

const outside = { target: '_blank', rel: 'noopener' };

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
        <div className="get" id="editors">
          <div>
            <h3>Get it in VS Code.</h3>
            <p>
              The opentide extension brings this language server to your editor, with templates, a graph of your detections, ATT&amp;CK
              coverage and deploy previews. It is free, and it works before you install anything else.
            </p>
          </div>
          <ul>
            <li>
              <h4>VS Code</h4>
              <span className="shell">
                <code>{editorInstall}</code>
                <CopyButton text={editorInstall} said="Install command copied." aria-label={`Copy the command ${editorInstall}`}>
                  Copy
                </CopyButton>
              </span>
              <a className="btn" href={extension.marketplace} {...outside}>
                Open in the Marketplace
              </a>
            </li>
            <li>
              <h4>Cursor, Windsurf, VSCodium, Kiro</h4>
              <p>
                Search for <b>opentide</b> in the Extensions view.
              </p>
              <a className="btn ghost" href={extension.openVsx} {...outside}>
                See it on Open VSX
              </a>
            </li>
            <li>
              <h4>A VSIX file</h4>
              <p>
                For a machine with no access to a store. The release has one for VS Code and one for the others. Run{' '}
                <b>Extensions: Install from VSIX…</b> on yours.
              </p>
              <a className="btn ghost" href={extension.vsix} {...outside}>
                Go to the VSIX files
              </a>
            </li>
          </ul>
        </div>
      </div>
    </Live>
  );
}
