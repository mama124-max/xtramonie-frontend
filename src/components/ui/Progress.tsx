import clsx from 'clsx';
import { motion } from 'motion/react';

/** A bar with faint ticks at 25/50/75%. The fill colour follows the theme (yellow / blue gradient). */
export function ProgressBar({ value, thick, done, ticks = true }: { value: number; thick?: boolean; done?: boolean; ticks?: boolean }) {
  return (
    <div role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className={clsx('relative w-full rounded-full bg-track', thick ? 'h-3.5' : 'h-2.5')}>
      <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(100, value)}%` }} transition={{ type: 'spring', stiffness: 90, damping: 20 }}
        className={clsx('h-full rounded-full', done ? 'bg-pos' : 'fill')} />
      {ticks && [25, 50, 75].map((t) => <span key={t} className="absolute -top-0.5 h-[calc(100%+4px)] w-0.5 rounded bg-bg" style={{ left: `${t}%` }} />)}
    </div>
  );
}

/** The Midnight-style ring used on a goal. */
export function ProgressRing({ value, size = 220, children }: { value: number; size?: number; children?: React.ReactNode }) {
  const r = size / 2 - 14, C = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <defs><linearGradient id="ring-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--accent)" /><stop offset="1" stopColor="var(--primary)" /></linearGradient></defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth="16" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ring-fill)" strokeWidth="16" strokeLinecap="round"
          strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - Math.min(100, value) / 100) }} transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }} />
        {[25, 50, 75].map((m) => { const a = (m / 100) * 2 * Math.PI; return <line key={m} x1={size / 2 + (r - 10) * Math.cos(a)} y1={size / 2 + (r - 10) * Math.sin(a)} x2={size / 2 + (r + 10) * Math.cos(a)} y2={size / 2 + (r + 10) * Math.sin(a)} stroke="var(--bg)" strokeWidth="4" />; })}
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

/** Small area chart of the last weeks' savings for the balance card. */
export function Sparkline({ values }: { values: number[] }) {
  const w = 310, h = 64, max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * w, h - 6 - (v / max) * (h - 14)] as const);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-16 w-full" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${d} L${w} ${h} L0 ${h} Z`} fill="var(--accent)" opacity=".22" />
      <motion.path d={d} fill="none" stroke="var(--ink)" className="dark:[stroke:var(--accent)]" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }} />
    </svg>
  );
}
