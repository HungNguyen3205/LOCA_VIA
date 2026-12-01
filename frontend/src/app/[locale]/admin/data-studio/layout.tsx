import type { ReactNode } from 'react';
import { StudioShell } from '@/components/data-studio/StudioShell';

export default function DataStudioLayout({ children }: { children: ReactNode }) {
  return <StudioShell>{children}</StudioShell>;
}
