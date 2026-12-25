'use client';

import { type MouseEvent, type TouchEvent, useCallback, useEffect, useRef, useState } from 'react';
import { copyText } from '@/lib/site/toast';
import { DeckPicture } from './picture';
import { type Controls, loadPlayer, type Position } from './player';

type Props = { slug: string; title: string; player: string; pdf: string; pages: readonly string[] };

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" {...stroke}>
    <path d={d} />
  </svg>
);
const BACK = 'M15 5l-7 7 7 7';
const ON = 'M9 5l7 7-7 7';
const GRID = 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z';
const GROW = 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5';
const SHRINK = 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5';

/** What a page can hold that answers a click itself. */
const OWN_CLICK = 'a, button, input, select, textarea, label, summary, [role="button"], [data-osd-interactive]';
const IDLE_MS = 2400;

const pageInAddress = () => Number(/^#(\d{1,3})$/.exec(location.hash)?.[1] ?? 1);

/** A presentation: the deck, and what turns its pages. Read in the page, or on the whole screen. */
export function Viewer({ slug, title, player, pdf, pages }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const all = useRef<HTMLDialogElement>(null);
  const controls = useRef<Controls | null>(null);
  const [at, setAt] = useState<Position | null>(null);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [overview, setOverview] = useState(false);
  const page = at?.page ?? 1;
  const first = !!at && at.page === 1 && at.step === 0;
  const last = !!at && at.page === at.pages && at.step === at.steps;

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    const gone = new AbortController();
    let mounted: Controls | null = null;
    const fail = () => {
      if (!gone.signal.aborted) setFailed(true);
    };
    loadPlayer(player)
      .then(({ mount }) => mount(host, { slug, page: pageInAddress(), onChange: setAt, onError: fail, signal: gone.signal }))
      .then((made) => {
        mounted = made;
        if (gone.signal.aborted) made?.destroy();
        else controls.current = made;
      })
      .catch(fail);
    return () => {
      gone.abort();
      controls.current = null;
      mounted?.destroy();
    };
  }, [player, slug]);

  // The address names the page, so that any page can be linked to; turning pages adds no history.
  useEffect(() => {
    if (!at || pageInAddress() === at.page) return;
    history.replaceState(history.state, '', at.page === 1 ? location.pathname : `#${at.page}`);
  }, [at]);
  useEffect(() => {
    const follow = () => {
      controls.current?.goTo(pageInAddress());
      // The list of pages is under the deck: bring the deck back into sight.
      stage.current?.parentElement?.scrollIntoView({ block: 'nearest' });
    };
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);

  const leave = useCallback(() => {
    setFull(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);
  // An iPhone gives no element the whole screen, so the viewer covers the page either way.
  const enter = useCallback(() => {
    setFull(true);
    void box.current?.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  useEffect(() => {
    if (!full) return;
    document.body.style.overflow = 'hidden';
    let timer: ReturnType<typeof setTimeout>;
    const awake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), IDLE_MS);
    };
    awake();
    const events = ['pointermove', 'pointerdown', 'focusin'] as const;
    for (const event of events) addEventListener(event, awake);
    return () => {
      document.body.style.overflow = '';
      clearTimeout(timer);
      setIdle(false);
      for (const event of events) removeEventListener(event, awake);
    };
  }, [full]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as Element | null;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // Not while someone types, picks a page, or reads the page as an agent does.
      if (target?.closest('input, textarea, select, [contenteditable], dialog, [role="dialog"]') || !stage.current?.offsetParent) return;
      const { key: name } = event;
      const press = name === ' ' && target?.closest('button, a');
      let turn: (() => void) | undefined;
      if (name === 'ArrowRight') turn = () => controls.current?.next();
      else if (name === 'ArrowLeft') turn = () => controls.current?.previous();
      else if (name === 'f' || name === 'F') turn = full ? leave : enter;
      else if (full && !press) {
        // In the page these scroll, and stay the page's.
        if (name === ' ' || name === 'ArrowDown' || name === 'PageDown') turn = () => controls.current?.next();
        else if (name === 'ArrowUp' || name === 'PageUp') turn = () => controls.current?.previous();
        else if (name === 'Home') turn = () => controls.current?.goTo(1);
        else if (name === 'End') turn = () => controls.current?.goTo(pages.length);
        else if (name === 'Escape') turn = leave;
      }
      if (!turn) return;
      event.preventDefault();
      turn();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [full, enter, leave, pages.length]);

  useEffect(() => {
    if (overview) all.current?.showModal();
  }, [overview]);

  const click = (event: MouseEvent<HTMLDivElement>) => {
    const inside = event.nativeEvent.composedPath()[0];
    if ((inside instanceof Element && inside.closest(OWN_CLICK)) || getSelection()?.toString()) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    if (event.clientX - left < width * 0.3) controls.current?.previous();
    else controls.current?.next();
  };
  const touch = useRef<{ x: number; y: number } | null>(null);
  const touchStart = ({ touches }: TouchEvent) => {
    touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
  };
  const touchEnd = (event: TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = event.changedTouches[0].clientX - from.x;
    const dy = event.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 44 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    // A swipe is not a click too.
    event.preventDefault();
    if (dx < 0) controls.current?.next();
    else controls.current?.previous();
  };

  const name = pages[page - 1];
  return (
    <div className="pr-view" ref={box} data-full={full ? '' : undefined} data-idle={full && idle ? '' : undefined}>
      <div className="pr-stage" data-ready={at ? '' : undefined} role="group" aria-roledescription="presentation" aria-label={title}>
        <div className="pr-deck" ref={stage} onClick={click} onTouchStart={touchStart} onTouchEnd={touchEnd} />
        {!at && !failed && <p className="pr-wait">{title}</p>}
        {failed && (
          <p className="pr-wait" role="alert">
            This presentation could not be loaded. <a href={pdf}>Read it as a PDF</a>, or load the page again.
          </p>
        )}
      </div>
      <div className="pr-bar">
        <input
          className="pr-seek"
          type="range"
          min={1}
          max={pages.length}
          value={page}
          disabled={!at}
          aria-label="Page"
          aria-valuetext={`${page} of ${pages.length}: ${name}`}
          style={{ '--at': pages.length > 1 ? (page - 1) / (pages.length - 1) : 1 } as React.CSSProperties}
          onChange={(event) => controls.current?.goTo(Number(event.target.value))}
        />
        <div className="pr-turn">
          <button className="icon" type="button" aria-label="Previous" disabled={!at || first} onClick={() => controls.current?.previous()}>
            <Icon d={BACK} />
          </button>
          <button className="icon" type="button" aria-label="Next" disabled={!at || last} onClick={() => controls.current?.next()}>
            <Icon d={ON} />
          </button>
        </div>
        <p className="pr-at" aria-live="polite">
          <b>
            {page} <span>/ {pages.length}</span>
          </b>
          <span className="pr-name">{name}</span>
          {!!at?.steps && (
            <span className="pr-steps" role="img" aria-label={`Step ${at.step} of ${at.steps}`}>
              {Array.from({ length: at.steps }, (_, step) => (
                <i key={step} data-on={step < at.step ? '' : undefined} />
              ))}
            </span>
          )}
        </p>
        <div className="pr-more">
          <button type="button" disabled={!at} onClick={() => setOverview(true)}>
            <Icon d={GRID} />
            <span>All pages</span>
          </button>
          <button
            className="pr-copy"
            type="button"
            onClick={() => void copyText(location.href, page === 1 ? 'Link copied.' : `Link to page ${page} copied.`)}
          >
            <Icon d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.6-5.6l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.6 5.6l1-1" />
            <span>Copy link</span>
          </button>
          <button type="button" onClick={full ? leave : enter} aria-pressed={full}>
            <Icon d={full ? SHRINK : GROW} />
            <span>{full ? 'Leave full screen' : 'Full screen'}</span>
          </button>
        </div>
      </div>
      {overview && (
        <dialog className="pr-all" ref={all} aria-label="All pages" onClose={() => setOverview(false)}>
          <div className="pr-all-head">
            <b>{title}</b>
            <button className="btn ghost" type="button" onClick={() => all.current?.close()}>
              Close
            </button>
          </div>
          <ol>
            {pages.map((label, index) => (
              <li key={index}>
                <button
                  type="button"
                  autoFocus={index + 1 === page}
                  aria-current={index + 1 === page ? 'page' : undefined}
                  onClick={() => {
                    all.current?.close();
                    controls.current?.goTo(index + 1);
                  }}
                >
                  <DeckPicture player={player} slug={slug} page={index + 1} />
                  <span>
                    <b>{index + 1}</b> {label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </dialog>
      )}
    </div>
  );
}
