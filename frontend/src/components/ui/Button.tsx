'use client';

import Link from 'next/link';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const BASE =
  'group relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-medium tracking-tight ' +
  'transition-[color,background-color,border-color,transform] duration-400 ease-expo active:scale-[0.98] ' +
  'disabled:pointer-events-none disabled:opacity-35 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-primary';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-ink hover:bg-primary-hover',
  secondary: 'border border-ink-line-strong text-bone hover:border-bone-faint hover:bg-surface-hover',
  ghost: 'text-bone-dim hover:text-bone hover:bg-surface-hover',
  danger: 'border border-ink-line-strong text-bone-dim hover:border-bad/60 hover:text-bad',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[12px]',
  md: 'h-10 px-4 text-[13px]',
  lg: 'h-12 px-6 text-[14px]',
};

export function buttonClass(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra = ''): string {
  return `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  /** Trailing icon that nudges right on hover. */
  trailing?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading = false, icon, trailing, className = '', children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {loading ? <Loader2 size={14} strokeWidth={1.75} className="animate-spin" /> : icon}
      {children}
      {trailing && !loading && (
        <span className="transition-transform duration-600 ease-expo group-hover:translate-x-0.5">{trailing}</span>
      )}
    </button>
  );
});

interface ButtonLinkProps {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
  external?: boolean;
}

export function ButtonLink({
  href,
  variant = 'secondary',
  size = 'md',
  icon,
  trailing,
  className = '',
  children,
  external = false,
}: ButtonLinkProps) {
  const inner = (
    <>
      {icon}
      {children}
      {trailing && <span className="transition-transform duration-600 ease-expo group-hover:translate-x-0.5">{trailing}</span>}
    </>
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, size, className)}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {inner}
    </Link>
  );
}
