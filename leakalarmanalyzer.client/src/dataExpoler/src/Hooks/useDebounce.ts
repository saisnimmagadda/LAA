import { useState, useCallback } from 'react';

function useDebounce<T extends (...args: any[]) => void>(
  callback: T,
  delay: number
): (...args: Parameters<T>) => void {
  const [timeoutId, setTimeoutId] = useState<number | null>(null);

  const debouncedFunction = useCallback((...args: Parameters<T>) => {
    if (timeoutId) clearTimeout(timeoutId);
    const newTimeout = window.setTimeout(() => callback(...args), delay);
    setTimeoutId(newTimeout);
  }, [callback, delay, timeoutId]);

  return debouncedFunction;
}

export { useDebounce };
export default useDebounce;
