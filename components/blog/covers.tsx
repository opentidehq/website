import type { ComponentType } from 'react';
import { Cover as NetsCover } from './every-night-we-try-to-break-opentide/cover';
import { Cover as PythonToRust } from './python-to-rust/cover';
import { StrokeCover } from './stroke-cover';

/**
 * The animated cover of each post, by its slug. A cover takes no props and fills the box it is
 * drawn in: about 1280 by 470 px at the top of the blog, 340 px high above the post, 200 px high on
 * a phone. The box is Reflex Blue. Add a post's own cover here in one line.
 */
export const covers: Record<string, ComponentType> = {
  'every-night-we-try-to-break-opentide': NetsCover,
  'spec-driven-detection-engineering': () => <StrokeCover kind="line" />,
  'python-to-rust': PythonToRust,
  'the-next-step-for-opentide': () => <StrokeCover kind="pack" />,
};

export function Cover({ slug }: { slug: string }) {
  const Art = covers[slug] ?? covers['spec-driven-detection-engineering'];
  return (
    <div className="bl-art" aria-hidden="true">
      <Art />
    </div>
  );
}
