import React, { useRef, useEffect } from 'react';
import { Box, Typography } from '@mui/material';
import { useDrop } from 'react-dnd';
import ChartComponent from '../Chart/ChartComponent/ChartComponent';
import LoadingOverlay from '../Common/LoadingOverlay';

interface DropAreaProps {
  traces?: any[];
  layout: any;
  tabs: any[];
  setTabs: React.Dispatch<React.SetStateAction<any[]>>;
  currentTab: number;
  windowIndex: number;
  debounce: any;
  onDrop: (item: any, windowIndex: number) => void;
  onOptionSelect: (category: string, option: string) => void;
  chartId: 'primary' | 'secondary' | 'tertiary' | 'quaternary';
  sidebarOpen?: boolean;
  onSidebarToggle?: () => void;
  model: string;
  dataSource: string;
  isLoading?: boolean;
  syncAllCharts?: boolean;
  syncRange?: { start: string, end: string } | null;
  handleSyncRangeChange?: (range: { start: string, end: string }) => void;
}

const DropArea: React.FC<DropAreaProps> = ({
  traces = [],
  layout,
  tabs,
  setTabs,
  currentTab,
  windowIndex,
  debounce,
  onDrop,
  onOptionSelect,
  chartId,
  onSidebarToggle,
  model,
  dataSource,
  isLoading = false,
  syncAllCharts = false,
  syncRange = null,
  handleSyncRangeChange,
  sidebarOpen = true,
}) => {
  const [{ isOver, canDrop: _canDrop }, dropRef] = useDrop({
    accept: 'tree-item',
    drop: (item: any) => onDrop(item, windowIndex),
    canDrop: () => true,
    collect: (monitor) => ({
      isOver: !!monitor.isOver(),
      canDrop: !!monitor.canDrop(),
    }),
  });

  const dropTargetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dropRef(dropTargetRef.current);
  }, [dropRef]);

  return (
    <Box
      ref={dropTargetRef}
      className="drop-area"
      sx={{
        border: traces.length > 0 ? 'none' : isOver ? '2px dashed #1976d2' : '2px dashed #e0e0e0',
        height: '100%',
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
      }}
    >
      {traces.length > 0 ? (
        <ChartComponent
          key={`${currentTab}-${chartId}`}
          dropRef={dropTargetRef as React.RefObject<HTMLDivElement>}
          isOver={isOver}
          traces={traces}
          layout={layout || {}}
          tabs={tabs}
          setTabs={setTabs}
          currentTab={currentTab}
          debounce={debounce}
          onOptionSelect={onOptionSelect}
          chartId={chartId}
          onSidebarToggle={onSidebarToggle}
          model={model}
          dataSource={dataSource}
          syncAllCharts={syncAllCharts}
          syncRange={syncRange}
          handleSyncRangeChange={handleSyncRangeChange}
          sidebarOpen={sidebarOpen}
        />
      ) : (
        <Typography className="placeholder-text" sx={{ p: 2 }}>
          Drag data from the tree and drop it here to visualize.
        </Typography>
      )}
      <LoadingOverlay isOpen={isLoading} message="Loading chart data..." />
    </Box>
  );
};

export default DropArea;
