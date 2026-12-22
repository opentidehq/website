import { rehypeCodeDefaultOptions } from 'fumadocs-core/mdx-plugins';
import { codeTheme } from './code-theme';
import { EXTRA_LANGUAGES } from './languages';

/**
 * How every code block of the docs is highlighted, in a synced page and in a diagnostic's own.
 *
 * Fumadocs' defaults, in opentide's one theme, with opentide's grammars for the query languages.
 * A fence in any other language Shiki lacks (a synced spec's `ebnf` grammar) renders as plain text
 * instead of failing the build. Options replace the defaults, so spread them.
 */
export const rehypeCodeOptions = {
  ...rehypeCodeDefaultOptions,
  // Fumadocs merges its own `themes` under these options, so the one theme takes both names.
  themes: { light: codeTheme, dark: codeTheme },
  defaultColor: 'light' as const,
  langs: EXTRA_LANGUAGES,
  fallbackLanguage: 'plaintext',
};
