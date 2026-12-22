import { postDate, readingTime } from '@/lib/blog';
import type { blog } from '@/lib/source';

export async function PostMeta({ post }: { post: (typeof blog)['$inferPage'] }) {
  const { author, date } = post.data;
  return (
    <p className="bl-m">
      <time dateTime={date.toISOString().slice(0, 10)}>{postDate(date)}</time>
      <span>{readingTime(await post.data.getText('raw'))} min read</span>
      {author !== 'opentide' && <span>{author}</span>}
    </p>
  );
}
