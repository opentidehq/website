import type { Folder, Node, Root } from 'fumadocs-core/page-tree';

/**
 * The docs' menu, by what a reader came to do. The upstream folders say who wrote a page (`usage`,
 * `cli`), so the usage pages and the commands are sorted into groups here. A page no list names
 * still shows, under "More", so a new page upstream is never lost.
 */
export type NavItem = { name: string; url: string; code?: boolean };
export type NavGroup = { title: string; items: NavItem[] };
export type NavTab = { id: string; title: string; url: string; groups: NavGroup[] };

type Listed = readonly (string | readonly [slug: string, name: string])[];
type Plan = readonly (readonly [title: string, pages: Listed])[];

const START: Plan = [
  ['Start', ['quickstart', 'installation', ['repository-setup', 'Set up a repository'], ['tutorial', 'Your first detection'], 'configuration']],
  [
    'Understand',
    [
      'why-opentide',
      'how-it-works',
      ['concepts/object-model', 'Threats, objectives, rules'],
      'concepts/platforms',
      ['choosing-an-interface', 'CLI, MCP or SDK'],
      'concepts/glossary',
    ],
  ],
];

const GUIDES: Plan = [
  ['Write', ['concepts/schema-revision', 'concepts/indirect-coverage']],
  ['Check', ['concepts/alert-budgets']],
  ['Ship', ['workflows/detection-as-code', ['workflows/ci-cd', 'CI/CD'], 'concepts/statuses-and-strategies', 'concepts/deployment-state']],
  ['Agents', [['workflows/agentic-setup', 'Set up your agent']]],
  ['Fix', ['troubleshooting', 'migration/language-server']],
];

const COMMANDS: Plan = [
  ['Look up', [['index', 'All commands'], ['diagnostics', 'Error codes'], 'exit-codes', 'json-output', 'global-options']],
  ['Author', ['validate', 'query', 'lint', 'info', 'new', 'generate', 'rules']],
  ['Ship', ['deploy', 'drift', 'backtest', 'share']],
  ['Workspace', ['setup', 'doctor', 'migrate', 'sync', 'tui']],
  ['Agents', ['explain', 'commands', 'mcp', 'lsp', 'serve']],
];

/** The page a manual opens on is its tab, so the menu does not repeat it. */
const IN_NO_MENU = new Set(['/docs/usage']);

const clean = (url: string) => url.replace(/\/+$/, '');
const text = (node: Node) => (typeof node.name === 'string' ? node.name : '');

function pagesOf(nodes: Node[]): NavItem[] {
  return nodes.flatMap((node) => {
    if (node.type === 'separator') return [];
    if (node.type === 'page') return [{ name: text(node), url: clean(node.url) }];
    return pagesOf([...(node.index ? [node.index] : []), ...node.children]);
  });
}

const folderAt = (tree: Root, base: string): Folder | undefined =>
  tree.children.find((node): node is Folder => node.type === 'folder' && pagesOf([node]).some(({ url }) => clean(url).startsWith(base)));

/** Groups as the upstream menu has them: a separator opens one. */
export function groupsOf(nodes: Node[], first: string): NavGroup[] {
  const groups: { title: string; nodes: Node[] }[] = [{ title: first, nodes: [] }];
  for (const node of nodes) {
    if (node.type === 'separator') groups.push({ title: text(node), nodes: [] });
    else groups.at(-1)?.nodes.push(node);
  }
  return groups.map((group) => ({ title: group.title, items: pagesOf(group.nodes) })).filter(({ items }) => items.length > 0);
}

export function docsNav(tree: Root): NavTab[] {
  const pages = new Map<string, NavItem>();
  for (const base of ['usage', 'cli'])
    for (const item of pagesOf([folderAt(tree, `/docs/${base}`)].filter((node) => node !== undefined))) pages.set(item.url, item);

  const taken = new Set<string>(IN_NO_MENU);
  const sort = (base: string, plan: Plan, code = false): NavGroup[] =>
    plan
      .map(([title, listed]) => ({
        title,
        items: listed.flatMap((entry) => {
          const [slug, name] = typeof entry === 'string' ? [entry, undefined] : entry;
          const page = pages.get(slug === 'index' ? base : `${base}/${slug}`);
          if (!page) return [];
          taken.add(page.url);
          return [{ ...page, name: name ?? page.name, ...(code && title !== 'Look up' && { name: slug, code: true }) }];
        }),
      }))
      .filter(({ items }) => items.length > 0);
  const rest = (base: string): NavGroup[] => {
    const items = [...pages.values()].filter(({ url }) => url.startsWith(base) && !taken.has(url));
    return items.length > 0 ? [{ title: 'More', items }] : [];
  };

  const start = sort('/docs/usage', START);
  const guides = sort('/docs/usage', GUIDES);
  const commands = sort('/docs/cli', COMMANDS, true);
  const tab = (id: string, title: string, groups: NavGroup[]): NavTab => ({ id, title, groups, url: groups[0]?.items[0]?.url ?? '/docs' });
  const manual = (id: string, title: string) => tab(id, title, groupsOf(folderAt(tree, `/docs/${id}`)?.children ?? [], title));

  return [
    tab('start', 'Start', start),
    tab('guides', 'Guides', [...guides, ...rest('/docs/usage')]),
    tab('commands', 'Commands', [...commands, ...rest('/docs/cli')]),
    manual('mcp', 'MCP server'),
    manual('sdk', 'SDKs'),
  ].filter(({ groups }) => groups.length > 0);
}

/** The tab a page is on. An error code's page is on the commands' tab. */
export function tabOf(nav: NavTab[], pathname: string): NavTab | undefined {
  const url = clean(pathname);
  return (
    nav.find(({ groups }) => groups.some(({ items }) => items.some((item) => item.url === url))) ??
    (url.startsWith('/docs/cli') ? nav.find(({ id }) => id === 'commands') : undefined)
  );
}

/** The pages before and after one, in the order of its tab's menu. */
export function neighbours(tab: NavTab | undefined, url: string): { previous?: NavItem; next?: NavItem } {
  const items = tab?.groups.flatMap((group) => group.items) ?? [];
  const at = items.findIndex((item) => item.url === clean(url));
  return at < 0 ? {} : { previous: items[at - 1], next: items[at + 1] };
}
