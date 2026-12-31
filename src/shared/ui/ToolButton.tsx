import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../utils/cn';

export interface ToolButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  active?: boolean;
  /** Layout direction for icon + label. */
  orientation?: 'vertical' | 'horizontal';
}

export function ToolButton({
  icon,
  label,
  active = false,
  orientation = 'vertical',
  className,
  type = 'button',
  ...props
}: ToolButtonProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      data-active={active ? 'true' : 'false'}
      className={cn(
        'inline-flex min-h-12 min-w-12 cursor-pointer select-none items-center justify-center rounded-md border-2 px-3 py-2',
        'transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        'disabled:cursor-not-allowed disabled:opacity-50',
        orientation === 'vertical'
          ? 'flex-col gap-1 text-sm leading-tight'
          : 'flex-row gap-2 text-base leading-tight',
        active
          ? 'border-accent bg-accent-soft font-bold text-accent shadow-sm'
          : 'border-transparent bg-transparent font-normal text-ink hover:border-border hover:bg-surface-hover',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="inline-flex h-5 w-5 items-center justify-center"
      >
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}
