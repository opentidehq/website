import type { Metadata } from 'next';
import { DataModel } from '@/components/home/data-model';
import { Hero } from '@/components/home/hero';
import { HoldAnchor } from '@/components/home/hold-anchor';
import { LanguageServer } from '@/components/home/language-server';
import { Loop } from '@/components/home/loop';
import { Outcomes } from '@/components/home/outcomes';
import { Platforms } from '@/components/home/platforms';
import { Query } from '@/components/home/query';
import { Repositories } from '@/components/home/repositories';
import { Session } from '@/components/home/session';
import { Start } from '@/components/home/start';
import { Users } from '@/components/home/users';
import { WhyNow } from '@/components/home/why-now';
import { appDescription, siteOgImage } from '@/lib/shared';
import '@/styles/home.css';

const title = 'opentide: agentic detection engineering, open source';

export const metadata: Metadata = {
  title: { absolute: title },
  description: appDescription,
  alternates: { canonical: '/', types: { 'text/markdown': '/agents.md' } },
  openGraph: { title, description: appDescription, images: siteOgImage },
  twitter: { images: siteOgImage },
};

/** Why now, how it works, what it answers, and where to start. */
export default function HomePage() {
  return (
    <div className="home">
      <HoldAnchor />
      <Hero />
      <WhyNow />
      <Loop />
      <Session />
      <DataModel />
      <LanguageServer />
      <Query />
      <Outcomes />
      <Platforms />
      <Users />
      <Repositories />
      <Start />
    </div>
  );
}
