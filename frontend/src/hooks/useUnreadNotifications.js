import { useState, useEffect } from 'react';
import { getUnreadNotifications } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

// Polls the unread notification count for the bell badge (near real-time).
export const useUnreadNotifications = (intervalMs = 12000) => {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setCount(0);
      return;
    }

    let cancelled = false;
    const fetchCount = async () => {
      try {
        const { data } = await getUnreadNotifications();
        if (!cancelled) setCount(data.count || 0);
      } catch {
        // non-critical
      }
    };

    fetchCount();
    const timer = setInterval(fetchCount, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user, intervalMs]);

  return count;
};
