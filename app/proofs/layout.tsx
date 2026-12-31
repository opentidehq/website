import type { ReactNode } from 'react';
import '@/styles/docs.css';
import '@/styles/specs.css';
import '@/styles/proofs.css';

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="manual contract proofs">{children}</div>;
}
