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
  ['Try it', ['quickstart', ['tutorial', 'Your first detection'], 'installation', ['repository-setup', 'Set up a repository']]],
  ['Understand', ['how-it-works', 'why-opentide', ['choosing-an-interface', 'CLI, SDK or MCP'], 'concepts/glossary']],
  ['Look up', ['configuration', 'troubleshooting', 'migration/language-server']],
];

const GUIDES: Plan = [
  [
    'Write',
    [
      ['workflows/detection-as-code', 'Everyday workflow'],
      ['concepts/object-model', 'Threats, objectives, rules'],
      'concepts/reusing-signals',
      'concepts/indirect-coverage',
      'concepts/schema-revision',
    ],
  ],
  ['Tune', ['concepts/exclusions', 'concepts/alert-budgets']],
  [
    'Ship',
    [
      'concepts/statuses-and-strategies',
      ['workflows/ci-cd', 'CI/CD'],
      ['workflows/ci-cd-deploys', 'Deploys in CI'],
      ['workflows/ci-cd-nightly', 'Backtests and nightly checks'],
      ['workflows/ci-cd-options', 'Pipeline options'],
      'concepts/deployment-state',
    ],
  ],
  ['Agents', [['workflows/agentic-setup', 'Set up your agent']]],
];

const PLATFORMS: Plan = [
  ['Platforms', [['concepts/platforms', 'Compare platforms']]],
  [
    'SIEM',
    [
      ['platforms/sentinel', 'Microsoft Sentinel'],
      ['platforms/splunk', 'Splunk'],
      ['platforms/elastic', 'Elastic'],
      ['platforms/google-secops', 'Google SecOps'],
      ['platforms/datadog', 'Datadog'],
      ['platforms/exabeam', 'Exabeam'],
      ['platforms/graylog', 'Graylog'],
    ],
  ],
  [
    'Endpoint and cloud',
    [
      ['platforms/microsoft-defender', 'Microsoft Defender'],
      ['platforms/crowdstrike', 'CrowdStrike'],
      ['platforms/sentinel-one', 'SentinelOne'],
      ['platforms/carbon-black-cloud', 'Carbon Black Cloud'],
      ['platforms/harfanglab', 'HarfangLab'],
      ['platforms/sysdig', 'Sysdig'],
      ['platforms/bitdefender', 'Bitdefender'],
    ],
  ],
];

/** A command shows as it is typed. A page with a name of its own here shows by that name. */
const COMMANDS: Plan = [
  [
    'Look up',
    [
      ['index', 'All commands'],
      ['diagnostics', 'Error codes'],
      ['lint-rules', 'Lint rules'],
      ['exit-codes', 'Exit codes'],
      ['json-output', 'JSON output'],
      ['global-options', 'Global options'],
    ],
  ],
  ['Write', ['new', 'generate', 'info', 'rules']],
  ['Check', ['validate', ['validate-query', 'Query checks'], 'lint', ['lint-toml', 'Configure lints'], 'query', 'backtest', 'exclusions', 'explain']],
  [
    'Ship',
    ['deploy', ['deploy-results', 'Deploy results'], ['deploy-cleanup', 'Deploy cleanup'], ['deploy-state', 'Deploy records'], 'drift', 'share'],
  ],
  ['Workspace', ['setup', 'doctor', 'migrate', 'sync', 'tui']],
  ['Agents and editors', ['mcp', 'lsp', 'serve', 'commands']],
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
          return [{ ...page, name: name ?? page.name, ...(code && !name && { name: slug, code: true }) }];
        }),
      }))
      .filter(({ items }) => items.length > 0);
  const rest = (base: string): NavGroup[] => {
    const items = [...pages.values()].filter(({ url }) => url.startsWith(base) && !taken.has(url));
    return items.length > 0 ? [{ title: 'More', items }] : [];
  };

  const start = sort('/docs/usage', START);
  const guides = sort('/docs/usage', GUIDES);
  const platforms = sort('/docs/usage', PLATFORMS);
  const commands = sort('/docs/cli', COMMANDS, true);
  const tab = (id: string, title: string, groups: NavGroup[]): NavTab => ({ id, title, groups, url: groups[0]?.items[0]?.url ?? '/docs' });
  const manual = (id: string, title: string) => tab(id, title, groupsOf(folderAt(tree, `/docs/${id}`)?.children ?? [], title));

  return [
    tab('start', 'Start', start),
    tab('guides', 'Guides', [...guides, ...rest('/docs/usage')]),
    tab('platforms', 'Platforms', platforms),
    tab('commands', 'Commands', [...commands, ...rest('/docs/cli')]),
    manual('mcp', 'MCP server'),
    manual('sdk', 'SDKs'),
  ].filter(({ groups }) => groups.length > 0);
}

/** The tab a page is on. A code's or a lint's page is on the commands' tab. */
export function tabOf(nav: NavTab[], pathname: string): NavTab | undefined {
  const url = clean(pathname);
  return (
    nav.find(({ groups }) => groups.some(({ items }) => items.some((item) => item.url === url))) ??
    (url.startsWith('/docs/cli') ? nav.find(({ id }) => id === 'commands') : undefined)
  );
}

/** Where a page is: its tab and its group. */
export const trailOf = (tab: NavTab | undefined, url: string): string[] => {
  const group = tab?.groups.find(({ items }) => items.some((item) => item.url === clean(url)));
  return tab && group ? [...new Set([tab.title, group.title])] : [];
};

/** The pages before and after one, in the order of its tab's menu. */
export function neighbours(tab: NavTab | undefined, url: string): { previous?: NavItem; next?: NavItem } {
  const items = tab?.groups.flatMap((group) => group.items) ?? [];
  const at = items.findIndex((item) => item.url === clean(url));
  return at < 0 ? {} : { previous: items[at - 1], next: items[at + 1] };
}
