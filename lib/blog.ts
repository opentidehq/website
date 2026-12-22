export const NEXT_STEP_HREF = '/blog/the-next-step-for-opentide/';

export const postDate = (date: Date) => date.toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Minutes to read a post, at 230 words a minute. Code is skimmed, so it is left out. */
export function readingTime(markdown: string): number {
  const words = markdown.replace(/^```[\s\S]*?^```/gm, '').match(/[\p{L}\p{N}][^\s]*/gu)?.length ?? 0;
  return Math.max(1, Math.round(words / 230));
}
