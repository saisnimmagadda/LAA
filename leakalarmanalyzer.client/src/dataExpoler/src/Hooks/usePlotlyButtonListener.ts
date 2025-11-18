import { useEffect, useRef } from 'react';

interface UsePlotlyButtonListenerProps {
  isLayoutUpdating: boolean;
  setIsLayoutUpdating: React.Dispatch<React.SetStateAction<boolean>>;
  chartRef: React.RefObject<any>;
  chartId: string;
  onRangeButtonClick?: (label: string) => void;
  isFullViewOpen?: boolean;
}

const usePlotlyButtonListener = ({
  isLayoutUpdating,
  setIsLayoutUpdating,
  chartRef,
  chartId,
  onRangeButtonClick,
  isFullViewOpen,
}: UsePlotlyButtonListenerProps) => {
  const lastElRef = useRef<any>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  useEffect(() => {
    const attachListener = (plotEl: HTMLElement) => {
      if (!plotEl) return;

      const handleButtonClick = (evt: MouseEvent) => {
        const btn = (evt.target as HTMLElement).closest('.button');
        if (!btn) return;
        const container = btn.closest('.js-plotly-plot');
        if (container !== plotEl) return;

        const label = btn.querySelector('.selector-text')?.textContent;
        if (!label) return;

        // Handle range selector buttons
        if (["60min", "ALL", "1D", "1W", "1M", "3M", "1Y", "All"].includes(label) && onRangeButtonClick) {
          evt.preventDefault();
          evt.stopPropagation();
          // Convert 'All' to 'ALL' for consistency
          const normalizedLabel = label === 'All' ? 'ALL' : label;
          onRangeButtonClick(normalizedLabel);
          
          // throttle layout updates
          if (!isLayoutUpdating) {
            setIsLayoutUpdating(true);
            setTimeout(() => setIsLayoutUpdating(false), 300);
          }
        }
      };

      // Remove old listener if exists
      if (lastElRef.current && lastElRef.current !== plotEl) {
        lastElRef.current.removeEventListener('click', handleButtonClick);
      }

      // Add new listener
      plotEl.addEventListener('click', handleButtonClick);
      lastElRef.current = plotEl;

      return handleButtonClick;
    };

    const setupObservers = () => {
      const plotEl = chartRef.current?.el;
      if (!plotEl) return;

      // Clean up old observers
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
      }

      // Setup mutation observer
      observerRef.current = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === 'childList') {
            const newEl = chartRef.current?.el;
            if (newEl && newEl !== lastElRef.current) {
              attachListener(newEl);
            }
          }
        }
      });

      // Setup resize observer
      resizeObserverRef.current = new ResizeObserver(() => {
        const newEl = chartRef.current?.el;
        if (newEl && newEl !== lastElRef.current) {
          attachListener(newEl);
        }
      });

      // Start observing
      if (plotEl.parentNode) {
        observerRef.current.observe(plotEl.parentNode, { 
          childList: true, 
          subtree: true 
        });
      }
      resizeObserverRef.current.observe(plotEl);

      // Initial listener attachment
      const handleButtonClick = attachListener(plotEl);

      return handleButtonClick;
    };

    // Initial setup
    const handleButtonClick = setupObservers();

    // Cleanup
    return () => {
      if (lastElRef.current) {
        lastElRef.current.removeEventListener('click', handleButtonClick);
      }
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
      }
    };
  }, [
    isLayoutUpdating,
    setIsLayoutUpdating,
    chartRef,
    chartId,
    onRangeButtonClick,
    isFullViewOpen, // This dependency ensures the hook re-runs when fullscreen changes
  ]);
};

export default usePlotlyButtonListener;
