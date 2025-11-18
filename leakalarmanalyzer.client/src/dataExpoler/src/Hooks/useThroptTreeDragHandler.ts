import { useCallback } from 'react';
import { getThroptData } from '../api/throptService';
import { addTraceWithDeduplication } from '../utils/traceUtils';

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

interface UseThroptTreeDragHandlerProps {
  model: string;
  updateTabLoading: (tabIndex: number, loading: boolean) => void;
  setTabs: React.Dispatch<React.SetStateAction<any[]>>;
  state: any;
}

export const useThroptTreeDragHandler = ({
  model,
  updateTabLoading,
  setTabs,
  state
}: UseThroptTreeDragHandlerProps) => {



  const handleThroptDrop = useCallback(async (item: any, windowIndex: number) => {
    if (!model || !item.breadcrumb) return;

    // Skip the root node and last element (column name), then join the middle parts with hyphens
    const treePath = item.breadcrumb.slice(1, -1).join('-');
    const columnName = item.name;

    try {
      const response = await getThroptData({
        modelName: model,
        files: [treePath], // Convert treePath to files array
        columns: [columnName] // Convert columnName to columns array
        // Do NOT send startTime or endTime for drag-and-drop!
      });

      // The backend now returns the full path name, so we need to construct it
      const fullColumnName = treePath ? `${treePath}-${columnName}` : columnName;
      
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

      if (!timestampColumn?.values || !valueColumn?.values) {
        throw new Error('Missing required timestamp or value data');
      }

      interface PairedData {
        timestamp: Date;
        value: number | string;
      }

      // Create paired data for sorting
      const pairedData: PairedData[] = timestampColumn.values.map((dateStr: string, index: number) => ({
        timestamp: new Date(dateStr),
        value: isNaN(Number(valueColumn.values[index])) ? valueColumn.values[index] : Number(valueColumn.values[index])
      }));

      // Sort by timestamp chronologically
      pairedData.sort((a: PairedData, b: PairedData) => a.timestamp.getTime() - b.timestamp.getTime());

      // Create display name - use treePath-columnName if treePath exists, otherwise just columnName
      const displayName = treePath ? `${treePath}-${columnName}` : columnName;

      const newTrace = {
        x: pairedData.map(item => item.timestamp),
        y: pairedData.map(item => item.value),
        type: 'scattergl',
        mode: 'lines',
        name: displayName,
        originalName: columnName,
        text: Array(pairedData.length).fill(displayName),
        hovertemplate: `<b>Name:</b> %{text}<br><b>Date:</b> %{x}<br><b>Value:</b> %{y}<extra></extra>`,
        marker: { size: 6 },
        line: { width: 2 },
        visible: true,
        metadata: {
          source: 'THROPT',
          modelName: model,
          treePath: treePath,
          columnName: columnName,
          downsamplingApplied: false,
          originalDataCount: pairedData.length,
          timeRange: {
            startTime: pairedData[0]?.timestamp ? formatDateForAPI(pairedData[0].timestamp) : '',
            endTime: pairedData[pairedData.length - 1]?.timestamp ? formatDateForAPI(pairedData[pairedData.length - 1].timestamp) : ''
          }
        }
      };

      setTabs(prevTabs =>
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

    } catch (error) {
      console.error('Error handling THROPT drop:', error);
    } finally {
      updateTabLoading(state.currentTab, false);
    }
  }, [model, setTabs, state.currentTab, updateTabLoading]);

  return handleThroptDrop;
};
