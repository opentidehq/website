import Link from 'next/link';

type MovedProps = {
  to: string;
  name: string;
  /** Anchors of the old releases pages, and the version each one is now. */
  anchors?: { project: string; versions: Record<string, string> };
};

/** Runs in the page, so it is written as text: go to the new address and take the anchor along. */
const go = ({ to, anchors }: MovedProps) =>
  anchors
    ? `(function(a){var h=location.hash.slice(1),v=a.versions[(h.match(/^v[\\d-]*\\d|^\\d+(?=--)/)||[])[0]];location.replace(v?'/changelog/#'+a.project+'-'+v:${JSON.stringify(to)})})(${JSON.stringify(anchors)})`
    : `location.replace(${JSON.stringify(to)}${to.includes('#') ? '' : '+location.hash'})`;

/**
 * A page whose address changed. The site is files on GitHub Pages, which cannot answer with a
 * redirect, so the old address holds a page that goes to the new one, with or without JavaScript.
 */
export function Moved(props: MovedProps) {
  const { to, name } = props;
  return (
    <div className="wrap moved">
      {/* React lifts this into the head. */}
      <meta httpEquiv="refresh" content={`1; url=${to}`} />
      <script dangerouslySetInnerHTML={{ __html: go(props) }} />
      <h1>This page moved.</h1>
      <p className="lead">
        It is now <Link href={to}>{name}</Link>.
      </p>
    </div>
  );
}

export const movedMetadata = (to: string, title: string) => ({
  title,
  robots: { index: false, follow: true },
  alternates: { canonical: to },
});
