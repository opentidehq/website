'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Cable, drawCables } from '@/lib/motion/cables';

export type MapSpec = { url: string; name: string; version?: string; text: string; cites: number[]; citedBy: number[] };
export type MapGroup = { title: string; specs: (MapSpec & { id: number })[] };

const count = (n: number) => (n === 1 ? '1 spec' : `${n} specs`);

/**
 * The index of the specs, as the network it is: the spec under the pointer sends a line to each one it
 * leans on. Left alone it shows one after another, starting with those the most others cite.
 */
export function SpecMap({ columns }: { columns: MapGroup[][] }) {
  const specs = useMemo(() => columns.flat().flatMap((group) => group.specs), [columns]);
  const byId = useMemo(() => new Map(specs.map((spec) => [spec.id, spec])), [specs]);
  const tour = useMemo(() => [...specs].filter((spec) => spec.cites.length > 2).sort((a, b) => b.citedBy.length - a.citedBy.length), [specs]);
  const [active, setActive] = useState(tour[0]?.id ?? specs[0].id);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spec = byId.get(active) ?? specs[0];

  useEffect(() => {
    if (held || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let at = tour.findIndex(({ id }) => id === active);
    const timer = setInterval(() => {
      if (document.hidden) return;
      at = (at + 1) % tour.length;
      setActive(tour[at].id);
    }, 3200);
    return () => clearInterval(timer);
    // Only letting go starts the tour again; each of its own steps must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held, tour]);

  useEffect(() => {
    if (!box.current || !canvas.current) return;
    const root = box.current;
    const row = (id: number) => root.querySelector<HTMLElement>(`[data-spec="${id}"]`);
    const cables = (): Cable[] => {
      const from = row(spec.id);
      if (!from || getComputedStyle(canvas.current as Element).display === 'none') return [];
      const frame = root.getBoundingClientRect();
      const place = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left - frame.left, right: rect.right - frame.left, y: rect.top - frame.top + rect.height / 2 };
      };
      const a = place(from);
      return spec.cites.flatMap((id) => {
        const to = row(id);
        if (!to) return [];
        const b = place(to);
        if (Math.abs(a.left - b.left) < 4) return [{ x0: a.left - 10, y0: a.y, x1: b.left - 10, y1: b.y, bow: -Math.min(34, 10 + Math.abs(a.y - b.y) / 6) }];
        const right = b.left > a.left;
        return [{ x0: right ? a.right + 8 : a.left - 10, y0: a.y, x1: right ? b.left - 10 : b.right + 8, y1: b.y, bow: 0 }];
      });
    };
    return drawCables(canvas.current, cables);
  }, [spec]);

  return (
    <div className="smap" ref={box} onPointerLeave={() => setHeld(false)} onBlur={() => setHeld(false)}>
      <canvas ref={canvas} aria-hidden />
      <div className="smap-say" aria-live="off">
        <b>
          {spec.name} {spec.version && <span>{spec.version}</span>}
        </b>
        <p>{spec.text}</p>
        <p className="smap-n">
          Leans on {count(spec.cites.length)}. {count(spec.citedBy.length)} lean on it.
        </p>
      </div>
      <div className="smap-cols">
        {columns.map((groups) => (
          <div key={groups[0].title}>
            {groups.map(({ title, specs: rows }) => (
              <section key={title}>
                <h2>{title}</h2>
                {rows.map(({ id, url, name, version }) => (
                  <Link
                    key={url}
                    href={url}
                    prefetch={false}
                    data-spec={id}
                    data-on={id === active ? '' : undefined}
                    data-cited={spec.cites.includes(id) ? '' : undefined}
                    onPointerEnter={() => {
                      setHeld(true);
                      setActive(id);
                    }}
                    onFocus={() => {
                      setHeld(true);
                      setActive(id);
                    }}
                  >
                    <i>{name}</i>
                    {version && <span>{version}</span>}
                  </Link>
                ))}
              </section>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
