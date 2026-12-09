import React from 'react';
import { WifiOff } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { isRtl } = useStore();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] inset-x-4 sm:inset-x-auto sm:end-4 z-[90] flex items-center justify-center gap-2 rounded-full bg-amber-500 text-[#121211] px-4 py-2 text-xs font-extrabold shadow-lg pointer-events-none"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isRtl
          ? 'لا يوجد اتصال بالإنترنت — يتم عرض البيانات المحفوظة'
          : 'Offline Mode — Cached data is being used'}
      </span>
    </div>
  );
};
