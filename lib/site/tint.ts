/**
 * Colours for the code that is not known when the site is built: the Markdown an agent reads, and
 * what the command line prints. The classes are the code theme of `styles/base.css`. Everything
 * returned is HTML, with the text escaped.
 */
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => ENTITIES[character]);

const span = (name: string, text: string) => (text ? `<span class="x${name}">${escapeHtml(text)}</span>` : '');

type Rules = [pattern: RegExp, name: string][];

function scan(text: string, rules: Rules): string {
  let out = '';
  for (let at = 0; at < text.length; ) {
    let length = 1;
    let name = '';
    for (const [pattern, candidate] of rules) {
      pattern.lastIndex = at;
      const match = pattern.exec(text);
      if (match?.[0]) {
        length = match[0].length;
        name = candidate;
        break;
      }
    }
    const piece = text.slice(at, at + length);
    out += name ? span(name, piece) : escapeHtml(piece);
    at += length;
  }
  return out;
}

const lines = (text: string, line: (text: string) => string) => text.split('\n').map(line).join('\n');

const SHELL: Rules = [
  [/"[^"\n]*"|'[^'\n]*'/y, 's'],
  [/#[^\n]*/y, 'm'],
  [/--?[a-z][\w-]*/y, 'c'],
  [/<[^>\n]+>|\$[A-Z_]+/y, 'n'],
  [/[\w./:@{},=-]+|\s+/y, ''],
];
export const shell = (text: string) =>
  lines(text, (line) => {
    const command = line.match(/^(\$ )?(opentide|pip|npm|uv|git|cargo)((?: (?!-)[a-z][\w-]*)*)/);
    if (!command) return scan(line, SHELL);
    const [whole, prompt = '', program, words] = command;
    return (
      span('o', prompt) +
      span('f', program) +
      (program === 'opentide' ? span('k', words) : escapeHtml(words)) +
      scan(line.slice(whole.length), SHELL)
    );
  });

const VALUES: Rules = [
  [/"(?:[^"\\\n]|\\.)*"|'[^'\n]*'/y, 's'],
  [/#[^\n]*/y, 'm'],
  [/\b(?:true|false|null)\b|\b\d[\d.:-]*\b/y, 'n'],
  [/[\w-]+|\s+/y, ''],
];
export const toml = (text: string) =>
  lines(text, (line) => {
    const table = line.match(/^(\s*)(\[\[?[^\]]+\]\]?)(.*)$/);
    if (table) return table[1] + span('k', table[2]) + scan(table[3], VALUES);
    const pair = line.match(/^(\s*)([\w.-]+|"[^"]+")(\s*=)(.*)$/);
    return pair ? pair[1] + span('y', pair[2]) + span('o', pair[3]) + scan(pair[4], VALUES) : scan(line, VALUES);
  });

const JSON_RULES: Rules = [[/"(?:[^"\\\n]|\\.)*"(?=\s*:)/y, 'y'], ...VALUES];
export const json = (text: string) => scan(text, JSON_RULES);

export const yaml = (text: string) =>
  lines(text, (line) => {
    const pair = line.match(/^(\s*(?:- )*)([\w.$/-]+|"[^"]+")(:)(?=\s|$)(.*)$/);
    if (!pair) return /^\s*#/.test(line) ? span('m', line) : scan(line, VALUES);
    const [, indent, key, colon, value] = pair;
    const plain = value.match(/^(\s+)([^\s"'#[{&*|>\d][^#]*?)(\s+#.*)?$/);
    return (
      escapeHtml(indent) +
      span('y', key) +
      colon +
      (plain ? plain[1] + span('s', plain[2]) + span('m', plain[3] ?? '') : scan(value, VALUES))
    );
  });

const QUERY: Rules = [
  [/@?"(?:[^"\\\n]|\\.)*"|(?<==)\/(?:[^/\\\n]|\\.)+\/[a-z]*/y, 's'],
  [/`[^`\n]+`/y, 'a'],
  [/\|/y, 'p'],
  [/[A-Za-z_]\w*(?=\()/y, 'f'],
  [
    /(?:and|as|asc|between|bin|by|desc|eval|extend|from|in|inner|join|kind|limit|matches|on|or|project|regex|sort|span|stats|summarize|table|where)\b(?![.\w])/iy,
    'k',
  ],
  [/\b\d+[a-z]?\b/y, 'n'],
  [/[#$A-Za-z_][\w$]*(?:[.-][\w*]+)*|@timestamp\b/y, 'c'],
  [/[=<>!~+-]+/y, 'o'],
];
/** A detection query in any of the languages the home page shows, for a sample the engine has not coloured. */
export const detection = (text: string) => scan(text, QUERY);

const tag = (name: string, html: string, bold = false) =>
  bold ? `<b class="t-${name}">${html}</b>` : `<span class="t-${name}">${html}</span>`;

/**
 * Text opentide's own highlighter coloured ahead of time: U+E000, a class and U+E001 around each
 * token. The home page's data carries its YAML and queries this way.
 */
export const marked = (text: string) => escapeHtml(text).replace(/\uE000(.)([^\uE001]*)\uE001/g, '<span class="x$1">$2</span>');

/** What the command line prints, in its own order of importance. */
export function cli(text: string): string {
  const diff = /^--- a\//m.test(text);
  return lines(text, (line) => {
    const html = marked(line);
    if (line.startsWith('$ ')) return shell(line);
    const error = line.match(/^(error\[[^\]]+\])(.*)$/);
    if (error) return `${tag('err', escapeHtml(error[1]), true)}<b>${escapeHtml(error[2])}</b>`;
    const warning = line.match(/^(warning(?:\[[^\]]+\])?:?)(.*)$/);
    if (warning) return tag('warn', escapeHtml(warning[1]), true) + escapeHtml(warning[2]);
    if (diff && /^(---|\+\+\+|@@)/.test(line)) return tag('dim', html);
    if (diff && line.startsWith('-')) return tag('del', html);
    if (diff && line.startsWith('+')) return tag('add', html);
    if (/^✓|^fixed:/.test(line)) return tag('ok', html, true);
    if (line.startsWith('✗')) return tag('bad', html, true);
    const next = line.match(/^→ (.*?)( · .*)$/);
    if (next) return `${tag('dim', '→')} ${shell(next[1])}${tag('dim', escapeHtml(next[2]))}`;
    if (line.includes('━')) return html.replace(/━+/, '<span class="t-mark">$&</span>').replace(/^( *│)/, '<span class="t-dim">$1</span>');
    const frame = line.match(/^( *\d* *[│╭╰][─▶]*)(.*)$/);
    if (frame) return tag('dim', escapeHtml(frame[1])) + marked(frame[2]);
    const created = line.match(/^( +)(\+ create[^ ]*(?: or update)?|\+)(.*)$/);
    if (created) return created[1] + tag('ok', escapeHtml(created[2]), true) + escapeHtml(created[3]);
    if (/^(… \+|dry run)/.test(line)) return tag('dim', html);
    return html;
  });
}

export function tint(language: string, text: string): string {
  switch (language) {
    case 'toml':
      return toml(text);
    case 'json':
    case 'jsonl':
      return json(text);
    case 'yaml':
    case 'yml':
      return yaml(text);
    case 'bash':
    case 'sh':
    case 'shell':
      return shell(text);
    case 'text':
    case 'console':
    case '':
      return cli(text);
    default:
      return scan(text, VALUES);
  }
}
