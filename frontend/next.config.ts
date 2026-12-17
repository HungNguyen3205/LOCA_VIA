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
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default withNextIntl(nextConfig);
