'use client';

import { useEffect } from 'react';

/** Takes a link to a heading that is now on another page to where it went. */
export function MovedAnchors({ to }: { to: Record<string, string> }) {
  useEffect(() => {
    const follow = () => {
      const { hash } = window.location;
      const anchor = decodeURIComponent(hash.slice(1));
      if (Object.hasOwn(to, anchor)) window.location.replace(to[anchor]);
    };
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [to]);
  return null;
}
