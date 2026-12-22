import Link from 'next/link';
import { AGENT_NEEDS } from '@/lib/landing/agent-needs';
import { source } from '@/lib/source';
import { Table } from '../mdx/parts';

const LAYERS = [
  { name: 'Specifications', role: 'the contract', text: 'What a threat, an objective and a rule must contain, and which words they may use.' },
  { name: 'opentide', role: 'the package you pin', text: 'CLI, Python SDK and MCP server in one package that implements the contract.' },
  { name: 'Your detection repo', role: 'the source of truth', text: 'Threats, objectives and rules as YAML, in your git, with your reviews.' },
];

export const SpecStack = () => (
  <ol className="bl-stack">
    {LAYERS.map(({ name, role, text }) => (
      <li key={name}>
        <b>{name}</b>
        <span>{role}</span>
        <span>{text}</span>
      </li>
    ))}
  </ol>
);

const Road = ({ stops, three }: { stops: [name: string, text: string][]; three?: boolean }) => (
  <ol className={three ? 'bl-road three' : 'bl-road'}>
    {stops.map(([name, text]) => (
      <li key={name}>
        <b>{name}</b>
        <span>{text}</span>
      </li>
    ))}
  </ol>
);

export const NorthStar = () => (
  <Road
    stops={[
      ['Intel lands', 'an advisory, a report'],
      ['Agent drafts', 'threat, objective, rule'],
      ['opentide checks', 'schema and query'],
      ['Pull request', 'branch, diff, CI'],
      ['Staging', 'from the pull request'],
      ['Human review', 'a person approves'],
      ['Production', 'on merge'],
    ]}
  />
);

export const CutoverTimeline = () => (
  <Road
    three
    stops={[
      ['Package on PyPI', 'CLI, MCP and SDK in one package.'],
      ['Old tree archived', 'Pinned checkouts keep resolving.'],
      ['Four-week window', 'Bugs, docs and migration questions.'],
    ]}
  />
);

/**
 * The RFCs still in draft, newest first, read from the synced specifications. An RFC leaves this
 * list in the sync that brings its acceptance, so the list cannot go on naming work that shipped.
 */
export function Roadmap() {
  const drafts = source
    .getPages()
    .filter(({ data }) => data.rfc && data.status === 'draft')
    .sort((a, b) => (b.data.rfc ?? '').localeCompare(a.data.rfc ?? ''));
  return (
    <ul className="bl-rfc">
      {drafts.map(({ url, data }) => (
        <li key={url}>
          <Link href={url}>
            <span>RFC {data.rfc}</span>
            <b>{data.title.replace(/^RFC \d+: /, '')}</b>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const AgentNeeds = () => (
  <Table>
    <thead>
      <tr>
        <th>What an agent needs</th>
        <th>Submodule era</th>
        <th>opentide</th>
      </tr>
    </thead>
    <tbody>
      {AGENT_NEEDS.map(({ need, before, now }) => (
        <tr key={need}>
          <td>
            <strong>{need}</strong>
          </td>
          <td>{before}</td>
          <td>{now}</td>
        </tr>
      ))}
    </tbody>
  </Table>
);

const BEFORE = `detection-repo/
  CoreTide/          submodule @ 8f3a1c2
    Engines/
    Orchestration/
      validate.py
  objects/
    threats/
    objectives/
    rules/`;
const AFTER = `detection-repo/
  objects/
    threats/
    objectives/
    rules/
  requirements.txt   opentide`;

export const ThenNow = () => (
  <div className="bl-two">
    {[
      ['Submodule', BEFORE],
      ['Package', AFTER],
    ].map(([name, tree]) => (
      <div key={name}>
        <h4>{name}</h4>
        <figure className="code">
          <pre tabIndex={0}>{tree}</pre>
        </figure>
      </div>
    ))}
  </div>
);
