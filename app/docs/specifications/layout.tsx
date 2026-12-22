import type { ReactNode } from 'react';
import '@/styles/specs.css';

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="contract">{children}</div>;
}
