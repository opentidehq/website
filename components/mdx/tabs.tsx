'use client';

import { Children, isValidElement, type KeyboardEvent, type ReactNode, useId, useState, useSyncExternalStore } from 'react';

type TabProps = { value?: string; title?: string; children?: ReactNode };

const CHOSEN = 'opentide:tabs:';
const CHANGED = 'opentide:tabs';

/** What a reader last picked in a group of tabs, on any page: their CI system, their package manager. */
function useChoice(group: string | undefined) {
  const choice = useSyncExternalStore(
    (changed) => {
      window.addEventListener(CHANGED, changed);
      window.addEventListener('storage', changed);
      return () => {
        window.removeEventListener(CHANGED, changed);
        window.removeEventListener('storage', changed);
      };
    },
    () => (group ? read(group) : null),
    () => null,
  );
  const choose = (name: string) => {
    if (!group) return;
    try {
      localStorage.setItem(CHOSEN + group, name);
    } catch {
      // Storage is off: the tab still opens, and is not remembered.
    }
    window.dispatchEvent(new Event(CHANGED));
  };
  return [choice, choose] as const;
}

function read(group: string): string | null {
  try {
    return localStorage.getItem(CHOSEN + group);
  } catch {
    return null;
  }
}

/** One panel of `<Tabs>`, which draws it. */
export const Tab = ({ children }: TabProps) => children;

/** Tabs with one `groupId` open on the same choice everywhere. */
export function Tabs({ items, groupId, children }: { items?: string[]; groupId?: string; children?: ReactNode }) {
  const id = useId();
  const [picked, setPicked] = useState(0);
  const [choice, choose] = useChoice(groupId);
  const panels = Children.toArray(children).filter(isValidElement<TabProps>);
  const names = items ?? panels.map(({ props }, at) => props.value ?? props.title ?? String(at + 1));
  const chosen = choice === null ? -1 : names.indexOf(choice);
  const selected = chosen < 0 ? picked : chosen;
  const select = (at: number) => {
    setPicked(at);
    choose(names[at]);
  };
  // A panel names its tab, or stands in its place.
  const panelOf = (name: string, at: number) => panels.find(({ props }) => props.value === name) ?? panels[at];

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (selected + step + names.length) % names.length;
    select(next);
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
            onClick={() => select(at)}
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
