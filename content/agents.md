# opentide

> Agentic detection engineering at machine speed, open source. Threats, objectives and rules are YAML files that link to each other by UUID. opentide checks them offline and deploys the rules to the platforms a team runs.

## Do this

1. Install: `pip install opentide`
2. If there is no `.opentide/` folder: `opentide setup --yes --org "<organisation>" --platform <platform>`
3. Look before you draft: the MCP tool `search`, or `opentide --json info rules`
4. Scaffold: `opentide new threat`, `opentide new objective`, `opentide new rule --platform <platform> --objective <uuid>`
5. Check: `opentide --json validate --strict`. Repeat until `ok` is `true`.
6. Preview: `opentide deploy --dry-run --strategy PREVIEW --all`. Show the plan to the person you work for.

## Read the result

- Exit codes: `0` success, `1` failure, `2` usage error or could not run, `3` partial share.
- `failure.code` says why a run failed. Branch on it, not on the message.
- `issues[].fix`: apply it when `safe` is `true`. Decide the others yourself, or ask.
- `next_actions` lists the commands worth running next.
- `opentide explain <code>` prints the cause and the fix of any code.

## Stop here

The steps above need no approval, so do them without waiting. Bring one finished change to the person you work for, not a question at every step.

People review, merge and run real deployments. `deploy_rule` previews unless a call sets `dry_run: false`. `run_query` and `backtest_rule` refuse without `live: true`.

## Connect

```bash
opentide setup mcp --claude-code --yes      # writes .mcp.json
opentide setup skills --claude-code --yes   # writes CLAUDE.md and the skills
```

Other agents have flags of their own: `opentide setup mcp --help`.

For the person's editor: `code --install-extension opentide.opentide-vscode` in VS Code, or `opentidehq.opentide` from Open VSX in Cursor, Windsurf, VSCodium and Kiro. A `.vsix` is on every [release](https://github.com/opentidehq/vscode-extension/releases/latest).

## Read more

- [Quickstart](/docs/usage/quickstart.md)
- [opentide validate](/docs/cli/validate.md)
- [Every error code](/docs/cli/diagnostics.md), or one of them: `/docs/cli/diagnostics/<code>.md`
- [Changelog](/changelog.md)
- [Every page](/llms.txt)
