import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
const Plot = createPlotlyComponent(Plotly);
import ContextMenu from '../ContextMenu/ContextMenu';
import ChartModals from './ChartModals';
import type { ChartModalsHandle } from './ChartModals';
import CustomizationDialog from '../CustomizationDialog/CustomizationDialog';
import ChartFullScreenView from './ChartFullScreenView';
import TimeRangeSelector from '../TimeRangeSelector';
import { useTimeRangeSelector } from '../TimeRangeSelector/useTimeRangeSelector';
import usePlotlyButtonListener from '../../../Hooks/usePlotlyButtonListener';
import './ChartComponent.css';
import { applyViewingStyle, filteredApplyViewingStyle, createConfig, mapPlotStyleToPlotly, isValidPlotTrace, calculateFullXRange, calculateYAxisRange, updateTraces } from './chartUtils';
import { useCustomizationSettings } from './useCustomizationSettings';
import { useYAxisGroups } from './useYAxisGroups';
import type { YAxisGroup } from '../SplitAxisModal/SplitAxisModal';
import { useChartContextMenu } from './useChartContextMenu';
import { useSeriesHandlers } from './useSeriesHandlers';
import { exportToImage, exportToPDF, exportToExcel, exportToCSV, transformPlotDataToTable } from '../../../utils/utils';
import ChartDataTableDialog from './ChartDataTableDialog';
import CustomRangeSlider from './CustomRangeSlider';
import CustomModbar from './CustomModbar';
import apiClient from '../../../api/apiClient';
import { getDatabaseZoomedDataBatch, dbFormulaService } from '../../../api/dataSourceService';
import type { PlotTrace } from './types';

// Re-export for backward compatibility
export type { PlotTrace } from './types';

export interface Tab {
  traces: PlotTrace[];
  layout: Partial<Plotly.Layout>;
  secondaryTraces?: PlotTrace[];
  secondaryLayout?: Partial<Plotly.Layout>;
  tertiaryTraces?: PlotTrace[];
  tertiaryLayout?: Partial<Plotly.Layout>;
  quaternaryTraces?: PlotTrace[];
  quaternaryLayout?: Partial<Plotly.Layout>;
  windowLayout?: 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants';
  // Add customization settings to each tab
  customizationSettings?: any;
}

export interface ChartComponentProps {
  dropRef: React.RefObject<HTMLDivElement>;
  isOver: boolean;
  traces: PlotTrace[];
  layout: Partial<Plotly.Layout>;
  tabs: Tab[];
  setTabs: React.Dispatch<React.SetStateAction<Tab[]>>;
  currentTab: number;
  debounce: <F extends (...args: any[]) => any>(func: F, wait: number) => F;
  onOptionSelect?: (category: string, option: string) => void;
  chartId: 'primary' | 'secondary' | 'tertiary' | 'quaternary';
  onSidebarToggle?: () => void;
  model: string;
  dataSource: string; // Add dataSource prop
  syncAllCharts?: boolean;
  syncRange?: { start: string, end: string } | null;
  handleSyncRangeChange?: (range: { start: string, end: string }) => void;
  sidebarOpen?: boolean; // Add sidebar state prop for resize triggering
  onResizeTrigger?: () => void; // Add callback for manual resize trigger
  onChartIdReady?: (chartId: string, element: HTMLElement) => void; // Add callback for when chart ID is ready
}

// Define explicit types for state and setters
type MergedDataType = Record<string, PlotTrace>;
type SetMergedDataType = React.Dispatch<React.SetStateAction<MergedDataType>>;
type SetFilteredTracesType = React.Dispatch<React.SetStateAction<PlotTrace[]>>;

function ensureRangeSelector(layout: Partial<Plotly.Layout>, baseLayout: Partial<Plotly.Layout>) {
  return {
    ...layout,
    xaxis: {
      ...baseLayout.xaxis,
      ...layout.xaxis,
      rangeselector: {
        ...(baseLayout.xaxis?.rangeselector || {}),
        ...(layout.xaxis?.rangeselector || {}),
        visible: false, // Hide the built-in Plotly range selector
      },
    },
  };
}

const ChartComponent: React.FC<ChartComponentProps> = ({
  dropRef,
  isOver,
  traces,
  layout,
  tabs,
  setTabs,
  currentTab,
  debounce,
  onOptionSelect,
  chartId,
  onSidebarToggle,
  model,
  dataSource,
  syncAllCharts = false,
  syncRange = null,
  handleSyncRangeChange,
  sidebarOpen = true,
  onResizeTrigger,
  onChartIdReady,
}) => {
  const [isLayoutUpdating, setIsLayoutUpdating] = useState<boolean>(false);
  const [isMounted, setIsMounted] = useState<boolean>(false);
  const [filteredTraces, setFilteredTraces] = useState<PlotTrace[]>(traces);
  const [showOverview, setShowOverview] = useState<boolean>(false);
  const [showMarkers, setShowMarkers] = useState<boolean>(false);
  const [isCustomizationOpen, setIsCustomizationOpen] = useState<boolean>(false);
  const [dynamicChartId, setDynamicChartId] = useState<string | null>(null);
  const [isPlotlyLoaded, setIsPlotlyLoaded] = useState<boolean>(false);
  const plotlyRef = useRef<any>(null);
  const activeTab = tabs[currentTab];
  const modalsRef = useRef<ChartModalsHandle>(null);
  const prevTracesRef = useRef<PlotTrace[]>([]);
  const prevTraceNamesRef = useRef<string[]>([]);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [isFullViewOpen, setIsFullViewOpen] = useState(false);
  const [isTableOpen, setIsTableOpen] = useState(false);
  const [page, setPage] = useState(0);

  // Function to get dynamic chart ID from Plotly element
  const getDynamicChartId = useCallback((element: HTMLElement): string | null => {
    try {
      // Try to get the chart ID from the element's attributes or Plotly's internal data
      const plotlyElement = element as any;
      
      // Method 1: Check if Plotly has stored the chart ID
      if (plotlyElement._fullData && plotlyElement._fullData[0] && plotlyElement._fullData[0].uid) {
        return plotlyElement._fullData[0].uid;
      }
      
      // Method 2: Check element's id attribute
      if (element.id) {
        return element.id;
      }
      
      // Method 3: Generate a unique ID based on element properties
      const rect = element.getBoundingClientRect();
      const uniqueId = `chart-${chartId}-${Math.round(rect.left)}-${Math.round(rect.top)}-${Date.now()}`;
      return uniqueId;
    } catch (error) {
      console.warn('Error getting dynamic chart ID:', error);
      return null;
    }
  }, [chartId]);

  // Utility function to check if Plotly is ready
  const isPlotlyReady = useCallback(() => {
    return typeof window !== 'undefined' && 
           window.Plotly && 
           window.Plotly.Plots && 
           typeof window.Plotly.Plots.resize === 'function';
  }, []);

  // Enhanced resize function with dynamic chart ID and Plotly availability check
  const resizeChart = useCallback((element?: HTMLElement, retryCount: number = 0) => {
    const targetElement = element || plotlyRef.current?.el;
    if (!targetElement) {
      console.warn('No element available for resize');
      return;
    }

    // Check if Plotly is available
    if (!isPlotlyReady()) {
      if (retryCount < 3) {
        console.warn(`Plotly not ready, retrying in 100ms (attempt ${retryCount + 1}/3)`);
        setTimeout(() => {
          resizeChart(element, retryCount + 1);
        }, 100);
      } else {
        console.warn('Plotly is not available for resize operation after retries');
      }
      return;
    }

    try {
      // Get or set dynamic chart ID
      let currentChartId = dynamicChartId;
      if (!currentChartId) {
        currentChartId = getDynamicChartId(targetElement);
        if (currentChartId) {
          setDynamicChartId(currentChartId);
          console.log(`📊 Dynamic chart ID set: ${currentChartId} for ${chartId}`);
          
          // Notify parent component about chart ID readiness
          if (onChartIdReady) {
            onChartIdReady(currentChartId, targetElement);
          }
        }
      }

      // Perform the resize
      window.Plotly.Plots.resize(targetElement);
      console.log(`✅ Chart resized successfully for ${chartId} (ID: ${currentChartId || 'unknown'})`);
    } catch (error) {
      console.warn(`❌ Error resizing chart ${chartId}:`, error);
    }
  }, [dynamicChartId, getDynamicChartId, chartId, onChartIdReady, isPlotlyReady]);

  // Check for Plotly loading
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    
    const checkPlotlyLoading = () => {
      if (isPlotlyReady()) {
        setIsPlotlyLoaded(true);
        console.log(`📊 Plotly loaded successfully for ${chartId}`);
      } else {
        setIsPlotlyLoaded(false);
        // Retry checking for Plotly loading with exponential backoff
        timeoutId = setTimeout(checkPlotlyLoading, Math.min(100 * Math.pow(1.5, 0), 1000));
      }
    };
    
    checkPlotlyLoading();
    
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [isPlotlyReady, chartId]);

  const rowsPerPage = 10;
  const [dataTableParams, setDataTableParams] = useState<{
    startDate: string;
    endDate: string;
    columnNames: string[];
    sheetNames: string[];
    dataSource: string;
    fileName: string;
  } | null>(null);
  const [mergedData, setMergedData] = useState<MergedDataType>({});
  const [currentZoomWindow, setCurrentZoomWindow] = useState<{ start: string; end: string } | null>(null);
  const [isLoadingZoomedData, setIsLoadingZoomedData] = useState(false);
  const [activeModbarMode, setActiveModbarMode] = useState<'zoom' | 'pan' | 'fullscreen' | null>(null);
  const lastFetchRef = useRef<{ start: string; end: string; traceCount: number } | null>(null);
  const zoomStateRef = useRef<{ start: string; end: string } | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Use customization settings from the tab, or initialize with defaults
  const [localCustomizationSettings, setLocalCustomizationSettings] = useCustomizationSettings(layout, traces, showMarkers, true);
  
  // Function to apply CSS variable overrides
  const applyCSSVariableOverrides = (updatedSettings: any) => {
    document.documentElement.style.setProperty('--chart-font-family', updatedSettings.fontFamily);
    document.documentElement.style.setProperty('--chart-font-size', `${updatedSettings.fontSize}px`);
    document.documentElement.style.setProperty('--chart-font-weight', updatedSettings.isBold ? 'bold' : 'normal');
    document.documentElement.style.setProperty('--chart-font-style', updatedSettings.isItalic ? 'italic' : 'normal');
    document.documentElement.style.setProperty('--chart-text-decoration', updatedSettings.isUnderline ? 'underline' : 'none');
  };

  // Use tab's customization settings if available, otherwise use local settings
  const customizationSettings = activeTab?.customizationSettings || localCustomizationSettings;
  
  // Update CSS variables whenever customization settings change (including tab switches)
  useEffect(() => {
    if (customizationSettings) {
      applyCSSVariableOverrides(customizationSettings);
    }
  }, [customizationSettings]);
  
  // Initialize currentZoomWindow when traces are first loaded
  useEffect(() => {
    if (traces.length > 0 && !currentZoomWindow && !isLoadingZoomedData) {
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      if (visibleTraces.length > 0) {
        const fullXRange = calculateFullXRange(visibleTraces);
        if (fullXRange) {
          setCurrentZoomWindow({ start: fullXRange[0], end: fullXRange[1] });
          zoomStateRef.current = { start: fullXRange[0], end: fullXRange[1] };
        }
      }
    }
  }, [traces, currentZoomWindow, isLoadingZoomedData]);
  
  // Function to update customization settings for the current tab
  const setCustomizationSettings = (updatedSettings: any) => {
    setLocalCustomizationSettings(prev => ({ ...prev, ...updatedSettings }));
    setTabs(prevTabs =>
      prevTabs.map((tab, idx) =>
        idx === currentTab
          ? { ...tab, customizationSettings: { ...tab.customizationSettings, ...updatedSettings } }
          : tab
      )
    );
  };

  const handleShowMarkers = useCallback(() => {
    setShowMarkers(true);
    setFilteredTraces(prev => prev.map(trace => ({
      ...trace,
      mode: 'lines+markers',
      marker: {
        ...trace.marker,
        size: 6,
        symbol: trace.marker?.symbol || (customizationSettings.pointTypes && customizationSettings.pointTypes[trace.name || '']) || 'circle'
      }
    })));
  }, [customizationSettings.pointTypes]);

  const handleHideMarkers = useCallback(() => {
    setShowMarkers(false);
    setFilteredTraces(prev => prev.map(trace => ({
      ...trace,
      mode: 'lines',
      marker: undefined
    })));
  }, []);

// Utility: Merge and update trace data into mergedData and filteredTraces
function mergeZoomedData(
  result: any,
  mergedData: MergedDataType,
  setMergedData: SetMergedDataType,
  setFilteredTraces: SetFilteredTracesType,
  customizationSettings: any,
  metadata?: any
) {
  // Handle new nested structure
  if (result.data && Array.isArray(result.data.children)) {
    for (const dataset of result.data.children) {
      // Check if this is a nested dataset with children
      if (dataset.children && Array.isArray(dataset.children) && dataset.children.length >= 2) {
        // New nested structure: dataset contains timestamp and value as children
        const timestampData = dataset.children.find((child: any) => 
          child.name === "Timestamp" || 
          ["LocalTime", "TimeStamp", "Localtime", "Time", "DateTime", "Date"].includes(child.name)
        );
        const valueData = dataset.children.find((child: any) => 
          child.name !== "Timestamp" && 
          !["LocalTime", "TimeStamp", "Localtime", "Time", "DateTime", "Date"].includes(child.name)
        );

        if (timestampData && valueData && Array.isArray(timestampData.values) && Array.isArray(valueData.values)) {
          const traceName = `${valueData.name}(Value)`;
          
          // Update mergedData
          const existingTimestamps = new Set(mergedData[traceName]?.x?.map((x: string | Date) => new Date(x).getTime()) || []);
          const newDataPoints = timestampData.values.reduce(
            (acc: { x: Date[]; y: number[] }, timestamp: string, index: number) => {
              const value = parseFloat(valueData.values[index]);
              const date = new Date(timestamp);
              if (!isNaN(value) && !isNaN(date.getTime()) && !existingTimestamps.has(date.getTime())) {
                acc.x.push(date);
                acc.y.push(value);
              }
              return acc;
            },
            { x: [], y: [] }
          );

          setMergedData((prev: MergedDataType) => {
            const existingTrace = prev[traceName] || {
              x: [],
              y: [],
              name: traceName,
              originalName: valueData.name,
              type: "scattergl",
              mode: "lines+markers",
              line: {
                width: customizationSettings.lineWidth,
                dash: (customizationSettings.lineTypes[traceName] || "solid"),
              },
              marker: {
                size: 6,
                symbol: (customizationSettings.pointTypes && customizationSettings.pointTypes[traceName]) || "circle",
              },
              ...(metadata && { metadata }),
            };
            
            // Merge and sort
            const combinedX = [...existingTrace.x, ...newDataPoints.x];
            const combinedY = [...existingTrace.y, ...newDataPoints.y];
            const sortedIndices = combinedX.map((_, i) => i).sort((a, b) => new Date(combinedX[a]).getTime() - new Date(combinedX[b]).getTime());
            
            return {
              ...prev,
              [traceName]: {
                ...existingTrace,
                x: sortedIndices.map((i) => combinedX[i]),
                y: sortedIndices.map((i) => combinedY[i]),
              },
            };
          });

          // Update filteredTraces (if found)
          setFilteredTraces((prevTraces: PlotTrace[]) => {
            const updatedTraces = [...prevTraces];
            let traceIndex = updatedTraces.findIndex((t) => t.name === traceName);
            
            if (traceIndex === -1) {
              const baseName = valueData.name;
              traceIndex = updatedTraces.findIndex((t) => (t.name || "").replace(/\((Value|Filtered)\)$/, "") === baseName);
            }
            
            if (traceIndex !== -1) {
              const existingFilteredTimestamps = new Set(updatedTraces[traceIndex].x.map((x) => new Date(x).getTime()));
              const newX: Date[] = [];
              const newY: number[] = [];
              
              timestampData.values.forEach((timestamp: string, idx: number) => {
                const date = new Date(timestamp);
                const value = parseFloat(valueData.values[idx]);
                if (!isNaN(value) && !isNaN(date.getTime()) && !existingFilteredTimestamps.has(date.getTime())) {
                  newX.push(date);
                  newY.push(value);
                }
              });
              
              const combinedX = [...updatedTraces[traceIndex].x, ...newX];
              const combinedY = [...updatedTraces[traceIndex].y, ...newY];
              const sortedIndices = combinedX.map((_, i) => i).sort((a, b) => new Date(combinedX[a]).getTime() - new Date(combinedX[b]).getTime());
              
              updatedTraces[traceIndex] = {
                ...updatedTraces[traceIndex],
                x: sortedIndices.map((i) => combinedX[i]),
                y: sortedIndices.map((i) => combinedY[i]),
              };
            } else if (newDataPoints.x.length > 0) {
              // Add as new trace if not found
              updatedTraces.push({
                x: newDataPoints.x,
                y: newDataPoints.y,
                name: traceName,
                originalName: valueData.name,
                type: "scattergl",
                mode: "lines+markers",
                line: {
                  width: customizationSettings.lineWidth,
                  dash: customizationSettings.lineTypes[traceName] || "solid",
                },
                marker: {
                  size: 6,
                  symbol: (customizationSettings.pointTypes && customizationSettings.pointTypes[traceName]) || "circle",
                },
                ...(metadata && { metadata }),
              });
            }
            return updatedTraces;
          });
        }
      } else {
        // Fallback: try to handle old flat structure for backward compatibility
        const timestampData = result.data.children.find((child: any) => 
          ["Timestamp", "LocalTime", "TimeStamp", "Localtime", "Time", "DateTime", "Date"].includes(child.name)
        );
        const valueData = result.data.children.find((child: any) => child.name === result.key);

        if (timestampData && valueData && Array.isArray(timestampData.values) && Array.isArray(valueData.values)) {
          const traceName = `${valueData.name}(Value)`;
          
          // Update mergedData (same logic as new structure)
          const existingTimestamps = new Set(mergedData[traceName]?.x?.map((x: string | Date) => new Date(x).getTime()) || []);
          const newDataPoints = timestampData.values.reduce(
            (acc: { x: Date[]; y: number[] }, timestamp: string, index: number) => {
              const value = parseFloat(valueData.values[index]);
              const date = new Date(timestamp);
              if (!isNaN(value) && !isNaN(date.getTime()) && !existingTimestamps.has(date.getTime())) {
                acc.x.push(date);
                acc.y.push(value);
              }
              return acc;
            },
            { x: [], y: [] }
          );

          setMergedData((prev: MergedDataType) => {
            const existingTrace = prev[traceName] || {
              x: [],
              y: [],
              name: traceName,
              originalName: valueData.name,
              type: "scattergl",
              mode: "lines+markers",
              line: {
                width: customizationSettings.lineWidth,
                dash: (customizationSettings.lineTypes[traceName] || "solid"),
              },
              marker: {
                size: 6,
                symbol: customizationSettings.pointTypes[traceName] || "circle",
              },
              ...(metadata && { metadata }),
            };
            
            // Merge and sort
            const combinedX = [...existingTrace.x, ...newDataPoints.x];
            const combinedY = [...existingTrace.y, ...newDataPoints.y];
            const sortedIndices = combinedX.map((_, i) => i).sort((a, b) => new Date(combinedX[a]).getTime() - new Date(combinedX[b]).getTime());
            
            return {
              ...prev,
              [traceName]: {
                ...existingTrace,
                x: sortedIndices.map((i) => combinedX[i]),
                y: sortedIndices.map((i) => combinedY[i]),
              },
            };
          });

          // Update filteredTraces (same logic as new structure)
          setFilteredTraces((prevTraces: PlotTrace[]) => {
            const updatedTraces = [...prevTraces];
            let traceIndex = updatedTraces.findIndex((t) => t.name === traceName);
            
            if (traceIndex === -1) {
              const baseName = valueData.name;
              traceIndex = updatedTraces.findIndex((t) => (t.name || "").replace(/\((Value|Filtered)\)$/, "") === baseName);
            }
            
            if (traceIndex !== -1) {
              const existingFilteredTimestamps = new Set(updatedTraces[traceIndex].x.map((x) => new Date(x).getTime()));
              const newX: Date[] = [];
              const newY: number[] = [];
              
              timestampData.values.forEach((timestamp: string, idx: number) => {
                const date = new Date(timestamp);
                const value = parseFloat(valueData.values[idx]);
                if (!isNaN(value) && !isNaN(date.getTime()) && !existingFilteredTimestamps.has(date.getTime())) {
                  newX.push(date);
                  newY.push(value);
                }
              });
              
              const combinedX = [...updatedTraces[traceIndex].x, ...newX];
              const combinedY = [...updatedTraces[traceIndex].y, ...newY];
              const sortedIndices = combinedX.map((_, i) => i).sort((a, b) => new Date(combinedX[a]).getTime() - new Date(combinedX[b]).getTime());
              
              updatedTraces[traceIndex] = {
                ...updatedTraces[traceIndex],
                x: sortedIndices.map((i) => combinedX[i]),
                y: sortedIndices.map((i) => combinedY[i]),
              };
            } else if (newDataPoints.x.length > 0) {
              // Add as new trace if not found
              updatedTraces.push({
                x: newDataPoints.x,
                y: newDataPoints.y,
                name: traceName,
                originalName: valueData.name,
                type: "scattergl",
                mode: "lines+markers",
                line: {
                  width: customizationSettings.lineWidth,
                  dash: customizationSettings.lineTypes[traceName] || "solid",
                },
                marker: {
                  size: 6,
                  symbol: (customizationSettings.pointTypes && customizationSettings.pointTypes[traceName]) || "circle",
                },
                ...(metadata && { metadata }),
              });
            }
            return updatedTraces;
          });
        }
        break; // Exit the loop for flat structure
      }
    }
  }
}

// MAIN FUNCTION: DRY, Source-Agnostic
const fetchZoomedData = useCallback(async (startX: string, endX: string, visibleTraces: PlotTrace[]) => {
  // Clear any existing debounce timer
  if (debounceTimerRef.current) {
    clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = null;
  }

  // Check if this is a duplicate call
  if (
    isLoadingZoomedData ||
    (lastFetchRef.current &&
      lastFetchRef.current.start === startX &&
      lastFetchRef.current.end === endX &&
      lastFetchRef.current.traceCount === visibleTraces.length)
  ) {
    return;
  }

  // Debounce the API call to prevent multiple rapid calls
  debounceTimerRef.current = setTimeout(async () => {
    setIsLoadingZoomedData(true);
    lastFetchRef.current = { start: startX, end: endX, traceCount: visibleTraces.length };

  try {
    const startDate = new Date(startX);
    const endDate = new Date(endX);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) throw new Error("Invalid date format");

    // Split visibleTraces
    // Only include traces with proper THROPT metadata (tree node traces)
    const throptTraces = visibleTraces.filter(
      (trace) =>
        trace.metadata?.source === "THROPT" && 
        trace.metadata?.treePath && 
        trace.metadata?.columnName
    );
    // All other traces go to non-THROPT processing (including THROPT formulas)
    const nonThroptTraces = visibleTraces.filter(
      (trace) =>
        !(trace.metadata?.source === "THROPT" && 
          trace.metadata?.treePath && 
          trace.metadata?.columnName)
    );

    console.log('Zoomed data trace filtering:', {
      totalVisibleTraces: visibleTraces.length,
      throptTracesCount: throptTraces.length,
      nonThroptTracesCount: nonThroptTraces.length,
      throptTraces: throptTraces.map(t => ({ 
        name: t.name, 
        hasMetadata: !!t.metadata,
        metadataSource: t.metadata?.source,
        originalDataSourceType: t.originalDataSourceType 
      })),
      nonThroptTraces: nonThroptTraces.map(t => ({ 
        name: t.name, 
        hasMetadata: !!t.metadata,
        metadataSource: t.metadata?.source,
        originalDataSourceType: t.originalDataSourceType 
      })),
      currentDataSource: dataSource
    });

    // === THROPT PROCESSING (updated for file-column pairs) ===
    if (throptTraces.length > 0) {
      try {
        // Group THROPT traces by model and create file-column pairs
        const throptGroups = new Map<string, { fileColumnPairs: Array<{ fileName: string; columnName: string }>; traces: any[] }>();
        
        for (const trace of throptTraces) {
          const modelName = trace.metadata?.modelName || model;
          const treePath = trace.metadata?.treePath || "";
          const columnName = trace.metadata?.columnName || trace.originalName;
          
          if (!treePath || !columnName) continue;
          
          if (!throptGroups.has(modelName)) {
            throptGroups.set(modelName, { fileColumnPairs: [], traces: [] });
          }
          
          const group = throptGroups.get(modelName)!;
          group.fileColumnPairs.push({
            fileName: treePath,
            columnName: columnName
          });
          group.traces.push(trace);
        }
        
        // Process each model group
        for (const [modelName, group] of throptGroups) {
          // Extract unique column names for the columns field
          const uniqueColumns = [...new Set(group.fileColumnPairs.map(pair => pair.columnName))];
          
          const resp = await apiClient.post("/api/Thropt/zoomed-chart-data", {
            modelName,
            fileColumnPairs: group.fileColumnPairs,
            columns: uniqueColumns, // Add columns field for compatibility
            startDate: formatDateForAPI(startDate),
            endDate: formatDateForAPI(endDate),
          });
          
          if (resp.data && resp.data.results) {
            resp.data.results.forEach((result: any) =>
              mergeZoomedData(
                result,
                mergedData,
                setMergedData,
                setFilteredTraces,
                customizationSettings,
                { source: "THROPT", modelName }
              )
            );
          }
        }
      } catch (err) {
        console.error("THROPT zoom fetch error:", err);
      }
    }

    // === NON-THROPT PROCESSING (CSV, EXCEL, DATABASE) ===
    if (nonThroptTraces.length > 0) {
      console.log('Processing non-THROPT traces for zoomed data:', {
        count: nonThroptTraces.length,
        traces: nonThroptTraces.map(t => ({ 
          name: t.name, 
          originalName: t.originalName,
          originalDataSourceType: t.originalDataSourceType,
          originalFileName: t.originalFileName 
        }))
      });

      // Extract column names from trace originalName
      const traceKeys = nonThroptTraces
        .map((trace) => {
          let originalName = trace.originalName?.split("/").pop()?.trim();
          console.log('🔍 [ZOOM DEBUG] Processing trace:', {
            traceName: trace.name,
            originalName: trace.originalName,
            cleanedOriginalName: originalName
          });
          
          // Extract column name from different formats:
          // CSV format: "fileName-columnName" (2 parts)
          // Excel format: "fileName-sheetName-columnName" (3+ parts)
          if (originalName && originalName.includes("-")) {
            const parts = originalName.split("-");
            console.log('🔍 [ZOOM DEBUG] Split parts:', parts);
            
            if (parts.length >= 3) {
              // Excel format: "fileName-SheetName-ColumnName"
              // Extract: "ColumnName" (everything after the second dash)
              const extractedName = parts.slice(2).join("-");
              console.log('✅ [ZOOM DEBUG] Excel format detected. Extracted column name:', extractedName);
              originalName = extractedName;
            } else if (parts.length === 2) {
              // CSV format: "fileName-ColumnName"
              // Extract: "ColumnName" (everything after the first dash)
              const extractedName = parts[1];
              console.log('✅ [ZOOM DEBUG] CSV format detected. Extracted column name:', extractedName);
              originalName = extractedName;
            }
          }
          
          const displayName = trace.name?.replace(/\((Value|Filtered)\)$/, "").trim();
          const finalName = originalName || displayName;
          console.log('✅ [ZOOM DEBUG] Final column name:', finalName);
          return finalName;
        })
        .filter((name): name is string => Boolean(name));
      const uniqueTraceKeys = [...new Set(traceKeys)];
      if (!uniqueTraceKeys.length) return;

      // Check if this is a saved chart by looking for stored filename in traces
      const savedChartTrace = nonThroptTraces.find(trace => trace.originalFileName);
      const fileNameToUse = savedChartTrace?.originalFileName || model;
      const dataSourceTypeToUse = savedChartTrace?.originalDataSourceType || dataSource;
      const sheetNamesToUse = savedChartTrace?.originalSheetNames || [];

      console.log('Non-THROPT zoomed data processing details:', {
        uniqueTraceKeys,
        fileNameToUse,
        dataSourceTypeToUse,
        sheetNamesToUse
      });
      
      console.log('📤 [ZOOM DEBUG] Final extracted column names for API:', uniqueTraceKeys);


      let apiUrl, requestBody, requestMethod: "POST" | "GET" = "POST";
      
      if (
        dataSourceTypeToUse.toUpperCase() === "THROPT" ||
        dataSourceTypeToUse.toLowerCase() === "thr_opt"
      ) {
        // Handle THROPT formula traces
        console.log('Processing THROPT formula traces for zoomed data:', {
          dataSourceTypeToUse,
          fileNameToUse,
          uniqueTraceKeys,
          startDate: formatDateForAPI(startDate),
          endDate: formatDateForAPI(endDate)
        });
        
        apiUrl = `/api/Thropt/zoomed-chart-data`;
        requestBody = {
          modelName: fileNameToUse,
          columns: uniqueTraceKeys,
          startDate: formatDateForAPI(startDate),
          endDate: formatDateForAPI(endDate),
        };
      } else if (
        dataSourceTypeToUse.toUpperCase() === "PARQUET" ||
        dataSourceTypeToUse.toUpperCase() === "CSV" ||
        dataSourceTypeToUse.toUpperCase() === "EXCEL" ||
        dataSourceTypeToUse.toUpperCase() === "FILE"
      ) {
        // All files are now processed as Parquet
        apiUrl = `/api/FileZoomedChart/zoomed-chart-data`;
        requestBody = {
          StartDate: formatDateForAPI(startDate),
          EndDate: formatDateForAPI(endDate),
          ColumnNames: uniqueTraceKeys,
          SheetNames: sheetNamesToUse,
          DataSource: "parquet",
          FileName: fileNameToUse,
        };
      } else {
        // Database zoom: send the same payload shape with start/end dates per visible DB trace
        const dbTraces = nonThroptTraces.filter(t => (t as any).originalDataSourceType === 'database');
        if (dbTraces.length > 0) {
          console.log(`Processing ${dbTraces.length} database traces for zoomed data:`, dbTraces.map(t => t.name));
          
          // Separate database formula traces from regular database traces
          const dbFormulaTraces = dbTraces.filter(t => t.metadata?.source === 'DATABASE_FORMULA');
          const regularDbTraces = dbTraces.filter(t => t.metadata?.source !== 'DATABASE_FORMULA');
          
          // Process database formula traces
          if (dbFormulaTraces.length > 0) {
            console.log(`Processing ${dbFormulaTraces.length} database formula traces for zoomed data:`, dbFormulaTraces.map(t => t.name));
            
            const dbFormulaPromises = dbFormulaTraces.map(async (t) => {
              const formulaId = t.metadata?.formulaId;
              if (formulaId) {
                try {
                  // Call database formula evaluation API with zoomed date range using the zoomed endpoint
                  const response = await dbFormulaService.evaluateDbFormulaZoomed(
                    formulaId, 
                    formatDateForAPI(startDate), 
                    formatDateForAPI(endDate)
                  );
                  
                  if (response && response.data && Array.isArray(response.data)) {
                    const group = response.data[0];
                    const timestamps = group?.timestamps || group?.Timestamps;
                    const values = group?.values || group?.Values;
                    
                    if (Array.isArray(timestamps) && Array.isArray(values)) {
                      const keyName = (t.originalName || t.name || 'Value') as string;
                      const result = {
                        key: keyName,
                        data: {
                          children: [
                            { name: 'Timestamp', values: timestamps },
                            { name: keyName, values: values }
                          ]
                        }
                      } as any;
                      return result;
                    }
                  }
                } catch (e) {
                  console.error('Error fetching DB formula zoomed data for trace', t?.name, e);
                }
              }
              return null;
            });
            
            // Wait for all database formula traces to be processed
            const dbFormulaResults = await Promise.all(dbFormulaPromises);
            
            console.log(`Successfully processed ${dbFormulaResults.filter(r => r !== null).length} out of ${dbFormulaTraces.length} database formula traces for zoomed data`);
            
            // Process all successful results
            dbFormulaResults.forEach((result) => {
              if (result) {
                mergeZoomedData(result, mergedData, setMergedData, setFilteredTraces, customizationSettings);
              }
            });
          }
          
          // Process regular database traces
          if (regularDbTraces.length > 0) {
            console.log(`Processing ${regularDbTraces.length} regular database traces for zoomed data:`, regularDbTraces.map(t => t.name));
            
            // Build batch request for all database traces
            const batchZoomRequests = regularDbTraces.map((t) => {
              const originalDbRequest = (t as any)?.metadata?.dbRequest || (t as any)?.dbRequest;
              if (originalDbRequest && originalDbRequest.drag && Array.isArray(originalDbRequest.path)) {
                return {
                  drag: originalDbRequest.drag,
                  path: originalDbRequest.path,
                  startdate: formatDateForAPI(startDate),
                  enddate: formatDateForAPI(endDate)
                } as any;
              }
              return null;
            }).filter((req): req is any => req !== null);

            if (batchZoomRequests.length > 0) {
              try {
                // Make single batch API call for all database traces
                const batchDbData = await getDatabaseZoomedDataBatch(batchZoomRequests);
                
                // Process all responses from the batch
                const dbResults = batchDbData?.responses?.map((entityResponse: any, index: number) => {
                  if (!entityResponse) {
                    console.error(`No response data received for database trace ${index}`);
                    return null;
                  }

                  // Convert EntityDataResponse -> result format expected by mergeZoomedData
                  const group = Array.isArray(entityResponse?.data) ? entityResponse.data[0] : null;
                  const timestamps = group?.timestamps || group?.Timestamps;
                  const values = group?.values || group?.Values;
                  if (Array.isArray(timestamps) && Array.isArray(values)) {
                    const trace = regularDbTraces[index];
                    const keyName = (trace.originalName || trace.name || 'Value') as string;
                    const result = {
                      key: keyName,
                      data: {
                        children: [
                          { name: 'Timestamp', values: timestamps },
                          { name: keyName, values: values }
                        ]
                      }
                    } as any;
                    return result;
                  }
                  return null;
                }) || [];
                
                console.log(`Successfully processed ${dbResults.filter((r: any) => r !== null).length} out of ${regularDbTraces.length} regular database traces for zoomed data from batch request`);
                
                // Process all successful results
                dbResults.forEach((result: any) => {
                  if (result) {
                    mergeZoomedData(result, mergedData, setMergedData, setFilteredTraces, customizationSettings);
                  }
                });
              } catch (e) {
                console.error('Error fetching batch DB zoomed data:', e);
              }
            }
          }
          
          return;
        }

        // Fallback to legacy GET if no original db request metadata found
        apiUrl = `/api/Query/zoomed-chart-data?startX=${encodeURIComponent(
          formatDateForAPI(startDate)
        )}&endX=${encodeURIComponent(formatDateForAPI(endDate))}&keys=${encodeURIComponent(
          uniqueTraceKeys.join(",")
        )}&model=${encodeURIComponent(fileNameToUse)}`;
        requestMethod = "GET";
      }

      const response =
        requestMethod === "POST"
          ? await apiClient.post(apiUrl, requestBody)
          : await apiClient.get(apiUrl);

      const data = response.data;
      if (data && data.results && Array.isArray(data.results)) {
        data.results.forEach((result: any) =>
          mergeZoomedData(
            result,
            mergedData,
            setMergedData,
            setFilteredTraces,
            customizationSettings
          )
        );
      }
      }
    } catch (error) {
    console.error("Error fetching zoomed data:", error);
    } finally {
      setIsLoadingZoomedData(false);
    }
  }, 300); // 300ms debounce delay
}, [mergedData, isLoadingZoomedData, model, customizationSettings, dataSource]);

  const baseLayout: Partial<Plotly.Layout> = {
    font: { family: 'Century Gothic', size: 12 },
    xaxis: {
      automargin: true,
      type: 'date',
      rangeselector: {
        visible: false, // Hide the built-in Plotly range selector
      },
      autorange: true,
      tickfont: { size: 12 },
      showgrid: true,
      gridcolor: '#e5ecf6',
      title: {
        text: 'Date',
        font: {
          family: 'Century Gothic',
          size: 12,
          color: '#000000',
        },
        standoff: 0,
      },
    },
    yaxis: {
      autorange: true,
      fixedrange: true,
      showgrid: true,
      gridcolor: '#e5ecf6',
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
    hovermode: 'closest',
    legend: { x: 0.5, xanchor: 'center', orientation: 'h' },
    margin: { l: 60, r: 60, t: 30, b: 30 },
    showlegend: true,
  };

  const { yAxisGroups, setYAxisGroups, applySplitAxis } = useYAxisGroups({
    traces,
    currentTab,
    setTabs,
    chartId,
    customizationSettings,
    baseLayout,
  });

  const { handleDeleteSeries, handleToggleSeriesVisibility, handleFormatSeries } = useSeriesHandlers({
    currentTab,
    setTabs,
    chartId,
    setFilteredTraces,
    traces,
    setCustomizationSettings,
  });

  const applyViewingStyleMemo = useCallback(
    (allTraces: PlotTrace[], viewingStyle: 'color' | 'monochrome') => {
      return applyViewingStyle(allTraces, viewingStyle, customizationSettings, showMarkers);
    },
    [customizationSettings, showMarkers]
  );

  const filteredApplyViewingStyleMemo = useCallback(
    (allTraces: PlotTrace[], viewingStyle: 'color' | 'monochrome') =>
      filteredApplyViewingStyle(allTraces, viewingStyle, customizationSettings, showMarkers),
    [customizationSettings, showMarkers]
  );

    // Modbar handlers
  const handleSetZoomMode = () => {
    setActiveModbarMode('zoom');
    // Update the chart layout through state to ensure proper synchronization
    setTabs(prevTabs =>
      prevTabs.map((tab, idx) => {
        if (idx !== currentTab) return tab;
        
        const updateLayout = (layout: any) => ({
          ...layout,
          dragmode: 'zoom'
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
        // Try to get range from plotly layout first
        if (plotlyRef.current && plotlyRef.current.el) {
          const layout = plotlyRef.current.el.layout;
          if (layout && layout.xaxis && layout.xaxis.range) {
            currentStart = String(layout.xaxis.range[0]);
            currentEnd = String(layout.xaxis.range[1]);
          } else {
            // Fallback to calculating full range
            const fullXRange = calculateFullXRange(visibleTraces);
            if (!fullXRange) {
              console.warn('Cannot determine zoom range - no valid timestamps found');
              return;
            } else {
              [currentStart, currentEnd] = fullXRange;
            }
          }
        } else {
          // Fallback to calculating full range
          const fullXRange = calculateFullXRange(visibleTraces);
          if (!fullXRange) {
            console.warn('Cannot determine zoom range - no valid timestamps found');
            return;
          } else {
            [currentStart, currentEnd] = fullXRange;
          }
        }
      }

      // Calculate zoom in
      const startTime = new Date(currentStart).getTime();
      const endTime = new Date(currentEnd).getTime();
      if (isNaN(startTime) || isNaN(endTime)) {
        console.warn('Invalid date range for zoom operation');
        return;
      }
      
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

      // Sync with other charts if enabled
      if (syncAllCharts && handleSyncRangeChange) {
        handleSyncRangeChange({ start: newStartStr, end: newEndStr });
      }

      // Update layout without fetching new data - just filter current data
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

          return chartId === 'primary'
            ? { ...tab, layout: updateLayout(tab.layout) }
            : chartId === 'secondary'
              ? { ...tab, secondaryLayout: updateLayout(tab.secondaryLayout) }
              : chartId === 'tertiary'
                ? { ...tab, tertiaryLayout: updateLayout(tab.tertiaryLayout) }
                : { ...tab, quaternaryLayout: updateLayout(tab.quaternaryLayout) };
        })
      );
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
        // Try to get range from plotly layout first
        if (plotlyRef.current && plotlyRef.current.el) {
          const layout = plotlyRef.current.el.layout;
          if (layout && layout.xaxis && layout.xaxis.range) {
            currentStart = String(layout.xaxis.range[0]);
            currentEnd = String(layout.xaxis.range[1]);
          } else {
            // Fallback to calculating full range
            const fullXRange = calculateFullXRange(visibleTraces);
            if (!fullXRange) {
              console.warn('Cannot determine zoom range - no valid timestamps found');
              return;
            } else {
              [currentStart, currentEnd] = fullXRange;
            }
          }
        } else {
          // Fallback to calculating full range
          const fullXRange = calculateFullXRange(visibleTraces);
          if (!fullXRange) {
            console.warn('Cannot determine zoom range - no valid timestamps found');
            return;
          } else {
            [currentStart, currentEnd] = fullXRange;
          }
        }
      }

      // Calculate zoom out
      const startTime = new Date(currentStart).getTime();
      const endTime = new Date(currentEnd).getTime();
      if (isNaN(startTime) || isNaN(endTime)) {
        console.warn('Invalid date range for zoom operation');
        return;
      }
      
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

      // Sync with other charts if enabled
      if (syncAllCharts && handleSyncRangeChange) {
        handleSyncRangeChange({ start: newStartStr, end: newEndStr });
      }

      // Update layout without fetching new data - just filter current data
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

          return chartId === 'primary'
            ? { ...tab, layout: updateLayout(tab.layout) }
            : chartId === 'secondary'
              ? { ...tab, secondaryLayout: updateLayout(tab.secondaryLayout) }
              : chartId === 'tertiary'
                ? { ...tab, tertiaryLayout: updateLayout(tab.tertiaryLayout) }
                : { ...tab, quaternaryLayout: updateLayout(tab.quaternaryLayout) };
        })
      );
    }
  };

  const handlePan = () => {
    setActiveModbarMode('pan');
    // Update the chart layout through state to ensure proper synchronization
    setTabs(prevTabs =>
      prevTabs.map((tab, idx) => {
        if (idx !== currentTab) return tab;
        
        const updateLayout = (layout: any) => ({
          ...layout,
          dragmode: 'pan'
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
  };

  const handleReset = () => {
    setActiveModbarMode(null);
    // Set the ignoreNextRelayout flag to true to prevent the relayout event from interfering
    ignoreNextRelayout.current = true;
    console.log('Reset button clicked - ignoreNextRelayout set to true');
    
    // Calculate the full range and reset zoom state to it
    const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
    const fullXRange = calculateFullXRange(visibleTraces);
    
    if (fullXRange && fullXRange.length >= 2) {
      zoomStateRef.current = { start: fullXRange[0], end: fullXRange[1] };
      setCurrentZoomWindow({ start: fullXRange[0], end: fullXRange[1] });
      // Broadcast reset to other charts when sync is enabled
      if (syncAllCharts && handleSyncRangeChange) {
        handleSyncRangeChange({ start: fullXRange[0], end: fullXRange[1] });
      }
    } else {
      // Fallback to null if no valid range
      zoomStateRef.current = null;
      setCurrentZoomWindow(null);
    }
    
    // Ensure layout updating is not blocked
    if (isLayoutUpdating) {
      setIsLayoutUpdating(false);
    }
    
    // Directly call Plotly relayout for immediate effect, similar to ChartFullScreenView
    if (plotlyRef.current && plotlyRef.current.el && (plotlyRef.current.el as any)._fullLayout) {
      try {
        window.Plotly.relayout(plotlyRef.current.el, { 
          'xaxis.autorange': true,
          'yaxis.autorange': true,
          dragmode: 'zoom'
        });
      } catch (e) {
        // Ignore relayout errors during initialization
        console.warn('Plotly relayout skipped during reset:', e);
      }
    }
    
    // Also update the chart layout through state to ensure proper synchronization
    setTabs(prevTabs =>
      prevTabs.map((tab, idx) => {
        if (idx !== currentTab) return tab;
        
        const updateLayout = (layout: any) => ({
          ...layout,
          'xaxis.autorange': true,
          'yaxis.autorange': true,
          dragmode: 'zoom'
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
  };

  const handleFullscreen = () => {
    setActiveModbarMode('fullscreen');
    setIsFullViewOpen(true);
  };

  const plotConfig = {
    ...createConfig(() => {}),
    displayModeBar: false, // Hide built-in mode bar
  };



  const ignoreNextRelayout = useRef(false);

  const handleRangeButtonClick = useCallback((label: string) => {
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
    
    // Ensure startX and endX are always assigned
    if (!useExactRange) {
      // For other ranges, find the closest actual timestamps in our data
      startX = timestampMap.get(allDates.find(t => t >= startTimestamp) || allDates[0]) || allTimestamps[0];
      endX = timestampMap.get(allDates[allDates.length - 1]) || allTimestamps[allTimestamps.length - 1];
    }
    // For useExactRange (60min case), startX and endX are already assigned in the switch statement
    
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
    zoomStateRef.current = { start: startX, end: endX };
    ignoreNextRelayout.current = true;
    console.log(`Range button ${label} clicked - ignoreNextRelayout set to true`);
    if (syncAllCharts && handleSyncRangeChange) {
      handleSyncRangeChange({ start: startX, end: endX });
    }
  }, [traces, setTabs, currentTab, chartId, calculateYAxisRange, syncAllCharts, handleSyncRangeChange]);

  const { selectedRange, timeRangeOptions, handleRangeSelect, isExactMatch } = useTimeRangeSelector(handleRangeButtonClick, currentZoomWindow, traces);

  const handleRelayout = useCallback(
    debounce((eventData: any) => {
      // Only ignore relayout if it's a programmatic update (no user interaction)
      // Check if this is a user-initiated zoom by looking for specific event properties
      const isUserZoom = eventData['xaxis.range[0]'] !== undefined || 
                        eventData['xaxis.range[1]'] !== undefined ||
                        eventData['xaxis.range'] !== undefined ||
                        eventData['xaxis.rangeslider.range[0]'] !== undefined ||
                        eventData['xaxis.rangeslider.range[1]'] !== undefined;
      
      if (ignoreNextRelayout.current && !isUserZoom) {
        console.log('Relayout ignored due to ignoreNextRelayout flag (programmatic update)');
        ignoreNextRelayout.current = false;
        return;
      }
      
      // Reset the flag if it was set and we have a user interaction
      if (ignoreNextRelayout.current && isUserZoom) {
        console.log('User zoom detected - clearing ignoreNextRelayout flag');
        ignoreNextRelayout.current = false;
      }

      if (Object.keys(eventData).length === 1 && eventData.dragmode !== undefined) {
        setTabs((prevTabs) =>
          prevTabs.map((tab, index) =>
            index === currentTab
              ? chartId === 'primary'
                ? { ...tab, layout: { ...tab.layout, dragmode: eventData.dragmode } }
                : chartId === 'secondary'
                  ? { ...tab, secondaryLayout: { ...tab.secondaryLayout, dragmode: eventData.dragmode } }
                  : chartId === 'tertiary'
                    ? { ...tab, tertiaryLayout: { ...tab.tertiaryLayout, dragmode: eventData.dragmode } }
                    : { ...tab, quaternaryLayout: { ...tab.quaternaryLayout, dragmode: eventData.dragmode } }
              : tab
          )
        );
        // Update active mode to match the dragmode
        if (eventData.dragmode === 'zoom') {
          setActiveModbarMode('zoom');
        } else if (eventData.dragmode === 'pan') {
          setActiveModbarMode('pan');
        } else {
          setActiveModbarMode(null);
        }
        return;
      }

      if (isLayoutUpdating) return;
      setIsLayoutUpdating(true);
      try {
        let newLayout =
          chartId === 'primary'
            ? { ...tabs[currentTab].layout }
            : chartId === 'secondary'
              ? { ...tabs[currentTab].secondaryLayout }
              : chartId === 'tertiary'
                ? { ...tabs[currentTab].tertiaryLayout }
                : { ...tabs[currentTab].quaternaryLayout };

        let newXRange: [string, string] | null = null;
        const fullXRange = calculateFullXRange(traces);

        // Handle range slider events
        if (eventData['xaxis.range[0]'] !== undefined || eventData['xaxis.range[1]'] !== undefined) {
          newXRange = [
            eventData['xaxis.range[0]'] || (fullXRange && fullXRange[0]),
            eventData['xaxis.range[1]'] || (fullXRange && fullXRange[1])
          ];
        } else if (eventData['xaxis.range'] && Array.isArray(eventData['xaxis.range'])) {
          newXRange = [eventData['xaxis.range'][0], eventData['xaxis.range'][1]];
        } else if (eventData['xaxis.autorange'] === true || eventData['yaxis.autorange'] === true) {
          if (Array.isArray(fullXRange) && fullXRange.length >= 2) {
            newXRange = [fullXRange[0], fullXRange[1]];
          }
        }

        // Handle rangeslider events
        if (eventData['xaxis.rangeslider.range[0]'] !== undefined || eventData['xaxis.rangeslider.range[1]'] !== undefined) {
          newXRange = [
            eventData['xaxis.rangeslider.range[0]'] || (fullXRange && fullXRange[0]),
            eventData['xaxis.rangeslider.range[1]'] || (fullXRange && fullXRange[1])
          ];
        }

        if (newXRange) {
          zoomStateRef.current = { start: newXRange[0], end: newXRange[1] };
          setCurrentZoomWindow({ start: newXRange[0], end: newXRange[1] });
          const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
          // Remove API call - just update the layout with current data
          if (syncAllCharts && handleSyncRangeChange) {
            handleSyncRangeChange({ start: newXRange[0], end: newXRange[1] });
          }
          // Calculate and set new y-axis range for visible traces in new x-range
          const yRange = calculateYAxisRange(visibleTraces, newXRange);
          newLayout = {
            ...newLayout,
            dragmode: eventData.dragmode || newLayout.dragmode,
            xaxis: {
              ...baseLayout.xaxis,
              ...newLayout.xaxis,
              range: newXRange,
              autorange: false,
              rangeslider: {
                visible: false,
              },
              gridcolor: customizationSettings.graphForeground,
              tickfont: {
                family: customizationSettings.fontFamily,
                size: customizationSettings.fontSize,
                color: customizationSettings.deskForeground,
              },
              title: {
                text: 'Date', // Set proper x-axis title
                font: {
                  family: customizationSettings.fontFamily,
                  size: customizationSettings.fontSize,
                  color: customizationSettings.deskForeground,
                },
                standoff: 0,
              },
            },
            yaxis: {
              ...newLayout.yaxis,
              range: yRange || newLayout.yaxis?.range,
              autorange: !yRange,
              title: {
                text: 'Values',
                font: {
                  family: customizationSettings.fontFamily,
                  size: customizationSettings.fontSize,
                  color: customizationSettings.deskForeground,
                },
                standoff: 10,
              },
              gridcolor: customizationSettings.graphForeground,
              tickfont: {
                family: customizationSettings.fontFamily,
                size: customizationSettings.fontSize,
                color: customizationSettings.deskForeground,
              },
            },
            // Set transparent backgrounds so the container background shows through
            paper_bgcolor: 'rgba(0,0,0,0)',
            plot_bgcolor: 'rgba(0,0,0,0)',
          };
        }

        setTabs((prevTabs) =>
          prevTabs.map((tab, index) =>
            index === currentTab
              ? chartId === 'primary'
                ? { ...tab, layout: newLayout }
                : chartId === 'secondary'
                  ? { ...tab, secondaryLayout: newLayout }
                  : chartId === 'tertiary'
                    ? { ...tab, tertiaryLayout: newLayout }
                    : { ...tab, quaternaryLayout: newLayout }
              : tab
          )
        );
      } finally {
        setTimeout(() => setIsLayoutUpdating(false), 100);
      }
    }, 50),
    [
      isLayoutUpdating,
      tabs,
      currentTab,
      calculateFullXRange,
      calculateYAxisRange,
      baseLayout.xaxis,
      traces,
      chartId,
      customizationSettings,
      currentZoomWindow,
      syncAllCharts,
      handleSyncRangeChange,
    ]
  );
  
  const handleApplyDateRange = (range: { startDate: string; endDate: string }) => {
    const actualRange: [string, string] = [range.startDate, range.endDate];
    const yRange = calculateYAxisRange(traces, actualRange);
    zoomStateRef.current = { start: range.startDate, end: range.endDate };
    
    // Get all visible traces before applying the range
    const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
    
    // Sync with other charts if enabled
    if (syncAllCharts && handleSyncRangeChange) {
      handleSyncRangeChange({ start: range.startDate, end: range.endDate });
    }
    
    setTabs((prevTabs) =>
      prevTabs.map((tab, index) =>
        index === currentTab
          ? chartId === 'primary'
            ? {
                ...tab,
                layout: {
                  ...tab.layout,
                  xaxis: {
                    ...baseLayout.xaxis,
                    ...tab.layout.xaxis,
                    range: actualRange,
                    autorange: false,
                  },
                  yaxis: {
                    ...tab.layout.yaxis,
                    range: yRange || tab.layout.yaxis?.range,
                    autorange: !yRange,
                    title: {
                      text: 'Values',
                      font: {
                        family: customizationSettings.fontFamily,
                        size: customizationSettings.fontSize,
                        color: customizationSettings.deskForeground,
                      },
                      standoff: 10,
                    },
                  },
                },
              }
            : chartId === 'secondary'
              ? {
                  ...tab,
                  secondaryLayout: {
                    ...tab.secondaryLayout,
                    xaxis: {
                      ...baseLayout.xaxis,
                      ...tab.secondaryLayout?.xaxis,
                      range: actualRange,
                      autorange: false,
                    },
                    yaxis: {
                      ...tab.secondaryLayout?.yaxis,
                      range: yRange || tab.secondaryLayout?.yaxis?.range,
                      autorange: !yRange,
                      title: {
                        text: 'Values',
                        font: {
                          family: customizationSettings.fontFamily,
                          size: customizationSettings.fontSize,
                          color: customizationSettings.deskForeground,
                        },
                        standoff: 10,
                      },
                    },
                  },
                }
              : chartId === 'tertiary'
                ? {
                    ...tab,
                    tertiaryLayout: {
                      ...tab.tertiaryLayout,
                      xaxis: {
                        ...baseLayout.xaxis,
                        ...tab.tertiaryLayout?.xaxis,
                        range: actualRange,
                        autorange: false,
                      },
                      yaxis: {
                        ...tab.tertiaryLayout?.yaxis,
                        range: yRange || tab.tertiaryLayout?.yaxis?.range,
                        autorange: !yRange,
                        title: {
                          text: 'Values',
                          font: {
                            family: customizationSettings.fontFamily,
                            size: customizationSettings.fontSize,
                            color: customizationSettings.deskForeground,
                          },
                          standoff: 10,
                        },
                      },
                    },
                  }
                : {
                    ...tab,
                    quaternaryLayout: {
                      ...tab.quaternaryLayout,
                      xaxis: {
                        ...baseLayout.xaxis,
                        ...tab.quaternaryLayout?.xaxis,
                        range: actualRange,
                        autorange: false,
                      },
                      yaxis: {
                        ...tab.quaternaryLayout?.yaxis,
                        range: yRange || tab.quaternaryLayout?.yaxis?.range,
                        autorange: !yRange,
                        title: {
                          text: 'Values',
                          font: {
                            family: customizationSettings.fontFamily,
                            size: customizationSettings.fontSize,
                            color: customizationSettings.deskForeground,
                          },
                          standoff: 10,
                        },
                      },
                    },
                  }
          : tab
      )
    );

    setCurrentZoomWindow({ start: range.startDate, end: range.endDate });
    zoomStateRef.current = { start: range.startDate, end: range.endDate };
    
    // Remove API call - just update the layout with current data
  };

  function buildNewLayout(layout: Partial<Plotly.Layout>, updatedSettings: any, yAxisGroups: YAxisGroup[], baseLayout: Partial<Plotly.Layout>) {
    return {
      ...layout,
      title: {
        text: updatedSettings.mainTitle,
        font: {
          family: updatedSettings.fontFamily,
          size: updatedSettings.fontSize,
          color: updatedSettings.deskForeground,
        },
      },
              annotations: [
          ...(updatedSettings.subTitle
            ? [
                {
                  xref: 'paper' as const,
                  yref: 'paper' as const,
                  x: 0.5,
                  y: 1.05,
                  showarrow: false,
                  text: updatedSettings.subTitle,
                  font: {
                    family: updatedSettings.fontFamily,
                    size: updatedSettings.fontSize,
                    color: updatedSettings.deskForeground,
                  },
                },
              ]
            : []),
        ],
      // Set transparent backgrounds so the container background shows through
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: {
        family: updatedSettings.fontFamily,
        size: updatedSettings.fontSize,
        color: updatedSettings.deskForeground,
      },
      xaxis: {
        ...layout.xaxis,
        showgrid: updatedSettings.gridLines === 'both' || updatedSettings.gridLines === 'x',
        gridcolor: updatedSettings.graphForeground,
        tickfont: {
          family: updatedSettings.fontFamily,
          size: updatedSettings.fontSize,
          color: updatedSettings.deskForeground,
        },
        title: {
          text: 'Date', // Preserve x-axis title
          font: {
            family: updatedSettings.fontFamily,
            size: updatedSettings.fontSize,
            color: updatedSettings.deskForeground,
          },
          standoff: 0,
        },
        // Hide the built-in Plotly range selector
        rangeselector: {
          visible: false,
        },
      },
      yaxis: {
        ...layout.yaxis,
        showgrid: updatedSettings.gridLines === 'both' || updatedSettings.gridLines === 'y',
        gridcolor: updatedSettings.graphForeground,
        tickfont: {
          family: updatedSettings.fontFamily,
          size: updatedSettings.fontSize,
          color: updatedSettings.deskForeground,
        },
        title: {
          text: typeof layout.yaxis?.title === 'string' ? layout.yaxis?.title : 'Values',
          font: {
            family: updatedSettings.fontFamily,
            size: updatedSettings.fontSize,
            color: updatedSettings.deskForeground,
          },
          standoff: 10,
        },
      },
      ...(yAxisGroups.length > 1
        ? yAxisGroups.reduce((acc, group, idx) => {
            const yAxisKey = idx === 0 ? 'yaxis' : `yaxis${idx + 1}`;
            (acc as any)[yAxisKey] = {
              ...baseLayout.yaxis,
              title: {
                text: group.id,
                font: {
                  family: updatedSettings.fontFamily,
                  size: updatedSettings.fontSize,
                  color: updatedSettings.deskForeground,
                },
                standoff: 10,
              },
              side: group.position,
              overlaying: idx > 0 ? 'y' : undefined,
              position: group.position === 'left' ? 0 : 1,
              showgrid: updatedSettings.gridLines === 'both' || updatedSettings.gridLines === 'y',
              gridcolor: updatedSettings.graphForeground,
              tickfont: {
                family: updatedSettings.fontFamily,
                size: updatedSettings.fontSize,
                color: updatedSettings.deskForeground,
              },
            };
            return acc;
          }, {} as Partial<Plotly.Layout>)
        : {}),
      legend: {
        ...layout.legend,
        font: {
          family: updatedSettings.fontFamily,
          size: updatedSettings.fontSize,
          color: updatedSettings.deskForeground,
        },
      },
      showlegend: true,
    };
  }

  function getUpdatedTraces(traces: PlotTrace[], updatedSettings: any, filteredApplyViewingStyleMemo: any, mapPlotStyleToPlotly: any) {
    return updateTraces(traces, updatedSettings, filteredApplyViewingStyleMemo, mapPlotStyleToPlotly);
  }

  function getUpdatedFilteredTraces(prev: PlotTrace[], updatedSettings: any, mapPlotStyleToPlotly: any) {
    return prev.filter(isValidPlotTrace).map((trace) => {
      const lineType = updatedSettings.lineTypes[trace.name || ''] || 'solid';
      const pointType = updatedSettings.pointTypes[trace.name || ''] || 'circle';
      // Only apply markers if explicitly enabled by user (not default)
      const shouldEnableMarkers = updatedSettings.enableMarkers === true;
      
      const styled = mapPlotStyleToPlotly(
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
      );
      return {
        ...styled,
        x: trace.x,
        y: trace.y,
      } as PlotTrace;
    });
  }



  const handleApplyCustomization = useCallback(
    (updatedSettings: any) => {
      const newLayout = buildNewLayout(layout, updatedSettings, yAxisGroups, baseLayout);
      applyCSSVariableOverrides(updatedSettings);
      setTabs((prevTabs) =>
        prevTabs.map((tab, index) => {
          if (index !== currentTab) return tab;
          const safeTraces = (tab.traces ?? []).filter(Boolean);
          const safeSecondary = (tab.secondaryTraces ?? []).filter(Boolean);
          const safeTertiary = (tab.tertiaryTraces ?? []).filter(Boolean);
          const safeQuaternary = (tab.quaternaryTraces ?? []).filter(Boolean);
          switch (chartId) {
            case 'primary':
              return {
                ...tab,
                layout: newLayout,
                traces: getUpdatedTraces(safeTraces, updatedSettings, filteredApplyViewingStyleMemo, mapPlotStyleToPlotly),
              };
            case 'secondary':
              return {
                ...tab,
                secondaryLayout: newLayout,
                secondaryTraces: getUpdatedTraces(safeSecondary, updatedSettings, filteredApplyViewingStyleMemo, mapPlotStyleToPlotly),
              };
            case 'tertiary':
              return {
                ...tab,
                tertiaryLayout: newLayout,
                tertiaryTraces: getUpdatedTraces(safeTertiary, updatedSettings, filteredApplyViewingStyleMemo, mapPlotStyleToPlotly),
              };
            case 'quaternary':
              return {
                ...tab,
                quaternaryLayout: newLayout,
                quaternaryTraces: getUpdatedTraces(safeQuaternary, updatedSettings, filteredApplyViewingStyleMemo, mapPlotStyleToPlotly),
              };
            default:
              return tab;
          }
        })
      );
      setFilteredTraces((prev) => getUpdatedFilteredTraces(prev, updatedSettings, mapPlotStyleToPlotly));
      setCustomizationSettings(updatedSettings);
      setIsCustomizationOpen(false);
    },
    [layout, tabs, currentTab, setTabs, chartId, applyViewingStyleMemo, yAxisGroups]
  );
  // Then modify the tab switching effect to properly preserve zoom state
  useEffect(() => {
    if (!isMounted || !traces.length) return;

    const currentLayout = 
      chartId === 'primary' ? tabs[currentTab].layout :
      chartId === 'secondary' ? tabs[currentTab].secondaryLayout :
      chartId === 'tertiary' ? tabs[currentTab].tertiaryLayout :
      tabs[currentTab].quaternaryLayout;

    const currentXRange = currentLayout?.xaxis?.range;
    const savedZoom = zoomStateRef.current;

    // If we have a saved zoom state but the current layout doesn't match it
    if (savedZoom && (!currentXRange || 
        currentXRange[0] !== savedZoom.start || 
        currentXRange[1] !== savedZoom.end)) {
      
      const yRange = calculateYAxisRange(traces, [savedZoom.start, savedZoom.end]) || undefined;
      
      setTabs(prevTabs =>
        prevTabs.map((tab, idx) => {
          if (idx !== currentTab) return tab;

          const updateLayout = (layout: any) => ({
            ...layout,
            xaxis: {
              ...layout.xaxis,
              range: [savedZoom.start, savedZoom.end],
              autorange: false,
              rangeslider: { visible: false }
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
            }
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

      setCurrentZoomWindow(savedZoom);
      
      // Remove API call - just update the layout with current data
    }
    // If we don't have a saved zoom state but should
    else if (!savedZoom && currentXRange) {
      zoomStateRef.current = {
        start: currentXRange[0],
        end: currentXRange[1]
      };
      setCurrentZoomWindow({
        start: currentXRange[0],
        end: currentXRange[1]
      });
    }
  }, [currentTab, isMounted, traces, chartId, setTabs, calculateYAxisRange]);

  // Trigger 1H button by default when data is loaded
  useEffect(() => {
    if (traces.length > 0 && !currentZoomWindow && !isLoadingZoomedData) {
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      if (visibleTraces.length > 0) {
        // Trigger the 1H button logic by default
        handleRangeButtonClick('60min');
      }
    }
  }, [traces, currentZoomWindow, isLoadingZoomedData, handleRangeButtonClick]);

  
  useEffect(() => {
    if (!isMounted || traces.length === 0) return;

    // Create a data-only comparison that excludes styling properties
    const getDataOnlyTraces = (traces: PlotTrace[]) => traces.map(trace => ({
      x: trace.x,
      y: trace.y,
      name: trace.name,
      originalName: trace.originalName,
      visible: trace.visible,
      metadata: trace.metadata
    }));

    const tracesChanged =
      JSON.stringify(getDataOnlyTraces(prevTracesRef.current)) !== JSON.stringify(getDataOnlyTraces(traces));

    if (!tracesChanged) return;
    prevTracesRef.current = traces;

    // Update filteredTraces immediately when traces change
    const newFilteredTraces = traces.map((trace) => {
      const styled = applyViewingStyleMemo([trace], customizationSettings.viewingStyle)[0];
      return {
        ...styled,
        x: trace.x!,
        y: trace.y!,
        mode: 'lines',
        name: trace.name || trace.originalName,
        text: trace.name || trace.originalName,
        hovertemplate: 
          'Name: %{data.name}<br>' +
          'Date: %{x}<br>' +
          'Value: %{y:.3f}<extra></extra>',
        marker: {
          ...styled.marker,
          size: 0,
          symbol: trace.marker?.symbol || (customizationSettings.pointTypes && customizationSettings.pointTypes[trace.name || '']) || 'circle'
        }
      } as PlotTrace;
    });

    setFilteredTraces(newFilteredTraces);

    setYAxisGroups([{
          id: 'Values',
          traces: traces.map((t) => t.name || ''),
          position: 'left' as const,
    }]);

    setTabs((prevTabs) => {
      const newTabs = prevTabs.map((tab, index) => {
        if (index !== currentTab) return tab;

        const validTraces = traces.filter((t) => Array.isArray(t.x) && Array.isArray(t.y));
        const styledTraces: PlotTrace[] = validTraces.map((trace) => {
          const styled = applyViewingStyleMemo([trace], customizationSettings.viewingStyle)[0];
          return {
            ...styled,
            x: trace.x!,
            y: trace.y!,
          } as PlotTrace;
        });

        let yRange: [number, number] | undefined;
        if (zoomStateRef.current) {
          const calculatedRange = calculateYAxisRange(traces, [zoomStateRef.current.start, zoomStateRef.current.end]);
          yRange = calculatedRange || undefined;
        }

        if (chartId === 'primary') {
          return {
            ...tab,
            traces: styledTraces,
            layout: {
              ...tab.layout,
              xaxis: {
                ...baseLayout.xaxis,
                ...tab.layout.xaxis,
                range: zoomStateRef.current ? [zoomStateRef.current.start, zoomStateRef.current.end] : tab.layout.xaxis?.range,
                autorange: !zoomStateRef.current && !tab.layout.xaxis?.range,
                rangeslider: { visible: false }
              },
              yaxis: {
                ...tab.layout.yaxis,
                range: yRange || tab.layout.yaxis?.range,
                autorange: !yRange,
              },
            },
          };
        } else if (chartId === 'secondary') {
          return {
            ...tab,
            secondaryTraces: styledTraces,
            secondaryLayout: {
              ...tab.secondaryLayout,
              xaxis: {
                ...baseLayout.xaxis,
                ...tab.secondaryLayout?.xaxis,
                range: zoomStateRef.current ? [zoomStateRef.current.start, zoomStateRef.current.end] : tab.secondaryLayout?.xaxis?.range,
                autorange: !zoomStateRef.current && !tab.secondaryLayout?.xaxis?.range,
                rangeslider: { visible: false }
              },
              yaxis: {
                ...tab.secondaryLayout?.yaxis,
                range: yRange || tab.secondaryLayout?.yaxis?.range,
                autorange: !yRange,
              },
            },
          };
        } else if (chartId === 'tertiary') {
          return {
            ...tab,
            tertiaryTraces: styledTraces,
            tertiaryLayout: {
              ...tab.tertiaryLayout,
              xaxis: {
                ...baseLayout.xaxis,
                ...tab.tertiaryLayout?.xaxis,
                range: zoomStateRef.current ? [zoomStateRef.current.start, zoomStateRef.current.end] : tab.tertiaryLayout?.xaxis?.range,
                autorange: !zoomStateRef.current && !tab.tertiaryLayout?.xaxis?.range,
                rangeslider: { visible: false }
              },
              yaxis: {
                ...tab.tertiaryLayout?.yaxis,
                range: yRange || tab.tertiaryLayout?.yaxis?.range,
                autorange: !yRange,
              },
            },
          };
        } else {
          // quaternary
          return {
            ...tab,
            quaternaryTraces: styledTraces,
            quaternaryLayout: {
              ...tab.quaternaryLayout,
              xaxis: {
                ...baseLayout.xaxis,
                ...tab.quaternaryLayout?.xaxis,
                range: zoomStateRef.current ? [zoomStateRef.current.start, zoomStateRef.current.end] : tab.quaternaryLayout?.xaxis?.range,
                autorange: !zoomStateRef.current && !tab.quaternaryLayout?.xaxis?.range,
                rangeslider: { visible: false }
              },
              yaxis: {
                ...tab.quaternaryLayout?.yaxis,
                range: yRange || tab.quaternaryLayout?.yaxis?.range,
                autorange: !yRange,
              },
            },
          };
        }
      });

      return JSON.stringify(prevTabs) !== JSON.stringify(newTabs) ? newTabs : prevTabs;
    });
  }, [
    isMounted,
    traces,
    currentTab,
    chartId,
    customizationSettings.viewingStyle,
    applyViewingStyleMemo,
    baseLayout.xaxis,
    calculateYAxisRange
  ]);

  useEffect(() => {
    if (isLoadingZoomedData) return;

    const currentTraceNames = traces.map(t => t.name || '');
    const hasTracesChanged = 
      !prevTraceNamesRef.current ||
      prevTraceNamesRef.current.length !== currentTraceNames.length ||
      !prevTraceNamesRef.current.every((name, i) => name === currentTraceNames[i]);
    
    if (!hasTracesChanged && !currentZoomWindow) return;
    prevTraceNamesRef.current = currentTraceNames;

    const currentLayout = 
      chartId === 'primary' ? tabs[currentTab].layout :
      chartId === 'secondary' ? tabs[currentTab].secondaryLayout :
      chartId === 'tertiary' ? tabs[currentTab].tertiaryLayout :
      tabs[currentTab].quaternaryLayout;

    let currentRange: [string, string] | null = null;
    
    if (zoomStateRef.current) {
      currentRange = [zoomStateRef.current.start, zoomStateRef.current.end];
    } else if (currentLayout?.xaxis?.range && Array.isArray(currentLayout.xaxis.range)) {
      currentRange = [String(currentLayout.xaxis.range[0]), String(currentLayout.xaxis.range[1])];
    } else if (currentZoomWindow) {
      currentRange = [currentZoomWindow.start, currentZoomWindow.end];
    }

    if (currentRange && traces.length > 0) {
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      if (visibleTraces.length > 0) {
        // Remove API call - just update the layout with current data
    }
    }
  }, [
    traces,
    chartId,
    currentTab,
    tabs,
    currentZoomWindow,
    isLoadingZoomedData
  ]);

  const formatDateForInput = (dateStr: string | Date): string => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '';
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch {
      return '';
    }
  };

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

  usePlotlyButtonListener({
    isLayoutUpdating,
    setIsLayoutUpdating,
    chartRef: plotlyRef,
    chartId,
    onRangeButtonClick: handleRangeButtonClick,
    isFullViewOpen,
  });

  useEffect(() => {
    if (onSidebarToggle && plotlyRef.current && traces.length > 0) {
      onSidebarToggle();
      setTimeout(() => {
        resizeChart();
      }, 500);
    }
    const handleResize = () => {
      if (isPlotlyLoaded && isPlotlyReady()) {
        resizeChart();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [onSidebarToggle, traces.length, resizeChart, isPlotlyLoaded, isPlotlyReady]);

  // Trigger resize when sidebar state changes
  useEffect(() => {
    if (plotlyRef.current && plotlyRef.current.el && traces.length > 0 && isPlotlyLoaded && isPlotlyReady()) {
      console.log(`Sidebar state changed to: ${sidebarOpen ? 'open' : 'closed'}, triggering chart resize for ${chartId}`);
      
      // Use a delay that matches the sidebar animation duration (300ms) plus buffer
      const timeoutId = setTimeout(() => {
        resizeChart();
      }, 350); // 300ms animation + 50ms buffer
      
      return () => clearTimeout(timeoutId);
    }
  }, [sidebarOpen, traces.length, chartId, resizeChart, isPlotlyReady, isPlotlyLoaded]);

  // Manual resize function
  const triggerResize = useCallback(() => {
    resizeChart();
  }, [resizeChart]);

  // Expose manual resize function to parent
  useEffect(() => {
    if (onResizeTrigger) {
      onResizeTrigger();
    }
  }, [onResizeTrigger]);

  // Additional resize trigger for immediate response
  useEffect(() => {
    if (plotlyRef.current && plotlyRef.current.el && traces.length > 0 && isPlotlyLoaded && isPlotlyReady()) {
      const immediateTimeoutId = setTimeout(() => {
        resizeChart();
      }, 50); // Very short delay for immediate response

      // Delayed resize for after animation completes
      const delayedTimeoutId = setTimeout(() => {
        resizeChart();
      }, 400); // After animation completes

      return () => {
        clearTimeout(immediateTimeoutId);
        clearTimeout(delayedTimeoutId);
      };
    }
  }, [sidebarOpen, chartId, traces.length, resizeChart, isPlotlyReady, isPlotlyLoaded]);

  useEffect(() => {
    if (plotlyRef.current && plotlyRef.current.el && isPlotlyLoaded && isPlotlyReady()) {
      const resizeObserver = new ResizeObserver(() => {
        resizeChart();
      });
      resizeObserver.observe(plotlyRef.current.el);
      return () => {
        if (resizeObserver) {
          resizeObserver.disconnect();
        }
      };
    }
  }, [plotlyRef, resizeChart, isPlotlyReady, isPlotlyLoaded]);

  useEffect(() => {
    if (plotlyRef.current) {
      setIsMounted(true);
    }
  }, []);

  const { contextMenu, setContextMenu, handleContextMenu, handleContextMenuSelect: baseHandleContextMenuSelect } = useChartContextMenu({
    currentTab,
    setTabs,
    chartId,
    customizationSettings,
    setCustomizationSettings,
    baseLayout,
    handleShowMarkers,
    handleHideMarkers,
    onOptionSelect,
    handleApplyCustomization,
    modalsRef,
    setIsTableOpen,
    setIsCustomizationOpen,
    traces,
    showOverview,
    setShowOverview,
  });

  const handleContextMenuSelect = (option: string, ...args: any[]) => {
    if (option === 'export') {
      const format = args[0];
      const elementRef = chartContainerRef as React.RefObject<HTMLElement>;
      switch (format) {
        case 'png':
          exportToImage('png', elementRef);
          break;
        case 'jpeg':
          exportToImage('jpeg', elementRef);
          break;
        case 'pdf':
          exportToPDF(elementRef);
          break;
        case 'excel':
          exportToExcel(transformPlotDataToTable(traces));
          break;
        case 'csv':
          exportToCSV(transformPlotDataToTable(traces));
          break;
      }
      return;
    }
    if (option === 'dataTable') {
      // Get current zoom window or use full range
      // const currentLayout = chartId === 'primary' ? tabs[currentTab].layout :
      //   chartId === 'secondary' ? tabs[currentTab].secondaryLayout :
      //   chartId === 'tertiary' ? tabs[currentTab].tertiaryLayout :
      //   tabs[currentTab].quaternaryLayout;
      
      let startDate: string, endDate: string;
      
      if (currentZoomWindow) {
        startDate = currentZoomWindow.start;
        endDate = currentZoomWindow.end;
      } else {
        const fullRange = calculateFullXRange(traces);
        if (Array.isArray(fullRange) && fullRange.length >= 2) {
          startDate = String(fullRange[0]);
          endDate = String(fullRange[1]);
        } else {
          const end = new Date();
          const start = new Date();
          start.setDate(end.getDate() - 30);
          startDate = formatDateForAPI(start);
          endDate = formatDateForAPI(end);
        }
      }

      // Get column names from visible traces
      const visibleTraces = traces.filter(t => t.visible !== 'legendonly');
      const columnNames = visibleTraces.map(t => t.name || 'Unnamed').filter(Boolean);

      // Get file information from traces
      const savedChartTrace = traces.find(trace => trace.originalFileName);
      const fileNameToUse = savedChartTrace?.originalFileName || model;
      const dataSourceTypeToUse = savedChartTrace?.originalDataSourceType || dataSource;
      const sheetNamesToUse = savedChartTrace?.originalSheetNames || [];

      // Set data table parameters
      setDataTableParams({
        startDate,
        endDate,
        columnNames,
        sheetNames: sheetNamesToUse,
        dataSource: dataSourceTypeToUse,
        fileName: fileNameToUse
      });
      setPage(0);
      setIsTableOpen(true);
      return;
    }
    baseHandleContextMenuSelect(option, ...args);
  };

  // --- SYNC: Listen for syncRange changes and apply to chart ---
  React.useEffect(() => {
    if (syncAllCharts && syncRange && syncRange.start && syncRange.end) {
      // Only update if the range is different from current
      const currentLayout =
        chartId === 'primary' ? tabs[currentTab].layout :
        chartId === 'secondary' ? tabs[currentTab].secondaryLayout :
        chartId === 'tertiary' ? tabs[currentTab].tertiaryLayout :
        tabs[currentTab].quaternaryLayout;
      const currentXRange = currentLayout?.xaxis?.range;
      if (!currentXRange || currentXRange[0] !== syncRange.start || currentXRange[1] !== syncRange.end) {
        // Apply the new range
        const yRange = calculateYAxisRange(traces, [syncRange.start, syncRange.end]);
        setTabs(prevTabs =>
          prevTabs.map((tab, idx) => {
            if (idx !== currentTab) return tab;
            const updateLayout = (layout: any) => ({
              ...layout,
              xaxis: {
                ...layout.xaxis,
                range: [syncRange.start, syncRange.end],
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
        setCurrentZoomWindow({ start: syncRange.start, end: syncRange.end });
        zoomStateRef.current = { start: syncRange.start, end: syncRange.end };
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncAllCharts, syncRange, currentTab, chartId]);

  const handleLegendClick = (event: Readonly<Plotly.LegendClickEvent>) => {
    const traceName = event.curveNumber !== undefined ? filteredTraces[event.curveNumber]?.name : undefined;
    if (traceName) {
      const originalTraceIndex = traces.findIndex((t) => t.name === traceName);
      if (originalTraceIndex !== -1) {
        handleToggleSeriesVisibility(originalTraceIndex);
      }
    }
    return false; // Prevent default legend click behavior
  };

  // Add Plotly default color palette
  const PLOTLY_COLORS = [
    '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
  ];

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

  // Function to get background style for gradient or solid color
  const getGraphBackgroundStyle = () => {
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
  };

  // Add this after filteredTraces is defined and before the return statement
  useEffect(() => {
    if (!zoomStateRef.current || !filteredTraces.length) return;
    const yRange = calculateYAxisRange(filteredTraces, [zoomStateRef.current.start, zoomStateRef.current.end]);
    if (!yRange) return;

    // Get the current y-axis range for the active tab
    const currentLayout =
      chartId === 'primary'
        ? tabs[currentTab].layout
        : chartId === 'secondary'
        ? tabs[currentTab].secondaryLayout
        : chartId === 'tertiary'
        ? tabs[currentTab].tertiaryLayout
        : tabs[currentTab].quaternaryLayout;

    const currentYRange = currentLayout?.yaxis?.range;
    // Only update if the range is different
    if (
      !currentYRange ||
      currentYRange[0] !== yRange[0] ||
      currentYRange[1] !== yRange[1]
    ) {
      setTabs(prevTabs =>
        prevTabs.map((tab, idx) => {
          if (idx !== currentTab) return tab;
          const updateLayout = (layout: any) => ({
            ...layout,
            yaxis: {
              ...layout.yaxis,
              range: yRange,
              autorange: false,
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
    }
  }, [filteredTraces, currentTab, chartId, setTabs, tabs]);

  // Update filteredTraces when point types change in customization settings
  useEffect(() => {
    if (customizationSettings.pointTypes) {
      setFilteredTraces(prev => prev.map(trace => ({
        ...trace,
        marker: {
          ...trace.marker,
          symbol: trace.marker?.symbol || customizationSettings.pointTypes[trace.name || ''] || 'circle'
        }
      })));
    }
  }, [customizationSettings.pointTypes]);

  // Force update filteredTraces when traces change (for drag and drop)
  useEffect(() => {
    if (traces.length > 0) {
      const newFilteredTraces = traces.map((trace) => {
        const styled = applyViewingStyleMemo([trace], customizationSettings.viewingStyle)[0];
        return {
          ...styled,
          x: trace.x!,
          y: trace.y!,
          mode: 'lines',
          name: trace.name || trace.originalName,
          text: trace.name || trace.originalName,
          hovertemplate: 
            'Name: %{data.name}<br>' +
            'Date: %{x}<br>' +
            'Value: %{y:.3f}<extra></extra>',
          marker: {
            ...styled.marker,
            size: 0,
            symbol: trace.marker?.symbol || (customizationSettings.pointTypes && customizationSettings.pointTypes[trace.name || '']) || 'circle'
          }
        } as PlotTrace;
      });
      
      // Only update if the traces are actually different
      const currentTraceNames = filteredTraces.map(t => t.name).sort().join(',');
      const newTraceNames = newFilteredTraces.map(t => t.name).sort().join(',');
      
      if (currentTraceNames !== newTraceNames) {
        setFilteredTraces(newFilteredTraces);
      }
    }
  }, [traces, customizationSettings.viewingStyle, customizationSettings.pointTypes, applyViewingStyleMemo]);

  // Cleanup debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, []);

  // Ensure dragmode is properly synchronized with the layout state
  useEffect(() => {
    if (isMounted && plotlyRef.current && plotlyRef.current.el) {
      const currentLayout = 
        chartId === 'primary' ? tabs[currentTab].layout :
        chartId === 'secondary' ? tabs[currentTab].secondaryLayout :
        chartId === 'tertiary' ? tabs[currentTab].tertiaryLayout :
        tabs[currentTab].quaternaryLayout;

      const currentDragMode = currentLayout?.dragmode || 'zoom';

      const el = plotlyRef.current.el as any;
      const existingDragMode = el?.layout?.dragmode;

      // Only relayout when the graph is fully initialized
      if (el && el._fullLayout) {
        if (existingDragMode !== currentDragMode) {
          try {
            window.Plotly.relayout(el, { dragmode: currentDragMode });
          } catch (e) {
            // Ignore relayout errors if Plotly is mid-initialization
            console.warn('Plotly relayout skipped:', e);
          }
        }
      }
    }
  }, [isMounted, tabs, currentTab, chartId]);

  return (
    <Box
      ref={dropRef}
      className="drop-area"
      sx={{
        border: traces.length > 0 ? 'none' : '2px dashed',
        borderColor: isOver ? 'primary.main' : 'grey.400',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
        alignItems: 'center',
        flexGrow: 1,
        height: {
          xs: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? '80vh' : '40vh',
          sm: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? '85vh' : '50vh',
          md: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? '90vh' : '60vh',
          lg: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? '95vh' : '70vh',
          xl: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? '98vh' : '90vh',
        },
        minHeight: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? 600 : 300,
        width: '100%',
        overflow: activeTab?.windowLayout === 'dualHorizontal' || activeTab?.windowLayout === 'quadrants' ? 'auto' : 'visible',
        padding: 0,
        ...getGraphBackgroundStyle(), // Apply background to the entire chart area
      }}
      onContextMenu={handleContextMenu}
    >
      {/* Data Table Dialog */}
      <Dialog open={isTableOpen} onClose={() => setIsTableOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '1.25rem', fontWeight: 600 }}>Chart Data Table</span>
          <IconButton onClick={() => setIsTableOpen(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {dataTableParams && (
            <ChartDataTableDialog
              open={isTableOpen}
              startDate={dataTableParams.startDate}
              endDate={dataTableParams.endDate}
              columnNames={dataTableParams.columnNames}
              sheetNames={dataTableParams.sheetNames}
              dataSource={dataTableParams.dataSource}
              fileName={dataTableParams.fileName}
              page={page}
              setPage={setPage}
              rowsPerPage={rowsPerPage}
              traces={traces}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Full Screen View */}
      <ChartFullScreenView
        isOpen={isFullViewOpen}
        onClose={() => setIsFullViewOpen(false)}
        traces={traces}
        filteredTraces={filteredTraces}
        plotlyRef={plotlyRef}
        chartContainerRef={chartContainerRef}
        plotConfig={plotConfig}
        layout={ensureRangeSelector({ ...baseLayout, ...layout }, baseLayout)}
        showMarkers={showMarkers}
        customizationSettings={customizationSettings}
        handleRelayout={handleRelayout}
        handleLegendClick={handleLegendClick}
        currentZoomWindow={currentZoomWindow}
        activeTab={activeTab}
        calculateFullXRange={calculateFullXRange}
        formatDateForInput={formatDateForInput}
        modalsRef={modalsRef}
        calculateYAxisRange={calculateYAxisRange}
        setCurrentZoomWindow={setCurrentZoomWindow}
        zoomStateRef={zoomStateRef}
        setTabs={setTabs}
        currentTab={currentTab}
        chartId={chartId}
        syncAllCharts={syncAllCharts}
        handleSyncRangeChange={handleSyncRangeChange}
        fetchZoomedData={fetchZoomedData}
      />

      {/* Regular view */}
      {traces.length ? (
        <>
          <div style={{ 
            width: '100%', 
            height: '100%', 
            display: 'flex', 
            flexDirection: 'column',
            position: 'relative'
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
              height: showOverview ? 'calc(100% - 60px)' : 
                activeTab?.windowLayout === 'dualVertical' ? 'calc(100% - 250px)' :
                activeTab?.windowLayout === 'dualHorizontal' ? 'calc(100% - 250px)' :
                activeTab?.windowLayout === 'quadrants' ? 'calc(100% - 250px)' :
                'calc(100% - 190px)', // Default for single layout
              marginBottom: '0',
              position: 'relative',
              background: 'none' // Remove background since it's applied to parent
            }}>
              {/* Custom Modbar */}
              <CustomModbar
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onPan={handlePan}
                onReset={handleReset}
                onFullscreen={handleFullscreen}
                onSetZoomMode={handleSetZoomMode}
                activeMode={activeModbarMode}
                isFullScreen={false}
              />
              <Plot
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
                  showlegend: true,
                }))}
                layout={{
                  ...ensureRangeSelector({ ...baseLayout, ...layout }, baseLayout),
                  showlegend: false,
                  paper_bgcolor: 'rgba(0,0,0,0)', // Transparent so gradient shows through
                  plot_bgcolor: 'rgba(0,0,0,0)', // Transparent so gradient shows through
                  dragmode: layout.dragmode || 'zoom', // Ensure dragmode is properly set from layout state
                  xaxis: {
                    ...ensureRangeSelector({ ...baseLayout, ...layout }, baseLayout).xaxis,
                    tickangle: 0,
                    rangeselector: {
                      visible: false, // Hide the built-in Plotly range selector
                    }
                  },
                  margin: {
                    l: 60,
                    r: 60,
                    t: showOverview ? 50 : 20,  // Reduced top margin since range selector is now in its own section
                    b: showOverview ? 50 : 30,  // Increase bottom margin in overview mode
                  },
                }}
                config={plotConfig}
                useResizeHandler
                style={{ 
                  width: '100%', 
                  height: '100%',
                  position: 'relative'  // Add position relative
                }}
                onInitialized={(_figure, graphDiv) => {
                  (plotlyRef as any).current = { el: graphDiv };
                  // Set dynamic chart ID when chart is initialized
                  const chartId = getDynamicChartId(graphDiv);
                  if (chartId) {
                    setDynamicChartId(chartId);
                    console.log(`📊 Chart initialized with dynamic ID: ${chartId} for ${chartId}`);
                    if (onChartIdReady) {
                      onChartIdReady(chartId, graphDiv);
                    }
                  }
                }}
                onUpdate={(_figure, graphDiv) => {
                  (plotlyRef as any).current = { el: graphDiv };
                  // Update dynamic chart ID if not set
                  if (!dynamicChartId) {
                    const chartId = getDynamicChartId(graphDiv);
                    if (chartId) {
                      setDynamicChartId(chartId);
                      console.log(`📊 Chart updated with dynamic ID: ${chartId} for ${chartId}`);
                      if (onChartIdReady) {
                        onChartIdReady(chartId, graphDiv);
                      }
                    }
                  }
                }}
                onRelayout={handleRelayout}
                onLegendClick={handleLegendClick}
              />
            </div>
            
                         <div style={{
               width: '100%',
               height: 
                 activeTab?.windowLayout === 'dualVertical' ? '160px' :
                 activeTab?.windowLayout === 'dualHorizontal' ? '160px' :
                 activeTab?.windowLayout === 'quadrants' ? '160px' :
                 '120px', // Default for single layout
               display: 'flex',
               flexDirection: 'column',
               alignItems: 'center',
               marginBottom: '0'
             }}>
                             {!showOverview && (
                 <div style={{ 
                   width: '100%', 
                   height: '100px', // Same height for both layouts
                   display: 'flex',
                   justifyContent: 'flex-start', // Align to the left
                   alignItems: 'center',
                   padding: '0',
                   boxSizing: 'border-box',
                   overflow: 'hidden',
                   position: 'relative', // Add position relative
                   paddingBottom: '10px' // Same padding for both layouts
                 }}>
                  {(() => {
                    const fullXRange = calculateFullXRange(traces);
                    if (!fullXRange || fullXRange.length !== 2) return null;
                    // Use date strings directly
                    const min = fullXRange[0];
                    const max = fullXRange[1];
                    // Build allDates array from all traces
                    const allDatesSet = new Set<string>();
                    traces.forEach(trace => {
                      if (Array.isArray(trace.x)) {
                        (trace.x as string[]).forEach(x => allDatesSet.add(x));
                      }
                    });
                    allDatesSet.add(min);
                    allDatesSet.add(max);
                    const allDates = Array.from(allDatesSet);
                    allDates.sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
                    // Helper to find closest date in allDates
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
                        height={140}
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
                          // Remove API call - just update the layout with current data
                        }}
                      />
                    );
                  })()}
                </div>
              )}

                             <div style={{
                 width: '80%',
                 height: '30px', // Same height for both layouts
                 display: 'flex',
                 justifyContent: 'center',
                 flexWrap: 'wrap',
                 gap: '10px',
                 overflowY: 'auto',
                 backgroundColor: 'transparent',
                 borderRadius: '4px',
                 margin: '0 auto'
               }}>
                {traces.map((trace, index) => {
                  // Determine the color for the legend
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
                        backgroundColor:'transparent',
                        transition: 'all 0.2s ease',
                        userSelect: 'none',
                      }}
                      
                      onClick={() => handleLegendClick({ curveNumber: index } as any)}
                    >
                      <div style={{ position: 'relative', width: '24px', height: '2px', marginRight: '8px' }}>
                        {/* Line */}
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
                        {/* Marker - Always show in legend */}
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
          </div>
          
          <ContextMenu
            isOpen={contextMenu.isOpen}
            x={contextMenu.x}
            y={contextMenu.y}
            onClose={() => setContextMenu((prev) => ({ ...prev, isOpen: false }))}
            onOptionSelect={handleContextMenuSelect}
            showOverview={showOverview}
            rangeSliderVisible={false}
            showMarkers={showMarkers}
            windowLayout={activeTab?.windowLayout || 'single'}
          />
          <ChartModals
            ref={modalsRef}
            onApplyDateRange={handleApplyDateRange}
            traces={traces}
            yAxisGroups={yAxisGroups}
            setYAxisGroups={setYAxisGroups}
            onApplySplitAxis={applySplitAxis}
            onDeleteSeries={handleDeleteSeries}
            onToggleSeriesVisibility={handleToggleSeriesVisibility}
            onFormatSeries={handleFormatSeries}
            onSaveChart={() => {}}
            childNodeNames={traces.map(t => t.name || '')}
            model={model}
            dataSource={dataSource}
          />
          <CustomizationDialog
            isOpen={isCustomizationOpen}
            onClose={() => setIsCustomizationOpen(false)}
            settings={customizationSettings}
            onApply={handleApplyCustomization}
            traces={traces}
          />
        </>
      ) : null}
    </Box>
  );
};

export default ChartComponent;