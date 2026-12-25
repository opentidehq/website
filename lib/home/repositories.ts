/** The repositories of opentidehq, in the order they roll past. `name` is what the banner of each README writes beside the logo. */
export const REPOSITORIES = [
  { name: 'CLI and SDK', repository: 'opentide', what: 'The CLI, the MCP server, the language server and the SDKs.' },
  { name: 'skills', repository: 'skills', what: 'What a coding agent should know before it writes a detection.' },
  { name: 'specifications', repository: 'specifications', what: 'What a threat, an objective, a rule and each platform’s block mean.' },
  { name: 'library', repository: 'library', what: 'Threats, objectives and rules anyone can reuse.' },
  { name: 'explorer', repository: 'explorer', what: 'An app to read a detection library and see its gaps.' },
  { name: 'for VS Code', repository: 'vscode-extension', what: 'The workbench for VS Code, Cursor and other editors.' },
  { name: 'website', repository: 'website', what: 'This site: the docs, the blog and the changelog.' },
] as const;
