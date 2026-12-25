'use client';

import { useEffect, useRef } from 'react';
import { loadPlayer } from './player';

/** One page of a deck as a still picture, drawn when it comes near the screen. */
export function DeckPicture({ player, slug, page = 1 }: { player: string; slug: string; page?: number }) {
  const host = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const gone = new AbortController();
    let remove: (() => void) | undefined;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        loadPlayer(player)
          .then(({ picture }) => picture(el, { slug, page, signal: gone.signal }))
          .then((done) => {
            if (gone.signal.aborted) done();
            else remove = done;
          })
          .catch(() => {
            // The plain blue box stays, and the words beside it say what it is.
          });
      },
      { rootMargin: '300px' },
    );
    near.observe(el);
    return () => {
      gone.abort();
      near.disconnect();
      remove?.();
    };
  }, [player, slug, page]);
  return <span className="pr-pic" ref={host} aria-hidden="true" inert />;
}
