import { motion } from 'motion/react';
import { haptic } from './sport';

export function Segmented<T extends string>({ id, value, options, onChange }: {
  id: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-[10px] bg-[var(--sep)] p-[2px]">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => { haptic(); onChange(o.value); }}
          className="relative h-8 flex-1 rounded-[8px] text-[13px] font-semibold"
        >
          {o.value === value && (
            <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-[8px] bg-[var(--card)] shadow-sm"
              transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, color, onClick, children }: {
  active: boolean; color?: string; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.94 }}
      onClick={() => { haptic(); onClick(); }}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-semibold transition-colors"
      style={active
        ? { background: color ?? 'var(--text)', color: color ? '#fff' : 'var(--bg)' }
        : { background: 'var(--card)', color: 'var(--text)' }}
    >
      {children}
    </motion.button>
  );
}
