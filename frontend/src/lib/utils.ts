import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Gộp className Tailwind, class sau ghi đè class trước (chuẩn shadcn/ui) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatVnd(n: number) {
  return n >= 1000 ? `${Math.round(n / 1000)}k` : `${n}đ`;
}
