'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BadgeCheck, CheckSquare, ClipboardList, History, MapPinned, PlusCircle, Store, ChartColumnIncreasing, Sparkles } from 'lucide-react';
import type { PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { useAuth } from '@/lib/auth';
import { DataMetricCard, ErrorState, LoadingSkeleton } from '@/components/data-studio/StudioPrimitives';
import { getDish, useDishes } from '@/components/map/dish-icons';
import { dataStudioApi } from '@/lib/api/data-studio';

interface OverviewData {
  places: PlaceSummary[];
  imports: number;
  pending: number;
}

/**
 * Tổng quan Data Studio: mọi con số tính từ dữ liệu THẬT của backend
 * (GET /places – quán đã công bố, /imports, /submissions, /moderation). Không có số liệu giả.
 */
export default function DataStudioOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [greeting, setGreeting] = useState('Xin chào');

  const load = async () => {
    setData(null);
    setError(null);
    try {
      const [places, imports, submissions, moderation] = await Promise.all([
        dataStudioApi.fetchPlaces(),
        dataStudioApi.fetchImportJobs(),
        dataStudioApi.fetchSubmissions(),
        dataStudioApi.fetchModerationQueue(),
      ]);
      setData({ places, imports: imports.length, pending: submissions.length + moderation.length });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải số liệu từ backend.');
    }
  };

  useEffect(() => {
    void load();
    const h = new Date().getHours();
    setGreeting(h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối');
  }, []);

  const stats = useMemo(() => (data ? summarize(data.places) : null), [data]);
  const name = user?.displayName || user?.email?.split('@')[0] || 'Admin';

  return (
    <div className="space-y-6">
      <Hero greeting={greeting} name={name} pending={data?.pending} />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !data || !stats ? (
        <LoadingSkeleton rows={4} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
            <DataMetricCard label="Quán đã công bố" value={stats.total} hint="Trạng thái APPROVED" icon={<Store className="size-[18px]" />} tone="primary" />
            <DataMetricCard label="Chờ kiểm duyệt" value={data.pending} hint="Đề xuất + cảm nhận" icon={<CheckSquare className="size-[18px]" />} tone="sun" />
            <DataMetricCard label="Lần nhập dữ liệu" value={data.imports} hint="CSV / JSON / thu thập" icon={<History className="size-[18px]" />} tone="sky" />
            <DataMetricCard label="Đã xác minh thực tế" value={stats.verified} hint={`${pct(stats.verified, stats.total)}% số quán`} icon={<BadgeCheck className="size-[18px]" />} tone="leaf" />
            <Link href="/admin/data-studio/review?tab=INCOMPLETE" className="block transition-transform hover:-translate-y-0.5">
              <DataMetricCard label="Cần bổ sung" value={stats.incomplete} hint="Thiếu giá hoặc giờ mở cửa →" icon={<ClipboardList className="size-[18px]" />} tone="grape" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Panel className="lg:col-span-3" title="Bản đồ món ăn" subtitle="Số quán theo món chính">
              <DishBars rows={stats.dishes} total={stats.total} />
            </Panel>
            <Panel className="lg:col-span-2" title="Độ đầy đủ dữ liệu" subtitle="Tỉ lệ quán đã có thông tin">
              <div className="space-y-4">
                {stats.completeness.map((c) => (
                  <Meter key={c.label} label={c.label} value={c.value} total={stats.total} />
                ))}
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Panel className="lg:col-span-2" title="Theo khu vực" subtitle="Quận / huyện của quán">
              {stats.districts.length === 0 ? (
                <p className="text-sm text-muted">Chưa có quán nào ghi khu vực.</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {stats.districts.map(([district, count]) => (
                    <li key={district} className="flex items-center gap-2 rounded-pill border border-line/80 bg-cream/40 py-1 pr-1 pl-3 text-sm font-semibold">
                      <MapPinned className="size-3.5 text-primary" aria-hidden />
                      {district}
                      <span className="rounded-pill bg-ink px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel className="lg:col-span-3" title="Thao tác nhanh" subtitle="Đi thẳng tới việc cần làm">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <QuickAction href="/admin/data-studio/input" icon={<PlusCircle className="size-5" />} title="Nhập dữ liệu" desc="CSV, JSON, TikTok, thu thập thông minh" tone="from-primary to-sun" />
                <QuickAction href="/admin/data-studio/review" icon={<CheckSquare className="size-5" />} title="Kiểm duyệt" desc={`${data.pending} mục đang chờ`} tone="from-sun to-[#f59e0b]" />
                <QuickAction href="/admin/data-studio/places" icon={<Store className="size-5" />} title="Thư viện quán ăn" desc={`${stats.total} quán đã công bố`} tone="from-sky to-water" />
                <QuickAction href="/admin/data-studio/intelligence" icon={<ChartColumnIncreasing className="size-5" />} title="Dữ liệu ẩm thực" desc="Đặc điểm & gợi ý địa phương" tone="from-grape to-berry" />
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Tính số liệu ---------------- */

function pct(n: number, total: number) {
  return total ? Math.round((n / total) * 100) : 0;
}

function summarize(places: PlaceSummary[]) {
  const total = places.length;
  const hasPrice = (p: PlaceSummary) => p.priceMinVnd != null || p.priceMaxVnd != null;
  const verified = places.filter((p) => !!p.verifiedAt).length;
  const incomplete = places.filter((p) => !hasPrice(p) || !p.openingHours).length;

  const byDish = new Map<string, number>();
  for (const p of places) {
    const key = p.iconKey ?? p.dishType ?? 'khac';
    byDish.set(key, (byDish.get(key) ?? 0) + 1);
  }
  const sorted = [...byDish.entries()].sort((a, b) => b[1] - a[1]);
  const dishes = sorted.map(([key, count]) => ({ key, count }));

  const byDistrict = new Map<string, number>();
  for (const p of places) if (p.district) byDistrict.set(p.district, (byDistrict.get(p.district) ?? 0) + 1);

  return {
    total,
    verified,
    incomplete,
    dishes,
    districts: [...byDistrict.entries()].sort((a, b) => b[1] - a[1]),
    completeness: [
      { label: 'Có giá', value: places.filter(hasPrice).length },
      { label: 'Có giờ mở cửa', value: places.filter((p) => !!p.openingHours).length },
      { label: 'Có ảnh thật', value: places.filter((p) => !!p.coverPhoto).length },
      { label: 'Đã xác minh địa chỉ', value: verified },
      { label: 'Có đánh giá', value: places.filter((p) => p.ratingAvg != null).length },
    ],
  };
}

/* ---------------- Thành phần giao diện ---------------- */

function Hero({ greeting, name, pending }: { greeting: string; name: string; pending?: number }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-linear-to-br from-[#e8572a] via-[#f27a3a] to-[#f5a524] p-6 text-white shadow-[0_20px_50px_-20px_rgb(232_87_42/0.6)] sm:p-8">
      {/* Hoạ tiết: vòng tròn mờ + món ăn trôi nổi */}
      <span aria-hidden className="absolute -top-16 -right-10 size-64 rounded-full bg-white/10" />
      <span aria-hidden className="absolute -bottom-24 right-40 size-56 rounded-full bg-white/8" />
      <div aria-hidden className="pointer-events-none absolute top-1/2 right-6 hidden -translate-y-1/2 select-none sm:block">
        <div className="relative h-36 w-64">
          <span className="admin-float absolute top-0 left-24 text-6xl drop-shadow-lg">🍜</span>
          <span className="admin-float absolute top-12 left-0 text-5xl drop-shadow-lg [animation-delay:-1.2s]">🥖</span>
          <span className="admin-float absolute top-16 left-44 text-5xl drop-shadow-lg [animation-delay:-2.4s]">☕</span>
          <span className="admin-float absolute top-24 left-20 text-4xl drop-shadow-lg [animation-delay:-3.1s]">🦐</span>
        </div>
      </div>

      <div className="relative max-w-xl">
        <p className="inline-flex items-center gap-1.5 rounded-pill bg-white/18 px-3 py-1 text-xs font-bold backdrop-blur-sm">
          <Sparkles className="size-3.5" aria-hidden />
          Locavia Data Studio
        </p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-[32px] sm:leading-tight">
          {greeting}, {name}!
        </h1>
        <p className="mt-2 text-sm text-white/85 sm:text-base">
          {pending == null
            ? 'Đang tải tình hình dữ liệu ẩm thực Đà Nẵng…'
            : pending > 0
              ? `Có ${pending} mục đang chờ bạn kiểm duyệt. Cùng giữ bản đồ ẩm thực Đà Nẵng luôn chuẩn nhé.`
              : 'Không còn mục nào chờ duyệt. Bản đồ ẩm thực Đà Nẵng đang gọn gàng.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/admin/data-studio/input" className="inline-flex items-center gap-2 rounded-pill bg-white px-4 py-2 text-sm font-bold text-primary shadow-sm transition-transform hover:-translate-y-px">
            <PlusCircle className="size-4" aria-hidden />
            Nhập dữ liệu
          </Link>
          <Link href="/admin/data-studio/review" className="inline-flex items-center gap-2 rounded-pill bg-white/18 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/40 backdrop-blur-sm transition-colors hover:bg-white/25">
            <CheckSquare className="size-4" aria-hidden />
            Kiểm duyệt
            {!!pending && <span className="rounded-pill bg-white px-1.5 text-[11px] text-primary tabular-nums">{pending}</span>}
          </Link>
        </div>
      </div>
    </section>
  );
}

function Panel({ title, subtitle, className, children }: { title: string; subtitle?: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-3xl border border-line/70 bg-card p-5 shadow-[0_1px_2px_rgb(91_60_20/0.05)] ${className ?? ''}`}>
      <header className="mb-4">
        <h2 className="text-base font-extrabold tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

/** Danh sách toàn bộ món ăn kèm số lượng quán (không dùng thanh dài, có thanh cuộn khi nhiều món) */
function DishBars({ rows, total }: { rows: { key: string; count: number }[]; total: number }) {
  const allDishes = useDishes();
  const countMap = new Map(rows.map((r) => [r.key, r.count]));
  const knownKeys = new Set(allDishes.map((d) => d.key));

  const merged: { key: string; label: string; icon?: string; emoji: string; count: number }[] = [
    ...allDishes.map((d) => ({
      key: d.key,
      label: d.vi,
      icon: d.icon,
      emoji: d.emoji,
      count: countMap.get(d.key) ?? 0,
    })),
    ...rows
      .filter((r) => !knownKeys.has(r.key))
      .map((r) => {
        const dish = getDish(r.key === 'khac' ? null : r.key);
        return {
          key: r.key,
          label: r.key === 'khac' ? 'Khác' : dish.vi,
          icon: dish.icon,
          emoji: r.key === 'khac' ? '🍽️' : dish.emoji,
          count: r.count,
        };
      }),
  ].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi'));

  if (merged.length === 0) return <p className="text-sm text-muted">Chưa có món nào.</p>;

  return (
    <ul className="grid max-h-[290px] grid-cols-1 gap-2 overflow-y-auto pr-1.5 sm:grid-cols-2">
      {merged.map((item) => (
        <li
          key={item.key}
          title={`${item.label}: ${item.count} quán (${pct(item.count, total)}%)`}
          className="flex items-center justify-between gap-2.5 rounded-2xl border border-line/70 bg-cream/35 px-3 py-2 transition-colors hover:border-primary/40 hover:bg-cream/65"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-xl bg-card shadow-xs">
              {item.icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.icon} alt="" className="size-5 object-contain" />
              ) : (
                <span className="text-base">{item.emoji}</span>
              )}
            </span>
            <span className="truncate text-sm font-semibold text-ink">{item.label}</span>
          </span>
          <span
            className={`shrink-0 rounded-pill px-2.5 py-0.5 text-xs font-extrabold tabular-nums ${
              item.count > 0 ? 'bg-primary-soft text-primary' : 'bg-cream text-muted'
            }`}
          >
            {item.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Thanh tiến độ một màu cho tỉ lệ dữ liệu đã đủ */
function Meter({ label, value, total }: { label: string; value: number; total: number }) {
  const p = pct(value, total);
  return (
    <div title={`${label}: ${value}/${total} quán`}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-ink">{label}</span>
        <span className="text-xs text-muted tabular-nums">
          <span className="text-sm font-bold text-ink">{p}%</span> · {value}/{total}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-cream/70" role="progressbar" aria-label={label} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-sky" style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

function QuickAction({ href, icon, title, desc, tone }: { href: string; icon: React.ReactNode; title: string; desc: string; tone: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-2xl border border-line/70 bg-cream/30 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-transparent hover:bg-card hover:shadow-float"
    >
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-linear-to-br ${tone} text-white shadow-sm`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="block truncate text-xs text-muted">{desc}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </Link>
  );
}
