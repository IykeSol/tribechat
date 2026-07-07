import { useState, useEffect } from 'react';
import { getUnreadCount } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

// Polls the unread DM count for nav badges
export const useUnreadMessages = (intervalMs = 15000) => {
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
        const { data } = await getUnreadCount();
        if (!cancelled) setCount(data.count || 0);
      } catch {
        // Silent — badge is non-critical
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
