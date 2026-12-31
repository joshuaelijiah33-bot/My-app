import { useEffect, useState } from 'react';

export function useLiveClock(enabled = true, intervalMs = 1000) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    if (!enabled) return undefined;
    setNow(new Date());
    const id = window.setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs]);

  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const dayIso = `${monthKey}-${String(now.getDate()).padStart(2, '0')}`;
  const time24 = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return { now, monthKey, dayIso, time24 };
}
