import type { ReactNode } from 'react';
import { DocsTabs } from '@/components/docs/side-nav';
import { SearchIcon } from '@/components/site/icons';
import { getProofs } from '@/lib/proofs/data';
import type { Index } from '@/lib/proofs/types';
import { ProofsPage } from './proofs-page';

const TABS = [
  { id: 'overview', title: 'Overview', url: '/proofs/' },
  { id: 'list', title: 'Proofs', url: '/proofs/list/' },
  { id: 'contracts', title: 'Contracts', url: '/proofs/contracts/' },
  { id: 'assumptions', title: 'Assumptions', url: '/proofs/assumptions/' },
] as const;

type FrameProps = { tab: (typeof TABS)[number]['id']; front?: boolean; children: (index: Index) => ReactNode };

/** The tabs over a page of the proofs, and the page, or a word on why there is none in this checkout. */
export function Frame({ tab, front, children }: FrameProps) {
  const index = getProofs();
  return (
    <ProofsPage version={index?.sha.slice(0, 8) ?? ''} front={front && index !== null}>
      <DocsTabs label="Proofs" tabs={TABS.map((one) => ({ ...one, on: one.id === tab }))} />
      {index ? (
        children(index)
      ) : (
        <div className="wrap solo">
          <article className="doc">
            <h1>The proofs are not in this build</h1>
            <p className="lead">
              They come from opentide’s nightly run. <code>pnpm fetch:proofs</code> gets them.
            </p>
          </article>
        </div>
      )}
    </ProofsPage>
  );
}

/** HTML from `lib/proofs/html.ts`, whose text is escaped there or in scripts/proofs/build.py. */
export const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export const Menu = ({ html, label, className }: { html: string; label: string; className: string }) => (
  <nav className={`side ${className}`} aria-label={label} dangerouslySetInnerHTML={{ __html: html }} />
);

export const Find = ({ label }: { label: string }) => (
  <label className="codes-find">
    <SearchIcon />
    <span className="vh">{label}</span>
    <input type="search" placeholder={label} autoComplete="off" autoCapitalize="none" spellCheck={false} />
  </label>
);
