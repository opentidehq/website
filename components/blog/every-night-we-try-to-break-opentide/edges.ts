/**
 * Five things a live tenant did that opentide's code did not expect. Each is an
 * issue of opentidehq/opentide, and the shape is a drawing: `at` is where the
 * edge sits along the line (0 to 1), `half` half its width, and `shape` how far
 * the surface is off the documented line at even steps across it (1 is deepest).
 */
export interface Edge {
  issue: number;
  name: string;
  sent: string;
  answered: string;
  /** The part of the answer that nobody expected. */
  odd: string;
  assumed: string;
  did: string;
  now: string;
  at: number;
  half: number;
  shape: readonly number[];
}

export const EDGES: readonly Edge[] = [
  {
    issue: 3449,
    name: 'A new name',
    sent: 'PUT /api/secure/rules/42\n{ "name": "New name", … }',
    answered: '200 OK\n{ "name": "Old name", … }',
    odd: '"Old name"',
    assumed: 'Sending a Sysdig rule with a new name renames it.',
    did: 'It answers 200 and keeps the old name. The policies then look for a rule that does not exist.',
    now: 'opentide creates the new rule, moves it into the policies, and only then deletes the old one. A test makes each step fail in turn.',
    at: 0.11,
    half: 0.035,
    shape: [0, 0, 0.55, 0.55, 0.55, 0, 0],
  },
  {
    issue: 3446,
    name: 'One underscore',
    sent: 'POST /api/secure/rules\n{ "source": "aws_cloudtrail", … }',
    answered: '200 OK',
    odd: '200 OK',
    assumed: 'Sysdig calls its CloudTrail source what Falco’s own plugin calls it.',
    did: 'Sysdig calls it awscloudtrail. It takes the other name with a 200, hides the rule from the list, and never runs it.',
    now: 'opentide knows the sources Sysdig runs. It refuses this one before anything is sent, and suggests the right name.',
    at: 0.31,
    half: 0.028,
    shape: [0, -0.35, 0.9, -0.2, 0],
  },
  {
    issue: 4193,
    name: 'A polite no',
    sent: 'POST /api/data/threat_intelligence/SigmaRule/\n{ "content": "…", … }',
    answered: '200 OK\n{ "status": [{ "status": false, … }] }',
    odd: '"status": false',
    assumed: 'When HarfangLab answers 200, the rule is stored.',
    did: 'It also answers 200 when it refuses a rule. opentide said “deployed”, and there was no rule.',
    now: 'opentide says “deployed” only when the answer says the rule was stored. That decision is now proved.',
    at: 0.5,
    half: 0.04,
    shape: [0, 0.3, 0.75, 1, 0.4, 0.55, 0],
  },
  {
    issue: 4194,
    name: 'Another id',
    sent: 'DELETE /api/data/threat_intelligence/YaraFile/<our id>/',
    answered: '404 Not Found',
    odd: '404 Not Found',
    assumed: 'A YARA file keeps the id we send with it.',
    did: 'HarfangLab gives it an id of its own. opentide deleted by ours, got a 404, and said “already gone”. The file was still live.',
    now: 'opentide keeps the id the tenant gives. A 404 alone no longer counts as gone.',
    at: 0.7,
    half: 0.03,
    shape: [0, 0, -0.6, -0.6, 0, 0],
  },
  {
    issue: 3410,
    name: 'Someone was faster',
    sent: 'PUT /api/v2/security_monitoring/rules/<id>\n{ "version": 4, … }',
    answered: '409 Conflict\n{ "error": {\n  "code": "ConcurrentModification", … } }',
    odd: '409 Conflict',
    assumed: 'If somebody edits a Datadog rule while we deploy it, the answer is a 401.',
    did: 'It is a 409. opentide reported a failed request, and not that somebody had edited the rule.',
    now: 'The mock server answers 409 too, and opentide says what happened.',
    at: 0.89,
    half: 0.032,
    shape: [0, 0.35, 0, 0.8, 0.1, 0],
  },
];

/** How far the surface is off the documented line at `x` (0 to 1): 0 almost everywhere. */
export function offAt(x: number): number {
  for (const { at, half, shape } of EDGES) {
    const u = (x - (at - half)) / (2 * half);
    if (u <= 0 || u >= 1) continue;
    const place = u * (shape.length - 1);
    const i = Math.floor(place);
    return shape[i] + (shape[i + 1] - shape[i]) * (place - i);
  }
  return 0;
}

/** The edge that `x` is on, or within `slack` of. */
export function edgeAt(x: number, slack = 0): number | null {
  const found = EDGES.findIndex(({ at, half }) => Math.abs(x - at) < half + slack);
  return found < 0 ? null : found;
}
