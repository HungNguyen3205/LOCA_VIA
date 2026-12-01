'use client';

import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';

/**
 * Lớp phủ kính mờ toàn màn hình (kiểu "Signing you in…" trong video tham khảo):
 * nền phía sau nhoè dần, nội dung nổi lên giữa màn hình.
 */
export function GlassOverlay({ open, children, label }: { open: boolean; children: ReactNode; label?: string }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="status"
          aria-live="polite"
          aria-label={label}
          className="glass fixed inset-0 z-50 flex flex-col items-center justify-center rounded-none border-0 px-8 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          <motion.div
            initial={{ y: 24, scale: 0.9, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            className="flex flex-col items-center"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
