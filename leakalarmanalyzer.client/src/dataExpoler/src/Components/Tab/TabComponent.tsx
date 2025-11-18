import React, { useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Tabs, Tab, Box, Paper} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import TabContent from './TabContent';
import useDebounce from '../../Hooks/useDebounce';
import SensorTable from '../Table/SensorTable';
import apiClient from '../../api/apiClient';
import { styled } from '@mui/material/styles';
import { useThroptTreeDragHandler } from '../../Hooks/useThroptTreeDragHandler';
import { getThroptData } from '../../api/throptService';
import { getDatabaseData, getDatabaseDataBatch, dbFormulaService } from '../../api/dataSourceService';
import { addTraceWithDeduplication } from '../../utils/traceUtils';
import { useAppDispatch } from '../../../../store/hooks';
import { fetchDragDropData,  type DragDropRequest } from '../../../../store/slices/leakAlarmsSlice';
import ChartHeader from '../Chart/ChartHeader/ChartHeader';

// Function to format date in local time for API calls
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

interface Tab {
  id: number;
  label: string;
  traces: any[];
  layout: any;
  secondaryTraces?: any[];
  secondaryLayout?: any;
  tertiaryTraces?: any[];
  tertiaryLayout?: any;
  quaternaryTraces?: any[];
  quaternaryLayout?: any;
  windowLayout: 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants';
  type?: 'chart' | 'table';
  tableData?: any[];
  selectedColumns?: ColumnType[];
  tableName?: string;
  isLoading?: boolean;
  // Add customization settings to each tab
  customizationSettings?: any;
}

interface ColumnType {
  name: string;
  type: 'Value' | 'Filtered';
}

interface TabState {
  tabs: Tab[];
  currentTab: number;
}

interface TabComponentProps {
  model: string;
  dataSource: string;
  sidebarOpen?: boolean; // Add sidebar state prop
  chartHeaderData?: {
    model: string;
    vbs: string;
    avgPeriod: string;
    startTime: string;
    endTime: string;
  };
}

interface ExtractColumnsRequest {
  columnNames: string[];
  fileName: string;
  dataSourceType: string;
  sheetNames: string[];
}

export interface TabComponentHandle {
  openTableInTab: (data: any[], selectedColumns?: ColumnType[]) => void;
  handleTrendsClick: (trendsData: any) => void;
}

// Default customization settings for new tabs
const defaultCustomizationSettings = {
  mainTitle: '',
  subTitle: '',
  viewingStyle: 'color' as 'color' | 'monochrome',
  gridLines: 'both' as 'both' | 'x' | 'y' | 'none',
  fontStyle: 'medium' as 'small' | 'medium' | 'large',
  backgroundColor: '#ffffff',
  fontFamily: 'Century Gothic',
  fontSize: 12,
  enableMarkers: false,
  lineWidth: 2,
  showRangeSlider: true,
  deskForeground: '#000000',
  graphForeground: '#e5ecf6',
  graphBackground: '#ffffff',
  deskForegroundGradient: { start: '#000000', end: '#ffffff' },
  graphForegroundGradient: { start: '#000000', end: '#666666' },
  graphBackgroundGradient: { start: '#ffffff', end: '#f5f5f5' },
  deskForegroundMode: 'solid' as 'solid' | 'gradient',
  graphForegroundMode: 'solid' as 'solid' | 'gradient',
  graphBackgroundMode: 'solid' as 'solid' | 'gradient',
  quickStyle: 'light' as 'light' | 'medium' | 'dark',
  quickStyleOption: 'inset' as 'inset' | 'line' | 'noBorder',
  plotStyles: {},
  lineTypes: {},
  pointTypes: {},
  isBold: false,
  isItalic: false,
  isUnderline: false,
};

// Helper function to create a default tab
const createDefaultTab = (tabNumber: number = 1): Tab => ({
  id: Date.now() + Math.random(),
  label: `Tab ${tabNumber}`,
  traces: [],
  layout: {},
  secondaryTraces: [],
  secondaryLayout: {},
  tertiaryTraces: [],
  tertiaryLayout: {},
  quaternaryTraces: [],
  quaternaryLayout: {},
  windowLayout: 'single',
  type: 'chart',
  isLoading: false,
  customizationSettings: defaultCustomizationSettings,
});

const TabComponent = forwardRef<TabComponentHandle, TabComponentProps>(({ model, dataSource, sidebarOpen = true, chartHeaderData }, ref) => {
  const [state, setState] = useState<TabState>({
    tabs: [createDefaultTab(1)],
    currentTab: 0,
  });

  const [syncAllCharts, setSyncAllCharts] = useState(false);
  const [syncRange, setSyncRange] = useState<{ start: string, end: string } | null>(null);
  const [headerData, setHeaderData] = useState<{
    model: string;
    vbs: string;
    avgPeriod: string;
    startTime: string;
    endTime: string;
  } | null>(null);

  // Redux hooks for drag drop functionality
  const dispatch = useAppDispatch();
  // const dragDropData = useAppSelector(selectDragDropData);
  // const dragDropLoading = useAppSelector(selectDragDropLoading);
  // const dragDropError = useAppSelector(selectDragDropError);

  const handleSyncRangeChange = (range: { start: string, end: string }) => {
    setSyncRange(range);
  };

  const setTabsWrapper: React.Dispatch<React.SetStateAction<Tab[]>> = (updater) => {
    setState(prevState => {
      const newTabs = typeof updater === 'function' ? updater(prevState.tabs) : updater;
      return { ...prevState, tabs: newTabs };
    });
  };

  const updateTabLoading = (tabIndex: number, isLoading: boolean) => {
    setState(prevState => ({
      ...prevState,
      tabs: prevState.tabs.map((tab, index) => 
        index === tabIndex ? { ...tab, isLoading } : tab
      )
    }));
  };

  const handleAddTab = () => {
    const tabNumber = state.tabs.length + 1;
    const newTab = createDefaultTab(tabNumber);
    setState(prevState => ({
      ...prevState,
      tabs: [...prevState.tabs, newTab],
      currentTab: prevState.tabs.length,
    }));
  };

  const handleCloseTab = (tabId: number) => (event: React.MouseEvent) => {
    event.stopPropagation();
    
    // Find the tab to close
    const closedIndex = state.tabs.findIndex(tab => tab.id === tabId);
    if (closedIndex === -1) return;

    const tabToClose = state.tabs[closedIndex];
    
    // Check if this is a default tab (Tab 1, Tab 2, etc.)
    const isDefaultTab = /^Tab \d+$/.test(tabToClose.label);
    
    // If it's a default tab and there are other tabs, don't allow closing
    if (isDefaultTab && state.tabs.length > 1) {
      // Check if there are any non-default tabs
      const hasNonDefaultTabs = state.tabs.some(tab => !/^Tab \d+$/.test(tab.label));
      if (hasNonDefaultTabs) {
        return; // Don't close default tabs if there are custom tabs
      }
    }

    // Filter out the closed tab
    const filteredTabs = state.tabs.filter(tab => tab.id !== tabId);
    
    // If no tabs left, create a default tab
    if (filteredTabs.length === 0) {
      setState(prevState => ({
        ...prevState,
        tabs: [createDefaultTab(1)],
        currentTab: 0,
      }));
      return;
    }

    // Renumber only default tabs (Tab 1, Tab 2, etc.)
    const renumberedTabs = filteredTabs.map((tab, index) => {
      if (/^Tab \d+$/.test(tab.label)) {
        return {
          ...tab,
          label: `Tab ${index + 1}`
        };
      }
      return tab; // Keep custom tab names unchanged
    });

    // Calculate new current tab index
    const newCurrentTab =
      closedIndex >= renumberedTabs.length
        ? Math.max(0, renumberedTabs.length - 1)
        : state.currentTab > closedIndex
          ? state.currentTab - 1
          : state.currentTab;

    setState(prevState => ({
      ...prevState,
      tabs: renumberedTabs,
      currentTab: newCurrentTab,
    }));
  };

  const openTableInNewTab = useCallback((data: any[], selectedColumns: ColumnType[] = []) => {
    setState(prevState => {
      // Check if Tab1 exists, is empty (no traces or table data), and is the current tab
      const tab1 = prevState.tabs[0];
      const isTab1Empty = tab1 && 
        tab1.label === 'Tab 1' && 
        (!tab1.tableData || tab1.tableData.length === 0) && 
        (!tab1.traces || tab1.traces.length === 0) &&
        prevState.currentTab === 0;

      if (isTab1Empty) {
        // Use Tab1 for the table
        const updatedTab1: Tab = {
          ...tab1,
          type: 'table' as const,
          tableData: data,
          selectedColumns,
          isLoading: false,
        };
        return {
          ...prevState,
          tabs: prevState.tabs.map((tab, index) => index === 0 ? updatedTab1 : tab),
          currentTab: 0,
        };
      } else {
        // Create new tab with sequential numbering
        const newTabNumber = prevState.tabs.length + 1;
        const newTab: Tab = {
          id: Date.now() + newTabNumber,
          label: `Tab ${newTabNumber}`,
          traces: [],
          layout: {},
          secondaryTraces: [],
          secondaryLayout: {},
          tertiaryTraces: [],
          tertiaryLayout: {},
          quaternaryTraces: [],
          quaternaryLayout: {},
          windowLayout: 'single',
          type: 'table' as const,
          tableData: data,
          selectedColumns,
          isLoading: false,
          customizationSettings: defaultCustomizationSettings,
        };
        return {
          ...prevState,
          tabs: [...prevState.tabs, newTab],
          currentTab: prevState.tabs.length,
        };
      }
    })
  }, []);

  useImperativeHandle(ref, () => ({
    openTableInTab: (data: any[], selectedColumns?: ColumnType[]) => openTableInNewTab(data, selectedColumns),
    handleTrendsClick: (trendsData: any) => handleTrendsClick(trendsData),
  }));

  // Move the hook to component level
  const handleThroptDrop = useThroptTreeDragHandler({
    model,
    updateTabLoading,
    setTabs: setTabsWrapper,
    state
  });



  // Function to handle trends click - creates multiple tabs based on instrument categories
  const handleTrendsClick = useCallback(async (trendsData: any) => {
    try {
      console.log('Handling trends click with data:', trendsData);
      
      // Set header data from trends data
      if (trendsData) {
        setHeaderData({
          model: trendsData.model || model,
          vbs: trendsData.vbs || '',
          avgPeriod: trendsData.avgPeriod || '',
          startTime: trendsData.startTime || new Date().toISOString(),
          endTime: trendsData.endTime || new Date().toISOString()
        });
      }
      
      // Clear existing tabs and create new ones based on categories
      const newTabs: Tab[] = [];
      let tabIndex = 0;
      
      // Create tab for LeakDetectionParameters
      if (trendsData.leakDetectionParameters?.children) {
        const leakDetectionTab: Tab = {
          id: Date.now() + tabIndex++,
          label: 'Leak Detection Parameters',
          traces: [],
          layout: {},
          secondaryTraces: [],
          secondaryLayout: {},
          tertiaryTraces: [],
          tertiaryLayout: {},
          quaternaryTraces: [],
          quaternaryLayout: {},
          windowLayout: 'single',
          type: 'chart',
          isLoading: false,
          customizationSettings: defaultCustomizationSettings,
        };
        newTabs.push(leakDetectionTab);
        
        // Process each LeakDetectionParameters instrument
        for (const instrument of trendsData.leakDetectionParameters.children) {
          if (instrument.type === 'instrument' && instrument.data?.fileName) {
            const dragDropRequest: DragDropRequest = {
              id: trendsData.id || 0,
              model: trendsData.model || model,
              vbs: trendsData.vbs || '',
              vbsAvgPeriod: trendsData.avgPeriod || '',
              leakSize: '',
              leakDistance: '',
              leakLeg: '',
              StartTime: trendsData.startTime ? new Date(trendsData.startTime) : new Date(),
              EndTime: trendsData.endTime ? new Date(trendsData.endTime) : new Date(),
              instrumentedName: `LeakDetectionParameters^${instrument.label}`
            };
            
            try {
              const result = await dispatch(fetchDragDropData(dragDropRequest)).unwrap();
              if (result && result.series && Array.isArray(result.series)) {
                result.series.forEach((series: any) => {
                  if (series.points && Array.isArray(series.points)) {
                    const xData = series.points.map((point: any) => new Date(point.time));
                    const yData = series.points.map((point: any) => Number(point.value));

                    const trace = {
                      x: xData,
                      y: yData,
                      mode: 'lines',
                      type: 'scattergl',
                      name: series.instrumentedName || series.name || instrument.label,
                      originalName: series.instrumentedName || series.name || instrument.label,
                      originalFileName: 'DRAG_DROP_API',
                      originalDataSourceType: 'drag_drop',
                      text: Array(yData.length).fill(series.instrumentedName || series.name || instrument.label),
                      hoverinfo: 'text+x+y',
                      hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                      marker: { size: 6 },
                      line: { width: 2 },
                      visible: true,
                      metadata: {
                        source: 'DRAG_DROP_API',
                        folder: result.folder,
                        originalDataCount: series.points.length,
                        timeRange: {
                          startTime: series.points[0]?.time || '',
                          endTime: series.points[series.points.length - 1]?.time || ''
                        }
                      }
                    };
                    
                    leakDetectionTab.traces.push(trace);
                  }
                });
              }
            } catch (error) {
              console.error(`Error fetching data for ${instrument.label}:`, error);
            }
          }
        }
      }
      
      // Create tab for External Flow Instruments
      if (trendsData.effected?.externalFlowInstruments?.length > 0) {
        const externalFlowTab: Tab = {
          id: Date.now() + tabIndex++,
          label: 'Effected Flow Instruments',
          traces: [],
          layout: {},
          secondaryTraces: [],
          secondaryLayout: {},
          tertiaryTraces: [],
          tertiaryLayout: {},
          quaternaryTraces: [],
          quaternaryLayout: {},
          windowLayout: 'single',
          type: 'chart',
          isLoading: false,
          customizationSettings: defaultCustomizationSettings,
        };
        newTabs.push(externalFlowTab);
        
        // Process each External Flow Instrument
        for (const instrumentName of trendsData.effected.externalFlowInstruments) {
          const dragDropRequest: DragDropRequest = {
            id: trendsData.id || 0,
            model: trendsData.model || model,
            vbs: trendsData.vbs || '',
            vbsAvgPeriod: trendsData.avgPeriod || '',
            leakSize: '',
            leakDistance: '',
            leakLeg: '',
            StartTime: trendsData.startTime ? new Date(trendsData.startTime) : new Date(),
            EndTime: trendsData.endTime ? new Date(trendsData.endTime) : new Date(),
            instrumentedName: instrumentName
          };
          
          try {
            const result = await dispatch(fetchDragDropData(dragDropRequest)).unwrap();
            if (result && result.series && Array.isArray(result.series)) {
              result.series.forEach((series: any) => {
                if (series.points && Array.isArray(series.points)) {
                  const xData = series.points.map((point: any) => new Date(point.time));
                  const yData = series.points.map((point: any) => Number(point.value));

                  const trace = {
                    x: xData,
                    y: yData,
                    mode: 'lines',
                    type: 'scattergl',
                    name: series.instrumentedName || series.name || instrumentName,
                    originalName: series.instrumentedName || series.name || instrumentName,
                    originalFileName: 'DRAG_DROP_API',
                    originalDataSourceType: 'drag_drop',
                    text: Array(yData.length).fill(series.instrumentedName || series.name || instrumentName),
                    hoverinfo: 'text+x+y',
                    hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                    marker: { size: 6 },
                    line: { width: 2 },
                    visible: true,
                    metadata: {
                      source: 'DRAG_DROP_API',
                      folder: result.folder,
                      originalDataCount: series.points.length,
                      timeRange: {
                        startTime: series.points[0]?.time || '',
                        endTime: series.points[series.points.length - 1]?.time || ''
                      }
                    }
                  };
                  
                  externalFlowTab.traces.push(trace);
                }
              });
            }
          } catch (error) {
            console.error(`Error fetching data for ${instrumentName}:`, error);
          }
        }
      }
      
      // Create tab for Pressure Instruments
      if (trendsData.effected?.pressureInstruments?.length > 0) {
        const pressureInstrumentsTab: Tab = {
          id: Date.now() + tabIndex++,
          label: 'Effected Pressure Instruments',
          traces: [],
          layout: {},
          secondaryTraces: [],
          secondaryLayout: {},
          tertiaryTraces: [],
          tertiaryLayout: {},
          quaternaryTraces: [],
          quaternaryLayout: {},
          windowLayout: 'single',
          type: 'chart',
          isLoading: false,
          customizationSettings: defaultCustomizationSettings,
        };
        newTabs.push(pressureInstrumentsTab);
        
        // Process each Pressure Instrument
        for (const instrumentName of trendsData.effected.pressureInstruments) {
          const dragDropRequest: DragDropRequest = {
            id: trendsData.id || 0,
            model: trendsData.model || model,
            vbs: trendsData.vbs || '',
            vbsAvgPeriod: trendsData.avgPeriod || '',
            leakSize: '',
            leakDistance: '',
            leakLeg: '',
            StartTime: trendsData.startTime ? new Date(trendsData.startTime) : new Date(),
            EndTime: trendsData.endTime ? new Date(trendsData.endTime) : new Date(),
            instrumentedName: instrumentName
          };
          
          try {
            const result = await dispatch(fetchDragDropData(dragDropRequest)).unwrap();
            if (result && result.series && Array.isArray(result.series)) {
              result.series.forEach((series: any) => {
                if (series.points && Array.isArray(series.points)) {
                  const xData = series.points.map((point: any) => new Date(point.time));
                  const yData = series.points.map((point: any) => Number(point.value));

                  const trace = {
                    x: xData,
                    y: yData,
                    mode: 'lines',
                    type: 'scattergl',
                    name: series.instrumentedName || series.name || instrumentName,
                    originalName: series.instrumentedName || series.name || instrumentName,
                    originalFileName: 'DRAG_DROP_API',
                    originalDataSourceType: 'drag_drop',
                    text: Array(yData.length).fill(series.instrumentedName || series.name || instrumentName),
                    hoverinfo: 'text+x+y',
                    hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                    marker: { size: 6 },
                    line: { width: 2 },
                    visible: true,
                    metadata: {
                      source: 'DRAG_DROP_API',
                      folder: result.folder,
                      originalDataCount: series.points.length,
                      timeRange: {
                        startTime: series.points[0]?.time || '',
                        endTime: series.points[series.points.length - 1]?.time || ''
                      }
                    }
                  };
                  
                  pressureInstrumentsTab.traces.push(trace);
                }
              });
            }
          } catch (error) {
            console.error(`Error fetching data for ${instrumentName}:`, error);
          }
        }
      }
      
      // Create tab for Other Instruments
      if (trendsData.effected?.otherInstruments?.length > 0) {
        const otherInstrumentsTab: Tab = {
          id: Date.now() + tabIndex++,
          label: 'Effected Valves/Pumps/Pigs',
          traces: [],
          layout: {},
          secondaryTraces: [],
          secondaryLayout: {},
          tertiaryTraces: [],
          tertiaryLayout: {},
          quaternaryTraces: [],
          quaternaryLayout: {},
          windowLayout: 'single',
          type: 'chart',
          isLoading: false,
          customizationSettings: defaultCustomizationSettings,
        };
        newTabs.push(otherInstrumentsTab);
        
        // Process each Other Instrument
        for (const instrumentName of trendsData.effected.otherInstruments) {
          const dragDropRequest: DragDropRequest = {
            id: trendsData.id || 0,
            model: trendsData.model || model,
            vbs: trendsData.vbs || '',
            vbsAvgPeriod: trendsData.avgPeriod || '',
            leakSize: '',
            leakDistance: '',
            leakLeg: '',
            StartTime: trendsData.startTime ? new Date(trendsData.startTime) : new Date(),
            EndTime: trendsData.endTime ? new Date(trendsData.endTime) : new Date(),
            instrumentedName: instrumentName
          };
          
          try {
            const result = await dispatch(fetchDragDropData(dragDropRequest)).unwrap();
            if (result && result.series && Array.isArray(result.series)) {
              result.series.forEach((series: any) => {
                if (series.points && Array.isArray(series.points)) {
                  const xData = series.points.map((point: any) => new Date(point.time));
                  const yData = series.points.map((point: any) => Number(point.value));

                  const trace = {
                    x: xData,
                    y: yData,
                    mode: 'lines',
                    type: 'scattergl',
                    name: series.instrumentedName || series.name || instrumentName,
                    originalName: series.instrumentedName || series.name || instrumentName,
                    originalFileName: 'DRAG_DROP_API',
                    originalDataSourceType: 'drag_drop',
                    text: Array(yData.length).fill(series.instrumentedName || series.name || instrumentName),
                    hoverinfo: 'text+x+y',
                    hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                    marker: { size: 6 },
                    line: { width: 2 },
                    visible: true,
                    metadata: {
                      source: 'DRAG_DROP_API',
                      folder: result.folder,
                      originalDataCount: series.points.length,
                      timeRange: {
                        startTime: series.points[0]?.time || '',
                        endTime: series.points[series.points.length - 1]?.time || ''
                      }
                    }
                  };
                  
                  otherInstrumentsTab.traces.push(trace);
                }
              });
            }
          } catch (error) {
            console.error(`Error fetching data for ${instrumentName}:`, error);
          }
        }
      }
      
      // Create tab for Quality Instruments
      if (trendsData.effected?.qualityInstruments?.length > 0) {
        const qualityInstrumentsTab: Tab = {
          id: Date.now() + tabIndex++,
          label: 'Effetceted Quality Instruments',
          traces: [],
          layout: {},
          secondaryTraces: [],
          secondaryLayout: {},
          tertiaryTraces: [],
          tertiaryLayout: {},
          quaternaryTraces: [],
          quaternaryLayout: {},
          windowLayout: 'single',
          type: 'chart',
          isLoading: false,
          customizationSettings: defaultCustomizationSettings,
        };
        newTabs.push(qualityInstrumentsTab);
        
        // Process each Quality Instrument
        for (const instrumentName of trendsData.effected.qualityInstruments) {
          const dragDropRequest: DragDropRequest = {
            id: trendsData.id || 0,
            model: trendsData.model || model,
            vbs: trendsData.vbs || '',
            vbsAvgPeriod: trendsData.avgPeriod || '',
            leakSize: '',
            leakDistance: '',
            leakLeg: '',
            StartTime: trendsData.startTime ? new Date(trendsData.startTime) : new Date(),
            EndTime: trendsData.endTime ? new Date(trendsData.endTime) : new Date(),
            instrumentedName: instrumentName
          };
          
          try {
            const result = await dispatch(fetchDragDropData(dragDropRequest)).unwrap();
            if (result && result.series && Array.isArray(result.series)) {
              result.series.forEach((series: any) => {
                if (series.points && Array.isArray(series.points)) {
                  const xData = series.points.map((point: any) => new Date(point.time));
                  const yData = series.points.map((point: any) => Number(point.value));

                  const trace = {
                    x: xData,
                    y: yData,
                    mode: 'lines',
                    type: 'scattergl',
                    name: series.instrumentedName || series.name || instrumentName,
                    originalName: series.instrumentedName || series.name || instrumentName,
                    originalFileName: 'DRAG_DROP_API',
                    originalDataSourceType: 'drag_drop',
                    text: Array(yData.length).fill(series.instrumentedName || series.name || instrumentName),
                    hoverinfo: 'text+x+y',
                    hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                    marker: { size: 6 },
                    line: { width: 2 },
                    visible: true,
                    metadata: {
                      source: 'DRAG_DROP_API',
                      folder: result.folder,
                      originalDataCount: series.points.length,
                      timeRange: {
                        startTime: series.points[0]?.time || '',
                        endTime: series.points[series.points.length - 1]?.time || ''
                      }
                    }
                  };
                  
                  qualityInstrumentsTab.traces.push(trace);
                }
              });
            }
          } catch (error) {
            console.error(`Error fetching data for ${instrumentName}:`, error);
          }
        }
      }
      
      // Update state with new tabs
      if (newTabs.length > 0) {
        setState(prevState => ({
          ...prevState,
          tabs: newTabs,
          currentTab: 0 // Switch to first tab
        }));
      }
      
    } catch (error) {
      console.error('Error handling trends click:', error);
    }
  }, [dispatch, model]);

  const handleDrop = useCallback(async (item: any, windowIndex: number) => {
    // Set loading state immediately when drop starts
    updateTabLoading(state.currentTab, true);

    // Check if this is a drag drop API request (always true for sidebar items)
    if (item.isDragDropRequest) {
      try {
        console.log('Drag drop request detected with leak alarm data:', item.leakAlarmData);
        console.log('Item details:', {
          name: item.name,
          label: item.label,
          breadcrumb: item.breadcrumb,
          isDragDropRequest: item.isDragDropRequest
        });

        const dragDropRequest: DragDropRequest = {
          id: item.leakAlarmData?.id || 0,
          model: item.leakAlarmData?.model || model,
          vbs: item.leakAlarmData?.vbs || '',
          vbsAvgPeriod: item.leakAlarmData?.vbsAvgPeriod || '',
          leakSize: item.leakAlarmData?.leakSize || '',
          leakDistance: item.leakAlarmData?.leakDistance || '',
          leakLeg: item.leakAlarmData?.leakLeg || '',
          StartTime: item.leakAlarmData?.startTime ? new Date(item.leakAlarmData.startTime) : new Date(),
          EndTime: item.leakAlarmData?.endTime ? new Date(item.leakAlarmData.endTime) : new Date(),
          instrumentedName: item.instrumentedName || item.leakAlarmData?.instrumentedName || item.name || item.label || ''
        };

        const result = await dispatch(fetchDragDropData(dragDropRequest)).unwrap();
        
        if (result && result.series && Array.isArray(result.series)) {
          // Transform the API response to chart traces
          result.series.forEach((series: any) => {
            if (series.points && Array.isArray(series.points)) {
              const xData = series.points.map((point: any) => new Date(point.time));
              const yData = series.points.map((point: any) => Number(point.value));

              const trace = {
                x: xData,
                y: yData,
                mode: 'lines',
                type: 'scattergl',
                name: series.instrumentedName || series.name || 'Unknown Instrument',
                originalName: series.instrumentedName || series.name || 'Unknown Instrument',
                originalFileName: 'DRAG_DROP_API',
                originalDataSourceType: 'drag_drop',
                text: Array(yData.length).fill(series.instrumentedName || series.name || 'Unknown Instrument'),
                hoverinfo: 'text+x+y',
                hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                marker: { size: 6 },
                line: { width: 2 },
                visible: true,
                metadata: {
                  source: 'DRAG_DROP_API',
                  folder: result.folder,
                  originalDataCount: series.points.length,
                  timeRange: {
                    startTime: series.points[0]?.time || '',
                    endTime: series.points[series.points.length - 1]?.time || ''
                  }
                }
              };

              setTabsWrapper(prevTabs =>
                prevTabs.map((tab: any, i: number) =>
                  i === state.currentTab
                    ? {
                        ...tab,
                        traces:
                          windowIndex === 0
                            ? addTraceWithDeduplication(tab.traces || [], trace)
                            : tab.traces,
                        secondaryTraces:
                          windowIndex === 1
                            ? addTraceWithDeduplication(tab.secondaryTraces || [], trace)
                            : tab.secondaryTraces,
                        tertiaryTraces:
                          windowIndex === 2
                            ? addTraceWithDeduplication(tab.tertiaryTraces || [], trace)
                            : tab.tertiaryTraces,
                        quaternaryTraces:
                          windowIndex === 3
                            ? addTraceWithDeduplication(tab.quaternaryTraces || [], trace)
                            : tab.quaternaryTraces,
                      }
                    : tab
                )
              );
            }
          });
        }
      } catch (error) {
        console.error('Error handling drag drop API request:', error);
      } finally {
        updateTabLoading(state.currentTab, false);
      }
      return; // Exit early for drag drop API requests
    }

    // Assign dataSourceType at the top with a default value
    let dataSourceType: string = 'parquet'; // Default to 'parquet' since all files are converted to Parquet
    if (dataSource === 'THROPT' || dataSource === 'thr_opt') {
      dataSourceType = 'thr_opt';
    } else {
      dataSourceType = 'parquet'; // All other files are converted to Parquet
    }

    try {
      // Check if this is a THROPT saved chart
      if (item.isChart && item.throptChartData && item.dataSourceType === 'thr_opt') {
        
        try {
          // Create file-column pairs from the saved chart
          const fileColumnPairs: Array<{ fileName: string; columnName: string }> = [];
          
          for (const file of item.throptChartData.files) {
            for (const columnName of file.columns) {
              fileColumnPairs.push({
                fileName: file.fileName,
                columnName: columnName
              });
            }
          }
              
          // Call THROPT API with file-column pairs
          const response = await getThroptData({
            modelName: item.throptChartData.model,
            fileColumnPairs: fileColumnPairs
          });


          // Process each file-column pair from the saved chart
          for (const file of item.throptChartData.files) {
            for (const columnName of file.columns) {
              const fullColumnName = file.fileName ? `${file.fileName}-${columnName}` : columnName;
              
              // Find the dataset for this file-column pair in the new nested structure
              const dataset = response.children.find((col: any) => col.name === fullColumnName);
              
              let timestampColumn: any = null;
              let valueColumn: any = null;
              
              if (dataset && dataset.children && Array.isArray(dataset.children)) {
                // New nested structure
                timestampColumn = dataset.children.find((child: any) => 
                  child.name === 'Timestamp' || 
                  ['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
                valueColumn = dataset.children.find((child: any) => 
                  child.name !== 'Timestamp' && 
                  !['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
              } else {
                // Fallback to old flat structure for backward compatibility
                timestampColumn = response.children.find((col: any) => 
                  col.name === 'Timestamp' || col.name === 'LocalTime' || col.name === 'Date'
                );
                valueColumn = response.children.find((col: any) => 
                  col.name === fullColumnName
                );
              }

              if (timestampColumn?.values && valueColumn?.values) {
                // Create paired data for sorting
                const pairedData = timestampColumn.values.map((dateStr: string, index: number) => ({
                  timestamp: new Date(dateStr),
                  value: isNaN(Number(valueColumn.values[index])) ? valueColumn.values[index] : Number(valueColumn.values[index])
                }));

                // Sort by timestamp chronologically
                pairedData.sort((a: any, b: any) => a.timestamp.getTime() - b.timestamp.getTime());

                const newTrace = {
                  x: pairedData.map((item: any) => item.timestamp),
                  y: pairedData.map((item: any) => item.value),
                  type: 'scattergl',
                  mode: 'lines',
                  name: `${file.fileName}-${columnName}`,
                  originalName: columnName,
                  text: Array(pairedData.length).fill(`${file.fileName}-${columnName}`),
                  hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                  marker: { size: 6 },
                  line: { width: 2 },
                  visible: true,
                  metadata: {
                    source: 'THROPT',
                    modelName: item.throptChartData.model,
                    treePath: file.fileName,
                    columnName: columnName,
                    downsamplingApplied: false,
                    originalDataCount: pairedData.length,
                    timeRange: {
                      startTime: pairedData[0]?.timestamp ? formatDateForAPI(pairedData[0].timestamp) : '',
                      endTime: pairedData[pairedData.length - 1]?.timestamp ? formatDateForAPI(pairedData[pairedData.length - 1].timestamp) : ''
                    }
                  }
                };

                setTabsWrapper(prevTabs =>
                  prevTabs.map((tab: any, i: number) =>
                    i === state.currentTab
                      ? {
                          ...tab,
                          traces:
                            windowIndex === 0
                              ? addTraceWithDeduplication(tab.traces || [], newTrace)
                              : tab.traces,
                          secondaryTraces:
                            windowIndex === 1
                              ? addTraceWithDeduplication(tab.secondaryTraces || [], newTrace)
                              : tab.secondaryTraces,
                          tertiaryTraces:
                            windowIndex === 2
                              ? addTraceWithDeduplication(tab.tertiaryTraces || [], newTrace)
                              : tab.tertiaryTraces,
                          quaternaryTraces:
                            windowIndex === 3
                              ? addTraceWithDeduplication(tab.quaternaryTraces || [], newTrace)
                              : tab.quaternaryTraces,
                        }
                      : tab
                  )
                );
              }
            }
          }
        } catch (error) {
          console.error('Error handling THROPT saved chart drop:', error);
        }
        return; // Exit early for THROPT saved charts
      }

      if (dataSourceType === 'thr_opt') {
        await handleThroptDrop(item, windowIndex);
        return;
      }

      // Database drag handling
      if (dataSource?.toLowerCase() === 'database' && item?.db) {
        try {
          // Build path from collected dbPathMeta (includes __db metadata at each level)
          const buildDbPath = (dragItem: any): Array<{ entity: string; id: any; label: string }> => {
            const path: Array<{ entity: string; id: any; label: string }> = [];
            const names: string[] = dragItem.breadcrumb || [];
            const metas: any[] = dragItem.dbPathMeta || [];
            for (let i = 0; i < metas.length; i++) {
              const meta = metas[i];
              const label = names[i] || '';
              // Only include nodes with valid entity and non-null id (filter out category headers)
              if (meta && meta.entity && meta.id !== null && meta.id !== undefined) {
                path.push({ entity: meta.entity, id: meta.id ?? meta.metaId, label });
              }
            }
            return path;
          };

          const request = {
            drag: {
              label: item.db?.drag?.label || item.name,
              queryTemplateId: item.db?.drag?.queryTemplateId || item.drag?.queryTemplateId,
            },
            path: buildDbPath(item),
          } as any;

          const response = await getDatabaseData(request);

          // Response is now BatchEntityDataResponse with Responses array
          // Extract the first (and only) response from the batch
          const entityResponse = response?.responses?.[0];
          if (!entityResponse) {
            console.error('No response data received from batch request');
            return;
          }

          // Response is EntityDataResponse with Data: [{ Timestamps, Values }]
          const group = Array.isArray(entityResponse?.data) ? entityResponse.data[0] : null;
          const timestamps = group?.timestamps || group?.Timestamps;
          const values = group?.values || group?.Values;
          if (Array.isArray(timestamps) && Array.isArray(values)) {
            const xData = timestamps.map((t: string) => new Date(t));
            const yData = values.map((v: any) => (isNaN(Number(v)) ? v : Number(v)));
            const traceLabel = request.drag.label || item.name;

            const trace = {
              x: xData,
              y: yData,
              mode: 'lines',
              type: 'scattergl',
              name: traceLabel,
              originalName: traceLabel,
              originalFileName: 'DATABASE',
              originalDataSourceType: 'database',
              originalSheetNames: [],
              // Persist original database request for zooming
              metadata: { dbRequest: request },
              text: Array(yData.length).fill(traceLabel),
              hoverinfo: 'text+x+y',
              hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
              marker: { size: 6 },
              line: { width: 2 },
              visible: true,
              yaxis: 'y1',
            } as any;

            setState(prevState => {
              const currentTab = prevState.tabs[state.currentTab];
              const tracesArray = windowIndex === 0 ? currentTab.traces :
                windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                  windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                    (currentTab.quaternaryTraces || []);

              const isDuplicate = tracesArray.some((existingTrace: any) => existingTrace.name === traceLabel);
              if (isDuplicate) return prevState;

              return {
                ...prevState,
                tabs: prevState.tabs.map((tab, index) =>
                  index === state.currentTab
                    ? windowIndex === 0
                      ? { ...tab, traces: [...tab.traces, trace] }
                      : windowIndex === 1
                        ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                        : windowIndex === 2
                          ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                          : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                    : tab
                )
              };
            });
          }
        } catch (err) {
          console.error('Error handling database drop:', err);
        } finally {
          updateTabLoading(state.currentTab, false);
        }
        return; // Exit after database handling
      }

              // Check if this is a formula
        if (item.isFormula && item.expression) {
          // Handle formula evaluation
          const formulaDataSourceType = item.dataSourceType || dataSourceType;
          
          // Check if this is a database formula
          if (formulaDataSourceType === 'database' && item.formulaId) {
            try {
              // Get current time range if available for database formula evaluation
              let startDate: string | undefined;
              let endDate: string | undefined;
              
              // Check if there are existing traces to get time range
              const currentTab = state.tabs[state.currentTab];
              const tracesArray = windowIndex === 0 ? currentTab.traces :
                windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                  windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                    (currentTab.quaternaryTraces || []);
              
              if (tracesArray.length > 0) {
                // Find the first trace with timestamp data to get time range
                const firstTrace = tracesArray.find((trace: any) => trace.x && trace.x.length > 0);
                if (firstTrace && firstTrace.x && firstTrace.x.length > 0) {
                  startDate = formatDateForAPI(firstTrace.x[0]);
                  endDate = formatDateForAPI(firstTrace.x[firstTrace.x.length - 1]);
                }
              }
              
              // Call database formula evaluation API with optional date range
              const response = await dbFormulaService.evaluateDbFormula(item.formulaId, startDate, endDate);
              
              if (response && response.data && Array.isArray(response.data)) {
                const group = response.data[0];
                const timestamps = group?.timestamps || group?.Timestamps;
                const values = group?.values || group?.Values;
                
                if (Array.isArray(timestamps) && Array.isArray(values)) {
                  const xData = timestamps.map((t: string) => new Date(t));
                  const yData = values.map((v: any) => (isNaN(Number(v)) ? v : Number(v)));
                  const traceLabel = item.name;

                  const trace = {
                    x: xData,
                    y: yData,
                    mode: 'lines',
                    type: 'scattergl',
                    name: traceLabel,
                    originalName: traceLabel,
                    originalFileName: 'DATABASE',
                    originalDataSourceType: 'database',
                    originalSheetNames: [],
                    text: Array(yData.length).fill(traceLabel),
                    hoverinfo: 'text+x+y',
                    hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                    marker: { size: 6 },
                    line: { width: 2 },
                    visible: true,
                    yaxis: 'y1',
                    metadata: {
                      source: 'DATABASE_FORMULA',
                      formulaId: item.formulaId,
                      formulaName: item.name,
                      expression: item.expression
                    }
                  };

                  setState(prevState => {
                    const currentTab = prevState.tabs[state.currentTab];
                    const tracesArray = windowIndex === 0 ? currentTab.traces :
                      windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                        windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                          (currentTab.quaternaryTraces || []);

                    const isDuplicate = tracesArray.some(existingTrace => existingTrace.name === traceLabel);
                    if (isDuplicate) return prevState;

                    return {
                      ...prevState,
                      tabs: prevState.tabs.map((tab, index) =>
                        index === state.currentTab
                          ? windowIndex === 0
                            ? { ...tab, traces: [...tab.traces, trace] }
                            : windowIndex === 1
                              ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                              : windowIndex === 2
                                ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                                : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                          : tab
                      )
                    };
                  });
                }
              }
            } catch (error) {
              console.error('Error processing database formula:', error);
            }
            return; // Exit early for database formulas
          }
          
          // Check if this is a THROPT formula
          if (formulaDataSourceType === 'thr_opt' || formulaDataSourceType === 'thropt') {
          // Handle THROPT formula using THROPT API
          try {
            const response = await getThroptData({
              modelName: item.fileName || model, // Use formula's model or current model
              columns: [item.name] // Use the formula name as the column name
            });

            if (response && response.children && Array.isArray(response.children)) {
              // Try to find the dataset for this formula in the new nested structure
              const dataset = response.children.find((col: any) => col.name === item.name);
              
              let timestampColumn: any = null;
              let valueColumn: any = null;
              
              if (dataset && dataset.children && Array.isArray(dataset.children)) {
                // New nested structure
                timestampColumn = dataset.children.find((child: any) => 
                  child.name === 'Timestamp' || 
                  ['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
                valueColumn = dataset.children.find((child: any) => 
                  child.name !== 'Timestamp' && 
                  !['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
              } else {
                // Fallback to old flat structure for backward compatibility
                timestampColumn = response.children.find((col: any) => 
                  col.name === 'Timestamp' || col.name === 'LocalTime' || col.name === 'Date'
                );
                valueColumn = response.children.find((col: any) => 
                  col.name === item.name
                );
              }

              if (timestampColumn?.values && valueColumn?.values) {
                // Define interface for paired data
                interface PairedDataItem {
                  timestamp: Date;
                  value: number | string;
                  originalIndex: number;
                }

                // Create paired data for sorting
                const pairedData: PairedDataItem[] = timestampColumn.values.map((dateStr: string, index: number) => ({
                  timestamp: new Date(dateStr),
                  value: isNaN(Number(valueColumn.values[index])) ? valueColumn.values[index] : Number(valueColumn.values[index]),
                  originalIndex: index
                }));

                // Sort by timestamp chronologically
                pairedData.sort((a: PairedDataItem, b: PairedDataItem) => a.timestamp.getTime() - b.timestamp.getTime());

                // Extract sorted arrays
                const xData = pairedData.map((item: PairedDataItem) => item.timestamp);
                const yData = pairedData.map((item: PairedDataItem) => item.value);

                // Create trace label using the formula name
                const traceLabel = item.name;
                
                // For the originalName, use the formula name
                const fullKey = item.name;

                const trace = {
                  x: xData,
                  y: yData,
                  mode: 'lines',
                  type: 'scattergl',
                  name: traceLabel,
                  originalName: fullKey,
                  originalFileName: item.fileName || model,
                  originalDataSourceType: 'thr_opt',
                  originalSheetNames: [],
                  text: Array(yData.length).fill(traceLabel),
                  hoverinfo: 'text+x+y',
                  hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                  marker: { size: 6 },
                  line: { width: 2 },
                  visible: true,
                  yaxis: 'y1',
                };

                console.log('Created THROPT formula trace:', {
                  name: trace.name,
                  originalDataSourceType: trace.originalDataSourceType,
                  dataPoints: pairedData.length
                });

                setState(prevState => {
                  const currentTab = prevState.tabs[state.currentTab];
                  const tracesArray = windowIndex === 0 ? currentTab.traces :
                    windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                      windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                        (currentTab.quaternaryTraces || []);

                  const isDuplicate = tracesArray.some(existingTrace => existingTrace.name === traceLabel);
                  if (isDuplicate) return prevState;

                  return {
                    ...prevState,
                    tabs: prevState.tabs.map((tab, index) =>
                      index === state.currentTab
                        ? windowIndex === 0
                          ? { ...tab, traces: [...tab.traces, trace] }
                          : windowIndex === 1
                            ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                            : windowIndex === 2
                              ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                              : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                        : tab
                    )
                  };
                });
                              }
            }
          } catch (error) {
            console.error('Error processing THROPT formula:', error);
          }
          return; // Exit early for THROPT formulas
        }

        // Handle non-THROPT formulas (files are auto-converted to Parquet)
        const endpoint = '/api/FileProcessing/extract-columns';
        
        // Use the formula's stored fileName or fall back to current model
        const fileName = item.fileName || model;
        
        // For formulas, let the backend automatically detect sheet structure
        // No need to extract sheet names as the backend handles this automatically
        const requestPayload: ExtractColumnsRequest = {
          columnNames: [item.name], // Use the formula name as the column name
          fileName: fileName,
          dataSourceType: formulaDataSourceType,
          sheetNames: []
        };

        try {
          const response = await apiClient.post(endpoint, requestPayload);
          const extractedData = response.data;

          if (extractedData && extractedData.children && Array.isArray(extractedData.children)) {
            let timestampColumn: any = null;
            let valueColumn: any = null;
            
            // For formulas, the data structure is typically flat
            // First, try to find timestamp and value columns directly in the children
            timestampColumn = extractedData.children.find((col: any) => 
              ['Timestamp', 'LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(col.name)
            );
            
            valueColumn = extractedData.children.find((col: any) => 
              col.name === item.name
            );
            
            // If we didn't find the columns directly, try nested structure as fallback
            if (!timestampColumn || !valueColumn) {
              // Look for the column that contains the data we want
              const targetColumn = extractedData.children.find((col: any) => 
                col.name === item.name || col.name !== 'Timestamp'
              );
              
              if (targetColumn && targetColumn.children && Array.isArray(targetColumn.children)) {
                // New nested structure: data is in children of the column
                timestampColumn = targetColumn.children.find((child: any) => 
                  child.name === 'Timestamp' || 
                  ['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
                valueColumn = targetColumn.children.find((child: any) => 
                  child.name !== 'Timestamp' && 
                  !['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
              }
            }

            if (timestampColumn?.values && valueColumn?.values) {
              // Define interface for paired data
              interface PairedDataItem {
                timestamp: Date;
                value: number | string;
                originalIndex: number;
              }

              // Create paired data for sorting
              const pairedData: PairedDataItem[] = timestampColumn.values.map((dateStr: string, index: number) => ({
                timestamp: new Date(dateStr),
                value: isNaN(Number(valueColumn.values[index])) ? valueColumn.values[index] : Number(valueColumn.values[index]),
                originalIndex: index
              }));

              // Sort by timestamp chronologically
              pairedData.sort((a: PairedDataItem, b: PairedDataItem) => a.timestamp.getTime() - b.timestamp.getTime());

              // Extract sorted arrays
              const xData = pairedData.map((item: PairedDataItem) => item.timestamp);
              const yData = pairedData.map((item: PairedDataItem) => item.value);

              // Create trace label using the formula name
              const traceLabel = item.name;
              
              // For the originalName, use the formula name
              const fullKey = item.name;

              const trace = {
                x: xData,
                y: yData,
                mode: 'lines',
                type: 'scattergl',
                name: traceLabel,
                originalName: fullKey,
                originalFileName: fileName,
                originalDataSourceType: formulaDataSourceType,
                originalSheetNames: [],
                text: Array(yData.length).fill(traceLabel),
                hoverinfo: 'text+x+y',
                hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                marker: { size: 6 },
                line: { width: 2 },
                visible: true,
                yaxis: 'y1',
              };
              


              setState(prevState => {
                const currentTab = prevState.tabs[state.currentTab];
                const tracesArray = windowIndex === 0 ? currentTab.traces :
                  windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                    windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                      (currentTab.quaternaryTraces || []);

                const isDuplicate = tracesArray.some(existingTrace => existingTrace.name === traceLabel);
                if (isDuplicate) return prevState;

                return {
                  ...prevState,
                  tabs: prevState.tabs.map((tab, index) =>
                    index === state.currentTab
                      ? windowIndex === 0
                        ? { ...tab, traces: [...tab.traces, trace] }
                        : windowIndex === 1
                          ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                          : windowIndex === 2
                            ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                            : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                      : tab
                  )
                };
              });
            }
          }
        } catch (error) {
          console.error('Error processing formula:', error);
        }
        return; // Exit early for formulas
      }

      // Check if this is a saved chart
      if (item.isChart && item.childNodeNames && item.fileName) {
        // Handle Database saved charts by replaying DB requests per series
        if ((item.dataSourceType || '').toLowerCase() === 'database' && item.dbChartData?.series?.length) {
          try {
            console.log(`Processing database saved chart with ${item.dbChartData.series.length} series:`, item.dbChartData.series);
            
            // Build batch request for all series
            const batchRequests = item.dbChartData.series.map((s: any) => ({
              drag: { label: s.label, queryTemplateId: s.queryTemplateId },
              path: (s.path || []).map((p: any) => ({ entity: p.entity, id: p.id, label: p.label }))
            })) as any[];

            // Make single batch API call for all series
            const batchResponse = await getDatabaseDataBatch(batchRequests);
            
            // Process all responses from the batch
            const results = batchResponse?.responses?.map((entityResponse: any, index: number) => {
              if (!entityResponse) {
                console.error(`No response data received for series ${index}`);
                return null;
              }

              const group = Array.isArray(entityResponse?.data) ? entityResponse.data[0] : null;
              const timestamps = group?.timestamps || group?.Timestamps;
              const values = group?.values || group?.Values;
              if (Array.isArray(timestamps) && Array.isArray(values)) {
                const xData = timestamps.map((t: string) => new Date(t));
                const yData = values.map((v: any) => (isNaN(Number(v)) ? v : Number(v)));
                const traceLabel = item.dbChartData.series[index].label;

                const trace = {
                  x: xData,
                  y: yData,
                  mode: 'lines',
                  type: 'scattergl',
                  name: traceLabel,
                  originalName: traceLabel,
                  originalFileName: 'DATABASE',
                  originalDataSourceType: 'database',
                  originalSheetNames: [],
                  metadata: { dbRequest: batchRequests[index] },
                  text: Array(yData.length).fill(traceLabel),
                  hoverinfo: 'text+x+y',
                  hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                  marker: { size: 6 },
                  line: { width: 2 },
                  visible: true,
                  yaxis: 'y1',
                } as any;

                return { trace, traceLabel, windowIndex };
              }
              return null;
            }) || [];
            
            console.log(`Successfully processed ${results.filter((r: any) => r !== null).length} out of ${item.dbChartData.series.length} series from batch request`);
            
            // Add all successful traces to the chart
            results.forEach((result: any) => {
              if (result) {
                const { trace, traceLabel, windowIndex } = result;
                
                setState(prevState => {
                  const currentTab = prevState.tabs[state.currentTab];
                  const tracesArray = windowIndex === 0 ? currentTab.traces :
                    windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                      windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                        (currentTab.quaternaryTraces || []);

                  const isDuplicate = tracesArray.some((existingTrace: any) => existingTrace.name === traceLabel);
                  if (isDuplicate) return prevState;

                  return {
                    ...prevState,
                    tabs: prevState.tabs.map((tab, index) =>
                      index === state.currentTab
                        ? windowIndex === 0
                          ? { ...tab, traces: [...tab.traces, trace] }
                          : windowIndex === 1
                            ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                            : windowIndex === 2
                              ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                              : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                        : tab
                    )
                  };
                });
              }
            });
          } catch (err) {
            console.error('Error handling database saved chart drop:', err);
          }
          return; // Done with database saved chart
        }
        // Handle saved chart differently (files are auto-converted to Parquet)
        const chartDataSourceType = item.dataSourceType || 'parquet';
        const endpoint = '/api/FileProcessing/extract-columns';
        
        // Use stored sheetNames if available, otherwise let backend handle automatically
        // Skip sheet name extraction as the backend can detect sheet structure automatically
        let sheetNames = item.sheetNames && item.sheetNames.length > 0 ? item.sheetNames : [];
        
        const requestPayload: ExtractColumnsRequest = {
          columnNames: item.childNodeNames,
          fileName: item.fileName,
          dataSourceType: chartDataSourceType,
          sheetNames: sheetNames
        };


        const response = await apiClient.post(endpoint, requestPayload);
        const extractedData = response.data;

        // Process the chart data similar to regular nodes
        if (extractedData && extractedData.children && Array.isArray(extractedData.children)) {
          // Process each column from the saved chart
          for (const columnName of item.childNodeNames) {
            let timestampColumn: any = null;
            let valueColumn: any = null;
            
            // For saved charts in File data source, the data structure is typically flat
            // First, try to find timestamp and value columns directly in the children
            timestampColumn = extractedData.children.find((col: any) => 
              ['Timestamp', 'LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(col.name)
            );
            
            valueColumn = extractedData.children.find((col: any) => 
              col.name === columnName
            );
            
            // If we didn't find the columns directly, try nested structure as fallback
            if (!timestampColumn || !valueColumn) {
              // Look for the column that contains the data we want
              const targetColumn = extractedData.children.find((col: any) => 
                col.name === columnName || col.name !== 'Timestamp'
              );
              
              if (targetColumn && targetColumn.children && Array.isArray(targetColumn.children)) {
                // New nested structure: data is in children of the column
                timestampColumn = targetColumn.children.find((child: any) => 
                  child.name === 'Timestamp' || 
                  ['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
                valueColumn = targetColumn.children.find((child: any) => 
                  child.name !== 'Timestamp' && 
                  !['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
                );
              }
            }

            if (timestampColumn?.values && valueColumn?.values) {
              // Define interface for paired data
              interface PairedDataItem {
                timestamp: Date;
                value: number | string;
                originalIndex: number;
              }

              // Create paired data for sorting
              const pairedData: PairedDataItem[] = timestampColumn.values.map((dateStr: string, index: number) => ({
                timestamp: new Date(dateStr),
                value: isNaN(Number(valueColumn.values[index])) ? valueColumn.values[index] : Number(valueColumn.values[index]),
                originalIndex: index
              }));

              // Sort by timestamp chronologically
              pairedData.sort((a: PairedDataItem, b: PairedDataItem) => a.timestamp.getTime() - b.timestamp.getTime());

              // Extract sorted arrays
              const xData = pairedData.map((item: PairedDataItem) => item.timestamp);
              const yData = pairedData.map((item: PairedDataItem) => item.value);

              // Create trace label using the column name
              const traceLabel = columnName;
              
              // For the originalName, use the column name for zoom functionality
              const fullKey = columnName;

              const trace = {
                x: xData,
                y: yData,
                mode: 'lines',
                type: 'scattergl',
                name: traceLabel,
                originalName: fullKey,
                originalFileName: item.fileName, // Store original fileName from saved chart
                originalDataSourceType: chartDataSourceType, // Store original dataSourceType
                originalSheetNames: sheetNames, // Store original sheetNames from saved chart
                text: Array(yData.length).fill(traceLabel),
                hoverinfo: 'text+x+y',
                hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
                marker: { size: 6 },
                line: { width: 2 },
                visible: true,
                yaxis: 'y1',
              };

              setState(prevState => {
                const currentTab = prevState.tabs[state.currentTab];
                const tracesArray = windowIndex === 0 ? currentTab.traces :
                  windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                    windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                      (currentTab.quaternaryTraces || []);

                const isDuplicate = tracesArray.some(existingTrace => existingTrace.name === traceLabel);
                if (isDuplicate) return prevState;

                return {
                  ...prevState,
                  tabs: prevState.tabs.map((tab, index) =>
                    index === state.currentTab
                      ? windowIndex === 0
                        ? { ...tab, traces: [...tab.traces, trace] }
                        : windowIndex === 1
                          ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                          : windowIndex === 2
                            ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                            : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                      : tab
                  )
                };
              });
            }
          }
        }
        return; // Exit early for saved charts
      }

      // Regular tree node handling (existing logic)
      const breadcrumb = item.breadcrumb || [];
      // Remove "NECL/" from the path if it exists
      const processedBreadcrumb = breadcrumb.map((path: string) => 
        path.startsWith('NECL/') ? path.substring(5) : path
      );
      const nodeName = processedBreadcrumb[processedBreadcrumb.length - 1] || 
        (item.name?.startsWith('NECL/') ? item.name.substring(5) : item.name);

      // Use the already determined dataSourceType from above
      // (no need to redefine it here)
      let endpoint = '';
      let requestPayload: ExtractColumnsRequest = {
        columnNames: [nodeName],
        fileName: model,
        dataSourceType: dataSourceType,
        sheetNames: []
      };

      // All files are now converted to Parquet format
      endpoint = '/api/FileProcessing/extract-columns';
      requestPayload.dataSourceType = 'parquet';
      
      // For Parquet files, let the backend automatically detect sheet structure
      // No need to extract sheet names as the backend handles this automatically
      requestPayload.sheetNames = [];

      const response = await apiClient.post(endpoint, requestPayload);
      const extractedData = response.data;

      // Process the response data
      if (extractedData && extractedData.children && Array.isArray(extractedData.children)) {
        console.log('🔍 [DEBUG] Processing extracted data:', extractedData);
        
        let timestampColumn: any = null;
        let valueColumn: any = null;
        
        // First, try to find timestamp and value columns directly in the children
        timestampColumn = extractedData.children.find((col: any) => 
          ['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date', 'Timestamp'].includes(col.name)
        );
        
        valueColumn = extractedData.children.find((col: any) => 
          col.name === nodeName || 
          (col.name !== timestampColumn?.name && 
           !['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date', 'Timestamp'].includes(col.name))
        );
        
        console.log('🔍 [DEBUG] Found timestamp column:', timestampColumn?.name);
        console.log('🔍 [DEBUG] Found value column:', valueColumn?.name);
        
        // If we didn't find the columns directly, try nested structure
        if (!timestampColumn || !valueColumn) {
          const targetColumn = extractedData.children.find((col: any) => 
            col.name === nodeName || col.name !== 'Timestamp'
          );
          
          if (targetColumn && targetColumn.children && Array.isArray(targetColumn.children)) {
            // New nested structure: data is in children of the column
            timestampColumn = targetColumn.children.find((child: any) => 
              child.name === 'Timestamp' || 
              ['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
            );
            valueColumn = targetColumn.children.find((child: any) => 
              child.name !== 'Timestamp' && 
              !['LocalTime', 'TimeStamp', 'Localtime', 'Time', 'DateTime', 'Date'].includes(child.name)
            );
          }
        }

        if (timestampColumn?.values && valueColumn?.values) {
          console.log('✅ [DEBUG] Found both timestamp and value columns with data');
          console.log('📅 [DEBUG] Timestamp column values (first 5):', timestampColumn.values.slice(0, 5));
          console.log('📊 [DEBUG] Value column values (first 5):', valueColumn.values.slice(0, 5));
          
          // Define interface for paired data
          interface PairedDataItem {
            timestamp: Date;
            value: number | string;
            originalIndex: number;
          }

          // Create paired data for sorting
          const pairedData: PairedDataItem[] = timestampColumn.values.map((dateStr: string, index: number) => ({
            timestamp: new Date(dateStr),
            value: isNaN(Number(valueColumn.values[index])) ? valueColumn.values[index] : Number(valueColumn.values[index]),
            originalIndex: index
          }));
          
          console.log('🔄 [DEBUG] Created paired data (first 3):', pairedData.slice(0, 3));

          // Sort by timestamp chronologically
          pairedData.sort((a: PairedDataItem, b: PairedDataItem) => a.timestamp.getTime() - b.timestamp.getTime());

          // Extract sorted arrays
          const xData = pairedData.map((item: PairedDataItem) => item.timestamp);
          const yData = pairedData.map((item: PairedDataItem) => item.value);

          // Create trace label using only the column name (nodeName)
          const traceLabel = nodeName;
          
          // For the originalName, preserve the full key structure for zoom functionality
          // All files are now Parquet format: "model-columnName" (no sheet names needed)
          let fullKey = nodeName; // Default fallback
          if (processedBreadcrumb.length >= 1) {
            const columnName = processedBreadcrumb[processedBreadcrumb.length - 1];
            fullKey = `${model}-${columnName}`;
          }
          


            const trace = {
              x: xData,
              y: yData,
              mode: 'lines',
              type: 'scattergl',
              name: traceLabel,
              originalName: fullKey, // Use full key structure for zoom functionality
              originalFileName: model, // Store current model as original fileName
              originalDataSourceType: dataSourceType, // Store current dataSourceType
              originalSheetNames: [], // No sheet names needed for Parquet files
              text: Array(yData.length).fill(traceLabel),
              hoverinfo: 'text+x+y',
              hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
              marker: { size: 6 },
              line: { width: 2 },
              visible: true,
              yaxis: 'y1',
            };
            
            console.log('📈 [DEBUG] Created trace:', {
              name: trace.name,
              dataPoints: trace.x.length,
              xRange: [trace.x[0], trace.x[trace.x.length - 1]],
              yRange: [Math.min(...trace.y.map(y => Number(y))), Math.max(...trace.y.map(y => Number(y)))]
            });

            setState(prevState => {
              const currentTab = prevState.tabs[state.currentTab];
              const tracesArray = windowIndex === 0 ? currentTab.traces :
                windowIndex === 1 ? (currentTab.secondaryTraces || []) :
                  windowIndex === 2 ? (currentTab.tertiaryTraces || []) :
                    (currentTab.quaternaryTraces || []);

              const isDuplicate = tracesArray.some(existingTrace => existingTrace.name === traceLabel);
              if (isDuplicate) {
                console.log('⚠️ [DEBUG] Duplicate trace found, skipping:', traceLabel);
                return prevState;
              }

              console.log('✅ [DEBUG] Adding trace to state, windowIndex:', windowIndex);
              
              const updatedState = {
                ...prevState,
                tabs: prevState.tabs.map((tab, index) =>
                  index === state.currentTab
                    ? windowIndex === 0
                      ? { ...tab, traces: [...tab.traces, trace] }
                      : windowIndex === 1
                        ? { ...tab, secondaryTraces: [...(tab.secondaryTraces || []), trace] }
                        : windowIndex === 2
                          ? { ...tab, tertiaryTraces: [...(tab.tertiaryTraces || []), trace] }
                          : { ...tab, quaternaryTraces: [...(tab.quaternaryTraces || []), trace] }
                    : tab
                )
              };
              
              console.log('🔄 [DEBUG] Updated state traces count:', 
                windowIndex === 0 ? updatedState.tabs[state.currentTab].traces.length :
                windowIndex === 1 ? updatedState.tabs[state.currentTab].secondaryTraces?.length :
                windowIndex === 2 ? updatedState.tabs[state.currentTab].tertiaryTraces?.length :
                updatedState.tabs[state.currentTab].quaternaryTraces?.length
              );
              
              return updatedState;
            });
        } else {
          console.error('❌ [DEBUG] Could not find timestamp or value columns in data structure');
          console.error('❌ [DEBUG] Available columns:', extractedData.children?.map((col: any) => col.name));
          console.error('❌ [DEBUG] Looking for nodeName:', nodeName);
        }
      } else {
        console.error('❌ [DEBUG] Invalid data structure received:', extractedData);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      updateTabLoading(state.currentTab, false);
    }
  }, [state.currentTab, dataSource, model, updateTabLoading, state, handleThroptDrop]);

  const onOptionSelect = (category: string, option: string) => {
    if (category === 'window') {
      setState(prevState => {
        const updatedTabs = prevState.tabs.map((tab, index) =>
          index === prevState.currentTab
            ? { ...tab, windowLayout: option as 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants' }
            : tab
        );
        return { ...prevState, tabs: updatedTabs };
      });
    }
  };

  const currentTabData = state.tabs[state.currentTab] || {
    traces: [],
    layout: {},
    secondaryTraces: [],
    secondaryLayout: {},
    tertiaryTraces: [],
    tertiaryLayout: {},
    quaternaryTraces: [],
    quaternaryLayout: {},
    windowLayout: 'single',
    type: 'chart',
    isLoading: false,
  };

  return (
    <Paper 
      elevation={0}
      sx={{ 
        p: 2, 
        backgroundColor: 'var(--secondary-bg)', 
        height: '100%',
        position: 'relative',
        borderRadius: '12px',
        border: '1px solid var(--border-light)'
      }}
    >
      {/* Chart Header */}
      {(chartHeaderData || headerData) && (
        <ChartHeader
          model={chartHeaderData?.model || headerData?.model || model}
          vbs={chartHeaderData?.vbs || headerData?.vbs || ''}
          avgPeriod={chartHeaderData?.avgPeriod || headerData?.avgPeriod || ''}
          startTime={chartHeaderData?.startTime || headerData?.startTime || new Date().toISOString()}
          endTime={chartHeaderData?.endTime || headerData?.endTime || new Date().toISOString()}
        />
      )}
      
      <Box display="flex" alignItems="center" sx={{ mb: 1 }}>
        <StyledTabs
          value={state.currentTab}
          onChange={(_, newValue) => setState(prevState => ({ ...prevState, currentTab: newValue }))}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          sx={{ flex: 1 }}
        >
          {state.tabs.map((tab) => (
            <StyledTab
              key={tab.id}
              label={
                <Box display="flex" alignItems="center" sx={{ py: 0 }}>
                  {tab.label}
                  <span className="close-tab-icon" onClick={handleCloseTab(tab.id)}>
                    <CloseIcon sx={{ fontSize: '14px' }} />
                  </span>
                </Box>
              }
            />
          ))}
        </StyledTabs>
        <AddTabButton onClick={handleAddTab}>
          <AddIcon sx={{ fontSize: '18px' }} />
        </AddTabButton>
      </Box>

      {currentTabData.type === 'table' ? (
        <Box sx={{ height: 'calc(100% - 48px)', overflow: 'hidden' }}>
          <SensorTable
            data={Array.isArray(currentTabData?.tableData) ? currentTabData.tableData : []}
            dataType={currentTabData.tableName === 'Tank Farm Balance' || currentTabData.tableName === 'Tanks Balance' ? 'tankFarmBalance' : 'sensors'}
            selectedColumns={currentTabData.selectedColumns}
          />
        </Box>
      ) : (
        <TabContent
          traces={currentTabData.traces}
          layout={currentTabData.layout ?? {}}
          secondaryTraces={currentTabData.secondaryTraces}
          secondaryLayout={currentTabData.secondaryLayout ?? {}}
          tertiaryTraces={currentTabData.tertiaryTraces}
          tertiaryLayout={currentTabData.tertiaryLayout ?? {}}
          quaternaryTraces={currentTabData.quaternaryTraces}
          quaternaryLayout={currentTabData.quaternaryLayout ?? {}}
          tabs={state.tabs}
          setTabs={setTabsWrapper}
          currentTab={state.currentTab}
          windowLayout={currentTabData.windowLayout}
          debounce={useDebounce}
          onDrop={handleDrop}
          onOptionSelect={onOptionSelect}
          model={model}
          isLoading={currentTabData.isLoading}
          syncAllCharts={syncAllCharts}
          setSyncAllCharts={setSyncAllCharts}
          syncRange={syncRange}
          handleSyncRangeChange={handleSyncRangeChange}
          dataSource={dataSource}
          sidebarOpen={sidebarOpen}
        />
      )}  
    </Paper>
  );
});

export default TabComponent;

const StyledTabs = styled(Tabs)(({ theme }) => ({
  '& .MuiTabs-indicator': {
    backgroundColor: theme.palette.primary.main,
    height: 2,
    borderRadius: '2px',
    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  '& .MuiTabs-scrollButtons': {
    color: theme.palette.text.secondary,
    padding: '2px',
    borderRadius: '50%',
    transition: 'all 0.2s',
    '&:hover': {
      backgroundColor: 'rgba(25, 118, 210, 0.08)',
      color: theme.palette.primary.main,
    },
    '&.Mui-disabled': {
      opacity: 0.3,
    },
  },
  '& .MuiTabs-flexContainer': {
    gap: '0px',
  },
  minHeight: '32px',
  borderBottom: '1px solid rgba(0, 0, 0, 0.08)',
}));

const StyledTab = styled(Tab)(({ theme }) => ({
  textTransform: 'none',
  fontFamily: "'Century Gothic', sans-serif",
  fontSize: '12px',
  fontWeight: 500,
  minHeight: '32px',
  padding: '4px 12px',
  color: theme.palette.text.secondary,
  backgroundColor: 'transparent',
  borderTopLeftRadius: '6px',
  borderTopRightRadius: '6px',
  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  position: 'relative',
  overflow: 'visible',
  '&::after': {
    content: '""',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '2px',
    borderTopLeftRadius: '2px',
    borderTopRightRadius: '2px',
    backgroundColor: 'transparent',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  },
  '&:hover': {
    backgroundColor: 'rgba(25, 118, 210, 0.04)',
    color: theme.palette.primary.main,
  },
  '&.Mui-selected': {
    color: theme.palette.primary.main,
    backgroundColor: 'rgba(25, 118, 210, 0.08)',
    '&::after': {
      backgroundColor: theme.palette.primary.main,
    },
  },
  '& .close-tab-icon': {
    width: '16px',
    height: '16px',
    marginLeft: '6px',
    opacity: 0,
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    '&:hover': {
      backgroundColor: 'rgba(0, 0, 0, 0.06)',
      color: theme.palette.error.main,
    },
  },
  '&:hover .close-tab-icon': {
    opacity: 0.7,
  },
}));

const AddTabButton = styled(Box)(({ theme }) => ({
  padding: '4px',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: theme.palette.text.secondary,
  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  borderRadius: '50%',
  marginLeft: '6px',
  width: '28px',
  height: '28px',
  '&:hover': {
    color: theme.palette.primary.main,
    backgroundColor: 'rgba(25, 118, 210, 0.08)',
  },
}));
