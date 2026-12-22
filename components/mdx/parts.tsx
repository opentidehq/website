import Link from 'fumadocs-core/link';
import type { ComponentProps, ReactNode } from 'react';

const NOTES: Record<string, string> = { info: 'info', warn: 'warn', warning: 'warn', error: 'error', success: 'info', idea: 'info' };

export const Callout = ({ type = 'info', title, children }: { type?: string; title?: ReactNode; children?: ReactNode }) => (
  <aside className="note" data-type={NOTES[type] ?? 'info'}>
    {title && <b>{title}</b>}
    {children}
  </aside>
);

export const Cards = ({ children }: { children?: ReactNode }) => <div className="cards">{children}</div>;

type CardProps = { href?: string; title: ReactNode; description?: ReactNode; children?: ReactNode; icon?: unknown };
export function Card({ href, title, description, children }: CardProps) {
  const text = description ?? children;
  const content = (
    <>
      <b>{title}</b>
      {text && <span>{text}</span>}
    </>
  );
  return href ? (
    <Link className="card" data-card href={href}>
      {content}
    </Link>
  ) : (
    <div className="card" data-card>
      {content}
    </div>
  );
}

export const Steps = ({ children }: { children?: ReactNode }) => <div className="steps">{children}</div>;
export const Step = ({ children }: { children?: ReactNode }) => <div className="step">{children}</div>;

export const Table = (props: ComponentProps<'table'>) => (
  <div className="tw">
    <table {...props} />
  </div>
);

export function heading(Tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') {
  return function Heading({ id, children, ...props }: ComponentProps<'h2'>) {
    return (
      <Tag id={id} {...props}>
        {id ? (
          <a className="anchor" href={`#${id}`}>
            {children}
          </a>
        ) : (
          children
        )}
      </Tag>
    );
  };
}

/** Anything a reader looks at or plays with inside a post. `wide` lets it out of the text's column. */
export const Figure = ({ caption, wide, children }: { caption?: ReactNode; wide?: boolean; children: ReactNode }) => (
  <figure className="fig" data-wide={wide ? '' : undefined}>
    {children}
    {caption && <figcaption>{caption}</figcaption>}
  </figure>
);
