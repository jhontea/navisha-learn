// ============================================================
// Navisha Learn — useNetworkStatus Hook
// ============================================================

"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useT } from "@/store/uiStore";

interface NetworkStatus {
  isOnline: boolean;
  wasOffline: boolean;
}

type PendingCall = {
  id: string;
  fn: () => Promise<unknown>;
};

export function useNetworkStatus(): NetworkStatus & {
  queueWhenOffline: <T>(fn: () => Promise<T>) => Promise<T | null>;
} {
  // Use lazy initializer to avoid hydration mismatch and eliminate
  // the need for a separate useEffect to sync navigator.onLine.
  const [status, setStatus] = useState<NetworkStatus>(() => ({
    isOnline: typeof window !== 'undefined' ? navigator.onLine : true,
    wasOffline: false,
  }));

  // Instance-level refs so each hook consumer has its own queue.
  const pendingQueueRef = useRef<PendingCall[]>([]);

  const flushQueue = useCallback(() => {
    const queue = [...pendingQueueRef.current];
    pendingQueueRef.current = [];
    queue.forEach(({ fn }) => fn().catch(console.error));
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setStatus((prev) => ({ ...prev, isOnline: true, wasOffline: true }));
      flushQueue();
    };

    const handleOffline = () => {
      setStatus((prev) => ({ ...prev, isOnline: false }));
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      // Cleanup: clear pending queue on unmount to prevent memory leak
      pendingQueueRef.current = [];
    };
  }, [flushQueue]);

  const queueWhenOffline = useCallback(<T,>(fn: () => Promise<T>): Promise<T | null> => {
    if (status.isOnline) {
      return fn();
    }
    return new Promise((resolve) => {
      const id = crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
      pendingQueueRef.current.push({
        id,
        fn: async () => {
          const result = await fn();
          resolve(result);
        },
      });
    });
  }, [status.isOnline]);

  return { ...status, queueWhenOffline };
}

// Network Banner Component
export function NetworkBanner() {
  const { isOnline, wasOffline } = useNetworkStatus();
  const t = useT();
  const [showRecovered, setShowRecovered] = useState(false);
  const recoveredTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    // UI feedback for reconnection. This is a legitimate use of setState in useEffect
    // because we're synchronizing with an external system (network status change).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (wasOffline && isOnline) {
      // Clear any pending timer from previous status change
      if (recoveredTimerRef.current) clearTimeout(recoveredTimerRef.current);
      setShowRecovered(true);
      recoveredTimerRef.current = setTimeout(() => setShowRecovered(false), 3000);
    }
    return () => clearTimeout(recoveredTimerRef.current);
  }, [wasOffline, isOnline]);

  if (!isOnline) {
    return (
      <div
        role="alert"
        className="fixed left-0 right-0 top-0 z-50 py-2.5 text-center text-sm font-semibold text-on-danger"
        style={{ background: "var(--danger)" }}
      >
        {t.network.offline}
      </div>
    );
  }

  if (showRecovered) {
    return (
      <div
        role="status"
        className="fixed left-0 right-0 top-0 z-50 py-2.5 text-center text-sm font-semibold text-on-success animate-pulse-soft"
        style={{ background: "var(--success)" }}
      >
        {t.network.recovered}
      </div>
    );
  }

  return null;
}
