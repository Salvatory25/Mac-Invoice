import { cn } from '@/lib/utils';

interface LogoProps {
  variant?: 'dark' | 'light' | 'lime';
  showTagline?: boolean;
  className?: string;
}

export function Logo({ variant = 'dark', showTagline = false, className }: LogoProps) {
  const isLightText = variant === 'light' || variant === 'lime';
  const isLime = variant === 'lime';
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-lg p-1.5 shadow-sm',
          isLime
            ? 'bg-[#a3d929]'
            : variant === 'light'
              ? 'bg-white'
              : 'bg-navy-900'
        )}
      >
        <img
          src="/logo.png"
          alt="Mac-Invoice Logo"
          className={cn(
            'h-full w-full object-contain',
            variant === 'dark' && 'invert'
          )}
        />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            'text-base font-bold tracking-tight',
            isLightText ? 'text-white' : 'text-navy-900'
          )}
        >
          Mac-Invoice
        </span>
        {showTagline ? (
          <span
            className={cn(
              'mt-0.5 text-[11px]',
              isLime ? 'text-neutral-400' : isLightText ? 'text-navy-200' : 'text-slate-500'
            )}
          >
            by MacTech Digital
          </span>
        ) : null}
      </div>
    </div>
  );
}
