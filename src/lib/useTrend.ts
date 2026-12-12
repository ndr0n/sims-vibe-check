import { useEffect, useState } from 'react';

export type Trend = 'up' | 'down' | null;

/** Which way a number last moved, for a few seconds after each change. */
export function useTrend(value: number, holdMs = 3500): Trend {
  const [seen, setSeen] = useState(value);
  const [trend, setTrend] = useState<Trend>(null);

  // Adjusting state while rendering is React's own way to follow a changed
  // value without painting the stale one first.
  if (value !== seen) {
    setSeen(value);
    setTrend(value > seen ? 'up' : 'down');
  }

  useEffect(() => {
    if (trend === null) return undefined;
    const timer = setTimeout(() => setTrend(null), holdMs);
    return () => clearTimeout(timer);
    // `seen` is listed so that a further change starts the wait again.
  }, [trend, seen, holdMs]);

  return trend;
}
