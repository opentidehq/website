'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';

/** A page of the proofs. What it says is written in the build; `lib/motion/proofs.js` plays its figures and opens its contracts. */
export function ProofsPage({ version, front, children }: { version: string; front?: boolean; children: ReactNode }) {
  const page = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void import('@/lib/motion/proofs').then(({ mountProofs }) => {
      if (!gone && page.current) stop = mountProofs(page.current, (href: string) => router.push(href));
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [router]);

  return (
    <div ref={page} className={front ? 'front' : undefined} data-hero={front ? '' : undefined} data-version={version}>
      {children}
    </div>
  );
}
