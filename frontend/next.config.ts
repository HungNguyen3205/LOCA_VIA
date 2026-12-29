import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  transpilePackages: ['@locavia/shared'],
  // Cho phép build ra thư mục khác (vd kiểm tra build khi `npm run dev` đang chạy dùng .next)
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Proxy /api → backend: trình duyệt chỉ cần gọi cùng domain (giống Vite proxy ở DatVeXeONL)
  // Backend đợi AI tối đa 45 giây. Chừa thời gian lưu và trả trạng thái lượt trích xuất.
  experimental: { proxyTimeout: 60_000 },
  // Khu quản trị: các đường dẫn cũ / trùng chức năng chuyển về trang tương ứng trong Data Studio
  async redirects() {
    const toStudio: [string, string][] = [
      ['/admin', '/admin/data-studio'],
      ['/admin/data-studio/collector', '/admin/data-studio/input'],
      ['/admin/data-studio/imports', '/admin/data-studio/input'],
      ['/admin/data-studio/duplicates', '/admin/data-studio/review'],
      ['/admin/places', '/admin/data-studio/places'],
      ['/admin/imports', '/admin/data-studio/history'],
      ['/admin/submissions', '/admin/data-studio/review'],
    ];
    return toStudio.flatMap(([from, to]) => [
      { source: `/:locale(vi|en)${from}`, destination: `/:locale${to}`, permanent: false },
      { source: from, destination: `/vi${to}`, permanent: false },
    ]);
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default withNextIntl(nextConfig);
