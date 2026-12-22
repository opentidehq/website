import type { Metadata, Viewport } from 'next';
import { Geist, JetBrains_Mono } from 'next/font/google';
import { SiteFrame } from '@/components/site/site-frame';
import { readBuildTimePypiVersion } from '@/lib/pypi-build';
import { appDescription, siteOgImage, siteUrl } from '@/lib/shared';
import '@/styles/base.css';
import '@/styles/prose.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist', display: 'swap' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains-mono', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'opentide', template: '%s | opentide' },
  description: appDescription,
  openGraph: { type: 'website', locale: 'en_US', siteName: 'opentide', images: siteOgImage },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#001489', colorScheme: 'light' };

export default async function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geist.variable} ${jetbrainsMono.variable}`}>
      <body>
        <SiteFrame version={await readBuildTimePypiVersion()}>{children}</SiteFrame>
      </body>
    </html>
  );
}
