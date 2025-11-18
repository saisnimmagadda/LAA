import { useState, useCallback, useMemo } from 'react';
import type { TimeRangeOption } from './TimeRangeSelector';

// Duration constants in milliseconds
const DURATIONS = {
  '60min': 60 * 60 * 1000, // 1 hour
  '1D': 24 * 60 * 60 * 1000, // 1 day
  '1W': 7 * 24 * 60 * 60 * 1000, // 1 week
  '1M': 30 * 24 * 60 * 60 * 1000, // 1 month (30 days)
  '3M': 90 * 24 * 60 * 60 * 1000, // 3 months (90 days)
  '1Y': 365 * 24 * 60 * 60 * 1000, // 1 year (365 days)
} as const;

// Duration labels for debugging
const DURATION_LABELS = {
  '60min': '1 Hour',
  '1D': '1 Day',
  '1W': '1 Week',
  '1M': '1 Month',
  '3M': '3 Months',
  '1Y': '1 Year',
} as const;

// Tolerance for duration matching (5% tolerance)
const DURATION_TOLERANCE = 0.05;

/**
 * Calculates the duration of the current zoom window
 */
export const calculateZoomDuration = (startDate: string, endDate: string): number => {
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  return end - start;
};

/**
 * Determines which range button should be active based on the current zoom window duration
 */
export const getActiveRangeForDuration = (duration: number, currentZoomWindow: { start: string; end: string } | null, traces: any[]): string | null => {
  // Special case for "ALL" - check if zoom window covers the entire data range
  if (currentZoomWindow && traces.length > 0) {
    const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
    if (visibleTraces.length > 0) {
      let allTimestamps: string[] = [];
      visibleTraces.forEach(trace => {
        if (Array.isArray(trace.x)) {
          allTimestamps = allTimestamps.concat(trace.x as string[]);
        }
      });

      if (allTimestamps.length > 0) {
        const timestampMap = new Map(allTimestamps.map(x => [new Date(x).getTime(), x]));
        const allDates = Array.from(timestampMap.keys()).sort((a, b) => a - b);
        
        const dataStartTime = allDates[0];
        const dataEndTime = allDates[allDates.length - 1];
        const zoomStartTime = new Date(currentZoomWindow.start).getTime();
        const zoomEndTime = new Date(currentZoomWindow.end).getTime();
        
        // Check if zoom window covers the entire data range (with small tolerance)
        const tolerance = (dataEndTime - dataStartTime) * 0.01; // 1% tolerance
        if (zoomStartTime <= dataStartTime + tolerance && zoomEndTime >= dataEndTime - tolerance) {
          return 'ALL';
        }
      }
    }
  }

  // Check other predefined durations
  for (const [rangeValue, rangeDuration] of Object.entries(DURATIONS)) {
    if (rangeValue === 'ALL') continue; // Skip ALL as it's handled above
    
    const tolerance = rangeDuration * DURATION_TOLERANCE;
    const minDuration = rangeDuration - tolerance;
    const maxDuration = rangeDuration + tolerance;
    
    if (duration >= minDuration && duration <= maxDuration) {
      return rangeValue;
    }
  }
  return null;
};

export const useTimeRangeSelector = (
  onRangeButtonClick: (label: string) => void,
  currentZoomWindow?: { start: string; end: string } | null,
  traces?: any[]
) => {
  const [selectedRange, setSelectedRange] = useState<string>('60min');

  const timeRangeOptions: TimeRangeOption[] = [
    { label: '1H', value: '60min', count: 1, step: 'hour', stepmode: 'backward' },
    { label: '1D', value: '1D', count: 1, step: 'day', stepmode: 'backward' },
    { label: '1W', value: '1W', count: 7, step: 'day', stepmode: 'backward' },
    { label: '1M', value: '1M', count: 1, step: 'month', stepmode: 'backward' },
    { label: '3M', value: '3M', count: 3, step: 'month', stepmode: 'backward' },
    { label: '1Y', value: '1Y', count: 1, step: 'year', stepmode: 'backward' },
    { label: 'ALL', value: 'ALL', step: 'all' },
  ];

  // Calculate the active range based on current zoom window
  const activeRange = useMemo(() => {
    if (!currentZoomWindow) {
      return selectedRange;
    }
    
    const duration = calculateZoomDuration(currentZoomWindow.start, currentZoomWindow.end);
    const matchedRange = getActiveRangeForDuration(duration, currentZoomWindow, traces || []);
    
    // Debug logging
    console.log('Zoom Duration:', duration, 'ms', `(${Math.round(duration / (60 * 60 * 1000) * 100) / 100} hours)`);
    console.log('Matched Range:', matchedRange, matchedRange ? `(${DURATION_LABELS[matchedRange as keyof typeof DURATION_LABELS]})` : 'No match');
    console.log('Current Zoom Window:', currentZoomWindow);
    
    // If no exact match found, return null to show no active button
    return matchedRange;
  }, [currentZoomWindow, selectedRange, traces]);

  const handleRangeSelect = useCallback((value: string) => {
    setSelectedRange(value);
    onRangeButtonClick(value);
  }, [onRangeButtonClick]);

  return {
    selectedRange: activeRange || selectedRange, // Use activeRange if available, otherwise fall back to selectedRange
    timeRangeOptions,
    handleRangeSelect,
    // Add a flag to indicate if the current zoom window matches any predefined range
    isExactMatch: activeRange !== null,
  };
}; 