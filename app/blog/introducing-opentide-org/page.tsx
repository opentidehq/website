import { Moved, movedMetadata } from '@/components/site/moved';
import { NEXT_STEP_HREF } from '@/lib/blog';

export const metadata = movedMetadata(NEXT_STEP_HREF, 'The next step for opentide');

export default function Page() {
  return <Moved to={NEXT_STEP_HREF} name="The next step for opentide" />;
}
