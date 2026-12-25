'use client';

import { useEffect, useRef } from 'react';
import { SearchIcon } from '@/components/site/icons';

const TONES = ['Added', 'Changed', 'Fixed', 'Breaking'];

/** A drop-down; `lib/motion/picker.js` fills its list and opens it. */
function Picker({ name, label, text }: { name: 'rp' | 'rv'; label: string; text: string }) {
  return (
    <>
      <button
        className="cl-pick"
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-controls={`cl-${name}`}
        data-cl-rp={name === 'rp' ? '' : undefined}
        data-cl-rv={name === 'rv' ? '' : undefined}
      >
        <span>{text}</span>
        <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m2 4 4 4 4-4" />
        </svg>
      </button>
      <ul className="cl-list" id={`cl-${name}`} role="listbox" aria-label={label} popover="manual" />
    </>
  );
}

/**
 * The changelog's page. `log` is the list of every release, written with the page so it reads
 * without JavaScript; the script takes over from there, with the changes, the filters and the water.
 */
export function Changelog({ log }: { log: string }) {
  const view = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void import('@/lib/motion/changelog').then(({ mountChangelog }) => {
      if (!gone && view.current) stop = mountChangelog(view.current);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <div className="changes" ref={view} data-hero>
      <section className="cl-hero" aria-label="Every release over time">
        <canvas className="cl-tide" aria-hidden="true" />
        <div className="wrap cl-top">
          <h1>Catch up with the tide.</h1>
          <form className="cl-run" data-cl-run>
            <div>
              <span>I run</span>
              <Picker name="rp" label="Project you run" text="opentide" />
            </div>
            <Picker name="rv" label="Version you run" text="pick a version" />
          </form>
          <p className="cl-say" data-cl-say role="status">
            See what breaks, what to do, and everything new since.
          </p>
        </div>
        <button
          className="cl-mark"
          type="button"
          role="slider"
          aria-label="The version you run"
          aria-valuemin={0}
          aria-valuemax={1}
          aria-valuenow={1}
          hidden
        >
          <i />
          <span />
        </button>
        <div className="cl-tip" aria-hidden="true" hidden />
        <div className="cl-months" aria-hidden="true" />
        <div className="wrap cl-key">
          <p>Each stroke is one change. Point at the water to find its release.</p>
          <ul>
            {TONES.map((tone) => (
              <li key={tone} data-k={tone.toLowerCase()}>
                {tone}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="wrap cl-plan" data-cl-plan aria-label="Your upgrade" tabIndex={-1} hidden />
      <pre data-cl-brief hidden />
      <div className="cl-bar">
        <div className="wrap">
          <div className="cl-tabs" data-cl-tabs role="group" aria-label="Project" />
          <label className="cl-find">
            <SearchIcon />
            <input type="search" data-cl-q placeholder="Find a change" aria-label="Find a change" autoComplete="off" spellCheck={false} />
          </label>
        </div>
      </div>
      <div className="wrap cl-sift">
        <div className="cl-kinds" data-cl-kinds role="group" aria-label="Kind of change" />
        <p data-cl-count role="status" />
      </div>
      <div className="wrap cl-log" data-cl-log dangerouslySetInnerHTML={{ __html: log }} />
    </div>
  );
}
