/**
 * Queries and YAML inside a CLI sample, in the colours the site's code blocks have.
 *
 * The rules are the CLI's (`crates/opentide-cli/src/render/code.rs` in opentidehq/opentide): a
 * code frame's source lines, `` `code` `` in a message, and a `'value'` or `"value"` as a string.
 * Each function returns text with SGR codes, which Shiki's `ansi` language draws.
 */
import { createHighlighterCoreSync } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import { codeTheme } from './code-theme.ts';
import { EXTRA_LANGUAGES } from './languages.ts';

const ESC = '\u001b';
const RESET = `${ESC}[0m`;
const PLAIN = codeTheme.colors['editor.foreground'].toLowerCase();

const colourOf = (scope) => codeTheme.settings.find((rule) => rule.scope?.includes(scope)).settings.foreground;
const STRING = colourOf('string');
const KEY = colourOf('entity.name.tag');

/** The grammar of the findings whose code starts with a prefix (`kql_unknown_table`). */
const BY_PREFIX = {
  kql: 'kql', spl: 'spl', esql: 'esql', eql: 'eql', kuery: 'kuery', lucene: 'lucene', cbc: 'lucene', graylog: 'lucene',
  ecs: 'lucene', falco: 'falco', cql: 'cql', yara: 'yara', yaral: 'yaral', exabeam: 'exabeam', datadog: 'datadog',
  s1ql: 's1ql', sigma: 'sigma',
};

/** The query language a finding of `code` is about, or `undefined` for one on the YAML around it. */
export const languageOfCode = (code) => (code?.includes('_') ? BY_PREFIX[code.slice(0, code.indexOf('_'))] : undefined);

const YAML_FILE = /\.ya?ml(?::\d|$)/i;
const QUERY_FILE = /\.([a-z0-9]+)(?::\d|$)/i;
const FILE_LANGUAGES = { yar: 'yara', yl2: 'yaral' };

/** The language of the file a frame points at: `tide` for an object, a query file's by its extension. */
export function languageOfFile(path) {
  if (YAML_FILE.test(path)) return 'tide';
  const extension = path.match(QUERY_FILE)?.[1].toLowerCase();
  const name = FILE_LANGUAGES[extension] ?? extension;
  return EXTRA_LANGUAGES.some((language) => language.name === name) ? name : undefined;
}

let shared;
const highlighter = () =>
  (shared ??= createHighlighterCoreSync({
    themes: [codeTheme],
    langs: EXTRA_LANGUAGES,
    engine: createJavaScriptRegexEngine(),
  }));

function rgb(hex) {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  return `38;2;${value >> 16};${(value >> 8) & 255};${value & 255}`;
}

/** `text` in a colour of the code theme, over the SGR codes `base` (`1` for bold). */
function tint(text, colour, base = '', bold = false) {
  if (!text) return '';
  const codes = [base, bold && base !== '1' ? '1' : '', colour ? rgb(colour) : ''].filter(Boolean).join(';');
  return codes ? `${ESC}[${codes}m${text}${RESET}` : text;
}

/** One line of code, highlighted. `plain` counts what no rule coloured as plain text. */
export function highlightLine(code, language, base = '') {
  const [line = []] = highlighter().codeToTokensBase(code, { lang: language, theme: codeTheme.name });
  return line
    .map(({ content, color, fontStyle }) => {
      const plain = !color || color.toLowerCase() === PLAIN || !content.trim();
      return tint(content, plain ? undefined : color, base, !plain && ((fontStyle ?? 0) & 2) !== 0);
    })
    .join('');
}

/** Where the comment that ends a YAML line starts: at a `#` after a space, outside quotes. */
function commentStart(line) {
  let quote = '';
  for (let at = 0; at < line.length; at += 1) {
    const char = line[at];
    const opens = at === 0 || /[\s[{,]/.test(line[at - 1]);
    if (quote) {
      if (char === '\\' && quote === '"') at += 1;
      else if (char === quote) quote = '';
    } else if ((char === '"' || char === "'") && opens) quote = char;
    else if (char === '#' && (at === 0 || /\s/.test(line[at - 1]))) return at;
  }
  return line.length;
}

const YAML_ENTRY = /^\s*(?:- )*[\w.-]+:(?:\s|$)|^\s*- /;

/**
 * A frame's source line. A finding about a query in an object's YAML shows lines of the query,
 * except the line that holds its key.
 */
export function highlightSource(line, fileLanguage, codeLanguage) {
  const language = fileLanguage === 'tide' && codeLanguage && !YAML_ENTRY.test(line) ? codeLanguage : fileLanguage;
  if (!language) return line;
  const end = language === 'tide' ? commentStart(line) : line.length;
  return highlightLine(line.slice(0, end), language) + tint(line.slice(end), colourOf('comment'));
}

/** A snippet a message quotes between backticks. */
function snippet(code, language, base) {
  if (code.startsWith('opentide ')) return tint(code, undefined, base, true);
  const word = !/[\s=<>()|:]/.test(code);
  const found =
    language && (!word || highlightLine(code, language) === tint(code, colourOf('keyword'), '', true))
      ? highlightLine(code, language, base)
      : !language && YAML_ENTRY.test(code)
        ? highlightLine(code, 'tide', base)
        : code;
  return found.includes(ESC) && found !== tint(code, undefined, base) ? found : tint(code, KEY, base);
}

// A quote opens where no word runs into it and closes where none goes on, so `doesn't` holds none.
const QUOTED = /`([^`\n]+)`|(?<![\p{L}\p{N}\\])(?:'[^\n]+?'(?![\p{L}\p{N}])|"(?:\\.|[^"\\\n])+"(?![\p{L}\p{N}]))/gu;

/** A message with the code it quotes highlighted; `base` holds the SGR codes of its own style. */
export function highlightMessage(text, { language, base = '' } = {}) {
  let out = '';
  let at = 0;
  for (const match of text.matchAll(QUOTED)) {
    out += tint(text.slice(at, match.index), undefined, base);
    out += match[1]
      ? tint('`', undefined, base ? `${base};2` : '2') +
        snippet(match[1], language, base) +
        tint('`', undefined, base ? `${base};2` : '2')
      : tint(match[0], STRING, base);
    at = match.index + match[0].length;
  }
  return out + tint(text.slice(at), undefined, base);
}
