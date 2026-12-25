'use client';

import { useRef } from 'react';
import { Controls } from '../figure';
import { usePlay } from './play';
import styles from './post.module.css';

const LAYERS = [
  { name: 'logos', does: 'cuts the text into words', gives: ['SigninLogs', '|', 'where', 'Acounts', '>', '20'] },
  { name: 'Our grammar', does: 'groups the words, by hand-written rules, even when some are missing', gives: ['table', 'where', 'comparison'] },
  { name: 'rowan', does: 'holds the result as a tree that keeps every character', gives: ['query', 'where', 'Acounts > 20'] },
  { name: 'ungrammar', does: 'gives every part of the tree a Rust type', gives: ['WhereOperator', '.predicate()', 'Expr'] },
  { name: 'Our one walk', does: 'finds the colours and the mistakes', gives: ['Acounts', 'Accounts'] },
  { name: 'lsp-server', does: 'speaks to your editor', gives: ['VS Code', 'Neovim', 'browser'] },
];
const EACH = 1.5;
const ENDS = LAYERS.map((_, i) => 0.8 + EACH * (i + 1));

/** What each layer hands to the next, for one small query. */
export function Stack() {
  const root = useRef<HTMLDivElement>(null);
  const play = usePlay(root, ENDS);
  return (
    <div className={styles.code} ref={root}>
      <p className={styles.query}>SigninLogs | where Acounts &gt; 20</p>
      <ol className={styles.layers}>
        {LAYERS.map(({ name, does, gives }, i) => {
          const from = 0.8 + i * EACH;
          return (
            <li key={name} data-on={play.at > from || undefined}>
              <p>
                <b>{name}</b> {does}
              </p>
              <p>
                {gives.map((piece, n) => (
                  <span key={n} data-on={play.at > from + 0.25 + n * 0.12 || undefined} data-tone={name === 'Our one walk' ? (n ? 'good' : 'bad') : undefined}>
                    {piece}
                  </span>
                ))}
              </p>
            </li>
          );
        })}
      </ol>
      <Controls player={play} />
    </div>
  );
}
