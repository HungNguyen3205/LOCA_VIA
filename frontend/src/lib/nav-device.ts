'use client';

import { useEffect } from 'react';

/**
 * Tiện ích thiết bị cho màn dẫn đường: giữ màn hình sáng + đọc hướng dẫn bằng giọng nói.
 * Đều là "có thì dùng": trình duyệt không hỗ trợ thì bỏ qua, không báo lỗi.
 */

/** Giữ màn hình sáng khi đang dẫn đường (Screen Wake Lock API). Tự xin lại khi quay lại tab. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let disposed = false;
    const request = async () => {
      try {
        const l = await navigator.wakeLock.request('screen');
        if (disposed) l.release().catch(() => {});
        else lock = l;
      } catch {
        // Bị từ chối (pin yếu, tab ẩn…) – bỏ qua
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') request();
    };
    request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

export function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Đọc 1 câu bằng giọng có sẵn của máy (chất lượng tuỳ điện thoại). Câu mới cắt câu đang đọc. */
export function speak(text: string, locale: 'vi' | 'en') {
  if (!canSpeak() || !text) return;
  const lang = locale === 'vi' ? 'vi-VN' : 'en-US';
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voice = synth.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  u.rate = 1.05;
  synth.speak(u);
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

const MUTE_KEY = 'locavia:nav-muted';

/** Nhớ lựa chọn tắt tiếng trên máy này (chỉ là tiện ích, đọc/ghi lỗi thì bỏ qua) */
export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // bỏ qua
  }
}
