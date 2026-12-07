'use client';

import { motion } from 'framer-motion';

interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id: string;
}

/** Labelled switch row. */
export function Toggle({ checked, onChange, label, description, id }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-6 border-t border-ink-line py-4">
      <label htmlFor={id} className="flex min-w-0 cursor-pointer flex-col gap-1">
        <span className="text-[15px] font-medium tracking-tight text-bone">{label}</span>
        {description && <span className="text-[13px] text-bone-faint">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-400 ease-expo ${
          checked ? 'border-primary bg-primary' : 'border-ink-line-strong bg-transparent'
        }`}
      >
        <motion.span
          className={`absolute top-[3px] block h-4 w-4 rounded-full ${checked ? 'bg-primary-ink' : 'bg-bone-faint'}`}
          initial={false}
          animate={{ x: checked ? 22 : 3 }}
          transition={{ type: 'spring', stiffness: 700, damping: 36 }}
        />
      </button>
    </div>
  );
}
