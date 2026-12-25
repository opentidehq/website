import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Cover } from '@/components/blog/covers';
import { AgentNeeds, CutoverTimeline, NorthStar, Roadmap, SpecStack, ThenNow } from '@/components/blog/figures';
import { PostMeta } from '@/components/blog/post-meta';
import { Contents } from '@/components/docs/contents';
import { getMDXComponents } from '@/components/mdx';
import { blog, getBlogImage, getBlogPosts } from '@/lib/source';

export default async function BlogPostPage(props: PageProps<'/blog/[slug]'>) {
  const { slug } = await props.params;
  const post = blog.getPage([slug]);
  if (!post) notFound();

  const MDX = post.data.body;
  const posts = getBlogPosts();
  // The next one to read is the one before it, and after the oldest the newest again.
  const next = posts[(posts.findIndex(({ url }) => url === post.url) + 1) % posts.length];

  return (
    <article>
      <header className="bl-head" data-hero>
        <Cover slug={slug} />
        <div className="wrap">
          <PostMeta post={post} />
          <h1>{post.data.title}</h1>
        </div>
      </header>
      <div className="wrap bl-g">
        <div className="bl-toc">
          <Link className="bl-all" href="/blog/">
            All posts
          </Link>
          <Contents toc={post.data.toc} label="In this post" flat />
        </div>
        <div className="doc bl-b">
          <p className="lead">{post.data.description}</p>
          <div className="body">
            <MDX components={getMDXComponents({ AgentNeeds, CutoverTimeline, NorthStar, Roadmap, SpecLayers: SpecStack, SpecStack, ThenNow })} />
          </div>
          {next.url !== post.url && (
            <Link className="bl-more" href={next.url}>
              <span>Read next</span>
              <b>{next.data.title}</b>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function generateStaticParams() {
  return blog.getPages().map((page) => ({ slug: page.slugs[0] }));
}

export async function generateMetadata(props: PageProps<'/blog/[slug]'>): Promise<Metadata> {
  const { slug } = await props.params;
  const post = blog.getPage([slug]);
  if (!post) notFound();
  const { title, description, author, date, tags } = post.data;
  const images = getBlogImage(post).url;

  return {
    title,
    description,
    authors: [{ name: author }],
    alternates: { types: { 'text/markdown': `/blog/${slug}.md` } },
    openGraph: { type: 'article', publishedTime: date.toISOString(), authors: [author], tags, images },
    twitter: { images },
  };
}
