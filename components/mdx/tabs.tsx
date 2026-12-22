'use client';

import { Children, isValidElement, type KeyboardEvent, type ReactNode, useId, useState } from 'react';

type TabProps = { value?: string; title?: string; children?: ReactNode };

/** One panel of `<Tabs>`, which draws it. */
export const Tab = ({ children }: TabProps) => children;

export function Tabs({ items, children }: { items?: string[]; children?: ReactNode }) {
  const id = useId();
  const [selected, setSelected] = useState(0);
  const panels = Children.toArray(children).filter(isValidElement<TabProps>);
  const names = items ?? panels.map(({ props }, at) => props.value ?? props.title ?? String(at + 1));
  // A panel names its tab, or stands in its place.
  const panelOf = (name: string, at: number) => panels.find(({ props }) => props.value === name) ?? panels[at];

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (selected + step + names.length) % names.length;
    setSelected(next);
    event.currentTarget.querySelectorAll('button')[next].focus();
  }

  return (
    <div className="tabs">
      <div className="tablist" role="tablist" onKeyDown={move}>
        {names.map((name, at) => (
          <button
            key={name}
            id={`${id}-tab-${at}`}
            type="button"
            role="tab"
            aria-selected={at === selected}
            aria-controls={`${id}-panel-${at}`}
            tabIndex={at === selected ? 0 : -1}
            onClick={() => setSelected(at)}
          >
            {name}
          </button>
        ))}
      </div>
      {names.map((name, at) => (
        <div key={name} id={`${id}-panel-${at}`} role="tabpanel" aria-labelledby={`${id}-tab-${at}`} hidden={at !== selected}>
          {panelOf(name, at)}
        </div>
      ))}
    </div>
  );
}
