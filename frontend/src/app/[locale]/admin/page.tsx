import { Link } from '@/i18n/routing';

export default function AdminDashboardPage() {
  return (
    <section className="mx-auto max-w-2xl p-6 space-y-4">
      <h1 className="text-xl font-bold text-ink">Khu vực quản trị Locavia</h1>
      <p className="text-sm text-muted">
        Truy cập không gian quản trị dữ liệu quán ăn Đà Nẵng (Data Studio) để nhập CSV/JSON, kiểm tra dữ liệu và quản lý thư viện quán.
      </p>
      <Link
        href="/admin/data-studio"
        className="inline-flex items-center rounded-pill bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-pop hover:brightness-105"
      >
        Mở Admin Local Food Data Studio →
      </Link>
    </section>
  );
}
