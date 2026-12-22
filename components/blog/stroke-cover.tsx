'use client';

import { useEffect, useRef } from 'react';
import { mountCover } from '@/lib/motion/cover';

/** A cover in short strokes. `line` puts them in order as they cross a line; `pack` gathers files into one block. */
export function StrokeCover({ kind }: { kind: 'line' | 'pack' }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvas.current ? mountCover(canvas.current, kind) : undefined), [kind]);
  return <canvas ref={canvas} />;
}
