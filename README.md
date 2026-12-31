[![opentide website: The source of opentide.org.](https://raw.githubusercontent.com/opentidehq/.github/main/assets/readme/website.svg)](https://opentide.org)

# opentide website

The source of [opentide.org](https://opentide.org): the home page, the docs, the specifications, the blog and the changelog. It is built with [Next.js](https://nextjs.org/) and [Fumadocs](https://fumadocs.dev/), exported as static files and served by GitHub Pages.

[opentide.org](https://opentide.org) · [Design rules](DESIGN.md) · [Agent guide](AGENTS.md)

- **To fix a docs page**, change it in [opentide's `docs/`](https://github.com/opentidehq/opentide/tree/development/docs). The site follows within the hour.
- **To fix a specification**, change it in [specifications](https://github.com/opentidehq/specifications).
- **To write a blog post or change the site**, you are in the right place.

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
| Presentations | [presentations](https://github.com/opentidehq/presentations) `embed/`, copied by `pnpm fetch:decks` | `/presentations/` |
| Proofs | opentide's `proofs.md`, its code's docs and its nightly's `verusdoc`, read by `scripts/proofs/` | `/proofs/` |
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
| `pnpm fetch:decks` | Copy our presentations and their player into `public/decks/` (gitignored) and their list into `lib/generated/decks.json` (committed). `DECKS_PATH=../presentations/dist-embed` takes a build on disk, after `pnpm build:embed` there |
| `pnpm fetch:proofs` | Put the proofs' data in `public/proofs-data/` (gitignored), for the nightly that `lib/generated/proofs.json` pins: the copy opentide.org serves, or made anew with `gh` and Python 3.11 or later. `node scripts/fetch-proofs.mjs --update` takes the newest nightly |
| `pnpm sync:content` | Copy opentide + specifications docs into `content/docs/` as `.mdx` |
| `pnpm check:docs` | Fail if `content/docs` does not match the pinned vendor gitlinks |
| `pnpm check:upstream` | Every check the site runs on the upstream trees in `vendor/` (sync, test, types, `next build`, docs freshness, built docs): what the hourly sync and the source repositories' PR guards run. See `AGENTS.md` |
| `pnpm test` | Unit tests for sync, freshness, and GitHub source URLs |
| `pnpm verify:home` | Run the files and the platform blocks the home page shows through `opentide validate --strict` and a dry-run deploy (needs `pip install opentide`) |
| `pnpm verify:motion` | Run the animations of the built home page in a browser, as a phone does: a thumb scrolling past, the graphics card taken away, reduced motion (`BROWSER=webkit` for the iPhone's engine) |
| `pnpm verify:frames` | Find the parts of the built pages that a 120 Hz screen would drop frames on, standing still and scrolling (`--all` prints every part, a path measures one page) |
| `pnpm verify:decks` | Read every presentation of the built site to its last page in a browser, on a phone and a desktop screen (`BROWSER=webkit` for Safari's engine) |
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

## The opentide project

| Repository | What it is |
| --- | --- |
| [opentide](https://github.com/opentidehq/opentide) | The CLI, the MCP server, the language server and the SDKs |
| [specifications](https://github.com/opentidehq/specifications) | What a threat, an objective, a rule and each platform's block mean |
| [library](https://github.com/opentidehq/library) | Threats, objectives and rules anyone can reuse |
| [explorer](https://github.com/opentidehq/explorer) | An app to read a detection library and see its gaps |
| [vscode-extension](https://github.com/opentidehq/vscode-extension) | The workbench for VS Code, Cursor and other editors |
| [skills](https://github.com/opentidehq/skills) | What a coding agent should know before it writes a detection |

## Licence

[EUPL-1.2](LICENSE).
