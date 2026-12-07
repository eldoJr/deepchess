'use client';

import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';

const CONTROL =
  'w-full border border-ink-line bg-transparent px-3.5 text-[14px] text-bone placeholder:text-bone-faint/70 ' +
  'transition-[border-color,background-color] duration-400 ease-expo hover:border-ink-line-strong ' +
  'focus:border-primary focus:bg-surface focus:outline-none aria-[invalid=true]:border-bad';

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  /** Right side of the label row. */
  aside?: ReactNode;
}

export function Field({ label, htmlFor, hint, error, children, aside }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={htmlFor} className="eyebrow">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p role="alert" className="text-[12px] text-bad">
          {error}
        </p>
      ) : (
        hint && <p className="text-[12px] text-bone-faint">{hint}</p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className = '', ...rest },
  ref,
) {
  return <input ref={ref} className={`${CONTROL} h-11 ${className}`} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className = '', ...rest },
  ref,
) {
  return <textarea ref={ref} className={`${CONTROL} resize-y py-3 font-mono text-[12.5px] leading-relaxed ${className}`} {...rest} />;
});

interface RangeProps {
  id: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  label: string;
}

/** Hairline range slider with a filled track. */
export function Range({ id, value, min, max, step = 1, onChange, label }: RangeProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <input
      id={id}
      type="range"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="range-hairline w-full"
      style={{ ['--pct' as string]: `${pct}%` }}
    />
  );
}
