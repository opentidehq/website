import type { ThemeRegistration } from 'shiki';

/**
 * Black, with a colour for each kind of thing the highlighter tells apart. The same colours are
 * the `.x*` classes of `styles/base.css`, which the editors and the animations use.
 */
export const codeTheme: ThemeRegistration = {
  name: 'opentide',
  type: 'dark',
  colors: {
    'editor.background': '#0a0a0b',
    'editor.foreground': '#e4e7ee',
    'terminal.ansiBlack': '#5b616e',
    'terminal.ansiRed': '#ff7d7d',
    'terminal.ansiGreen': '#5ee08a',
    'terminal.ansiYellow': '#ffc24b',
    'terminal.ansiBlue': '#7ab8ff',
    'terminal.ansiMagenta': '#ff7ab8',
    'terminal.ansiCyan': '#4fe3c1',
    'terminal.ansiWhite': '#e4e7ee',
    'terminal.ansiBrightBlack': '#939aa8',
    'terminal.ansiBrightRed': '#ff9393',
    'terminal.ansiBrightGreen': '#7ee6a0',
    'terminal.ansiBrightYellow': '#ffcc00',
    'terminal.ansiBrightBlue': '#79d0ff',
    'terminal.ansiBrightMagenta': '#d9a5ff',
    'terminal.ansiBrightCyan': '#79d0ff',
    'terminal.ansiBrightWhite': '#ffffff',
  },
  settings: [
    { settings: { foreground: '#e4e7ee', background: '#0a0a0b' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#848c9c', fontStyle: 'italic' } },
    { scope: ['string', 'string.unquoted', 'markup.inline.raw'], settings: { foreground: '#a8e06c' } },
    { scope: ['constant.numeric', 'constant.character.escape'], settings: { foreground: '#ffb054' } },
    { scope: ['constant.language', 'support.constant'], settings: { foreground: '#ffb054', fontStyle: 'bold' } },
    { scope: ['keyword', 'storage', 'storage.type'], settings: { foreground: '#ff7ab8', fontStyle: 'bold' } },
    { scope: ['constant.other.option'], settings: { foreground: '#d9a5ff' } },
    { scope: ['keyword.operator'], settings: { foreground: '#9fb1cc', fontStyle: '' } },
    { scope: ['keyword.operator.pipe'], settings: { foreground: '#ff9e64', fontStyle: 'bold' } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: '#7ab8ff' } },
    { scope: ['entity.name.function.preprocessor'], settings: { foreground: '#d9a5ff' } },
    { scope: ['entity.name.type', 'support.type', 'support.class', 'entity.name.class', 'entity.name.namespace'], settings: { foreground: '#4fe3c1', fontStyle: 'bold' } },
    { scope: ['variable.other.property', 'variable.other.object.property'], settings: { foreground: '#d6e2ff' } },
    { scope: ['variable', 'variable.other', 'variable.parameter'], settings: { foreground: '#ffd78a' } },
    { scope: ['entity.name.tag', 'support.type.property-name', 'variable.other.key', 'entity.other.attribute-name'], settings: { foreground: '#79d0ff', fontStyle: '' } },
    { scope: ['entity.name.section', 'markup.heading', 'support.type.property-name.table', 'entity.name.section.group-title'], settings: { foreground: '#ffcc00', fontStyle: 'bold' } },
    { scope: ['invalid'], settings: { foreground: '#ff7d7d' } },
    { scope: ['punctuation', 'meta.brace'], settings: { foreground: '#9fb1cc' } },
    { scope: ['punctuation.definition.string'], settings: { foreground: '#a8e06c' } },
    { scope: ['markup.inserted'], settings: { foreground: '#7ee6a0' } },
    { scope: ['markup.deleted'], settings: { foreground: '#ff9393' } },
  ],
};
