import { useEffect, useState } from 'react';
import { Network } from '@capacitor/network';
import { isNativePlatform } from '../lib/platform.ts';

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let removed = false;
    let listenerHandle: { remove: () => Promise<void> } | null = null;

    if (isNativePlatform()) {
      void Network.getStatus()
        .then((status) => {
          if (!removed) setIsOnline(status.connected);
        })
        .catch(() => {});

      void Network.addListener('networkStatusChange', (status) => {
        if (!removed) setIsOnline(status.connected);
      })
        .then((handle) => {
          if (removed) {
            void handle.remove();
          } else {
            listenerHandle = handle;
          }
        })
        .catch(() => {});
    }

    return () => {
      removed = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (listenerHandle) {
        void listenerHandle.remove();
      }
    };
  }, []);

  return isOnline;
}
