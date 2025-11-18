// Utility functions for ChartComponent
import type { ModeBarDefaultButtons } from 'plotly.js';
import type { PlotTrace } from './types';

// Function to format date in local time for API calls (similar to toISOString but local time)
const formatDateForAPI = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const milliseconds = String(date.getMilliseconds()).padStart(3, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;
};

export const mapPlotStyleToPlotly = (
    style: string,
    trace: PlotTrace,
    enableMarkers: boolean,
    lineType: string,
    pointType: string
): Partial<PlotTrace> => {
    // ...existing code from ChartComponent.tsx...
    const baseMode = (() => {
        switch (style.toLowerCase()) {
            case 'area':
            case 'bar':
            case 'line':
            case 'points':
            case 'points-line':
            case 'points-spline':
            case 'spline':
            default: return 'lines';
        }
    })();
    // If enableMarkers is false, always use lines mode (no markers)
    const finalMode = (enableMarkers === true 
        ? (baseMode !== 'markers' ? `${baseMode}+markers` : baseMode)
        : 'lines') as
        | "lines"
        | "markers"
        | "lines+markers"
        | "text"
        | "text+markers"
        | "text+lines"
        | "text+lines+markers"
        | "none"
        | undefined;
    const shape = style.toLowerCase().includes('spline') || trace.line?.shape === 'spline'
        ? 'spline'
        : 'linear';
    const allowedDashStyles = ['solid', 'dot', 'dash', 'longdash', 'dashdot', 'longdashdot'] as const;
    const validatedDash = allowedDashStyles.includes(lineType as any)
        ? (lineType as typeof allowedDashStyles[number])
        : 'solid';
    switch (style.toLowerCase()) {
        case 'area':
            return {
                ...trace,
                type: 'scattergl',
                fill: 'tozeroy',
                mode: finalMode,
                line: { ...trace.line, dash: validatedDash, shape },
                marker: { ...trace.marker, symbol: pointType },
            };
        case 'bar':
            return {
                ...trace,
                type: 'scatter',
                mode: undefined,
                fill: undefined
            };
        case 'line':
        case 'points':
        case 'points-line':
            return {
                ...trace,
                type: 'scattergl',
                mode: finalMode,
                fill: undefined,
                line: { ...trace.line, dash: validatedDash, shape },
                marker: { ...trace.marker, symbol: pointType },
            };
        case 'points-spline':
        case 'spline':
            return {
                ...trace,
                type: 'scattergl',
                mode: finalMode,
                fill: undefined,
                line: { ...trace.line, shape: 'spline', dash: validatedDash },
                marker: { ...trace.marker, symbol: pointType },
            };
        default:
            return {
                ...trace,
                type: 'scattergl',
                mode: finalMode,
                fill: undefined,
                line: { ...trace.line, dash: validatedDash, shape },
                marker: { ...trace.marker, symbol: pointType },
            };
    }
};

export function calculateFullXRange(traces: PlotTrace[]): [string, string] | null {
    let allTimestamps: string[] = [];
    let minTimestamp: string | null = null;
    let maxTimestamp: string | null = null;
    let minTime = Infinity;
    let maxTime = -Infinity;
    
    // Collect all timestamps from all traces
    traces.forEach(trace => {
        if (!trace.x || trace.visible === 'legendonly') return;
        
        trace.x.forEach(x => {
            // Handle null, undefined, or invalid values
            if (x == null) return;
            
            let xStr: string;
            try {
                // Convert to string if it's a Date object
                if (x instanceof Date) {
                    // Check if the Date object is valid before formatting
                    if (isNaN(x.getTime())) return;
                    xStr = formatDateForAPI(x);
                } else {
                    xStr = String(x);
                }
            } catch (error) {
                // Skip invalid values that can't be converted
                return;
            }
            
            const dateTime = new Date(xStr).getTime();
            if (isNaN(dateTime)) return;
            
            allTimestamps.push(xStr);
            
            // Track the actual min and max timestamps
            if (dateTime < minTime) {
                minTime = dateTime;
                minTimestamp = xStr;
            }
            if (dateTime > maxTime) {
                maxTime = dateTime;
                maxTimestamp = xStr;
            }
        });
    });
    
    // Return the actual timestamp strings that correspond to min and max times
    if (minTimestamp && maxTimestamp) {
        return [minTimestamp, maxTimestamp];
    }
    
    return null;
}

export function calculateYAxisRange(traces: PlotTrace[], xRange: [string, string]): [number, number] | null {
    const visibleTraces = traces.filter(trace => trace.visible !== 'legendonly');
    if (!visibleTraces.length) return null;
    const allYValues: number[] = [];
    const [start, end] = xRange.map(x => new Date(x).getTime());
    visibleTraces.forEach(trace => {
        if (!trace.x || !trace.y) return;
        for (let i = 0; i < trace.x.length; i++) {
            const xVal = trace.x[i];
            const yVal = trace.y[i];
            if (xVal == null || yVal == null || isNaN(yVal)) continue;
            const xTime = new Date(xVal).getTime();
            if (isNaN(xTime)) continue;
            if (xTime >= start && xTime <= end) {
                allYValues.push(yVal);
            }
        }
    });
    if (allYValues.length > 0) {
        const minY = Math.min(...allYValues);
        const maxY = Math.max(...allYValues);
        
        // Calculate the range of values
        const range = maxY - minY;
        
        // Add margins both above and below the data range
        // Use 5% of the range as margin, with a minimum of 0.1 for very small ranges
        const margin = Math.max(range * 0.05, 0.1);
        
        // Add a small margin if min==max (fallback case)
        if (minY === maxY) {
            return [minY - 0.5, maxY + 0.5];
        }
        
        // Return range with margins
        return [minY - margin, maxY + margin];
    }
    return null;
}

export const updateTraces = (
  traces: (Partial<PlotTrace> | undefined)[] = [],
  updatedSettings: any,
  applyViewingStyle: (traces: PlotTrace[], viewingStyle: 'color' | 'monochrome') => PlotTrace[],
  mapPlotStyleToPlotly: typeof import('./chartUtils').mapPlotStyleToPlotly,
): PlotTrace[] => {
  // Remove undefined and ensure x/y are defined before applying styling
  const validInput = traces.filter(
    (t): t is PlotTrace => !!t && Array.isArray(t.x) && Array.isArray(t.y)
  );

  return applyViewingStyle(validInput, updatedSettings.viewingStyle)
    .filter(
      (trace): trace is PlotTrace => Array.isArray(trace.x) && Array.isArray(trace.y)
    )
    .map(trace => {
      const lineType = updatedSettings.lineTypes[trace.name || ''] || 'solid';
      const pointType = updatedSettings.pointTypes[trace.name || ''] || 'circle';
      
      // Only apply markers if explicitly enabled by user (not default)
      const shouldEnableMarkers = updatedSettings.enableMarkers === true;

      return {
        ...mapPlotStyleToPlotly(
          updatedSettings.plotStyles[trace.name || ''] || 'Line',
          {
            ...trace,
            line: {
              ...trace.line,
              width: updatedSettings.lineWidth,
              dash: lineType,
            },
            marker: {
              ...trace.marker,
              symbol: pointType,
            },
          },
          shouldEnableMarkers,
          lineType,
          pointType
        ),
        x: trace.x,
        y: trace.y,
      } as PlotTrace;
    });
};

export const isValidPlotTrace = (trace: Partial<PlotTrace>): trace is PlotTrace => {
    return !!trace && Array.isArray(trace.x) && Array.isArray(trace.y);
};

// Add utility for applying viewing style
export function applyViewingStyle(
  traces: PlotTrace[],
  _viewingStyle: 'color' | 'monochrome',
  _customizationSettings: any,
  _showMarkers: boolean
): PlotTrace[] {
  // Example: just return traces as-is (customize as needed)
  return traces.map(trace => ({ ...trace }));
}

// Add utility for filtered viewing style
export function filteredApplyViewingStyle(
  traces: PlotTrace[],
  _viewingStyle: 'color' | 'monochrome',
  _customizationSettings: any,
  _showMarkers: boolean
): PlotTrace[] {
  // Example: just return traces as-is (customize as needed)
  return traces.map(trace => ({ ...trace }));
}

// Remove the old createConfig and add a new one that supports custom mode bar buttons
// To allow passing setIsFullViewOpen, export a factory function
export function createConfig(setIsFullViewOpen: (open: boolean) => void, isFullView: boolean = false) {
  return {
    responsive: true,
    displayModeBar: true,
    modeBarButtonsToRemove: [
      'lasso2d',
      'select2d',
      'hoverClosestCartesian',
      'hoverCompareCartesian',
      'toggleSpikelines',
      'resetScale2d',
      'toImage',
    ] as unknown as ModeBarDefaultButtons[],
    modeBarButtonsToAdd: isFullView ? [] : [
      {
        name: 'Full View',
        icon: {
          width: 20,
          height: 20,
          path: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
        },
        click: () => setIsFullViewOpen(true),
        title: 'View in Full Screen',
      },
    ],
    displaylogo: false,
    toImageButtonOptions: {
      format: 'png' as 'png',
      filename: 'chart',
      height: 600,
      width: 1000,
      scale: 2,
    },
  };
}
