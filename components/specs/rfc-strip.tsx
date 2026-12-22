'use client';

import Link from 'next/link';
import { useState } from 'react';
import { RfcStatus } from '@/components/docs/rfc-status';
import type { Rfc } from '@/lib/specs';

/** Every RFC as one square, in the order they were numbered. The one under the pointer says what it is. */
export function RfcStrip({ rfcs }: { rfcs: Rfc[] }) {
  const [active, setActive] = useState(rfcs.at(-1));
  return (
    <div className="strip">
      <div className="strip-row">
        {rfcs.map((rfc) => (
          <Link
            key={rfc.url}
            href={rfc.url}
            prefetch={false}
            data-rfc-status={rfc.status}
            data-on={rfc.url === active?.url ? '' : undefined}
            aria-label={`RFC ${rfc.number}: ${rfc.name}, ${rfc.status}`}
            onPointerEnter={() => setActive(rfc)}
            onFocus={() => setActive(rfc)}
          >
            {rfc.number.slice(2)}
          </Link>
        ))}
      </div>
      {active && (
        <div className="strip-say">
          <span className="num">{active.number}</span>
          <div>
            <b>{active.name}</b>
            <p>{active.text}</p>
          </div>
          <RfcStatus status={active.status} />
        </div>
      )}
    </div>
  );
}
