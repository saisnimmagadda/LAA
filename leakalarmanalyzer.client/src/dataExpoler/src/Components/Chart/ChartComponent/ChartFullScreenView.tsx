import React, { useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
const Plot = createPlotlyComponent(Plotly);
import type { PlotTrace } from './types';
import CustomRangeSlider from './CustomRangeSlider';
import TimeRangeSelector from '../TimeRangeSelector';
import { useTimeRangeSelector } from '../TimeRangeSelector/useTimeRangeSelector';
import CustomModbar from './CustomModbar';

interface ChartFullScreenViewProps {
  isOpen: boolean;
  onClose: () => void;
  traces: PlotTrace[];
  filteredTraces: PlotTrace[];
  plotlyRef: React.RefObject<any>;
  chartContainerRef: React.RefObject<HTMLDivElement | null>;
  plotConfig: Partial<Plotly.Config>;
  layout: Partial<Plotly.Layout>;
  showMarkers: boolean;
  customizationSettings: any;
  handleRelayout: (eventData: any) => void;
  handleLegendClick: (event: Readonly<Plotly.LegendClickEvent>) => boolean;
  currentZoomWindow: { start: string; end: string } | null;
  activeTab: any;
  calculateFullXRange: (traces: PlotTrace[]) => [string, string] | null;
  formatDateForInput: (dateStr: string | Date) => string;
  modalsRef: React.RefObject<any>;
  calculateYAxisRange: (traces: PlotTrace[], range: [string, string]) => [number, number] | null;
  setCurrentZoomWindow: React.Dispatch<React.SetStateAction<{ start: string; end: string } | null>>;
  zoomStateRef: React.MutableRefObject<{ start: string; end: string } | null>;
  setTabs: React.Dispatch<React.SetStateAction<any[]>>;
  currentTab: number;
  chartId: string;
  syncAllCharts?: boolean;
  handleSyncRangeChange?: (range: { start: string; end: string }) => void;
  fetchZoomedData: (start: string, end: string, visibleTraces: PlotTrace[]) => void;
}

const ChartFullScreenView: React.FC<ChartFullScreenViewProps> = ({
  isOpen,
  onClose,
  traces,
  filteredTraces,
  plotlyRef,
  chartContainerRef,
  plotConfig,
  layout,
  showMarkers,
  customizationSettings,
  handleRelayout,
  handleLegendClick,
  currentZoomWindow,
  activeTab,
  calculateFullXRange,
  formatDateForInput,
  modalsRef,
  calculateYAxisRange,
  setCurrentZoomWindow,
  zoomStateRef,
  setTabs,
  currentTab,
  chartId,
  syncAllCharts,
  handleSyncRangeChange,
  fetchZoomedData
}) => {
  // Plotly default color palette
  const PLOTLY_COLORS = [
    '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd',
    '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
  ];

  // Create a handler for range button clicks
  const handleRangeButtonClick = (label: string) => {
    if (!['60min', '1D', '1W', '1M', '3M', '1Y', 'ALL'].includes(label)) {
      return;
    }
    if (!traces.length) {
      return;
    }
  
    const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
    if (!visibleTraces.length) return;

    let allTimestamps: string[] = [];
    visibleTraces.forEach(trace => {
      if (Array.isArray(trace.x)) {
        allTimestamps = allTimestamps.concat(trace.x as string[]);
      }
    });

    if (!allTimestamps.length) return;

    // Create a map of timestamp strings to their Date values for comparison
    const timestampMap = new Map(allTimestamps.map(x => [new Date(x).getTime(), x]));
    const allDates = Array.from(timestampMap.keys()).sort((a, b) => a - b);
    
    const endTimestamp = allDates[allDates.length - 1];
    let startTimestamp: number;
    let useExactRange = false;
    
    // Initialize with default values to ensure TypeScript knows they're always assigned
    let startX: string = allTimestamps[0];
    let endX: string = allTimestamps[allTimestamps.length - 1];

    // Helper function to format date for API (same as in ChartComponent)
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

    switch (label) {
      case '60min':
        // Use exact 60-minute duration like auto-zoom
        const maxDate = new Date(endTimestamp);
        const exactSixtyMinAgo = new Date(maxDate.getTime() - (60 * 60 * 1000));
        startX = formatDateForAPI(exactSixtyMinAgo);
        endX = formatDateForAPI(maxDate);
        useExactRange = true;
        break;
      case '1D':
        startTimestamp = endTimestamp - (24 * 60 * 60 * 1000);
        break;
      case '1W':
        startTimestamp = endTimestamp - (7 * 24 * 60 * 60 * 1000);
        break;
      case '1M':
        startTimestamp = endTimestamp - (30 * 24 * 60 * 60 * 1000);
        break;
      case '3M':
        startTimestamp = endTimestamp - (90 * 24 * 60 * 60 * 1000);
        break;
      case '1Y':
        startTimestamp = endTimestamp - (365 * 24 * 60 * 60 * 1000);
        break;
      default: // ALL
        startTimestamp = allDates[0];
    }
    
    if (!useExactRange) {
      // For other ranges, find the closest actual timestamps in our data
      startX = timestampMap.get(allDates.find(t => t >= startTimestamp) || allDates[0]) || allTimestamps[0];
      endX = timestampMap.get(allDates[allDates.length - 1]) || allTimestamps[allTimestamps.length - 1];
    }
    
    const yRange = calculateYAxisRange(visibleTraces, [startX, endX]);

    setTabs(prevTabs =>
      prevTabs.map((tab, idx) => {
        if (idx !== currentTab) return tab;

        const updateLayout = (layout: any) => ({
          ...layout,
          xaxis: {
            ...layout.xaxis,
            range: [startX, endX],
            autorange: false,
          },
          yaxis: {
            ...layout.yaxis,
            range: yRange || layout.yaxis?.range,
            autorange: !yRange,
          },
        });

        zoomStateRef.current = { start: startX, end: endX };

        if (chartId === 'primary') {
          return { ...tab, layout: updateLayout(tab.layout) };
        }
        if (chartId === 'secondary') {
          return { ...tab, secondaryLayout: updateLayout(tab.secondaryLayout) };
        }
        if (chartId === 'tertiary') {
          return { ...tab, tertiaryLayout: updateLayout(tab.tertiaryLayout) };
        }
        return { ...tab, quaternaryLayout: updateLayout(tab.quaternaryLayout) };
      })
    );

    setCurrentZoomWindow({ start: startX, end: endX });
    fetchZoomedData(startX, endX, visibleTraces);
    if (syncAllCharts && handleSyncRangeChange) {
      handleSyncRangeChange({ start: startX, end: endX });
    }
  };

  const { selectedRange, timeRangeOptions, handleRangeSelect, isExactMatch } = useTimeRangeSelector(handleRangeButtonClick, currentZoomWindow, traces);

  // Helper function to format date for API (same as in ChartComponent)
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

  // Trigger 1H button by default when data is loaded in fullscreen view
  useEffect(() => {
    if (traces.length > 0 && !currentZoomWindow) {
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      if (visibleTraces.length > 0) {
        // Trigger the 1H button logic by default
        handleRangeButtonClick('60min');
      }
    }
  }, [traces, currentZoomWindow, handleRangeButtonClick]);

  // Modbar handlers for fullscreen view
  const handleSetZoomMode = () => {
    if (plotlyRef.current && plotlyRef.current.el) {
      window.Plotly.relayout(plotlyRef.current.el, { dragmode: 'zoom' });
    }
  };

  const handleZoomIn = () => {
    if (traces.length > 0) {
      // Get current visible traces
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      if (!visibleTraces.length) return;

      // Get current zoom window or full range
      let currentStart: string, currentEnd: string;
      if (currentZoomWindow) {
        currentStart = currentZoomWindow.start;
        currentEnd = currentZoomWindow.end;
      } else {
        const fullXRange = calculateFullXRange(visibleTraces);
        if (!fullXRange) return;
        [currentStart, currentEnd] = fullXRange;
      }

      // Calculate zoom in
      const startTime = new Date(currentStart).getTime();
      const endTime = new Date(currentEnd).getTime();
      const currentRange = endTime - startTime;
      const center = startTime + currentRange / 2;
      const newRange = currentRange * 0.8; // Zoom in by 20%
      const newStart = center - newRange / 2;
      const newEnd = center + newRange / 2;

      // Convert back to date strings using formatDateForAPI for consistency
      const newStartStr = formatDateForAPI(new Date(newStart));
      const newEndStr = formatDateForAPI(new Date(newEnd));

      // Update state and trigger relayout
      zoomStateRef.current = { start: newStartStr, end: newEndStr };
      setCurrentZoomWindow({ start: newStartStr, end: newEndStr });

      // Update the chart layout
      const yRange = calculateYAxisRange(visibleTraces, [newStartStr, newEndStr]);
      setTabs(prevTabs =>
        prevTabs.map((tab, idx) => {
          if (idx !== currentTab) return tab;

          const updateLayout = (layout: any) => ({
            ...layout,
            xaxis: {
              ...layout.xaxis,
              range: [newStartStr, newEndStr],
              autorange: false,
            },
            yaxis: {
              ...layout.yaxis,
              range: yRange || layout.yaxis?.range,
              autorange: !yRange,
            },
          });

          if (chartId === 'primary') {
            return { ...tab, layout: updateLayout(tab.layout) };
          }
          if (chartId === 'secondary') {
            return { ...tab, secondaryLayout: updateLayout(tab.secondaryLayout) };
          }
          if (chartId === 'tertiary') {
            return { ...tab, tertiaryLayout: updateLayout(tab.tertiaryLayout) };
          }
          return { ...tab, quaternaryLayout: updateLayout(tab.quaternaryLayout) };
        })
      );

      // Trigger data fetching and layout update
      fetchZoomedData(newStartStr, newEndStr, visibleTraces);
    }
  };

  const handleZoomOut = () => {
    if (traces.length > 0) {
      // Get current visible traces
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      if (!visibleTraces.length) return;

      // Get current zoom window or full range
      let currentStart: string, currentEnd: string;
      if (currentZoomWindow) {
        currentStart = currentZoomWindow.start;
        currentEnd = currentZoomWindow.end;
      } else {
        const fullXRange = calculateFullXRange(visibleTraces);
        if (!fullXRange) return;
        [currentStart, currentEnd] = fullXRange;
      }

      // Calculate zoom out
      const startTime = new Date(currentStart).getTime();
      const endTime = new Date(currentEnd).getTime();
      const currentRange = endTime - startTime;
      const center = startTime + currentRange / 2;
      const newRange = currentRange * 1.25; // Zoom out by 25%
      const newStart = center - newRange / 2;
      const newEnd = center + newRange / 2;

      // Convert back to date strings using formatDateForAPI for consistency
      const newStartStr = formatDateForAPI(new Date(newStart));
      const newEndStr = formatDateForAPI(new Date(newEnd));

      // Update state and trigger relayout
      zoomStateRef.current = { start: newStartStr, end: newEndStr };
      setCurrentZoomWindow({ start: newStartStr, end: newEndStr });

      // Update the chart layout
      const yRange = calculateYAxisRange(visibleTraces, [newStartStr, newEndStr]);
      setTabs(prevTabs =>
        prevTabs.map((tab, idx) => {
          if (idx !== currentTab) return tab;

          const updateLayout = (layout: any) => ({
            ...layout,
            xaxis: {
              ...layout.xaxis,
              range: [newStartStr, newEndStr],
              autorange: false,
            },
            yaxis: {
              ...layout.yaxis,
              range: yRange || layout.yaxis?.range,
              autorange: !yRange,
            },
          });

          if (chartId === 'primary') {
            return { ...tab, layout: updateLayout(tab.layout) };
          }
          if (chartId === 'secondary') {
            return { ...tab, secondaryLayout: updateLayout(tab.secondaryLayout) };
          }
          if (chartId === 'tertiary') {
            return { ...tab, tertiaryLayout: updateLayout(tab.tertiaryLayout) };
          }
          return { ...tab, quaternaryLayout: updateLayout(tab.quaternaryLayout) };
        })
      );

      // Trigger data fetching and layout update
      fetchZoomedData(newStartStr, newEndStr, visibleTraces);
    }
  };

  const handlePan = () => {
    if (plotlyRef.current && plotlyRef.current.el) {
      window.Plotly.relayout(plotlyRef.current.el, { dragmode: 'pan' });
    }
  };

  const handleReset = () => {
    if (plotlyRef.current && plotlyRef.current.el) {
      window.Plotly.relayout(plotlyRef.current.el, { 
        'xaxis.autorange': true,
        'yaxis.autorange': true,
        dragmode: 'zoom'
      });
    }
  };

  const handleFullscreen = () => {
    // Already in fullscreen, do nothing or could close
  };

  const getMarkerStyle = (symbol: string, color: string): React.CSSProperties => {
    switch (symbol) {
      case 'square':
        return { borderRadius: '0' };
      case 'diamond':
        return { transform: 'translate(-50%, -50%) rotate(45deg)', borderRadius: '2px' };
      case 'triangle-up':
        return { 
          clipPath: 'polygon(50% 0%, 0% 100%, 100% 100%)',
          backgroundColor: color
        };
      case 'triangle-down':
        return {
          clipPath: 'polygon(0% 0%, 100% 0%, 50% 100%)',
          backgroundColor: color
        };
      case 'cross':
      case 'x':
        return {
          backgroundColor: 'transparent',
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            width: '8px',
            height: '2px',
            backgroundColor: color,
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%) rotate(45deg)'
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            width: '8px',
            height: '2px',
            backgroundColor: color,
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%) rotate(-45deg)'
          }
        } as React.CSSProperties;
      case 'star':
        return {
          clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
          backgroundColor: color
        };
      default: // circle
        return { borderRadius: '50%' };
    }
  };

  function getGraphBackgroundStyle() {
    if (
      customizationSettings.graphBackgroundMode === 'gradient' &&
      customizationSettings.graphBackgroundGradient &&
      customizationSettings.graphBackgroundGradient.start &&
      customizationSettings.graphBackgroundGradient.end
    ) {
      const { start, end } = customizationSettings.graphBackgroundGradient;
      return {
        background: `linear-gradient(180deg, ${start}, ${end})`
      };
    }
    return { background: customizationSettings.graphBackground || '#fff' };
  }

  return (
    <Dialog 
      open={isOpen} 
      onClose={onClose}
      maxWidth={false}
      fullScreen
      PaperProps={{
        style: getGraphBackgroundStyle(), // Apply gradient to the whole dialog
        elevation: 0,
      }}
    >

      <DialogTitle sx={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        padding: '8px 16px',
        borderBottom: '1px solid rgba(0, 0, 0, 0.12)'
      }}>
        <span></span>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ 
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        height: '100%'
      }}>
        {traces.length > 0 && (
          <div style={{ 
            width: '100%', 
            height: '100%', 
            display: 'flex', 
            flexDirection: 'column',
            position: 'relative',
            background: 'none', // Ensure no override, let Dialog's Paper gradient show through
          }}>
            {/* Range Selector Section - Fixed height at top */}
            <div style={{
              display: 'flex',
              justifyContent: 'flex-start',
              alignItems: 'center',
              padding: '16px',
              height: '60px',
            }}>
              <TimeRangeSelector
                options={timeRangeOptions}
                selectedValue={selectedRange}
                onSelect={handleRangeSelect}
                onChooseClick={() => {
                  const fullRange = calculateFullXRange(traces);
                  let dateRange: [string, string];

                  if (Array.isArray(fullRange) && fullRange.length >= 2) {
                    dateRange = [String(fullRange[0]), String(fullRange[1])];
                  } else {
                                      const end = new Date();
                  const start = new Date();
                  start.setDate(end.getDate() - 30);
                  // Format dates in local time (similar to toISOString but local time)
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
                  dateRange = [formatDateForAPI(start), formatDateForAPI(end)];
                  }

                  const formattedRange: [string, string] = [
                    formatDateForInput(dateRange[0]),
                    formatDateForInput(dateRange[1])
                  ];

                  modalsRef.current?.openDateRange(formattedRange);
                }}
                customizationSettings={customizationSettings}
                windowLayout={activeTab?.windowLayout || 'single'}
                isExactMatch={isExactMatch}
              />
            </div>
            
            {/* Chart Container - Takes remaining space */}
            <div ref={chartContainerRef} style={{ 
              width: '100%', 
              height: 'calc(100% - 60px - 120px - 98px)', // Subtract range selector, range slider, and legend heights
              marginBottom: '0px',
              background: 'none', // Ensure no override, let Dialog's Paper gradient show through
            }}>
              {/* Custom Modbar */}
              <CustomModbar
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onPan={handlePan}
                onReset={handleReset}
                onFullscreen={handleFullscreen}
                onSetZoomMode={handleSetZoomMode}
                activeMode={null}
                isFullScreen={true}
              />
              <Plot
                ref={plotlyRef}
                data={filteredTraces.map((trace) => ({
                  ...trace,
                  type: 'scattergl',
                  line: { ...trace.line, width: customizationSettings.lineWidth },
                  mode: showMarkers ? 'lines+markers' : 'lines',
                  marker: {
                    ...trace.marker,
                    size: showMarkers ? 6 : 0,
                    symbol: trace.marker?.symbol || (customizationSettings.pointTypes && customizationSettings.pointTypes[trace.name || '']) || 'circle'
                  },
                  hovertemplate: 
                    'Name: %{data.name}<br>' +
                    'Date: %{x}<br>' +
                    'Value: %{y:.3f}<extra></extra>',
                  text: trace.name,
                  showlegend: false,
                }))}
                layout={{
                  ...layout,
                  showlegend: false,
                  paper_bgcolor: 'rgba(0,0,0,0)', // Transparent so gradient shows
                  plot_bgcolor: 'rgba(0,0,0,0)', // Transparent so gradient shows
                }}
                config={{
                  ...plotConfig,
                  displayModeBar: false, // Hide built-in mode bar
                }}
                useResizeHandler
                style={{ width: '100%', height: '100%' }}
                onRelayout={handleRelayout}
                onLegendClick={(event) => {
                  handleLegendClick(event);
                  return false;
                }}
              />
            </div>
            {/* Range Slider at the bottom */}
            <div style={{ width: '100%', height: '120px' }}>
              {(() => {
                const fullXRange = calculateFullXRange(traces);
                if (!fullXRange || fullXRange.length !== 2) return null;

                const min = fullXRange[0];
                const max = fullXRange[1];
                let allTimestamps: string[] = [];
                traces.forEach(trace => {
                  if (Array.isArray(trace.x)) {
                    allTimestamps = allTimestamps.concat(trace.x as string[]);
                  }
                });
                allTimestamps.push(min, max);
                const allDates = Array.from(new Set(allTimestamps));
                allDates.sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

                function findClosestDate(target: string) {
                  let closest = allDates[0];
                  let minDiff = Math.abs(new Date(target).getTime() - new Date(closest).getTime());
                  for (let i = 1; i < allDates.length; i++) {
                    const diff = Math.abs(new Date(target).getTime() - new Date(allDates[i]).getTime());
                    if (diff < minDiff) {
                      minDiff = diff;
                      closest = allDates[i];
                    }
                  }
                  return closest;
                }

                const rawStart = currentZoomWindow?.start || fullXRange[0];
                const rawEnd = currentZoomWindow?.end || fullXRange[1];
                const start = findClosestDate(rawStart);
                const end = findClosestDate(rawEnd);

                return (
                  <CustomRangeSlider
                    min={min}
                    max={max}
                    start={start}
                    end={end}
                    traces={traces}
                    height={140} // Increased slider height
                    windowLayout={activeTab?.windowLayout || 'single'}
                    deskForegroundColor={customizationSettings.deskForeground}
                    customizationSettings={customizationSettings}
                    onChange={(newStart, newEnd) => {
                      setCurrentZoomWindow({ start: newStart, end: newEnd });
                      zoomStateRef.current = { start: newStart, end: newEnd };
                      const yRange = calculateYAxisRange(traces, [newStart, newEnd]);
                      setTabs(prevTabs =>
                        prevTabs.map((tab, idx) => {
                          if (idx !== currentTab) return tab;
                          const updateLayout = (layout: any) => ({
                            ...layout,
                            xaxis: {
                              ...layout.xaxis,
                              range: [newStart, newEnd],
                              autorange: false,
                            },
                            yaxis: {
                              ...layout.yaxis,
                              range: yRange || layout.yaxis?.range,
                              autorange: !yRange,
                              title: {
                                text: 'Values',
                                font: {
                                  family: 'Century Gothic',
                                  size: 12,
                                  color: '#000000',
                                },
                                standoff: 10,
                              },
                            },
                          });
                          return chartId === 'primary'
                            ? { ...tab, layout: updateLayout(tab.layout) }
                            : chartId === 'secondary'
                            ? { ...tab, secondaryLayout: updateLayout(tab.secondaryLayout) }
                            : chartId === 'tertiary'
                            ? { ...tab, tertiaryLayout: updateLayout(tab.tertiaryLayout) }
                            : { ...tab, quaternaryLayout: updateLayout(tab.quaternaryLayout) };
                        })
                      );
                      if (syncAllCharts && handleSyncRangeChange) {
                        handleSyncRangeChange({ start: newStart, end: newEnd });
                      }
                      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
                      if (visibleTraces.length > 0) {
                        fetchZoomedData(newStart, newEnd, visibleTraces);
                      }
                    }}
                  />
                );
              })()}
            </div>
            {/* Custom Legend at the bottom */}
            <div style={{
              width: '80%',
              height: '48px',
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              overflowY: 'auto',
              backgroundColor: 'transparent',
              borderRadius: '4px',
              margin: '50px auto 0 auto',
              alignItems: 'center',
            }}>
              {traces.map((trace, index) => {
                let legendColor = trace.line?.color || trace.marker?.color;
                if (!legendColor) {
                  legendColor = PLOTLY_COLORS[index % PLOTLY_COLORS.length];
                }
                return (
                  <div
                    key={index}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      cursor: 'pointer',
                      opacity: trace.visible === 'legendonly' ? 0.5 : 1,
                      padding: '4px 8px',
                      borderRadius: '4px',
                      backgroundColor: 'transparent',
                      transition: 'all 0.2s ease',
                      userSelect: 'none',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.05)';
                      e.currentTarget.style.transform = 'scale(1.02)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                      e.currentTarget.style.transform = 'scale(1)';
                    }}
                    onClick={() => handleLegendClick({ curveNumber: index } as any)}
                  >
                    <div style={{ position: 'relative', width: '24px', height: '2px', marginRight: '8px' }}>
                      <div
                        style={{
                          position: 'absolute',
                          top: '50%',
                          left: 0,
                          right: 0,
                          height: '2px',
                          backgroundColor: legendColor,
                          transform: 'translateY(-50%)'
                        }}
                      />
                      {showMarkers && (
                        <div
                          style={{
                            position: 'absolute',
                            top: '50%',
                            left: '50%',
                            width: '8px',
                            height: '8px',
                            backgroundColor: legendColor,
                            border: '1px solid white',
                            transform: 'translate(-50%, -50%)',
                            boxShadow: '0 0 1px rgba(0,0,0,0.3)',
                            ...getMarkerStyle(
                              trace.marker?.symbol || 
                              (customizationSettings.pointTypes && customizationSettings.pointTypes[trace.name || '']) || 
                              'circle',
                              legendColor
                            )
                          }}
                        />
                      )}
                    </div>
                    <span style={{ 
                      fontSize: `${customizationSettings.fontSize || 12}px`,
                      color: customizationSettings.deskForeground,
                      fontWeight: customizationSettings.isBold ? 'bold' : '500',
                      fontStyle: customizationSettings.isItalic ? 'italic' : 'normal',
                      textDecoration: customizationSettings.isUnderline ? 'underline' : 'none',
                      fontFamily: `'${customizationSettings.fontFamily || 'Century Gothic'}', sans-serif`
                    }}>{trace.name}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ChartFullScreenView;