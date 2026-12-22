/** What someone pastes to their coding agent. Commands in backquotes stand out where it is shown. */
export const agentPrompt = `Read https://opentide.org/llms.txt and install opentide with \`pip install opentide\`.
Set this repository up with \`opentide setup\`, then draft a detection for a stolen CI key.
Run \`opentide --json validate --strict\` until it passes. Show me the plan from \`opentide deploy --dry-run\`. Do not deploy.`;
