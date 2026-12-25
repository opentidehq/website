/**
 * Map a published docs page back to the upstream source file on GitHub.
 * Synced pages are `.mdx`; upstream opentide/specifications still use `.md`.
 */
export function toSourceMarkdownPath(pagePath: string): string {
  return pagePath.replace(/\.mdx$/i, '.md');
}

/** A lint's page is written in a file of its own; the page of all of them is generated. */
export const getLintGithubUrl = (code: string) =>
  `https://github.com/opentidehq/opentide/blob/development/data/catalogs/lints/pages/${code}.toml`;

export function getGithubUrl(slug: string[] | undefined, pagePath: string): string {
  const markdownPath = toSourceMarkdownPath(pagePath);
  const section = slug?.[0];

  if (section === 'specifications') {
    const specPath = markdownPath.replace(/^specifications\/?/, '');
    if (specPath === 'rfcs/index.md') {
      return 'https://github.com/opentidehq/specifications/blob/main/rfcs/README.md';
    }
    if (specPath.startsWith('specs/') || specPath.startsWith('rfcs/')) {
      return `https://github.com/opentidehq/specifications/blob/main/${specPath}`;
    }
    const rootFile = specPath || 'README.md';
    const fileName = rootFile.endsWith('.md') ? rootFile : `${rootFile}.md`;
    return `https://github.com/opentidehq/specifications/blob/main/${fileName === 'index.md' ? 'README.md' : fileName}`;
  }

  return `https://github.com/opentidehq/opentide/blob/development/docs/${markdownPath}`;
}
