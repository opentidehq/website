import type { ReactNode } from 'react';
import '@/styles/presentations.css';

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="talks">{children}</div>;
}
