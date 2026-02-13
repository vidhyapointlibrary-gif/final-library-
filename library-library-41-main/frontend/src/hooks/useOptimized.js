import { useState, useEffect, useCallback, useRef } from 'react';

// Simple cache implementation
const cache = new Map();
const CACHE_DURATION = 60000; // 1 minute default

/**
 * Custom hook for data fetching with caching, loading states, and error handling
 */
export function useFetch(fetchFn, dependencies = [], options = {}) {
  const {
    cacheKey = null,
    cacheDuration = CACHE_DURATION,
    immediate = true,
    onSuccess = null,
    onError = null,
  } = options;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);

  const execute = useCallback(async (...args) => {
    // Check cache first
    if (cacheKey) {
      const cached = cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < cacheDuration) {
        setData(cached.data);
        setLoading(false);
        return cached.data;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const result = await fetchFn(...args);
      
      if (!mountedRef.current) return;
      
      setData(result);
      setLoading(false);

      // Update cache
      if (cacheKey) {
        cache.set(cacheKey, { data: result, timestamp: Date.now() });
      }

      if (onSuccess) onSuccess(result);
      return result;
    } catch (err) {
      if (!mountedRef.current) return;
      
      setError(err);
      setLoading(false);
      if (onError) onError(err);
      throw err;
    }
  }, [fetchFn, cacheKey, cacheDuration, onSuccess, onError]);

  useEffect(() => {
    mountedRef.current = true;
    if (immediate) {
      execute();
    }
    return () => {
      mountedRef.current = false;
    };
  }, dependencies);

  const refetch = useCallback(() => {
    // Invalidate cache
    if (cacheKey) {
      cache.delete(cacheKey);
    }
    return execute();
  }, [cacheKey, execute]);

  return { data, loading, error, execute, refetch };
}

/**
 * Invalidate cache entries by key pattern
 */
export function invalidateCache(keyPattern) {
  if (typeof keyPattern === 'string') {
    cache.delete(keyPattern);
  } else if (keyPattern instanceof RegExp) {
    for (const key of cache.keys()) {
      if (keyPattern.test(key)) {
        cache.delete(key);
      }
    }
  }
}

/**
 * Clear all cache
 */
export function clearCache() {
  cache.clear();
}

/**
 * Debounce hook
 */
export function useDebounce(value, delay = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Local storage hook with sync
 */
export function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.warn(`Error reading localStorage key "${key}":`, error);
      return initialValue;
    }
  });

  const setValue = useCallback((value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.warn(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, storedValue]);

  return [storedValue, setValue];
}

/**
 * Previous value hook
 */
export function usePrevious(value) {
  const ref = useRef();
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref.current;
}

/**
 * Media query hook
 */
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => 
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    const handler = (e) => setMatches(e.matches);
    
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [query]);

  return matches;
}

/**
 * Mobile detection hook
 */
export function useIsMobile() {
  return useMediaQuery('(max-width: 768px)');
}

/**
 * Intersection observer hook for lazy loading
 */
export function useInView(options = {}) {
  const [isInView, setIsInView] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsInView(entry.isIntersecting);
    }, { threshold: 0.1, ...options });

    observer.observe(element);
    return () => observer.disconnect();
  }, [options]);

  return [ref, isInView];
}
