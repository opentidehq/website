import Link from 'fumadocs-core/link';
import { RfcStatus } from '@/components/docs/rfc-status';
import { displayFieldParts, fieldIsWide, parseBannerData, safeHref, type RfcSegment } from '@/lib/rfc';

const RichText = ({ parts }: { parts: RfcSegment[] }) =>
  parts.map((part, index) => {
    const href = part.kind === 'link' ? safeHref(part.href) : undefined;
    return href ? (
      <Link key={index} href={href}>
        {part.text}
      </Link>
    ) : (
      <span key={index}>{part.text}</span>
    );
  });

/** Where an RFC stands, and what its header says about it. */
export function RfcBanner({ entry }: { entry: string }) {
  const data = parseBannerData(entry);
  if (!data) return null;
  return (
    <aside className="facts" data-rfc-banner data-rfc-status={data.status} aria-label={`RFC ${data.number} status`}>
      <p>
        <RfcStatus status={data.status} />
        {data.note}
      </p>
      <dl>
        {data.fields.map((field) => {
          const parts = displayFieldParts(field.label, field.parts);
          return (
            <div key={field.label} data-wide={fieldIsWide(field.label, parts) ? '' : undefined}>
              <dt>{field.label}</dt>
              <dd>
                <RichText parts={parts} />
              </dd>
            </div>
          );
        })}
      </dl>
    </aside>
  );
}
