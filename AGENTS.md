# AGENTS.md

opentide.org: a Next.js and Fumadocs site, exported statically to GitHub Pages. `README.md` has
the layout, the scripts and the deployment; this file has the rules an agent needs.

## Before a pull request

```bash
pnpm lint
pnpm test
pnpm types:check
SKIP_SYNC=1 pnpm build      # or: pnpm exec next build && pnpm build:markdown
pnpm verify:docs
pnpm verify:motion          # after a change to lib/motion/ or the home page's data model
pnpm verify:frames          # after a change to anything that moves: every frame within a 120 Hz screen's
```

CI (`.github/workflows/ci.yml`) runs the same on every pull request, plus `pnpm check:docs`.
The site's own code fails its own CI; it never waits for the hourly sync to find out.

## Upstream checks

`vendor/opentide` (branch `development`) and `vendor/specifications` (branch `main`) are synced
into `content/docs/` and committed. An upstream tree must never stop the site from updating, so
whether the site takes a tree is decided by one command:

```bash
pnpm check:upstream                # scripts/check-upstream.mjs
```

It runs, on the trees in `vendor/` as they are on disk, and stops at the first failure:

| Check | What it catches |
|-------|-----------------|
| `pnpm sync:content` | MDX the site refuses (`scripts/lib/mdx-safety.mjs`), a missing or incomplete tree |
| `pnpm test` (without the test that compares `content/docs` with HEAD's gitlinks) | A docs page without a place in the navigation, a changelog that does not parse, sync rules |
| `pnpm types:check` | Frontmatter the docs schema rejects, route types |
| `pnpm exec next build` | A page that does not compile or render (an unknown component, a bad Callout) |
| `pnpm build:markdown` | A docs page with no Markdown to serve at its `.md` address |
| `pnpm check:docs --worktree` | `content/docs` not synced from the trees on disk, a page left as `.md` |
| `pnpm verify:docs` | An exported page missing or empty |

`--report <file.json>` also writes which check failed and the end of its output.

**Who runs it.**

- The hourly "Sync docs and deploy" (`.github/workflows/sync-docs.yml`), through
  `scripts/sync-upstream.mjs`: both new tips first, then each new tip with the other source at its
  last good commit. It commits and deploys what passed and keeps the last good gitlinks and
  content for what failed, then fails the run so the `sync-docs-failure` issue names the tree
  and the check.
- The source repositories' PR guards (opentidehq/specifications `.github/workflows/website-sync.yml`,
  and opentide's), so a PR that would be held back fails in that PR.
- This repository's CI (`upstream` in `.github/workflows/ci.yml`), on every PR with opentide's
  `development` and the specifications' `main`, so a site change that fails only on the real
  upstream trees fails in its PR, not in the next sync.

**Diagnostic codes and search.** opentide generates one page for all its diagnostic codes
(`docs/cli/diagnostics.md`). `lib/diagnostics.ts` cuts it into a page a code
(`/docs/cli/diagnostics/<code>/`), and old `#<code>` links go there. Search is `lib/search.ts`: the
docs' text at `/api/search`, scanned in the browser. Keep it text: Fumadocs' exported index was 75 MB.

**Derive, never transcribe.** Anything the site shows about an upstream repository (its crates,
its vocabularies, its pages) is read from the upstream tree by the sync
(`scripts/lib/crates-derive.mjs`, `scripts/lib/vocab-derive.mjs`) and committed under
`lib/generated/`; the site keeps only presentation (order, wording) and a fallback for what it
does not know. Never a hand-kept list and a test that it equals upstream: that test fails the
sync each time upstream adds or removes something, which is how the site stopped for a week
at opentide 1.2.0.

**Running it from a source repository's PR guard.** Check out this repository (`main`), put the
PR's tree at `vendor/<repo>` and the other source at the branch `.gitmodules` names, install,
and run the script:

```yaml
- uses: actions/checkout@v4
  with: { repository: opentidehq/website, ref: main, path: website, submodules: false, persist-credentials: false }
- uses: actions/checkout@v4          # this PR's tree
  with: { path: website/vendor/specifications, persist-credentials: false }
- uses: actions/checkout@v4          # the other source, the whole tree
  with: { repository: opentidehq/opentide, ref: development, path: website/vendor/opentide, persist-credentials: false }
- uses: pnpm/action-setup@v4
  with: { package_json_file: website/package.json }
- uses: actions/setup-node@v4
  with: { node-version: 22, cache: pnpm, cache-dependency-path: website/pnpm-lock.yaml }
- run: pnpm install --frozen-lockfile
  working-directory: website
- run: pnpm check:upstream
  working-directory: website
```

Each `vendor/<repo>` must be a git checkout (its `HEAD` is stamped into
`content/docs/.sync-stamp.json` and compared by `check:docs --worktree`). From opentide the
site reads `docs/` and each `crates/*/Cargo.toml`; check out the whole tree, not a sparse one, so
what it reads later is checked too (without `crates/` the committed crate list is kept, and a
crate change goes unchecked). The checks read no gitlink and no network.

**Changing the checks.** Add or remove a check in `CHECKS` in `scripts/check-upstream.mjs`, and
in the table above. Never list the checks again anywhere else, in this repository or a guard:
the guards call the script, so they follow.

## The changelog

`/changelog/` renders the `CHANGELOG.md` files `pnpm sync:changelogs` copies into
`content/releases/`, and opentide's `docs/usage/releases.md` (synced with the docs), which says
the same releases in fewer words. `lib/changelog.ts` parses them strictly in the sync, where a file
it rejects keeps the committed copy, and skips what it cannot read in a build. `README.md`, "The
changelog", has the format.

## The proofs

`/proofs/` is made from opentide and nothing on it is picked by hand: the statements and the assumptions are the rows
of its `docs/internal/proofs.md`, the parts and their names come from the crates, and the contracts from the nightly's
`verusdoc`. To change a sentence about a proof, change it in opentide. Only the overview's text and its example are
written here; `lib/proofs/example.test.ts` holds the example to what was compiled and checked in `scripts/proofs/example/`.

- `scripts/fetch-proofs.mjs` gets the data, `scripts/proofs/` makes it: `extract.py` reads verusdoc, `resolve.py` finds
  what a word of a contract refers to as the compiler does, `build.py` picks the modules and writes the files.
- The field schemas are the rows of "Field schemas" in opentide's `crates/AGENTS.md`. A schema whose code has no proof is
  marked so, by itself; a new one gets a row there. Data from before that table has no `/proofs/schemas/`.
- `lib/generated/proofs.json` is the nightly the site shows. The hourly sync moves it; never by hand.
- A checkout without the data still builds, with a page that says so: `pnpm check:upstream` relies on it.
- Do not link issues from these pages.

## Design

`DESIGN.md` has the rules of the site's look, motion and words. Read it before changing a page.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
