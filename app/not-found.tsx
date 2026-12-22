import Link from 'next/link';
import { FindButton } from '@/components/docs/find-button';

export default function NotFound() {
  return (
    <div className="wrap moved">
      <h1>Nothing at this address.</h1>
      <p className="lead">
        Search for it, or start from <Link href="/docs/">the docs</Link>, <Link href="/changelog/">the changelog</Link> or{' '}
        <Link href="/">the home page</Link>.
      </p>
      <FindButton />
    </div>
  );
}
