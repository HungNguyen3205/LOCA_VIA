'use client';

import { useEffect, useState } from 'react';

/**
 * Theo dõi media query phía trình duyệt. Trả `null` ở lần vẽ đầu (server chưa biết kích thước màn hình)
 * để nơi dùng không vẽ nhầm bố cục rồi nhảy.
 */
export function useMediaQuery(query: string): boolean | null {
  const [matches, setMatches] = useState<boolean | null>(null);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return matches;
}

/**
 * Breakpoint màn bản đồ (khớp Tailwind `md` / `lg`):
 * - < 768 px: điện thoại – bảng kéo 3 nấc;
 * - ≥ 768 px (tablet, điện thoại xoay ngang): bảng khám phá bên trái, rộng theo màn hình (300–340 px);
 * - ≥ 1024 px: máy tính – bảng trái 360 px (400 px từ 1280 px).
 */
export const PANEL_QUERY = '(min-width: 768px)';
/** Máy tính từ 1024 px */
export const DESKTOP_QUERY = '(min-width: 1024px)';
