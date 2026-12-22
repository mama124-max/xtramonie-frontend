import clsx from 'clsx';

export function Logo({ className }: { className?: string; soft?: boolean }) {
  const base = import.meta.env.BASE_URL;
  const look = clsx('select-none object-contain', className);
  return (
    <>
      <img src={`${base}xtramonie-logo.png`} alt="Xtramonie: make savings a habit, not a struggle" draggable={false} className={clsx(look, 'dark:hidden')} />
      <img src={`${base}xtramonie-logo-dark.png`} alt="" aria-hidden="true" draggable={false} className={clsx(look, 'hidden dark:block')} />
    </>
  );
}
