'use client';

import { CopyCheck } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { DataStudioPageHeader, EmptyState } from '@/components/data-studio/StudioPrimitives';

export default function DuplicatesWorkspacePage() {
  return (
    <div className="space-y-6">
      <DataStudioPageHeader
        breadcrumb="Phát hiện trùng lặp"
        title="Không gian phát hiện & đối chiếu trùng lặp"
        description="So sánh cặp quán nghi ngờ trùng lặp theo tên, địa chỉ, tọa độ PostGIS và SĐT. Không tự động hợp nhất hoặc xóa bản ghi."
      />

      <EmptyState
        title="Chưa có nhóm nghi ngờ trùng lặp từ database"
        description="Tính năng đối chiếu trùng lặp theo lô (trong cùng tệp) đã hoạt động tại bước Kiểm tra (Dry-run) ở Nhập dữ liệu. Đối chiếu với dữ liệu DB sẽ khả dụng khi DatabaseModule kết nối PostgreSQL/PostGIS."
        action={
          <Link href="/admin/data-studio/imports">
            <Button variant="primary" size="sm">
              <CopyCheck className="size-4" />
              Kiểm tra trùng lặp qua Dry-run Import
            </Button>
          </Link>
        }
      />
    </div>
  );
}
