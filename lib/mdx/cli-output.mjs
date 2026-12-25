/**
 * Colour the opentide CLI output samples in the docs as the terminal shows them.
 *
 * The docs carry CLI output in `text` fences, as plain text, so that they read on
 * GitHub and the opentide golden test can match them against the CLI. On the site
 * those fences become Shiki `ansi` fences: `colorizeCliOutput` adds the SGR codes
 * the CLI prints (`crates/opentide-cli/src/render/` in opentidehq/opentide), and
 * Shiki maps them onto the theme's terminal palette. The YAML and queries inside a
 * frame or a message are highlighted as in a code block (`./inline-code.mjs`).
 *
 * Runs on the hast, before rehype-code, so the processed markdown (`llms.txt`,
 * search) and the copy button keep the plain text.
 */
import { highlightLine, highlightMessage, highlightSource, languageOfCode, languageOfFile } from './inline-code.mjs';

const SGR = {
  bold: '1',
  dim: '2',
  red: '31',
  green: '32',
  yellow: '33',
  blue: '34',
  magenta: '35',
  cyan: '36',
};

/** Wrap `text` in the SGR codes of a style such as `bold red`. */
export function paint(text, style) {
  if (!text || !style) return text;
  const codes = style
    .split(' ')
    .map((word) => SGR[word])
    .filter(Boolean)
    .join(';');
  return codes ? `\u001b[${codes}m${text}\u001b[0m` : text;
}

// The styles below mirror opentide's CLI (`crates/opentide-cli/src/`); each names the module it follows.

// render/codeframe.rs `severity_style`, plus `info` as logging.rs colours it.
const SEVERITY = { error: 'bold red', warning: 'bold yellow', note: 'bold blue', info: 'bold blue' };
// render/codeframe.rs `note_style`, for the notes under a code frame.
const FRAME_NOTE = { help: 'bold cyan', note: 'bold blue', expected: 'bold', fix: 'bold cyan' };
// render/outcome.rs `label_style`, logging.rs `terminal_text`, codeframe.rs `render_fixed`.
const LABEL = {
  error: 'bold red',
  warning: 'bold yellow',
  note: 'bold blue',
  help: 'bold cyan',
  tip: 'bold cyan',
  info: 'blue',
  debug: 'dim magenta',
  fixed: 'bold green',
  usage: 'bold',
  FATAL: 'bold red',
};
// render/outcome.rs `OutcomeKind::style` and commands/doctor.rs `lines`.
const OUTCOME = { '✓': 'bold green', '✗': 'bold red', '!': 'bold yellow', '○': 'bold dim' };
// commands/deploy.rs, the plan's rows.
const PLAN_ROW = {
  create: 'bold green',
  'create or update': 'bold green',
  'would fail': 'bold red',
  update: 'bold yellow',
  disable: 'bold magenta',
  delete: 'bold red',
};
const GUTTER = 'blue';
const SEPARATOR = ' · ';

const RE_HEADER = /^(\s*)(error|warning|note|info)\[([^\]\s]+)\](:)(.*)$/;
const RE_LABEL = /^(\s*)(error|warning|note|help|tip|info|debug|fixed|usage|FATAL):(?=\s|$)(.*)$/;
const RE_OUTCOME = /^(\s*)([✓✗!○])( .*)$/;
const RE_NEXT = /^(\s*)(→)( )(.*)$/;
const RE_TIME = /^(\d\d:\d\d:\d\d)( )(.*)$/;
const RE_PLAN_ROW = /^(\s+)([+~\-×✗])( )(create or update|create|update|disable|delete|would fail)(\s.*)?$/;
const RE_PHASE_ROW = /^(\s+)([✓✗!])(  )(\S+)(\s.*)?$/;
const RE_PLAN_PLATFORM = /^(\S+)( · \d+ tenants?)$/;
const RE_DEPLOY_ROW = /^(\s*)(\[\s*\d+\/\d+\])( )([✓✗·])( \S+)(.*)$/;
const RE_STEP = /^(\s+)(\d+)(  )(.*)$/;
// A code frame: an opener, or a gutter (optional line number, then a bar or a note).
const RE_FRAME_OPEN = /^(\s*)(╭─▶|╰─▶)(.*)$/;
const RE_FRAME_LINE = /^(\s*)(\d+ )?(\s*)(│|├─|╰─)(.*)$/;
const RE_UNDERLINE = /^(\s*)([━^]+)(.*)$/;
const RE_DOCTOR_CODE = / · ([a-z][a-z0-9_]*)$/;
const RE_DIFF_START = /^(--- |diff --git )/;
const RE_FIXED = /^(\S+:\d+:\d+ )("(?:\\.|[^"\\])*")( → )("(?:\\.|[^"\\])*")$/;
// `kql_unknown_table: …`: a diagnostic code and its message, as a log or a deploy row carries it.
const RE_CODE = /^([a-z][a-z0-9]*(?:_[a-z0-9]+)+)(:? )(.*)$/;
// A file tree's branches, and the note after a name.
const RE_TREE = /^((?:[│ ]|├──|└──)*)(.*?)(\s+#\s.*)?$/;
const RE_TREE_LINE = /^[│ ]*(?:├──|└──)/m;
// What `samplePart` tells apart.
const RE_NOTE = /^(|.*?\s)(# .*)$/;
const RE_PATH = /^((?:[\w.@-]+\/)+(?:[\w.@-]+(?: [\w.@-]+)*)?\.[a-z]+)($|\s.*$)/;
const RE_TERMS = /^(\w+)((?:\s[\w.]+=\S+)+)$/;
const RE_REQUEST = /^(GET|POST|PUT|PATCH|DELETE)( \S+)$/;
const RE_EXCEPTION = /^([A-Z]\w*(?:Error|Exception):)(.*)$/;
const RE_RUN = /^(.*: run )(opentide .*)$/;
const RE_ROW = /^(\s*)([a-z][\w-]*)(\s{2,})(\S.*)$/;
// A table's rule, below its header.
const RE_TABLE_RULE = /^\s*(?:─{3,}|-{3,})(?:\s+-{3,})*\s*$/;

/** An outcome line's message is plain; a doctor line's trailing ` · check_code` is dim. */
function message(text) {
  const code = text.match(RE_DOCTOR_CODE);
  // `✓ Generated 7 files in 1.2s · docs` names a phase, after a duration: not a check.
  if (code && code.index !== undefined && !/\d(?:\.\d+)?m?s$/.test(text.slice(0, code.index))) {
    return highlightMessage(text.slice(0, code.index)) + paint(code[0], 'dim');
  }
  return highlightMessage(text);
}

/** Columns two or more spaces apart: the first in `first`, the others in `rest`. */
function columns(text, first, rest) {
  const parts = text.split(/(\s{2,})/);
  return parts
    .map((part, index) => (index % 2 === 1 || part === '' ? part : paint(part, index === 0 ? first : rest)))
    .join('');
}

/** What follows a frame's bar: a note (`help: …`), an underline with its label, or source. */
function frameRest(rest, frame) {
  const note = rest.match(/^(\s*)(help|note|expected|fix|also):(.*)$/);
  if (note) {
    return (
      note[1] + paint(`${note[2]}:`, FRAME_NOTE[note[2]] ?? 'bold') + highlightMessage(note[3], { language: frame.language })
    );
  }
  const underline = rest.match(RE_UNDERLINE);
  if (underline) return underline[1] + paint(underline[2] + underline[3], frame.style);
  return null;
}

/**
 * A line of a sample that is no output of a command: a file's path and the note after it, a
 * `name   description` row, the `field=value` terms of a telemetry search, an HTTP request, a Python
 * exception, or a message that ends with the command to run.
 */
function samplePart(line) {
  let m = line.match(RE_NOTE);
  if (m) return (samplePart(m[1]) ?? m[1]) + paint(m[2], 'dim');
  m = line.match(RE_PATH);
  if (m) return paint(m[1], 'cyan') + highlightMessage(m[2]);
  m = line.match(RE_TERMS);
  if (m) return paint(m[1], 'bold') + m[2].replace(/(\s)([\w.]+)=(\S+)/g, (_all, space, field, value) => `${space}${paint(field, 'cyan')}=${paint(value, 'green')}`);
  m = line.match(RE_REQUEST);
  if (m) return paint(m[1], 'bold') + paint(m[2], 'cyan');
  m = line.match(RE_EXCEPTION);
  if (m) return paint(m[1], 'bold red') + highlightMessage(m[2]);
  m = line.match(RE_RUN);
  if (m) return highlightMessage(m[1]) + paint(m[2], 'bold');
  m = line.match(RE_ROW);
  if (m) return m[1] + paint(m[2], 'cyan') + m[3] + highlightMessage(m[4]);
  return null;
}

/** A diff's line: its sign green or red, its code highlighted, the lines around the change dim. */
function diffLine(line, language) {
  if (line.startsWith('+++') || line.startsWith('---')) return paint(line, 'bold');
  if (line.startsWith('@@')) return paint(line, 'cyan');
  const code = language ? highlightLine(line.slice(1), language) : line.slice(1);
  if (line.startsWith('+')) return paint('+', 'bold green') + code;
  if (line.startsWith('-')) return paint('-', 'bold red') + code;
  return paint(line, 'dim');
}

/**
 * The fence's text with the CLI's colours, or `null` when no line of it reads
 * like opentide output and none quotes code, which stays plain.
 */
export function colorizeCliOutput(text) {
  const lines = text.split('\n');
  const firstLine = lines.find((line) => line.trim() !== '') ?? '';
  const diff = RE_DIFF_START.test(firstLine);
  const tree = RE_TREE_LINE.test(text);
  let changed = false;
  let frame = null; // the code frame being printed: its severity's style and its languages
  let diffLanguage; // the language of the file a diff changes
  let plan = false; // inside a deploy plan (deploy.rs), whose platform and tenant lines are bold
  let skipped = false; // the line above is a skipped doctor check, whose fix is dim

  const out = lines.map((raw, index) => {
    if (raw.trim() === '') {
      frame = null;
      return raw;
    }
    let prefix = '';
    let line = raw;
    const time = line.match(RE_TIME);
    if (time) {
      prefix = paint(time[1], 'dim') + time[2];
      line = time[3];
    }
    const result = colorLine(line, lines[index + 1] ?? '');
    skipped = /^○ /.test(line);
    if (result === null) return raw;
    if (result !== line) changed = true;
    return prefix + result;
  });
  return changed ? out.join('\n') : null;

  function colorLine(line, next) {
    if (diff) {
      // A diff (validate --fix --dry-run) ends where the findings start.
      if (!RE_HEADER.test(line) && !RE_LABEL.test(line) && !RE_NEXT.test(line)) {
        if (line.startsWith('+++ ')) diffLanguage = languageOfFile(line);
        return diffLine(line, diffLanguage);
      }
    }
    if (tree) {
      const [, branch, name, comment] = line.match(RE_TREE);
      return paint(branch, 'dim') + name + paint(comment ?? '', 'dim');
    }
    let m = line.match(RE_HEADER);
    if (m) {
      frame = { style: SEVERITY[m[2]], language: languageOfCode(m[3]) };
      return (
        m[1] +
        paint(`${m[2]}[${m[3]}]`, frame.style) +
        highlightMessage(m[4] + m[5], { language: frame.language, base: SGR.bold })
      );
    }
    m = line.match(RE_FRAME_OPEN);
    if (m) {
      frame ??= { style: 'bold' };
      frame.file = languageOfFile(m[3].trim());
      return m[1] + paint(m[2], GUTTER) + m[3];
    }
    if (frame) {
      m = line.match(RE_FRAME_LINE);
      if (m) {
        const gutter = paint(`${m[2] ?? ''}${m[3]}${m[4]}`, GUTTER);
        return m[1] + gutter + (frameRest(m[5], frame) ?? highlightSource(m[5], frame.file, frame.language));
      }
      m = line.match(RE_UNDERLINE);
      if (m) return m[1] + paint(m[2] + m[3], frame.style);
    }
    m = line.match(RE_LABEL);
    if (m) {
      const label = m[1] + paint(`${m[2]}:`, LABEL[m[2]]);
      const fixed = m[2] === 'fixed' && m[3].trim().match(RE_FIXED);
      if (fixed) return `${label} ${fixed[1]}${paint(fixed[2], 'red')}${fixed[3]}${paint(fixed[4], 'green')}`;
      return label + highlightMessage(m[3]);
    }
    m = line.match(RE_PHASE_ROW);
    if (m) {
      // generate's phase table: the phase bold, its counts, time and folder dim.
      return m[1] + paint(m[2], OUTCOME[m[2]]) + m[3] + paint(m[4], 'bold') + columns(m[5] ?? '', 'dim', 'dim');
    }
    m = line.match(RE_OUTCOME);
    if (m) return m[1] + paint(m[2], OUTCOME[m[2]]) + message(m[3]);
    m = line.match(RE_NEXT);
    if (m) {
      const glyph = m[1] + paint(m[2], 'bold cyan') + m[3];
      const at = m[4].indexOf(SEPARATOR);
      // outcome.rs next_action_text: the command bold, its reason dim.
      if (m[1] === '' && at > 0) {
        return glyph + paint(m[4].slice(0, at), 'bold') + paint(m[4].slice(at), 'dim');
      }
      // doctor.rs: a skipped check's fix is dim.
      return glyph + (skipped ? paint(m[4], 'dim') : highlightMessage(m[4]));
    }
    m = line.match(RE_DEPLOY_ROW);
    if (m) {
      const style = m[4] === '✗' ? 'bold red' : m[4] === '·' ? 'dim' : 'green';
      const rest = highlightMessage(m[6]).replace(/(\s)(\d+(?:\.\d+)?s|\d+m\d+s?)$/, (_, space, seconds) => space + paint(seconds, 'dim'));
      return m[1] + paint(m[2], 'dim') + m[3] + paint(m[4] + m[5], style) + rest;
    }
    m = line.match(RE_PLAN_ROW);
    if (m) {
      // deploy.rs: the action, then the rule's name bold, its UUID and status dim.
      const rest = (m[5] ?? '').replace(/^(\s*)(.*)$/, (_, space, cells) => space + columns(cells, 'bold', 'dim'));
      return m[1] + paint(`${m[2]}${m[3]}${m[4]}`, PLAN_ROW[m[4]]) + rest;
    }
    if (plan) {
      m = line.match(RE_PLAN_PLATFORM);
      if (m) return paint(m[1], 'bold') + paint(m[2], 'dim');
      m = line.match(/^(\s{2})(\S+)$/);
      if (m) return m[1] + paint(m[2], 'bold');
    }
    if (/^(Skipped|Plan):/.test(line)) {
      const at = line.indexOf(':') + 1;
      return paint(line.slice(0, at), 'bold') + line.slice(at);
    }
    m = line.match(/^(Deploy plan)( · strategy )(\S+)(.*)$/);
    if (m) {
      plan = true;
      // The header is bold, so its dim parts are `bold dim`.
      return paint(m[1], 'bold') + paint(m[2], 'bold dim') + paint(m[3], 'bold') + paint(m[4], 'bold dim');
    }
    if (/^(Deploy plan|Deploying to) /.test(line)) {
      plan = line.startsWith('Deploy plan');
      const at = line.indexOf(SEPARATOR);
      return at < 0 ? paint(line, 'bold') : paint(line.slice(0, at), 'bold') + paint(line.slice(at), 'dim');
    }
    if (/^dry run, nothing (is )?sent/.test(line)) return paint(line, 'dim');
    if (line === 'Next steps') return paint(line, 'bold');
    m = line.match(RE_STEP);
    if (m && m[4].includes(SEPARATOR) && m[4].startsWith('opentide ')) {
      const at = m[4].indexOf(SEPARATOR);
      return m[1] + paint(m[2], 'dim') + m[3] + paint(m[4].slice(0, at), 'bold') + paint(m[4].slice(at), 'dim');
    }
    if (RE_TABLE_RULE.test(line)) return paint(line, 'dim');
    if (RE_TABLE_RULE.test(next)) return paint(line, 'bold');
    m = line.match(RE_CODE);
    if (m) return paint(m[1], 'bold') + m[2] + highlightMessage(m[3], { language: languageOfCode(m[1]) });
    return samplePart(line) ?? highlightMessage(line);
  }
}

// Every line starts with a command of opentide, or goes on with the options of the one above.
const RE_COMMAND = /^(?:opentide [^\n]*(?:\n[ \t]+[[-][^\n]*)*(?:\n|$))+$/;
const COLOURED_LANGUAGES = new Set(['text', 'console']);

function textOf(node) {
  if (node.type === 'text') return node.value;
  return (node.children ?? []).map(textOf).join('');
}

function visit(node, fn) {
  fn(node);
  for (const child of node.children ?? []) visit(child, fn);
}

/** Rehype plugin: `text` and `console` fences of CLI output become coloured `ansi` fences, and those of commands `bash` ones. */
export function rehypeCliOutput() {
  return (tree) => {
    visit(tree, (node) => {
      if (node.type !== 'element' || node.tagName !== 'pre') return;
      const code = node.children?.[0];
      if (!code || code.type !== 'element' || code.tagName !== 'code') return;
      const classes = Array.isArray(code.properties?.className) ? code.properties.className : [];
      const index = classes.findIndex((name) => typeof name === 'string' && name.startsWith('language-'));
      if (index < 0 || !COLOURED_LANGUAGES.has(classes[index].slice('language-'.length))) return;
      const coloured = colorizeCliOutput(textOf(code));
      // A command and its options, as a specification writes them, is the shell's to colour.
      const command = RE_COMMAND.test(textOf(code));
      if (coloured === null && !command) return;
      const className = [...classes];
      className[index] = command ? 'language-bash' : 'language-ansi';
      code.properties = { ...code.properties, className };
      if (!command) code.children = [{ type: 'text', value: coloured }];
    });
  };
}
