import React, { useRef, useState, useEffect } from 'react';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
const Plot = createPlotlyComponent(Plotly);
import type { PlotTrace } from './types';
import { Data } from 'plotly.js';

interface CustomRangeSliderProps {
  min: string; // date string
  max: string; // date string
  start: string; // date string
  end: string; // date string
  onChange: (start: string, end: string) => void;
  traces: PlotTrace[];
  height?: number;
  markerPositions?: string[]; // Array of date strings where markers should appear
  windowLayout?: 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants';
  deskForegroundColor?: string;
  customizationSettings?: {
    fontFamily?: string;
    fontSize?: number;
    isBold?: boolean;
    isItalic?: boolean;
    isUnderline?: boolean;
    deskForeground?: string;
  };
}

// Generate evenly spaced date labels
function generateDateLabels(dateArr: string[], min: string, max: string, count: number = 5) {
  if (dateArr.length <= 2) return [min, max];
  
  const minIdx = dateArr.indexOf(min);
  const maxIdx = dateArr.indexOf(max);
  
  if (count <= 2) return [min, max];
  
  const labels = [min];
  const step = (maxIdx - minIdx) / (count - 1);
  
  for (let i = 1; i < count - 1; i++) {
    const idx = Math.round(minIdx + step * i);
    if (idx > minIdx && idx < maxIdx) {
      labels.push(dateArr[idx]);
    }
  }
  
  labels.push(max);
  return labels;
}

const HANDLE_SIZE = 15;
const OVERVIEW_HEIGHT = 60;

// Add type guard
function isPlotTrace(trace: any): trace is PlotTrace {
  return trace && Array.isArray(trace.x) && Array.isArray(trace.y);
}

// Always use 95% width for the container
const getContainerWidth = () => '95%';

const PLOTLY_COLORS = [
  '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
];

const CustomRangeSlider: React.FC<CustomRangeSliderProps> = ({
  min, max, start, end, onChange, traces, height = 140, deskForegroundColor = '#000', customizationSettings
}) => {
  const [dragging, setDragging] = useState<'start' | 'end' | 'middle' | null>(null);
  const [dragStartDate, setDragStartDate] = useState<number>(0);
  const [dragStartRange, setDragStartRange] = useState<{ start: string; end: string } | null>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [labelCount, setLabelCount] = useState(5);

  // Dynamically calculate label count based on container width
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const updateLabelCount = () => {
      if (!containerRef.current) return;
      const width = containerRef.current.offsetWidth;
      const count = Math.max(2, Math.min(10, Math.floor(width / 80)));
      setLabelCount(count);
    }
    updateLabelCount();
    const resizeObserver = new (window as any).ResizeObserver(updateLabelCount);
    resizeObserver.observe(node);
    return () => resizeObserver.disconnect();
  }, []);

  // Build sorted unique date array from all traces, always including min and max
  const allDates = React.useMemo(() => {
    let allTimestamps: string[] = [];
    traces.forEach(trace => {
      if (Array.isArray(trace.x)) {
        allTimestamps = allTimestamps.concat(trace.x as string[]);
      }
    });
    allTimestamps.push(min, max);
    const arr = Array.from(new Set(allTimestamps));
    arr.sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    return arr;
  }, [traces, min, max]);

  // Always use the true min/max from allDates
  const trueMin = allDates[0];
  const trueMax = allDates[allDates.length - 1];

  // Get the container width based on layout
  const containerWidth = getContainerWidth();

  // Generate date labels for display, using dynamic labelCount
  const dateLabels = generateDateLabels(allDates, trueMin, trueMax, labelCount);

  // Get percent position based on index in allDates
  const getPercent = (val: string) => {
    const minIdx = 0;
    const maxIdx = allDates.length - 1;
    const valIdx = allDates.indexOf(val);
    if (valIdx === -1 || maxIdx === minIdx) return 0;
    return ((valIdx - minIdx) / (maxIdx - minIdx)) * 100;
  };

  // Mouse/touch event handlers
  const handleMouseDown = (type: 'start' | 'end' | 'middle') => (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    setDragging(type);
    if (type === 'middle') {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      setDragStartDate(clientX);
      setDragStartRange({ start, end });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging || !sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    let idx = Math.round(percent * (allDates.length - 1));
    idx = Math.max(0, Math.min(idx, allDates.length - 1));
    
    if (dragging === 'middle' && dragStartRange) {
      const startIdx = allDates.indexOf(dragStartRange.start);
      const endIdx = allDates.indexOf(dragStartRange.end);
      const windowSize = endIdx - startIdx;
      const deltaX = e.clientX - dragStartDate;
      const deltaPercent = deltaX / rect.width;
      const deltaIdx = Math.round(deltaPercent * (allDates.length - 1));
      let newStartIdx = Math.max(0, Math.min(startIdx + deltaIdx, allDates.length - windowSize - 1));
      let newEndIdx = newStartIdx + windowSize;
      if (newEndIdx >= allDates.length) {
        newEndIdx = allDates.length - 1;
        newStartIdx = newEndIdx - windowSize;
      }
      onChange(allDates[newStartIdx], allDates[newEndIdx]);
      return;
    }
    
    if (dragging === 'start') {
      const endIdx = allDates.indexOf(end);
      if (idx < endIdx) {
        onChange(idx === 0 ? trueMin : allDates[idx], end);
      }
    } else if (dragging === 'end') {
      const startIdx = allDates.indexOf(start);
      if (idx > startIdx) {
        onChange(start, idx === allDates.length - 1 ? trueMax : allDates[idx]);
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!dragging || !sliderRef.current) return;
    e.preventDefault();
    const rect = sliderRef.current.getBoundingClientRect();
    const percent = (e.touches[0].clientX - rect.left) / rect.width;
    let idx = Math.round(percent * (allDates.length - 1));
    idx = Math.max(0, Math.min(idx, allDates.length - 1));
    
    if (dragging === 'middle' && dragStartRange) {
      const startIdx = allDates.indexOf(dragStartRange.start);
      const endIdx = allDates.indexOf(dragStartRange.end);
      const windowSize = endIdx - startIdx;
      const deltaX = e.touches[0].clientX - dragStartDate;
      const deltaPercent = deltaX / rect.width;
      const deltaIdx = Math.round(deltaPercent * (allDates.length - 1));
      let newStartIdx = Math.max(0, Math.min(startIdx + deltaIdx, allDates.length - windowSize - 1));
      let newEndIdx = newStartIdx + windowSize;
      if (newEndIdx >= allDates.length) {
        newEndIdx = allDates.length - 1;
        newStartIdx = newEndIdx - windowSize;
      }
      onChange(allDates[newStartIdx], allDates[newEndIdx]);
      return;
    }
    
    if (dragging === 'start') {
      const endIdx = allDates.indexOf(end);
      if (idx < endIdx) {
        onChange(idx === 0 ? trueMin : allDates[idx], end);
      }
    } else if (dragging === 'end') {
      const startIdx = allDates.indexOf(start);
      if (idx > startIdx) {
        onChange(start, idx === allDates.length - 1 ? trueMax : allDates[idx]);
      }
    }
  };

  const handleMouseUp = () => {
    setDragging(null);
    setDragStartRange(null);
  };

  return (
    <div
      ref={containerRef}
      style={{ 
        height, 
        width: containerWidth, 
        position: 'relative',
        padding: '0',
        margin: '0',
        marginLeft: '60px',
        marginTop: '75px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        minWidth: '100px',
        maxWidth: 'calc(100% - 120px)',
        boxSizing: 'border-box',
        transition: 'width 0.3s ease',
      }}
    >
      {/* Mini Chart Overview with Handles */}
      <div 
        ref={sliderRef}
        style={{ 
          height: OVERVIEW_HEIGHT, 
          width: '100%', 
          position: 'relative',
          marginBottom: '8px',
          minWidth: '100px',
          overflow: 'hidden',
          backgroundColor: '#ffffff',
          borderRadius: '4px',
          border: '1px solid #e1e5e9',
          userSelect: 'none',
        }}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleMouseUp}
      >
        <Plot
          data={[
            // Background lines with original colors
            ...traces.map((trace, index) => {
              if (!isPlotTrace(trace)) return {} as Data;
              return {
                ...trace,
                type: 'scattergl' as const,
                line: { 
                  ...trace.line, // Preserve original line properties
                  width: 1,
                  opacity: 0.3, // Semi-transparent for background
                  color: trace.line?.color || PLOTLY_COLORS[index % PLOTLY_COLORS.length], // Fallback to original color
                },
                showlegend: false,
                hoverinfo: 'skip' as const,
              } as Data;
            }),
            // Selected range (bright color)
            ...traces.map((trace, index) => {
              const xArr = trace.x as string[];
              if (!isPlotTrace(trace)) return {} as Data;
              
              const isStartAtMin = start === trueMin;
              const isEndAtMax = end === trueMax;
              
              let startIdx, endIdx;
              if (isStartAtMin && isEndAtMax) {
                startIdx = 0;
                endIdx = xArr.length;
              } else if (isStartAtMin) {
                startIdx = 0;
                endIdx = xArr.findIndex(x => x > end);
                endIdx = endIdx === -1 ? xArr.length : endIdx;
              } else if (isEndAtMax) {
                startIdx = xArr.findIndex(x => x >= start);
                startIdx = startIdx === -1 ? 0 : startIdx;
                endIdx = xArr.length;
              } else {
                startIdx = xArr.findIndex(x => x >= start);
                startIdx = startIdx === -1 ? 0 : startIdx;
                endIdx = xArr.findIndex(x => x > end);
                endIdx = endIdx === -1 ? xArr.length : endIdx;
              }
              
              return {
                ...trace,
                type: 'scattergl' as const,
                line: { 
                  ...trace.line, // Preserve original line properties
                  width: 2,
                  opacity: 1, // Full opacity for selected range
                  color: trace.line?.color || PLOTLY_COLORS[index % PLOTLY_COLORS.length], // Fallback to original color
                },
                x: xArr.slice(startIdx, endIdx),
                y: trace.y.slice(startIdx, endIdx),
                showlegend: false,
                hoverinfo: 'skip' as const,
              } as Data;
            }),
            // Unselected ranges (dimmed with transparency)
            ...traces.map((trace, index) => {
              const getDimmedStyle = (originalLine: any) => ({
                ...originalLine,
                width: 1,
                opacity: 0.3, // 30% opacity for unselected ranges
                color: originalLine?.color || PLOTLY_COLORS[index % PLOTLY_COLORS.length], // Preserve original color
              });
              const xArr = trace.x as string[];
              if (!isPlotTrace(trace)) return [{}] as Data[];
              
              const isStartAtMin = start === trueMin;
              const isEndAtMax = end === trueMax;
              
              if (isStartAtMin && isEndAtMax) {
                return [];
              }
              
              const result = [];
              
              if (!isStartAtMin) {
                const startIdx = xArr.findIndex(x => x >= start);
                const safeStartIdx = startIdx === -1 ? 0 : startIdx;
                if (safeStartIdx > 0) {
                  result.push({
                    ...trace,
                    type: 'scattergl' as const,
                    line: getDimmedStyle(trace.line),
                    x: xArr.slice(0, safeStartIdx),
                    y: trace.y.slice(0, safeStartIdx),
                    showlegend: false,
                    hoverinfo: 'skip' as const,
                  } as Data);
                }
              }
              
              if (!isEndAtMax) {
                const endIdx = xArr.findIndex(x => x > end);
                const safeEndIdx = endIdx === -1 ? xArr.length : endIdx;
                if (safeEndIdx < xArr.length) {
                  result.push({
                    ...trace,
                    type: 'scattergl' as const,
                    line: getDimmedStyle(trace.line),
                    x: xArr.slice(safeEndIdx),
                    y: trace.y.slice(safeEndIdx),
                    showlegend: false,
                    hoverinfo: 'skip' as const,
                  } as Data);
                }
              }
              
              return result;
            }).flat(),
          ] as Data[]}
          layout={{
            autosize: true,
            height: OVERVIEW_HEIGHT,
            margin: { l: 4, r: 4, t: 4, b: 4, pad: 0 },
            xaxis: {
              visible: false,
              range: [min, max],
              fixedrange: true,
              autorange: false,
            },
            yaxis: {
              visible: false,
              fixedrange: true,
              autorange: true,
            },
            plot_bgcolor: 'rgba(0,0,0,0)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            showlegend: false,
            hovermode: false,
          }}
          config={{
            displayModeBar: false,
            responsive: true,
            staticPlot: true,
          }}
          style={{
            width: '100%',
            height: '100%',
            minWidth: '100px',
            position: 'relative',
          }}
          useResizeHandler={true}
        />
        

        {/* ← LEFT OVERLAY */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: `${getPercent(start)}%`,
            height: '100%',
            backgroundColor: 'rgba(107,117,128,0.15)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* ← RIGHT OVERLAY */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: `${getPercent(end)}%`,
            width: `${100 - getPercent(end)}%`,
            height: '100%',
            backgroundColor: 'rgba(107,117,128,0.15)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />

        {/* Selection area for dragging */}
        <div
          style={{
            position: 'absolute',
            left: `${getPercent(start)}%`,
            width: `${getPercent(end) - getPercent(start)}%`,
            height: '100%',
            cursor: dragging === 'middle' ? 'grabbing' : 'grab',
            zIndex: 4,
            backgroundColor: 'transparent',
            pointerEvents: 'auto',
            top: 0,
          }}
          onMouseDown={handleMouseDown('middle')}
          onTouchStart={handleMouseDown('middle')}
        />

        {/* Start handle on chart */}
        <div
          style={{
            position: 'absolute',
            left: `${getPercent(start)}%`, 
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: HANDLE_SIZE,
            height: 45,
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: '12px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)',
            cursor: 'ew-resize',
            zIndex: 5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
          }}
          onMouseDown={handleMouseDown('start')}
          onTouchStart={handleMouseDown('start')}
        >
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <div style={{ width: 3, height: 2, background: '#808080', borderRadius: 2 }} />
            <div style={{ width: 3, height: 2, background: '#808080', borderRadius: 2 }} />
            <div style={{ width: 3, height: 2, background: '#808080', borderRadius: 2 }} />
          </div>
        </div>

        {/* End handle on chart */}
        <div
          style={{
            position: 'absolute',
            left: `${getPercent(end)}%`,  
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: HANDLE_SIZE,
            height: 45,
            background: '#ffffff',
            border: '1px solid #d1d5db',
            borderRadius: '12px', // pill shape
            boxShadow: '0 2px 4px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.06)',
            cursor: 'ew-resize',
            zIndex: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
          }}
          onMouseDown={handleMouseDown('end')}
          onTouchStart={handleMouseDown('end')}
        >
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <div style={{ width: 3, height: 2, background: '#808080', borderRadius: 2 }} />
            <div style={{ width: 3, height: 2, background: '#808080', borderRadius: 2 }} />
            <div style={{ width: 3, height: 2, background: '#808080', borderRadius: 2 }} />
         </div>
        </div>
      </div>

      {/* Date Labels */}
      <div style={{
        position: 'relative',
        width: '100%',
        height: '6px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: '0px',
      }}>
        {(() => {
          let lastDate = '';
          return dateLabels.map((timestamp, index) => {
            const d = new Date(timestamp);
            const dateStr = d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
            const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
            let label = '';

            if (index === 0 || index === dateLabels.length - 1) {
              // Show only date at start and end
              label = dateStr;
              lastDate = dateStr;
            } else {
              // For intermediate labels
              if (dateStr !== lastDate) {
                // New day detected, show date
                label = dateStr;
                lastDate = dateStr;
              } else {
                // Same day, show only time
                label = timeStr;
              }
            }

            return (
              <div
                key={index}
                style={{
                  color: customizationSettings?.deskForeground || deskForegroundColor,
                  fontSize: `${customizationSettings?.fontSize || 12}px`,
                  fontWeight: customizationSettings?.isBold ? 'bold' : '400',
                  fontStyle: customizationSettings?.isItalic ? 'italic' : 'normal',
                  textDecoration: customizationSettings?.isUnderline ? 'underline' : 'none',
                  fontFamily: `'${customizationSettings?.fontFamily || 'Century Gothic'}', sans-serif`,
                  textAlign: index === 0 ? 'left' : index === dateLabels.length - 1 ? 'right' : 'center',
                  flex: index === 0 || index === dateLabels.length - 1 ? '0 0 auto' : '1',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </div>
            );
          });
        })()}
      </div>
    </div>
  );
};

export default CustomRangeSlider;