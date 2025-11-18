import { useCallback } from 'react';
import type { PlotTrace } from './types';
import type { Dash, ScatterLine } from 'plotly.js';

interface UseSeriesHandlersProps {
  currentTab: number;
  setTabs: React.Dispatch<React.SetStateAction<any[]>>;
  chartId: 'primary' | 'secondary' | 'tertiary' | 'quaternary';
  setFilteredTraces: React.Dispatch<React.SetStateAction<PlotTrace[]>>;
  traces: PlotTrace[];
  setCustomizationSettings: React.Dispatch<React.SetStateAction<any>>;
}

export function useSeriesHandlers({
  currentTab,
  setTabs,
  chartId,
  setFilteredTraces,
  traces,
  setCustomizationSettings,
}: UseSeriesHandlersProps) {
  const handleDeleteSeries = useCallback(
    (index: number) => {
      setTabs(prevTabs =>
        prevTabs.map((tab: any, i: number) =>
          i === currentTab
            ? chartId === 'primary'
              ? { ...tab, traces: tab.traces.filter((_: any, idx: number) => idx !== index) }
              : chartId === 'secondary'
                ? { ...tab, secondaryTraces: tab.secondaryTraces?.filter((_: any, idx: number) => idx !== index) }
                : chartId === 'tertiary'
                  ? { ...tab, tertiaryTraces: tab.tertiaryTraces?.filter((_: any, idx: number) => idx !== index) }
                  : { ...tab, quaternaryTraces: tab.quaternaryTraces?.filter((_: any, idx: number) => idx !== index) }
            : tab
        )
      );
      setFilteredTraces((prev: PlotTrace[]) => prev.filter((_: PlotTrace, idx: number) => idx !== index));
    },
    [currentTab, setTabs, chartId, setFilteredTraces]
  );

  const handleToggleSeriesVisibility = useCallback(
    (index: number) => {
      setTabs(prevTabs =>
        prevTabs.map((tab: any, i: number) =>
          i === currentTab
            ? chartId === 'primary'
              ? {
                  ...tab,
                  traces: tab.traces.map((trace: PlotTrace, idx: number) =>
                    idx === index
                      ? { ...trace, visible: (trace.visible !== false && trace.visible !== 'legendonly') ? 'legendonly' : true }
                      : trace
                  ),
                }
              : chartId === 'secondary'
                ? {
                    ...tab,
                    secondaryTraces: tab.secondaryTraces?.map((trace: PlotTrace, idx: number) =>
                      idx === index
                        ? { ...trace, visible: (trace.visible !== false && trace.visible !== 'legendonly') ? 'legendonly' : true }
                        : trace
                    ),
                  }
              : chartId === 'tertiary'
                ? {
                    ...tab,
                    tertiaryTraces: tab.tertiaryTraces?.map((trace: PlotTrace, idx: number) =>
                      idx === index
                        ? { ...trace, visible: (trace.visible !== false && trace.visible !== 'legendonly') ? 'legendonly' : true }
                        : trace
                    ),
                  }
                : {
                    ...tab,
                    quaternaryTraces: tab.quaternaryTraces?.map((trace: PlotTrace, idx: number) =>
                      idx === index
                        ? { ...trace, visible: (trace.visible !== false && trace.visible !== 'legendonly') ? 'legendonly' : true }
                        : trace
                    ),
                  }
            : tab
        )
      );
      setFilteredTraces((prev: PlotTrace[]) =>
        prev.map((trace: PlotTrace, idx: number) =>
          idx === index ? { ...trace, visible: (trace.visible !== false && trace.visible !== 'legendonly') ? 'legendonly' : true } : trace
        )
      );
    },
    [currentTab, setTabs, chartId, setFilteredTraces]
  );

  const handleFormatSeries = useCallback(
    (index: number, config: { color: string; curveType: string; lineType: string; pointType: string }) => {
      const allowedDashStyles = ['solid', 'dot', 'dash', 'longdash', 'dashdot', 'longdashdot'] as const;
      const allowedLineShapes = ['linear', 'spline', 'hv', 'vh', 'hvh', 'vhv'] as const;

      const validatedDash: Dash = allowedDashStyles.includes(config.lineType as Dash)
        ? (config.lineType as Dash)
        : 'solid';

      const validatedShape: ScatterLine['shape'] = allowedLineShapes.includes(config.curveType as ScatterLine['shape'])
        ? (config.curveType as ScatterLine['shape'])
        : 'linear';

      const validatedMode = (trace: PlotTrace) =>
        (trace.mode || 'lines') as
          | 'lines'
          | 'markers'
          | 'lines+markers'
          | 'text'
          | 'text+markers'
          | 'text+lines'
          | 'text+lines+markers'
          | 'none'
          | undefined;

      const updateTrace = (trace: PlotTrace, idx: number): PlotTrace =>
        idx === index
          ? {
              ...trace,
              line: {
                ...trace.line,
                color: config.color,
                dash: validatedDash,
                shape: validatedShape,
              },
              mode: validatedMode(trace),
              marker: { ...trace.marker, symbol: config.pointType },
            }
          : trace;

      // Update tabs state to persist the formatting changes
      setTabs(prevTabs =>
        prevTabs.map((tab: any, i: number) => {
          if (i !== currentTab) return tab;
          return chartId === 'primary'
            ? { ...tab, traces: tab.traces.map(updateTrace) }
            : chartId === 'secondary'
            ? { ...tab, secondaryTraces: tab.secondaryTraces?.map(updateTrace) }
            : chartId === 'tertiary'
            ? { ...tab, tertiaryTraces: tab.tertiaryTraces?.map(updateTrace) }
            : { ...tab, quaternaryTraces: tab.quaternaryTraces?.map(updateTrace) };
        })
      );

      // Update customization settings for persistence
      const targetTrace = traces[index];
      const traceName = targetTrace.name || `Trace_${index + 1}`;
      setCustomizationSettings((prev: any) => ({
        ...prev,
        lineTypes: {
          ...(prev.lineTypes || {}),
          [traceName]: validatedDash,
        },
        pointTypes: {
          ...(prev.pointTypes || {}),
          [traceName]: config.pointType,
        },
      }));

      // Update filteredTraces efficiently by only modifying the specific styling properties
      // This prevents unnecessary re-renders while ensuring the chart updates with new styling
      setFilteredTraces((prev: PlotTrace[]) =>
        prev.map((trace: PlotTrace, idx: number) => {
          if (idx === index) {
            // Only update the styling properties, preserve all other properties including x, y data
            return {
              ...trace,
              line: {
                ...trace.line,
                color: config.color,
                dash: validatedDash,
                shape: validatedShape,
              },
              marker: { 
                ...trace.marker, 
                symbol: config.pointType 
              },
              // Don't change mode unless it's actually different to avoid unnecessary updates
              ...(trace.mode !== validatedMode(trace) && { mode: validatedMode(trace) })
            };
          }
          return trace;
        })
      );
    },
    [currentTab, setTabs, chartId, traces, setCustomizationSettings, setFilteredTraces]
  );

  return { handleDeleteSeries, handleToggleSeriesVisibility, handleFormatSeries };
}
