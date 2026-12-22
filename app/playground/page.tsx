import { Moved, movedMetadata } from '@/components/site/moved';

/** The playground became a part of the home page: the same language server, in every language. */
export const metadata = movedMetadata('/#language-server', 'The language server');

export default function Page() {
  return <Moved to="/#language-server" name="on the home page" />;
}
