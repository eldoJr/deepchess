'use client';
import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface NumberStepperProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}

/** Numeric input with hairline -/+ steppers. Typing is free; the value commits when valid and clamps on blur. */
export function NumberStepper({ id, label, value, min, max, step = 10, onChange }: NumberStepperProps) {
  const [text, setText] = useState(String(value));
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));

  useEffect(() => setText(String(value)), [value]);

  const btn =
    'flex h-12 w-12 shrink-0 items-center justify-center text-bone-dim transition-colors duration-400 ease-expo hover:bg-surface-hover hover:text-bone disabled:pointer-events-none disabled:opacity-35';
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="eyebrow">
        {label}
      </label>
      <div className="flex items-stretch border border-ink-line transition-colors duration-400 ease-expo focus-within:border-primary hover:border-ink-line-strong">
        <button type="button" aria-label={`Decrease ${label}`} className={btn} disabled={value <= min} onClick={() => onChange(clamp(value - step))}>
          <Minus size={16} strokeWidth={1.5} />
        </button>
        <input
          id={id}
          name={id}
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            const raw = e.target.value.replace(/[^\d]/g, '');
            setText(raw);
            const n = Number(raw);
            if (raw && n >= min && n <= max) onChange(n);
          }}
          onBlur={() => onChange(clamp(Number(text) || min))}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              onChange(clamp(value + step));
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              onChange(clamp(value - step));
            }
          }}
          className="display tnum min-w-0 flex-1 bg-transparent text-center text-[32px] text-bone outline-none"
        />
        <button type="button" aria-label={`Increase ${label}`} className={btn} disabled={value >= max} onClick={() => onChange(clamp(value + step))}>
          <Plus size={16} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
