'use client';

import { useEffect, useRef, type ComponentProps } from 'react';

type Mount = (root: HTMLElement) => () => void;

/** Each part's script, loaded after the page. It gets the part's element and returns what stops it. */
const parts = {
  hero: () => import('@/lib/motion/hero').then(({ mountHero }): Mount => mountHero),
  race: () => import('@/lib/motion/race').then(({ mountRace }): Mount => mountRace),
  loop: () => import('@/lib/motion/loop').then(({ mountLoop }): Mount => mountLoop),
  agent: () => import('@/lib/motion/agent').then(({ mountAgent }): Mount => mountAgent),
  model: () => import('@/lib/motion/model').then(({ mountModel }): Mount => mountModel),
  editor: () => import('@/lib/motion/editor').then(({ mountEditor }): Mount => mountEditor),
  xray: () => import('@/lib/motion/xray').then(({ mountXray }): Mount => mountXray),
  outcomes: () => import('@/lib/motion/outcomes').then(({ mountOutcomes }): Mount => mountOutcomes),
  platforms: () => import('@/lib/motion/platforms').then(({ mountPlatforms }): Mount => mountPlatforms),
  roller: () => import('@/lib/motion/roller').then(({ mountRoller }): Mount => mountRoller),
};

/**
 * A section of the home page whose script takes over once it has loaded. React renders the section
 * once and leaves what is inside it alone from there on.
 */
export function Live({ part, ...section }: { part: keyof typeof parts } & ComponentProps<'section'>) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    void parts[part]().then((mount) => {
      if (!gone && root.current) stop = mount(root.current);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, [part]);

  return <section ref={root} {...section} />;
}
