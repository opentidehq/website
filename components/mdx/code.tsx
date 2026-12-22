'use client';

import { type ComponentProps, useRef } from 'react';
import { copyText } from '@/lib/site/toast';

/** A code block: black, in the site's one theme, with a button that copies it. */
export function Pre({ title, icon: _icon, children, style: _style, ...props }: ComponentProps<'pre'> & { icon?: unknown }) {
  const pre = useRef<HTMLPreElement>(null);
  return (
    <figure className="code">
      {title && <figcaption>{title}</figcaption>}
      <pre ref={pre} {...props} tabIndex={0}>
        {children}
      </pre>
      <button type="button" className="copy" onClick={() => void copyText(pre.current?.textContent ?? '')}>
        Copy
      </button>
    </figure>
  );
}
