'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';

const SEEN_KEY = 'locavia:splash-seen';
// Đường xe chạy trên bản đồ mini (toạ độ trong viewBox 390×520)
const ROUTE = 'M 30 430 C 110 420 120 330 175 300 S 250 250 300 215 S 345 150 360 110';

/**
 * Màn khởi động: bản đồ Đà Nẵng mini (sông Hàn, cầu Rồng), xe máy chở tô mì chạy qua cầu,
 * rồi hiện logo; cuối cùng mờ dần + nhoè để lộ bản đồ thật (giống hiệu ứng trong video tham khảo).
 * - Chỉ hiện 1 lần mỗi phiên; chạm để bỏ qua.
 * - Người dùng bật "Giảm chuyển động" → không hiện.
 * - Toàn bộ là SVG + motion, không ảnh/video → nhẹ.
 */
export function SplashScreen() {
  const t = useTranslations('splash');
  const reduce = useReducedMotion();
  // Che sẵn từ lần render đầu để bản đồ không chớp lên trước splash
  const [show, setShow] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [instant, setInstant] = useState(false);
  const [showLogo, setShowLogo] = useState(false);
  const routeRef = useRef<SVGPathElement>(null);
  const riderRef = useRef<SVGGElement>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === '1';
      sessionStorage.setItem(SEEN_KEY, '1');
    } catch {
      /* chế độ riêng tư: vẫn hiện */
    }
    if (seen || reduce) {
      setInstant(true); // tắt ngay, không hiệu ứng
      setShow(false);
    } else {
      setPlaying(true);
    }
  }, [reduce]);

  // Cho xe chạy dọc đường bằng getPointAtLength – chạy được trên mọi trình duyệt
  useEffect(() => {
    if (!playing) return;
    const path = routeRef.current;
    const rider = riderRef.current;
    if (!path || !rider) return;
    const total = path.getTotalLength();
    const drive = animate(0, 1, {
      duration: 1.7,
      ease: [0.45, 0, 0.2, 1],
      onUpdate: (v) => {
        const p = path.getPointAtLength(v * total);
        const q = path.getPointAtLength(Math.min(total, v * total + 1));
        const angle = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
        rider.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`);
      },
    });
    const logo = setTimeout(() => setShowLogo(true), 1150);
    const end = setTimeout(() => setShow(false), 2600);
    return () => {
      drive.stop();
      clearTimeout(logo);
      clearTimeout(end);
    };
  }, [playing]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="splash"
          className="fixed inset-0 z-60 flex flex-col items-center justify-center bg-cream"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, filter: 'blur(14px)', scale: 1.04 }}
          transition={{ duration: instant ? 0 : 0.55, ease: 'easeOut' }}
          onClick={() => setShow(false)}
          role="presentation"
        >
          <svg viewBox="0 0 390 520" className="w-full max-w-sm" aria-hidden>
            <defs>
              <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff4d6" stopOpacity="1" />
                <stop offset="0.18" stopColor="#fff4d6" stopOpacity="0" />
                <stop offset="0.82" stopColor="#fff4d6" stopOpacity="0" />
                <stop offset="1" stopColor="#fff4d6" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Khối phố mờ */}
            <g fill="#f8e4ad">
              {[
                [20, 60, 90, 70], [130, 40, 70, 90], [20, 160, 70, 80], [110, 170, 50, 60],
                [240, 300, 110, 70], [260, 390, 100, 80], [30, 470, 100, 40], [210, 30, 60, 60],
              ].map(([x, y, w, h], i) => (
                <rect key={i} x={x} y={y} width={w} height={h} rx={10} />
              ))}
            </g>
            {/* Đường phố */}
            <g stroke="#ffffff" strokeWidth="10" strokeLinecap="round" fill="none">
              <path d="M 0 140 H 390" />
              <path d="M 0 360 H 390" />
              <path d="M 100 0 V 520" />
              <path d="M 230 0 V 520" opacity="0.7" />
            </g>
            {/* Sông Hàn */}
            <path d="M 210 0 C 190 120 260 200 240 300 S 200 450 230 520 L 290 520 C 260 450 300 380 300 300 S 250 120 270 0 Z" fill="#7cc8ef" />
            {/* Cầu Rồng */}
            <g>
              <path d="M 180 265 L 330 245" stroke="#ffffff" strokeWidth="12" strokeLinecap="round" />
              <path d="M 195 262 Q 220 232 245 256 Q 270 226 295 250 Q 312 232 322 246" stroke="#ffb72b" strokeWidth="5" fill="none" strokeLinecap="round" />
            </g>

            {/* Đường xe chạy (nét đứt) */}
            <path ref={routeRef} d={ROUTE} fill="none" stroke="#e8572a" strokeOpacity="0.25" strokeWidth="6" strokeDasharray="2 12" strokeLinecap="round" />

            {/* Ghim điểm đến */}
            <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3, type: 'spring' }} style={{ transformOrigin: '360px 110px' }}>
              <circle cx="360" cy="96" r="16" fill="#e8572a" />
              <circle cx="360" cy="96" r="6" fill="#fff" />
              <path d="M 352 106 L 360 122 L 368 106 Z" fill="#e8572a" />
            </motion.g>

            {/* Xe máy nhìn từ trên xuống (mũi xe hướng theo trục x) */}
            <g ref={riderRef} transform="translate(30 430)">
              <ellipse cx="0" cy="3" rx="22" ry="9" fill="rgb(0 0 0 / 0.12)" />
              <rect x="-20" y="-7" width="40" height="14" rx="7" fill="#e8572a" />
              <rect x="14" y="-12" width="5" height="24" rx="2.5" fill="#2b2118" />
              <circle cx="-2" cy="0" r="8.5" fill="#ffffff" stroke="#e8572a" strokeWidth="3" />
              <circle cx="-20" cy="0" r="7" fill="#ffb72b" />
              <text x="-20" y="4" fontSize="10" textAnchor="middle">
                🍜
              </text>
            </g>

            <rect width="390" height="520" fill="url(#fade)" />
          </svg>

          <AnimatePresence>
            {showLogo && (
              <motion.div
                className="-mt-16 text-center"
                initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.45 }}
              >
                <p className="text-5xl font-extrabold tracking-tight text-primary">Locavia</p>
                <p className="mt-2 text-sm font-medium text-muted">{t('tagline')}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
