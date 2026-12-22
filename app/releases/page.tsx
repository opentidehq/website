import { MovedReleases } from '@/components/changelog/moved-releases';
import { movedMetadata } from '@/components/site/moved';

export const metadata = movedMetadata('/changelog/', 'Changelog');

export default function Page() {
  return <MovedReleases project="opentide" />;
}
