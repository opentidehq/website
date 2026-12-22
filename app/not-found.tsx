import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap moved">
      <h1>Nothing at this address.</h1>
      <p className="lead">
        Search with <kbd>Ctrl K</kbd>, or start from <Link href="/docs/">the docs</Link>, <Link href="/changelog/">the changelog</Link> or{' '}
        <Link href="/">the home page</Link>.
      </p>
    </div>
  );
}
