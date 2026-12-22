import { useEffect, useRef, useState } from 'react';

/** Whether the element has been on the screen yet, and whether the reader asked for less motion. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState<false | 'moving' | 'calm'>(false);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'moving');
        watch.disconnect();
      },
      { threshold: 0.45 },
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, seen] as const;
}
