import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'row' | 'pill';
  onAfterAction?: () => void;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onAfterAction,
  className = '',
}) => {
  const { isRtl } = useStore();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // إخفاء الزر تلقائياً إذا كان التطبيق مثبّتاً بالفعل (display-mode: standalone)
  if (isInstalled) {
    return null;
  }

  // لا يظهر إلا إذا كان المتصفح يدعم التثبيت الفوري أو كان المستخدم على iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  const label = isRtl ? 'ثبّت التطبيق' : 'Install App';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onAfterAction?.();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'row' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-colors cursor-pointer bg-[var(--brand-primary)] text-[var(--brand-on-primary)] hover:opacity-95 shadow-xs ${className}`}
        >
          <span className="inline-flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>{label}</span>
          </span>
          <Download className="w-4 h-4 shrink-0" />
        </button>
      ) : variant === 'pill' ? (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-extrabold shadow-xs hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--brand-primary)] text-[var(--brand-on-primary)] text-xs font-extrabold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-xs ${className}`}
          aria-label={label}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{label}</span>
        </button>
      )}

      {/* تعليمات التثبيت لأجهزة iPhone / iPad (Safari) */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={() => setShowIOSGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label={isRtl ? 'تثبيت التطبيق على آيفون' : 'Install on iPhone'}
        >
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[var(--bg-card)] text-[var(--text-primary)] border border-[var(--border-color)] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-2xl bg-[var(--brand-primary)] text-[var(--brand-on-primary)] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <h3 className="font-display font-extrabold text-base">
                  {isRtl ? 'ثبّت التطبيق على آيفون' : 'Install on iPhone / iPad'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-8 h-8 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                aria-label={isRtl ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-4 text-xs sm:text-sm leading-relaxed text-[var(--text-primary)] font-semibold flex items-start gap-2.5">
              <Share className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
              <span>
                {isRtl
                  ? 'اضغط زر المشاركة ثم إضافة إلى الشاشة الرئيسية'
                  : 'Tap the Share button in Safari, then choose Add to Home Screen.'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-full bg-[var(--btn-ink-bg)] hover:bg-[var(--btn-ink-hover)] text-[var(--btn-ink-text)] text-xs font-bold cursor-pointer"
            >
              {isRtl ? 'حسناً' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
