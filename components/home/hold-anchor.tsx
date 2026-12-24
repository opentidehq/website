'use client';

import { useEffect } from 'react';

const TAKES_OVER = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Keeps an address such as `/#language-server` on its section, or on a part of one (`/#editors`). The sections above it fill in when
 * their scripts load, after the browser has scrolled, and push it down. The page follows until the
 * reader moves, or for eight seconds.
 */
export function HoldAnchor() {
  useEffect(() => {
    const section = document.getElementById(location.hash.slice(1));
    const page = section?.closest('.home');
    if (!section || !page) return;

    const follow = new ResizeObserver(() => section.scrollIntoView({ behavior: 'instant' }));
    const release = () => {
      follow.disconnect();
      clearTimeout(timer);
      for (const event of TAKES_OVER) removeEventListener(event, release);
    };
    const timer = setTimeout(release, 8000);
    for (const event of TAKES_OVER) addEventListener(event, release, { passive: true });
    follow.observe(page);
    return release;
  }, []);

  return null;
}
