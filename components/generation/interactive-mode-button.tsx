'use client';

import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { Atom } from 'lucide-react';
import { cn } from '@/lib/utils';

type DataAttributes = {
  [key: `data-${string}`]: string | number | boolean | undefined;
};

type InteractiveModeButtonProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'aria-pressed' | 'children'
> &
  DataAttributes & {
    pressed: boolean;
    label: string;
    onPressedChange: (pressed: boolean) => void;
  };

export const InteractiveModeButton = forwardRef<HTMLButtonElement, InteractiveModeButtonProps>(
  function InteractiveModeButton(
    { pressed, label, onPressedChange, className, onClick, ...buttonProps },
    ref,
  ) {
    return (
      <button
        {...buttonProps}
        ref={ref}
        type="button"
        aria-pressed={pressed}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) onPressedChange(!pressed);
        }}
        className={cn(
          'relative inline-flex h-9 shrink-0 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-sm border px-3 text-xs font-medium transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2dd4bf] motion-reduce:transition-none motion-reduce:active:scale-100',
          pressed
            ? 'border-[#2dd4bf]/70 bg-[#0f3128] text-[#99f6e4]'
            : 'border-border bg-transparent text-muted-foreground hover:border-[#2dd4bf]/50 hover:text-foreground',
          className,
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-2 rounded-full transition-colors',
            pressed ? 'bg-[#2dd4bf] shadow-[0_0_6px_#2dd4bf]' : 'bg-muted-foreground/40',
          )}
        />
        <Atom aria-hidden="true" className="size-3.5" />
        <span>{label}</span>
      </button>
    );
  },
);
