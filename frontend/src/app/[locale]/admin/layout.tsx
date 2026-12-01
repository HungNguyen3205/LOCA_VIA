import type { ReactNode } from 'react';
import { AdminGate } from '@/components/admin/AdminGate';

/** Toàn bộ khu /admin (Data Studio, Collector, kiểm duyệt…) chỉ dành cho tài khoản ADMIN */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminGate>{children}</AdminGate>;
}
