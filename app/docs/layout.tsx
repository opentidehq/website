import type { ReactNode } from 'react';
import '@/styles/docs.css';

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="manual">{children}</div>;
}
