import type { ReactNode } from 'react';
import { AdminGate } from '@/components/admin/AdminGate';
import { AdminShell } from '@/components/admin/AdminShell';

/** Toàn bộ khu /admin (Data Studio, kiểm duyệt…) chỉ dành cho tài khoản ADMIN, dùng chung một khung AdminShell */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminGate>
      <AdminShell>{children}</AdminShell>
    </AdminGate>
  );
}
