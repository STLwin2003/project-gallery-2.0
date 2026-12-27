import { cn } from '@/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'inverse' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

const baseStyles =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition duration-200 ease-out disabled:pointer-events-none disabled:opacity-50';

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-ink text-white shadow-[0_14px_30px_-16px_rgba(20,23,31,0.9)] hover:-translate-y-0.5 hover:bg-accent-strong hover:shadow-[0_18px_36px_-16px_rgba(49,87,232,0.7)]',
  secondary:
    'border border-ink/15 bg-surface/80 text-ink hover:-translate-y-0.5 hover:border-ink/30 hover:bg-surface',
  inverse: 'bg-surface text-ink hover:-translate-y-0.5 hover:bg-amber',
  ghost: 'text-ink hover:bg-ink/5',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-sm sm:text-[0.95rem]',
};

/** Shared button/link styling for the design system. */
export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className,
}: ButtonStyleOptions = {}): string {
  return cn(baseStyles, variantStyles[variant], sizeStyles[size], className);
}
