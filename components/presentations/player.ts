/** The player that opentidehq/presentations builds (`embed/player.tsx` there), as this site uses it. */
export type Position = { page: number; pages: number; step: number; steps: number };
export type Controls = { next: () => void; previous: () => void; goTo: (page: number) => void; destroy: () => void };

type PlayerModule = {
  mount: (
    host: HTMLElement,
    options: {
      slug: string;
      page?: number;
      onChange?: (position: Position) => void;
      onError?: (error: unknown) => void;
      signal?: AbortSignal;
    },
  ) => Promise<Controls | null>;
  picture: (host: HTMLElement, options: { slug: string; page?: number; signal?: AbortSignal }) => Promise<() => void>;
};

/** It is a file of the site, not a part of its bundle: the browser loads it, and React comes with it. */
export const loadPlayer = (url: string) => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url) as Promise<PlayerModule>;
