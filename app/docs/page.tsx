import type { Metadata } from 'next';
import Link from 'next/link';
import { DocsTabs } from '@/components/docs/side-nav';
import { FindButton } from '@/components/docs/find-button';
import platforms from '@/lib/home/platforms.json';
import { docsNav } from '@/lib/docs-nav';
import { source } from '@/lib/source';

export const metadata: Metadata = {
  title: 'Docs',
  description: 'Write, check and ship detections with opentide: guides, commands, error codes, the MCP server and the SDKs.',
};

const DOORS = [
  {
    href: '/docs/usage/quickstart/',
    title: 'Try it in five minutes',
    text: 'Install opentide, write one rule, and check it on your machine.',
    code: 'pip install opentide',
  },
  {
    href: '/docs/usage/workflows/agentic-setup/',
    title: 'Set up your agent',
    text: 'Give it the MCP server and the skills, then let it draft.',
    code: 'opentide setup mcp',
  },
  {
    href: '/docs/usage/concepts/object-model/',
    title: 'Learn the model',
    text: 'Threats, objectives and rules, and how an alert leads back to its report.',
    code: 'threat::1.1',
  },
];

const TASKS = [
  {
    title: 'Write',
    links: [
      ['Your first detection', '/docs/usage/tutorial/'],
      ['Threats, objectives and rules', '/docs/usage/concepts/object-model/'],
      ['The everyday workflow', '/docs/usage/workflows/detection-as-code/'],
    ],
  },
  {
    title: 'Check',
    links: [
      ['Validate objects and queries', '/docs/cli/validate/'],
      ['Leave out expected matches', '/docs/usage/concepts/exclusions/'],
      ['Backtest against an alert budget', '/docs/usage/concepts/alert-budgets/'],
    ],
  },
  {
    title: 'Ship',
    links: [
      ['Deploy from CI', '/docs/usage/workflows/ci-cd/'],
      ['Statuses, strategies and tenants', '/docs/usage/concepts/statuses-and-strategies/'],
      ['Find drift', '/docs/cli/drift/'],
    ],
  },
  {
    title: 'Look up',
    links: [
      ['Error codes', '/docs/cli/diagnostics/'],
      ['Commands', '/docs/cli/'],
      ['Configuration', '/docs/usage/configuration/'],
      ['MCP tools', '/docs/mcp/tools/'],
    ],
  },
] as const;

/** A platform's guide, or its spec while the docs have no guide for it. */
const guideOf = (spec: string) => {
  const slug = spec.match(/platforms\/(.+)-\d+\.\d+\/$/)?.[1];
  return (slug && source.getPage(['usage', 'platforms', slug])?.url) ?? spec;
};

export default function Page() {
  const tabs = docsNav(source.getPageTree()).map(({ id, title, url }) => ({ id, title, url, on: false }));
  return (
    <div className="front" data-hero>
      <DocsTabs label="Docs sections" tabs={tabs} />
      <div className="dhero">
        <div className="wrap">
          <h1>What do you want to do?</h1>
          <FindButton />
          <p>
            Try{' '}
            <Link href="/docs/cli/diagnostics/kql_type_mismatch/">
              <code>kql_type_mismatch</code>
            </Link>
            ,{' '}
            <Link href="/docs/cli/validate/">
              <code>validate --strict</code>
            </Link>{' '}
            or <Link href="/docs/specifications/specs/platforms/sentinel-1.0/">Sentinel</Link>
          </p>
          <div className="doors">
            {DOORS.map(({ href, title, text, code }) => (
              <Link key={href} className="door" href={href}>
                <b>{title}</b>
                <span>{text}</span>
                <code>{code}</code>
              </Link>
            ))}
          </div>
        </div>
      </div>
      <div className="wrap dhome">
        <div className="tasks">
          {TASKS.map(({ title, links }) => (
            <div key={title}>
              <h2>{title}</h2>
              {links.map(([name, href]) => (
                <Link key={href} href={href}>
                  {name}
                </Link>
              ))}
            </div>
          ))}
        </div>
        <h2 id="platforms" className="big">
          Your platform
        </h2>
        <p className="lead">
          Connect it, write rules for it, and see what opentide checks there. <Link href="/docs/usage/concepts/platforms/">Compare platforms</Link>
        </p>
        <div className="pgrid">
          {platforms.map(({ k, n, i, lang, doc }) => (
            <Link key={k} href={guideOf(doc)}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a small static logo; the export has no image optimiser */}
              <img src={`/icons/platforms/${i}`} alt="" width={28} height={28} loading="lazy" />
              <b>{n}</b>
              <span>{lang}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
