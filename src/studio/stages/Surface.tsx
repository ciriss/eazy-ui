import type { ReactNode } from 'react';

export function Surface({ children, width = 400 }: { children: ReactNode; width?: number }) {
  return (
    <div className="panel w-full rounded-[var(--r-lg)] p-5 sm:p-6" style={{ maxWidth: width }}>
      {children}
    </div>
  );
}
