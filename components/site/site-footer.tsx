'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { footerColumns } from '@/lib/site/links';
import { WORD } from './icons';

const isPage = (href: string) => href.startsWith('/') && href.endsWith('/');

export function SiteFooter() {
  const word = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = word.current;
    if (!box) return;
    let stop: (() => void) | undefined;
    let left = false;
    // The water is only fetched by a reader who comes near it.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        void import('@/lib/motion/word').then(({ mountWord }) => {
          if (!left) stop = mountWord(box);
        });
      },
      { rootMargin: '600px' },
    );
    near.observe(box);
    return () => {
      left = true;
      near.disconnect();
      stop?.();
    };
  }, []);

  return (
    <footer className="foot">
      <div className="wrap">
        <div className="cols">
          {footerColumns.map(({ title, links }) => (
            <div key={title}>
              <h4>{title}</h4>
              <ul>
                {links.map(({ label, href }) => (
                  <li key={href}>
                    {isPage(href) ? (
                      <Link href={href}>{label}</Link>
                    ) : (
                      <a href={href} {...(href.startsWith('/') ? {} : { target: '_blank', rel: 'noopener' })}>
                        {label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="vessel" ref={word} role="img" aria-label="opentide">
          <svg className="word" viewBox={WORD.viewBox} aria-hidden="true">
            {WORD.paths.map((path) => (
              <path key={path} d={path} />
            ))}
          </svg>
          <canvas aria-hidden="true" />
        </div>
      </div>
    </footer>
  );
}
