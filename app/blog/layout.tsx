import type { ReactNode } from 'react';
import '@/styles/blog.css';

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="journal">{children}</div>;
}
