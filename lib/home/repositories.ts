/** The repositories of opentidehq, in the order they roll past, but for this site's own. `name` is what the banner of
 *  each README writes beside the logo, and `licence` is what its LICENSE file says. */
export const REPOSITORIES = [
  { name: 'CLI and SDK', repository: 'opentide', licence: 'EUPL 1.2', what: 'The CLI, the MCP server, the language server and the SDKs.' },
  { name: 'skills', repository: 'skills', licence: 'EUPL 1.2', what: 'What a coding agent should know before it writes a detection.' },
  { name: 'specifications', repository: 'specifications', licence: 'EUPL 1.2', what: 'What a threat, an objective, a rule and each platform’s block mean.' },
  { name: 'library', repository: 'library', licence: 'EUPL 1.2', what: 'Threats, objectives and rules anyone can reuse.' },
  { name: 'explorer', repository: 'explorer', licence: 'EUPL 1.2', what: 'An app to read a detection library and see its gaps.' },
  { name: 'for VS Code', repository: 'vscode-extension', licence: 'EUPL 1.2', what: 'The workbench for VS Code, Cursor and other editors.' },
] as const;
