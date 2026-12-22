import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useUi } from '../../store/ui';

/** The bottom sheet. Opened with useUi().openSheet(<Content/>). Esc or tapping outside closes it. */
export function Sheet() {
  const sheet = useUi((s) => s.sheet), close = useUi((s) => s.closeSheet);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sheet) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); };
  }, [sheet, close]);
  return (
    <AnimatePresence>
      {sheet && (
        <div className="absolute inset-0 z-30">
          <motion.div className="absolute inset-0 bg-[var(--overlay)]" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div ref={ref} role="dialog" aria-modal="true"
            className="no-scrollbar absolute inset-x-0 bottom-0 mx-auto flex max-h-[90%] w-full max-w-[520px] flex-col gap-4 overflow-y-auto rounded-t-[30px] bg-bg px-5 pb-7 pt-3 dark:border-t dark:border-line"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
            <span className="mx-auto h-1.5 w-11 rounded-full bg-line" aria-hidden="true" />
            {sheet}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Toast() {
  const toast = useUi((s) => s.toast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useUi.setState({ toast: null }), 2800);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-24 z-40 flex justify-center px-5 desk:bottom-10" role="status" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.div key={toast.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
            className="max-w-full rounded-2xl bg-ink px-4 py-3 text-center text-sm font-semibold text-bg shadow-xl">
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A short burst of confetti for milestones and badges. */
export function Confetti({ burst }: { burst: number }) {
  if (!burst || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const colors = ['#1A4D3A', '#3A6D5A', '#7ACDA9', '#A5E6CC', '#D0F4E0'];
  return (
    <div key={burst} className="pointer-events-none absolute inset-0 z-50 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => (
        <motion.i key={i} className="absolute top-0 block h-3.5 w-2 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length] }}
          initial={{ y: -30, rotate: 0, opacity: 1 }} animate={{ y: 700, rotate: 540 + i * 9, opacity: 0 }} transition={{ duration: 1.8 + (i % 5) * 0.12, delay: (i % 7) * 0.06, ease: 'easeIn' }} />
      ))}
    </div>
  );
}
