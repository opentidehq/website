import Link from 'next/link';
import type { Spec } from '@/lib/specs';

/** What a spec is, before its text: the version, the schema it defines and whether it binds. */
export const SpecFacts = ({ spec }: { spec: Spec }) => (
  <aside className="facts" aria-label="About this spec">
    <dl>
      {spec.version && (
        <div>
          <dt>Version</dt>
          <dd>
            <b>{spec.version}</b>
          </dd>
        </div>
      )}
      {spec.schema && (
        <div>
          <dt>Schema</dt>
          <dd>
            <code>{spec.schema}</code>
          </dd>
        </div>
      )}
      {spec.status && (
        <div>
          <dt>Status</dt>
          <dd>
            <span className="status" data-status={spec.status}>
              {spec.status.charAt(0).toUpperCase() + spec.status.slice(1)}
            </span>
          </dd>
        </div>
      )}
    </dl>
  </aside>
);

/** The specs around one: those it leans on, and those that lean on it. */
export function SpecLinks({ spec, specs }: { spec: Spec; specs: Spec[] }) {
  const lists = [
    { title: 'Leans on', urls: spec.cites },
    { title: 'Used by', urls: spec.citedBy },
  ].filter(({ urls }) => urls.length > 0);
  if (lists.length === 0) return null;
  return (
    <div className="kin">
      {lists.map(({ title, urls }) => (
        <section key={title}>
          <h2>{title}</h2>
          {urls.map((url) => (
            <Link key={url} href={url} prefetch={false}>
              {specs.find((other) => other.url === url)?.name}
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}
