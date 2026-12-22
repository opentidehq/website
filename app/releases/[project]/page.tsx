import { MovedReleases } from '@/components/changelog/moved-releases';
import { movedMetadata } from '@/components/site/moved';
import type { ProjectId } from '@/lib/changelog';

/** The addresses the projects' release pages had. */
const PAGES: Record<string, ProjectId> = { 'vscode-extension': 'vscode', explorer: 'explorer', 'language-server': 'crates' };

export const dynamicParams = false;
export const metadata = movedMetadata('/changelog/', 'Changelog');
export const generateStaticParams = () => Object.keys(PAGES).map((project) => ({ project }));

export default async function Page({ params }: { params: Promise<{ project: string }> }) {
  return <MovedReleases project={PAGES[(await params).project]} />;
}
