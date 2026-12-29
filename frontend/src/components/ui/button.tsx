import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/** Nút theo phong cách shadcn/ui, đã chỉnh theo design token Locavia */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary-strong text-white shadow-pop hover:brightness-105',
        secondary: 'bg-water text-white shadow-pop hover:brightness-105',
        soft: 'bg-cream text-ink hover:bg-cream-deep',
        outline: 'border-2 border-line bg-card text-ink hover:bg-cream',
        ghost: 'text-ink hover:bg-cream',
      },
      size: {
        sm: 'h-9 rounded-pill px-3 text-sm',
        md: 'h-11 rounded-pill px-5 text-[15px]',
        lg: 'h-13 rounded-pill px-6 text-base',
        icon: 'size-11 rounded-full',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
));
Button.displayName = 'Button';
