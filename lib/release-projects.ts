import { type GeneratedCrate, GENERATED_OPENTIDE_CRATES } from './generated/opentide-crates.ts';

/** The projects the Releases page covers. Order is the switcher's order. */
/**
 * The language server is not a project here: it ships inside opentide from 1.0.0 (`opentide lsp
 * start`, the `opentide-lsp` crate), at opentide's version. /releases/language-server/ says so.
 */
export type ProjectId = 'opentide' | 'vscode-extension' | 'explorer';

export type ReleaseProject = {
  id: ProjectId;
  name: string;
  /** The name where the switcher is narrow. */
  shortName: string;
  /** What it is, in a few words, under the name in the switcher. */
  tagline: string;
  /** The lead under the page heading. */
  description: string;
  /** Page path, with the trailing slash the static export uses. */
  href: string;
  repository: string;
  changelogUrl: string;
  /** Where a newcomer starts: the footer links here. */
  gettingStarted: { label: string; href: string };
  /** File under `content/releases/`; the engine's notes are synced docs instead. */
  changelog: string | null;
  /** The first version a registry carries; earlier ones were tagged after the fact. */
  firstPublished?: string;
  registry: {
    label: string;
    url: string;
    /** A page for one version, or the registry's page where it has none per version. */
    versionUrl: (version: string) => string;
    /** The first version this registry carries, where a mirror carried earlier ones. */
    since?: string;
  };
  /** Other registries that carry every published version, linked beside the registry. */
  mirrors?: readonly {
    label: string;
    versionUrl: (version: string) => string;
    /** Installs a version from this mirror, for one the registry does not carry. */
    install?: (version: string) => string;
  }[];
  /** A version on a pre-release channel, though its number has no SemVer suffix. */
  prerelease?: (version: string) => boolean;
  install: (version: string) => string;
};

export const PROJECTS: readonly ReleaseProject[] = [
  {
    id: 'opentide',
    name: 'opentide',
    shortName: 'opentide',
    tagline: 'CLI · SDKs · MCP · LSP',
    description:
      'The opentide package: validate, generate, and deploy detection objects, with its MCP server, language server and SDKs at the same version. Install the latest, or pin the version your pipeline should keep.',
    href: '/releases/',
    repository: 'https://github.com/opentidehq/opentide',
    gettingStarted: { label: 'installation', href: '/docs/usage/installation/' },
    changelogUrl: 'https://github.com/opentidehq/opentide/blob/development/CHANGELOG.md',
    changelog: null,
    registry: {
      label: 'PyPI',
      url: 'https://pypi.org/project/opentide/',
      versionUrl: (version) => `https://pypi.org/project/opentide/${version}/`,
    },
    install: (version) => `pip install opentide==${version}`,
  },
  {
    id: 'vscode-extension',
    name: 'VS Code extension',
    shortName: 'VS Code',
    tagline: 'Checks · graph · deploy preview',
    description:
      'The opentide workbench for VS Code and its forks: live checks for Tide objects and their queries, templates, a catalogue, a graph and ATT&CK coverage, query results, and deploy previews, with an opentide runtime bundled.',
    href: '/releases/vscode-extension/',
    repository: 'https://github.com/opentidehq/vscode-extension',
    gettingStarted: { label: 'the README', href: 'https://github.com/opentidehq/vscode-extension#install' },
    changelogUrl: 'https://github.com/opentidehq/vscode-extension/blob/main/CHANGELOG.md',
    changelog: 'vscode-extension.md',
    // 0.1.0 is on neither registry: it was a `.vsix` on its GitHub Release.
    firstPublished: '0.1.1',
    registry: {
      label: 'Visual Studio Marketplace',
      // The Marketplace refuses the publisher `opentidehq`, so the id differs from Open VSX's.
      url: 'https://marketplace.visualstudio.com/items?itemName=opentide.opentide-vscode',
      // The Marketplace has no page per version.
      versionUrl: () => 'https://marketplace.visualstudio.com/items?itemName=opentide.opentide-vscode',
      since: '0.3.3',
    },
    mirrors: [
      {
        label: 'Open VSX',
        versionUrl: (version) => `https://open-vsx.org/extension/opentidehq/opentide/${version}`,
        // VS Code installs from the Marketplace only; VSCodium reads Open VSX.
        install: (version) => `codium --install-extension opentidehq.opentide@${version}`,
      },
    ],
    // Before 1.0 an odd minor was the pre-release channel. From 1.1.0 every release is stable.
    prerelease: (version) => version.startsWith('0.') && Number(version.split('.')[1]) % 2 === 1,
    // A pinned version installs whatever its channel; `--pre-release` only picks the newest.
    install: (version) => `code --install-extension opentide.opentide-vscode@${version}`,
  },
  {
    id: 'explorer',
    name: 'Explorer',
    shortName: 'Explorer',
    tagline: 'Graph · catalogue · ATT&CK',
    description:
      'Browse a corpus of threats, objectives, signals, and rules as a graph, a catalogue, and an ATT&CK matrix, built from its exports.',
    href: '/releases/explorer/',
    repository: 'https://github.com/opentidehq/explorer',
    gettingStarted: { label: 'the README', href: 'https://github.com/opentidehq/explorer#run-it-on-a-corpus' },
    changelogUrl: 'https://github.com/opentidehq/explorer/blob/main/CHANGELOG.md',
    changelog: 'explorer.md',
    firstPublished: '0.5.0',
    registry: {
      label: 'npm',
      url: 'https://www.npmjs.com/package/@opentide/explorer',
      versionUrl: (version) => `https://www.npmjs.com/package/@opentide/explorer/v/${version}`,
    },
    install: (version) => `npx @opentide/explorer@${version} serve --exports-dir .opentide/exports`,
  },
];

/** The project's name inside a sentence: "the VS Code extension", "the explorer". */
export function nameInSentence(project: ReleaseProject): string {
  const [first = '', ...rest] = project.name.split(' ');
  // An acronym keeps its capitals; any other first word is lowercased.
  const lead = /^[A-Z]{2,}$/.test(first) ? first : first.toLowerCase();
  return [lead, ...rest].join(' ');
}

export function releaseProject(id: ProjectId): ReleaseProject {
  const project = PROJECTS.find((candidate) => candidate.id === id);
  if (!project) throw new Error(`Unknown release project: ${id}`);
  return project;
}

/**
 * The engine crates' and language server's notes: opentide's `crates/CHANGELOG.md`, synced into
 * `content/releases/` by `pnpm sync:changelogs`. From `since` they are cut at opentide's version
 * (one version, one tag), and each opentide release folds in the section of its own version.
 * Before it, the language server had versions of its own (0.x up to 0.16.1), which this page
 * does not mix in.
 */
export const OPENTIDE_CRATES_NOTES = {
  file: 'opentide-crates.md',
  since: '1.0.0',
  changelogUrl: 'https://github.com/opentidehq/opentide/blob/development/crates/CHANGELOG.md',
  /** For `parseChangelog`: links are per crate on the page, so the version links none. */
  project: {
    id: 'opentide',
    name: 'opentide crates',
    shortName: 'crates',
    tagline: '',
    description: '',
    href: '/releases/',
    repository: 'https://github.com/opentidehq/opentide',
    changelogUrl: 'https://github.com/opentidehq/opentide/blob/development/crates/CHANGELOG.md',
    gettingStarted: { label: 'opentide lsp', href: '/docs/cli/lsp/' },
    changelog: 'opentide-crates.md',
    registry: {
      label: 'crates.io',
      url: 'https://crates.io/crates/opentide',
      versionUrl: (version: string) => `https://crates.io/crates/opentide/${version}`,
    },
    install: (version: string) => `cargo install opentide --features cli --version ${version}`,
  } satisfies ReleaseProject,
} as const;

/**
 * Where each crate sits on the page and what it is, in the order the page lists them: the facade
 * and the language server first, then the layers under them, then the query languages. Only the
 * order and the wording: which crates exist comes from opentide's manifests
 * (`lib/generated/opentide-crates.ts`). A crate missing here still shows, after these, with its
 * manifest's description; one listed here that opentide no longer publishes does not.
 */
const CRATE_ROLES: readonly (readonly [name: string, role: string])[] = [
  ['opentide', 'Rust SDK (facade); `--features cli` installs the CLI'],
  ['opentide-lsp', 'Language server'],
  ['opentide-cli', 'The `opentide` command'],
  ['opentide-workspace', 'Workspace: load, validate, lint'],
  ['opentide-schema', 'Tide object and configuration models'],
  ['opentide-schema-derive', 'Derive macros for the models'],
  ['opentide-compile', 'Compile rules into platform requests'],
  ['opentide-connectors', 'Platform connectors: deploy and query'],
  ['opentide-analysis', 'Query analysis, hover and completion'],
  ['opentide-core', 'Shared types: nodes, diagnostics, JSON'],
  ['opentide-parse', 'Parser toolkit'],
  ['opentide-highlight', 'Highlighting spec and grammars'],
  ['opentide-dataset', 'Vendor catalogs: tables, fields'],
  ['opentide-ecs', 'Elastic Common Schema'],
  ['opentide-kql', 'KQL'],
  ['opentide-spl', 'SPL'],
  ['opentide-esql', 'ES|QL'],
  ['opentide-eql', 'EQL'],
  ['opentide-kuery', 'Kibana KQL'],
  ['opentide-lucene', 'Lucene'],
  ['opentide-cql', 'CrowdStrike CQL'],
  ['opentide-falco', 'Falco rules'],
  ['opentide-yara', 'YARA'],
  ['opentide-yaral', 'YARA-L'],
  ['opentide-exabeam', 'Exabeam Query Language'],
  ['opentide-datadog', 'Datadog search syntax'],
];

/**
 * What a crate is, from its manifest's description when the page has no wording for it:
 * opentide's engine crates read "opentide engine component: <what>. Internal: depend on …".
 */
export function roleFromDescription(description: string): string {
  const what = description
    .replace(/^opentide engine component:\s*/i, '')
    .replace(/\s*Internal:.*$/s, '')
    .trim()
    .replace(/\.$/, '');
  return what ? what[0].toUpperCase() + what.slice(1) : '';
}

/**
 * The published crates in page order with their roles: the ones `roles` names in its order,
 * then the rest by name.
 */
export function orderCrates(
  published: readonly GeneratedCrate[],
  roles: readonly (readonly [string, string])[] = CRATE_ROLES,
): { name: string; role: string }[] {
  const rank = new Map(roles.map(([name], index) => [name, index]));
  const wording = new Map(roles);
  return [...published]
    .sort((a, b) => (rank.get(a.name) ?? Infinity) - (rank.get(b.name) ?? Infinity) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map((crate) => ({ name: crate.name, role: wording.get(crate.name) ?? roleFromDescription(crate.description) }));
}

/** Every crate a release publishes on crates.io, at opentide's version, each with what it is. */
export const OPENTIDE_CRATES: readonly { name: string; role: string }[] = orderCrates(GENERATED_OPENTIDE_CRATES);

export function crateVersionUrl(name: string, version: string): string {
  return `https://crates.io/crates/${name}/${version}`;
}

/** What one opentide version publishes, by what people install, with a registry page at that version. */
export function opentideArtifacts(version: string): { name: string; what: string; links: { label: string; href: string }[] }[] {
  const pypi = { label: 'PyPI', href: `https://pypi.org/project/opentide/${version}/` };
  return [
    { name: 'Python package and CLI', what: '`pip install opentide`: the `opentide` command and the Python SDK', links: [pypi] },
    { name: 'MCP server', what: '`opentide mcp start`, in the package', links: [pypi] },
    {
      name: 'Rust SDK',
      what: 'the `opentide` crate',
      links: [{ label: 'crates.io', href: crateVersionUrl('opentide', version) }],
    },
    {
      name: 'Node.js SDK',
      what: '`@opentide/opentide`',
      links: [{ label: 'npm', href: `https://www.npmjs.com/package/@opentide/opentide/v/${version}` }],
    },
    {
      name: 'Language server',
      what: '`opentide lsp start`, or the `opentide-lsp` crate and binary',
      links: [
        { label: 'crates.io', href: crateVersionUrl('opentide-lsp', version) },
        { label: 'binaries', href: `https://github.com/opentidehq/opentide/releases/tag/v${version}` },
      ],
    },
  ];
}
