import { escapeHtml, tint } from './tint.ts';

const FENCE = /^(```[^\n]*\n[\s\S]*?\n[ \t]*```)$/m;

/** A link of the Markdown, as the page a reader would open for it. */
export function pageOf(href: string, origin = 'https://opentide.org'): string {
  const path = href.startsWith(`${origin}/`) ? href.slice(origin.length) : href;
  if (!path.startsWith('/')) return href;
  return path.replace(/^\/agents\.md$/, '/').replace(/\.md(#.*)?$/, '/$1');
}

function prose(text: string): string {
  return escapeHtml(text)
    .replace(/^(#{1,6} .*)$/gm, '<b>$1</b>')
    .replace(/\]\(([^)\s]+)\)/g, (_, href: string) => {
      const page = pageOf(href);
      const out = page.startsWith('/') || page.startsWith('#') ? '' : ' target="_blank" rel="noopener"';
      return /^(https?:|\/|#|mailto:)/.test(page) ? `](<a href="${page}"${out}>${href}</a>)` : `](${href})`;
    });
}

/** A page's Markdown as HTML: every character as an agent reads it, with links and coloured code. */
export function agentPage(markdown: string): string {
  return markdown
    .split(FENCE)
    .map((part) => {
      const fence = part.match(/^```([^\n]*)\n([\s\S]*?)\n[ \t]*```$/);
      if (!fence) return prose(part.replace(/^\n/, '').replace(/\n$/, ''));
      const [, info, code] = fence;
      return `<span class="cb">\`\`\`${escapeHtml(info)}\n${tint(info.split(/\s/)[0], code)}\n\`\`\`</span>`;
    })
    .join('');
}

/** What the page weighs for an agent. A token is about four bytes. */
export function weight(markdown: string): { bytes: number; tokens: number } {
  const bytes = new TextEncoder().encode(markdown).length;
  return { bytes, tokens: Math.round(bytes / 40) * 10 };
}
