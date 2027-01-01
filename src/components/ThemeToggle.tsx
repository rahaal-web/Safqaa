import React from 'react';
import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface ThemeToggleProps {
  /** وضع العرض: مضغوط للهيدر أو كامل مع النص للقوائم */
  variant?: 'icon' | 'pill' | 'row' | 'heroSquare';
  className?: string;
}

/**
 * زر التبديل بين الوضع الفاتح والوضع الداكن (Sun / Moon)
 * يتضمن حركة دوران وتغيير لون ناعمة لمدة 0.3 ثانية.
 */
export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'icon',
  className = '',
}) => {
  const { theme, toggleTheme, isRtl } = useStore();
  const isDark = theme === 'dark';

  const label = isDark
    ? isRtl
      ? 'التبديل إلى الوضع الفاتح'
      : 'Switch to light mode'
    : isRtl
    ? 'التبديل إلى الوضع الداكن'
    : 'Switch to dark mode';

  if (variant === 'row') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        aria-pressed={isDark}
        className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-bold bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-color)] transition-colors duration-300 cursor-pointer ${className}`}
      >
        <span className="flex items-center gap-3">
          <motion.span
            initial={false}
            animate={{ rotate: isDark ? 360 : 0, scale: [0.88, 1.06, 1] }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className="w-7 h-7 rounded-full bg-[var(--brand-primary-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0"
          >
            {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </motion.span>
          <span>
            {isRtl
              ? isDark
                ? 'الوضع الداكن'
                : 'الوضع الفاتح'
              : isDark
              ? 'Dark Mode'
              : 'Light Mode'}
          </span>
        </span>
        <span
          className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors duration-300 ${
            isDark ? 'bg-[var(--brand-primary)] justify-end' : 'bg-neutral-300 justify-start'
          }`}
        >
          <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
        </span>
      </button>
    );
  }

  if (variant === 'heroSquare') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={label}
        aria-pressed={isDark}
        title={label}
        className={`relative inline-flex items-center justify-center w-[50px] h-[50px] rounded-[16px] bg-white hover:bg-neutral-50 text-[#111111] border border-black/[0.06] shadow-[0_6px_18px_-10px_rgba(17,17,17,0.22)] dark:bg-[#1D1D26] dark:hover:bg-[#252531] dark:text-[#FFB400] dark:border-white/[0.12] dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.55)] transition-all duration-300 cursor-pointer active:scale-95 shrink-0 ${className}`}
      >
        <motion.span
          key={theme}
          initial={{ rotate: isDark ? -90 : 90, scale: 0.65, opacity: 0.4 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center justify-center"
        >
          {isDark ? (
            <Sun className="w-5 h-5 stroke-[1.85] text-[#FFB400]" />
          ) : (
            <Moon className="w-5 h-5 stroke-[1.85] text-[#111111]" />
          )}
        </motion.span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`relative inline-flex items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] transition-all duration-300 cursor-pointer active:scale-95 ${
        variant === 'pill' ? 'h-9 px-3 gap-1.5 text-xs font-bold' : 'w-10 h-10'
      } ${className}`}
    >
      <motion.span
        key={theme}
        initial={{ rotate: isDark ? -90 : 90, scale: 0.65, opacity: 0.4 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="flex items-center justify-center"
      >
        {isDark ? (
          <Sun className="w-[18px] h-[18px] text-[var(--brand-primary)]" />
        ) : (
          <Moon className="w-[18px] h-[18px] text-[var(--text-primary)]" />
        )}
      </motion.span>
      {variant === 'pill' && (
        <span className="hidden sm:inline">
          {isDark ? (isRtl ? 'فاتح' : 'Light') : isRtl ? 'داكن' : 'Dark'}
        </span>
      )}
    </button>
  );
};
