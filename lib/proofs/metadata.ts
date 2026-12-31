import type { Metadata } from 'next';

export const proofsMetadata = (title: string, description: string, path: string): Metadata => {
  const image = { url: '/og/proofs/image.png', width: 1200, height: 630 };
  return {
    title,
    description,
    alternates: { types: { 'text/markdown': `${path.replace(/\/$/, '')}.md` } },
    openGraph: { title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
};
