import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Infinite scroll / paginated loader.
 *
 * @param {(page:number)=>Promise} fetchFunction  returns axios response
 * @param {any} resetKey  when this changes, the list resets and reloads from
 *                        page 1 (e.g. the profile address on the Profile page).
 *                        Leave undefined for feeds that load once on mount.
 */
export const useInfiniteScroll = (fetchFunction, resetKey) => {
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Refs keep loadMore stable while always seeing the latest values
  const fnRef = useRef(fetchFunction);
  fnRef.current = fetchFunction;
  const pageRef = useRef(1);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);

  const load = useCallback(async (reset = false) => {
    if (loadingRef.current) return;
    if (!reset && !hasMoreRef.current) return;

    loadingRef.current = true;
    setLoading(true);
    setError(null);

    const requestedPage = reset ? 1 : pageRef.current;

    try {
      const response = await fnRef.current(requestedPage);
      const data = response.data;
      const newItems = data.posts || data.creators || data || [];
      const pagination = data.pagination;

      setItems((prev) => (reset ? newItems : [...prev, ...newItems]));
      pageRef.current = requestedPage + 1;

      const more = pagination
        ? pagination.hasMore
        : newItems.length > 0;
      hasMoreRef.current = more;
      setHasMore(more);
    } catch (err) {
      console.error('Error loading items:', err);
      setError(err.message);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => {
    pageRef.current = 1;
    hasMoreRef.current = true;
    setHasMore(true);
    setItems([]);
    load(true);
  }, [load]);

  const loadMore = useCallback(() => load(false), [load]);

  // Load on mount and whenever the reset key changes (profile → profile, etc.)
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  return {
    items,
    loading,
    error,
    hasMore,
    loadMore,
    refresh,
  };
};
