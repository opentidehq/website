import { rehypeCodeDefaultOptions } from 'fumadocs-core/mdx-plugins';
import { EXTRA_LANGUAGES } from './languages';

/**
 * How every code block of the docs is highlighted, in a synced page and in a diagnostic's own.
 *
 * Fumadocs' defaults, plus the opentide languages Shiki does not bundle (`yaral`). A fence in any
 * other language Shiki lacks (a synced spec's `ebnf` grammar) renders as plain text instead of
 * failing the build. Options replace the defaults, so spread them.
 */
export const rehypeCodeOptions = {
  ...rehypeCodeDefaultOptions,
  langs: EXTRA_LANGUAGES,
  fallbackLanguage: 'plaintext',
};
