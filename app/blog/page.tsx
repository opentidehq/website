import type { Metadata } from 'next';
import Link from 'next/link';
import { Cover } from '@/components/blog/covers';
import { PostMeta } from '@/components/blog/post-meta';
import { blogIndexOgImage } from '@/lib/shared';
import { getBlogPosts } from '@/lib/source';

export const metadata: Metadata = {
  title: 'Blog',
  description: 'How opentide is built, and where detection engineering is going.',
  alternates: { types: { 'text/markdown': '/blog.md' } },
  openGraph: { images: blogIndexOgImage },
  twitter: { images: blogIndexOgImage },
};

export default function BlogPage() {
  return (
    <div className="wrap bl">
      <h1>Blog</h1>
      {getBlogPosts().map((post, at) => (
        <Link key={post.url} className={at === 0 ? 'bl-row first' : 'bl-row'} href={post.url}>
          <Cover slug={post.slugs[0]} />
          <div>
            <PostMeta post={post} />
            <h2>{post.data.title}</h2>
            <p>{post.data.description}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
