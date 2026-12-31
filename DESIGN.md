# Design

One system for the home page, the docs, the specifications, the blog and the changelog. The rules
below are the owner's, made over thirteen versions of a prototype.

## Look

- **Three colours.** Reflex Blue `#001489`, yellow `#ffcc00`, white. No dark mode. Red is for
  threats and what breaks (`#ff6b5e` on blue, `#e5352b` on white); yellow is for what was caught.
- **Flat.** No gradients, glows or soft shadows. The one exception is the frosted glass behind the
  home page's headline.
- **Code is black**, everywhere, with rich colours from opentide's own highlighter
  (`lib/mdx/grammars`, `lib/site/tint.ts`, and the language server itself on the home page).
- **Geist** for text, **JetBrains Mono** for code. Large type, set tight.
- **Small, even corners** (`--s` 4px, `--k` 8px, `--r` 12px). Neither sharp nor pill-shaped.
- Serious, stable, approachable. Never cartoony: no thick 3D, no icons that stand in for an idea.

Tokens are at the top of `styles/base.css`. Each area has one more file (`home`, `docs`, `specs`,
`blog`, `changelog`), whose rules sit under one class, and `prose.css` styles what MDX renders.
There is no utility framework.

## Motion

- Water is the motif: security events are a current, drawn as particles (`lib/motion/stream.js`).
  Threats are particles that happen to go in circles, not objects. They appear in the large
  animations only.
- Motion explains something or answers the pointer. Nothing takes over the scroll.
  The drum of repositories (`lib/motion/roller.js`) follows the wheel only once the pointer has moved on
  it, and gives it back to the page after one turn.
- A module in `lib/motion/` exports `mountX(root)`, which returns what stops it. It takes its
  listeners, observers, frames and timers from `scope()`, so nothing outlives the page.
- Everything has a still state for `prefers-reduced-motion`, and stops off screen.
- The Human/Agent switch streams the page's Markdown in. No reveal shapes, no scan lines.

## Words

- Plain sentences. Say opentide, the CLI, the SDK or the MCP server, never "the engine".
- **No number without a source.** "Attackers keep getting faster" is a picture, with no figures.
- Machine speed is the point, and people are above the loop, not a step in it. Say what waits for a person
  today (the merge) and what has not shipped yet. `PRODUCT.md`, "Positioning", defines the terms.
- Never count the platforms. Do not lead with what a platform lacks.
- Examples are current attacks and whole, real files. `pnpm verify:home` runs them through opentide.
- The coding agent on the home page is a generic one.

## Pages

- **Where you are** is said beside the logo: `opentide docs`, `opentide specifications`, `opentide blog`,
  `opentide changelog`, `opentide presentations`, the name bold and the section regular. The section is a link to its first page,
  and its tab leaves the header, so no name is there twice. Below 940px the section goes under the name.
- **First pages** never repeat the section as their title: each says what the page is for ("What do you
  want to do?", "Catch up with the tide.").
- **Header:** Docs, Specifications, Proofs, Blog, Changelog, Presentations, Library (opens in a new window, with a note on
  hover), Human/Agent, search, then GitHub, PyPI and crates.io, which widen on hover to show the
  latest version. Below 760px the links are in the menu.
- **Docs:** five tabs by what someone came to do, mapped in `lib/docs-nav.ts`. A page upstream
  adds shows up without a change here.
- **Specifications:** a site of its own, opened by a map of which specification cites which.
- **Proofs:** four tabs, from a plain sentence down to the code. No single proof stands on a first page as the
  example of all: the overview shows every part. What we prove is blue and what we assume is yellow.
- **Drop-downs** are ours, never the browser's: `lib/motion/picker.js`.
- **Presentations:** decks written with open-slide in opentidehq/presentations, played by its own transitions
  in a viewer of ours. The deck is the page; the arrows turn it, and only full screen takes the other keys.
- **Changelog:** one page for every project; each stroke of the water is one change.
