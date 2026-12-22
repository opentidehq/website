import Link from 'next/link';

/**
 * A page whose address changed. The site is files on GitHub Pages, which cannot answer with a
 * redirect, so the old address holds a page that goes to the new one, with or without JavaScript.
 */
export function Moved({ to, name }: { to: string; name: string }) {
  return (
    <div className="wrap moved">
      {/* React lifts this into the head. */}
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <script dangerouslySetInnerHTML={{ __html: `location.replace(${JSON.stringify(to)}+location.hash)` }} />
      <h1>This page moved.</h1>
      <p className="lead">
        It is now <Link href={to}>{name}</Link>.
      </p>
    </div>
  );
}

export const movedMetadata = (to: string, title: string) => ({ title, robots: { index: false, follow: true }, alternates: { canonical: to } });
