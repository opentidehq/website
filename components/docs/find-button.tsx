'use client';

import { openSearch } from '@/components/site/site-frame';
import { SearchIcon } from '@/components/site/icons';

/** The search, as the first thing on the docs' first page. */
export const FindButton = () => (
  <button className="big-find" type="button" onClick={openSearch}>
    <SearchIcon />
    <span>Search the docs</span>
    <kbd>/</kbd>
  </button>
);
