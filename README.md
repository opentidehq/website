# opentide Website

Source for the opentide web presence — deployed on GitHub Pages at [opentide.org](https://opentide.org).

Built with [Next.js](https://nextjs.org/), with [Fumadocs](https://fumadocs.dev/) for the content (MDX, page tree, search data) and the site's own layout, exported as a static site for GitHub Pages.

## What's here

| Section | Source | Path |
|---------|--------|------|
| Home page | This repo: `components/home/`, `lib/motion/`, `lib/home/` | `/` |
| Documentation | Synced at build time | `/docs` |
| Specifications | [specifications](https://github.com/opentidehq/specifications) repo | `/docs/specifications` |
| RFCs | specifications `rfcs/` | `/docs/specifications/rfcs` |
| Usage, CLI, MCP, SDK | [opentide](https://github.com/opentidehq/opentide) `docs/` | `/docs/{usage,cli,mcp,sdk}` |
| Blog | This repo `content/blog/` | `/blog/` |
| Changelog | opentide's release notes and the `CHANGELOG.md` of every project, synced into `content/releases/` | `/changelog/` |
| For agents | `content/agents.md`, and every page as Markdown | `/agents.md`, `/llms.txt`, any address with `.md` |

Documentation prose is synced from the opentide and specifications repos via `pnpm sync:content` and **committed** under `content/docs/` as `.mdx` so Fumadocs can compile JSX and private-repo CI can build without cross-repository access. `content/docs/.sync-stamp.json` records the vendor SHAs; `pnpm check:docs` fails if those gitlinks moved without a refresh. A GitHub Actions workflow (`sync-docs.yml`) does this on a schedule and on `repository_dispatch`, then deploys — you do not need to run sync by hand after a package release.

## Local development

### Prerequisites

- Node.js 22+
- pnpm 10+

### Monorepo layout (recommended)

If you clone opentide repos as siblings:

```
opentide/
├── opentide/
├── specifications/
└── website/    ← you are here
```

```bash
pnpm install
OPENTIDE_DOCS_PATH=../opentide/docs SPECIFICATIONS_PATH=../specifications pnpm dev
```

### Submodule layout (CI / production)

```bash
git submodule update --init --recursive
pnpm install
pnpm dev
```

Environment overrides (first match wins):

| Variable | Default candidates |
|----------|-------------------|
| `OPENTIDE_DOCS_PATH` | `vendor/opentide/docs`, `../opentide/docs` |
| `SPECIFICATIONS_PATH` | `vendor/specifications`, `../specifications` |

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Sync docs + start dev server |
| `pnpm fetch:pypi` | Snapshot the current PyPI version for local/dev first paint |
| `pnpm fetch:engine` | Download the pinned `opentide-wasm-web` zip from opentide's release into `public/engine/` (gitignored), for the language server on the home page; bump `ENGINE_VERSION` and `ENGINE_SHA256` in `scripts/fetch-engine.mjs` together, with the VS Code extension's `pins.json` |
| `pnpm fetch:blog-builds` | Download the two released builds the quality-testing post runs in the reader's browser into `public/blog-builds/` (gitignored); they stay at 1.0.0 and 1.4.1 for good |
| `pnpm sync:content` | Copy opentide + specifications docs into `content/docs/` as `.mdx` |
| `pnpm check:docs` | Fail if `content/docs` does not match the pinned vendor gitlinks |
| `pnpm check:upstream` | Every check the site runs on the upstream trees in `vendor/` (sync, test, types, `next build`, docs freshness, built docs): what the hourly sync and the source repositories' PR guards run. See `AGENTS.md` |
| `pnpm test` | Unit tests for sync, freshness, and GitHub source URLs |
| `pnpm verify:home` | Run the files and the platform blocks the home page shows through `opentide validate --strict` and a dry-run deploy (needs `pip install opentide`) |
| `pnpm verify:motion` | Run "Start from the threat" of the built home page in a browser, as a phone does: a thumb scrolling past, the graphics card taken away, reduced motion (`BROWSER=webkit` for the iPhone's engine) |
| `pnpm build` | Snapshot PyPI + sync docs + static export to `out/`, then `pnpm build:markdown` |
| `pnpm build:markdown` | Put each page's Markdown at the page's address with `.md` (`/docs/cli/validate.md`), from the export in `out/` |
| `pnpm verify:docs` | Check the exported pages in `out/`: components rendered, a page for each diagnostic code, and the size of what search loads |
| `pnpm lint` | ESLint |
| `pnpm types:check` | TypeScript + Fumadocs MDX types |

## The changelog

`lib/changelog.ts` reads every project's notes in one shape, the release-notes standard each
repository carries as its `release-notes` skill (and `engine-release-notes` for the engine crates):

| In the notes | On the page |
|--------------|-------------|
| The first paragraph under a version | The summary |
| `Upgrade` | Steps, first in the release and in "From 1.2.0 to 1.4.1" |
| `Breaking`, `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security` | One list each, in that order whatever order they were written in |
| `####` under a category | A group inside that category's list |
| An entry starting `**Breaking: …**` under another category | A breaking change |

Headings are `###` in a Keep a Changelog file and bold lines (`**Added**`) in opentide's
`docs/usage/releases.md`. Older spellings still parse (`Bug fixes` is Fixed). An entry that
opentide's notes give in one line takes its detail from opentide's `CHANGELOG.md`. A kind added to
or renamed in the standard changes `KINDS` and `headingPart` here, and the four skills, together.

One release is `/changelog/#opentide-1.4.1`; what changed since a version is
`/changelog/#since-opentide-1.2.0`. The old `/releases/` addresses and their anchors lead there.

## Writing a blog post

Add an MDX file under `content/blog/`:

```mdx
---
title: Your post title
description: One sentence summary for listings and SEO.
author: Your Name
date: 2026-06-25
tags:
  - detection-engineering
---

Your content here.
```

Open a pull request. Posts appear at `/blog/<filename-without-extension>/`.

A post can be interactive. Its components live in `components/blog/<slug>/`, as client components
with CSS modules, and are imported in the MDX file. `<Figure caption="…" wide>` frames one. The
animated cover is a component registered under the post's slug in `components/blog/covers.tsx`.

## Deployment

### Prerequisites

1. **opentide** submodule tracks the `development` branch (Fumadocs-formatted docs under `docs/`).
2. **specifications** content must exist in the [specifications](https://github.com/opentidehq/specifications) repository — until published, local builds fall back to `../specifications` when the vendor submodule is empty.

Pushes to `main` deploy to **GitHub Pages** via `.github/workflows/deploy.yml`. Custom domain is `opentide.org` (`public/CNAME`, `siteUrl` in `lib/shared.ts`, and the Pages custom-domain field). Apex DNS is four GitHub A records plus AAAA; `www` CNAMEs to `opentidehq.github.io`. Do not attach `blog.opentide.org` to this Pages site — forward it to `/blog/` at the registrar.

### Package releases

The header shows the `opentide` version of the last build, and reads the current one from PyPI when someone points at it. Publishing a wheel does **not** require a website rebuild for that number to update.

Docs, changelog pages, specs, and RFCs **do** need a rebuild. `.github/workflows/sync-docs.yml` handles that without a human. RFC pages are not a separate publish step: `pnpm sync:content` rebuilds `/docs/specifications/rfcs/` from `specifications/rfcs/` (including reserved numbers that only exist in the README) every time the specifications pin moves.

1. Hourly (and on `repository_dispatch` / `workflow_dispatch`) fetch the tips of `vendor/opentide` + `vendor/specifications`, and sync the project changelogs
2. Run `pnpm check:upstream` on both new trees; if it fails, on each new tree alone with the other source at its last good commit (`scripts/sync-upstream.mjs`)
3. Commit what passed: the gitlinks, `content/docs/` (including `.sync-stamp.json`), `content/releases/` and the derived vocabularies. A tree that failed keeps its last good gitlink and content
4. Push the commit to `main` and dispatch GitHub Pages deploy
5. If a tree was held back, fail the run after the deploy, so the `sync-docs-failure` issue says which tree and which check

An upstream tree can delay its own pages, never the site: see `AGENTS.md`, "Upstream checks".

A new or updated RFC in the specifications repository shows up on the site on the next hourly run. An opentide release dispatch refreshes both pins immediately. Nothing in this repository has to be edited by hand.

To notify the site immediately after a PyPI publish (optional, from `opentidehq/opentide`):

```bash
gh api repos/opentidehq/website/dispatches -f event_type=opentide-released
```

That call needs a token with `repo` scope on this repository. If it is not wired, the hourly schedule still picks the change up.

## Related repositories

- **[opentide](https://github.com/opentidehq/opentide)** — The opentide engine: CLI, SDK and MCP server (PyPI)
- **[specifications](https://github.com/opentidehq/specifications)** — Normative specs
- **[library](https://github.com/opentidehq/library)** — Public detection objects
- **[explorer](https://github.com/opentidehq/explorer)** — Browse published objects
- **[vscode-extension](https://github.com/opentidehq/vscode-extension)** — The opentide workbench for VS Code and its forks (Visual Studio Marketplace, Open VSX)
- **[skills](https://github.com/opentidehq/skills)** — Agent skills for detection engineering

## License

Licensed under the [European Union Public Licence v. 1.2](LICENSE) (EUPL-1.2).
