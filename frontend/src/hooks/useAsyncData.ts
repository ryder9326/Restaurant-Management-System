import { useCallback, useEffect, useState } from 'react';

export interface AsyncDataState<T> {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

export function useAsyncData<T>(
  fetcher: () => Promise<T>,
  initialValue: T,
  autoSyncMs = 0
): AsyncDataState<T> {
  const [data, setData] = useState<T>(initialValue);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetcher()
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Đã xảy ra lỗi khi tải dữ liệu.'
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fetcher, reloadTick]);

  useEffect(() => {
    if (autoSyncMs <= 0) return;

    let cancelled = false;
    const syncSilently = () => {
      if (document.visibilityState !== 'visible') return;
      fetcher()
        .then((result) => {
          if (!cancelled) {
            setData(result);
          }
        })
        .catch(() => {
          // Giữ dữ liệu hiện tại nếu lỗi đồng bộ nền tạm thời
        });
    };

    const intervalId = window.setInterval(syncSilently, autoSyncMs);
    window.addEventListener('focus', syncSilently);
    document.addEventListener('visibilitychange', syncSilently);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', syncSilently);
      document.removeEventListener('visibilitychange', syncSilently);
    };
  }, [fetcher, autoSyncMs]);

  return { data, loading, error, reload };
}
