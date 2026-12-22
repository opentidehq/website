'use client';

import type { ComponentProps } from 'react';
import { copyText } from '@/lib/site/toast';

/** Copies `text`, and says `said` at the foot of the window. */
export function CopyButton({ text, said, ...button }: { text: string; said?: string } & ComponentProps<'button'>) {
  return <button type="button" onClick={() => void copyText(text, said)} {...button} />;
}
