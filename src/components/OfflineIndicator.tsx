import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#D4A64A] bg-[#5C141B] px-3.5 py-2 text-xs font-semibold text-[#FFF7E8] shadow-xl"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#F2D58B]" aria-hidden="true" />
      <span>Offline Mode — Browsing cached Rajasthani catalog</span>
    </div>
  );
}
