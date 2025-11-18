import React, { useRef } from 'react';
import { Box,  IconButton, Tooltip } from '@mui/material';
import DropArea from './DropArea';
import './TabComponent.css';
import SyncIcon from '@mui/icons-material/Sync';
import SyncDisabledIcon from '@mui/icons-material/SyncDisabled';
interface TabContentProps {
  traces: any[];
  layout: any;
  secondaryTraces?: any[];
  secondaryLayout?: any;
  tertiaryTraces?: any[];
  tertiaryLayout?: any;
  quaternaryTraces?: any[];
  quaternaryLayout?: any;
  tabs: any[];
  setTabs: React.Dispatch<React.SetStateAction<any[]>>;
  currentTab: number;
  windowLayout: 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants';
  debounce: any;
  onDrop: (item: any, windowIndex: number) => void;
  onOptionSelect: (category: string, option: string) => void;
  onSidebarToggle?: () => void;
  model: string;
  dataSource: string; // <-- add this
  isLoading?: boolean;
  syncAllCharts: boolean;
  setSyncAllCharts: (val: boolean) => void;
  syncRange: { start: string, end: string } | null;
  handleSyncRangeChange: (range: { start: string, end: string }) => void;
  sidebarOpen?: boolean; // Add sidebar state prop
}

const TabContent: React.FC<TabContentProps> = ({
  traces,
  layout,
  secondaryTraces = [],
  secondaryLayout = {},
  tertiaryTraces = [],
  tertiaryLayout = {},
  quaternaryTraces = [],
  quaternaryLayout = {},
  tabs,
  setTabs,
  currentTab,
  windowLayout,
  debounce,
  onDrop,
  onOptionSelect,
  onSidebarToggle,
  model,
  dataSource, // <-- add this
  isLoading = false,
  syncAllCharts,
  setSyncAllCharts,
  syncRange,
  handleSyncRangeChange,
  sidebarOpen = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabKey = `${currentTab}-${windowLayout}`;

  if (windowLayout === 'single') {
    return (
      <Box sx={{ width: '100%', height: '100%' }}>
        <Box
          key={tabKey}
          sx={{ height: 'calc(100% - 300px)', width: '100%', overflow: 'hidden' }}
          ref={containerRef}
        >
          <DropArea
            traces={traces}
            layout={layout}
            tabs={tabs}
            setTabs={setTabs}
            currentTab={currentTab}
            windowIndex={0}
            debounce={debounce}
            onDrop={onDrop}
            onOptionSelect={onOptionSelect}
            chartId="primary"
            onSidebarToggle={onSidebarToggle}
            model={model}
            dataSource={dataSource}
            isLoading={isLoading}
            syncAllCharts={syncAllCharts}
            syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
        </Box>
      </Box>
    );
  }

  const renderSyncIcon = () => (
    <Tooltip title={syncAllCharts ? 'Unsync Charts' : 'Sync All Charts'}>
      <IconButton
        color={syncAllCharts ? 'primary' : 'default'}
        onClick={() => {
          console.log('Sync button clicked, current syncAllCharts:', syncAllCharts); // Debug log
          setSyncAllCharts(!syncAllCharts); // Toggle state
        }}
        sx={{ position: 'absolute', top: 1, right: 30, zIndex: 10 }}
        size="small"
        disabled={false} // Temporarily remove disabled to test interactivity
      >
        {syncAllCharts ? <SyncIcon /> : <SyncDisabledIcon />}
      </IconButton>
    </Tooltip>
  );

  if (windowLayout === 'dualVertical') {
    return (
      <Box sx={{ width: '100%', height: '100%', position: 'relative' }}>
        <Box
          key={tabKey}
          sx={{
            height: 'calc(100% - 300px)',
            width: '100%',
            display: 'flex',
            overflow: 'hidden',
            gap: 0,
            padding: '0px',
            boxSizing: 'border-box',
            position: 'relative'
          }}
          ref={containerRef}
        >
          {renderSyncIcon()}
          <Box sx={{ 
            width: 'calc(50% - 1px)',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            position: 'relative',
            borderRight: '2px solid #e0e0e0'
          }}>
            <DropArea
              traces={traces}
              layout={layout}
              tabs={tabs}
              setTabs={setTabs}
              currentTab={currentTab}
              windowIndex={0}
              debounce={debounce}
              onDrop={onDrop}
              onOptionSelect={onOptionSelect}
              chartId="primary"
              onSidebarToggle={onSidebarToggle}
              model={model}
              dataSource={dataSource}
              isLoading={isLoading}
              syncAllCharts={syncAllCharts}
              syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
          </Box>
          <Box sx={{ 
            width: '50%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            paddingLeft: '0px'
          }}>
            <DropArea
              traces={secondaryTraces}
              layout={secondaryLayout}
              tabs={tabs}
              setTabs={setTabs}
              currentTab={currentTab}
              windowIndex={1}
              debounce={debounce}
              onDrop={onDrop}
              onOptionSelect={onOptionSelect}
              chartId="secondary"
              onSidebarToggle={onSidebarToggle}
              model={model}
              dataSource={dataSource}
              isLoading={isLoading}
              syncAllCharts={syncAllCharts}
              syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
          </Box>
        </Box>
      </Box>
    );
  }

  if (windowLayout === 'dualHorizontal') {
    return (
      <Box sx={{ width: '100%', height: '100%', position: 'relative' }}>
        <Box
          key={tabKey}
          sx={{ 
            height: 'calc(100% - 300px)', 
            width: '100%', 
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            gap: 0,
            padding: '0px',
            boxSizing: 'border-box',
            position: 'relative'
          }}
          ref={containerRef}
        >
          {renderSyncIcon()}
          <Box sx={{ 
            height: 'calc(50% - 1px)', 
            width: '100%',
            paddingBottom: '16px',
            borderBottom: '2px solid #e0e0e0'
          }}>
            <DropArea
              traces={traces}
              layout={layout}
              tabs={tabs}
              setTabs={setTabs}
              currentTab={currentTab}
              windowIndex={0}
              debounce={debounce}
              onDrop={onDrop}
              onOptionSelect={onOptionSelect}
              chartId="primary"
              onSidebarToggle={onSidebarToggle}
              model={model}
              dataSource={dataSource}
              isLoading={isLoading}
              syncAllCharts={syncAllCharts}
              syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
          </Box>
          <Box sx={{ 
            height: '50%', 
            width: '100%',
            paddingTop: '16px'
          }}>
            <DropArea
              traces={secondaryTraces}
              layout={secondaryLayout}
              tabs={tabs}
              setTabs={setTabs}
              currentTab={currentTab}
              windowIndex={1}
              debounce={debounce}
              onDrop={onDrop}
              onOptionSelect={onOptionSelect}
              chartId="secondary"
              onSidebarToggle={onSidebarToggle}
              model={model}
              dataSource={dataSource}
              isLoading={isLoading}
              syncAllCharts={syncAllCharts}
              syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
          </Box>
        </Box>
      </Box>
    );
  }

  if (windowLayout === 'quadrants') {
    return (
      <Box sx={{ width: '100%', height: '100%', position: 'relative' }}>
        <Box
          key={tabKey}
          sx={{ 
            height: 'calc(100% - 300px)', 
            width: '100%', 
            display: 'flex',
            overflow: 'hidden',
            gap: 0,
            padding: '0px',
            boxSizing: 'border-box',
            position: 'relative'
          }}
          ref={containerRef}
        >
          {renderSyncIcon()}
          <Box sx={{ 
            width: 'calc(50% - 13px)', 
            height: '100%', 
            display: 'flex', 
            flexDirection: 'column',
            gap: 0,
            position: 'relative',
            marginRight: '24px',
            '&::after': {
              content: '""',
              position: 'absolute',
              right: '-13px',
              top: 0,
              width: '2px',
              height: '100%',
              backgroundColor: '#e0e0e0',
              zIndex: 1
            }
          }}>
            <Box sx={{ 
              height: 'calc(50% - 1px)', 
              width: '100%',
              paddingBottom: '16px',
              borderBottom: '2px solid #e0e0e0',
              position: 'relative',
              '&::after': {
                content: '""',
                position: 'absolute',
                right: '-13px',
                top: 0,
                width: '2px',
                height: '100%',
                backgroundColor: '#e0e0e0',
                zIndex: 1
              }
            }}>
              <DropArea
                traces={traces}
                layout={layout}
                tabs={tabs}
                setTabs={setTabs}
                currentTab={currentTab}
                windowIndex={0}
                debounce={debounce}
                onDrop={onDrop}
                onOptionSelect={onOptionSelect}
                chartId="primary"
                onSidebarToggle={onSidebarToggle}
                model={model}
                dataSource={dataSource}
                isLoading={isLoading}
                syncAllCharts={syncAllCharts}
                syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
            </Box>
            <Box sx={{ 
              height: '50%', 
              width: '100%',
              paddingTop: '16px'
            }}>
              <DropArea
                traces={tertiaryTraces}
                layout={tertiaryLayout}
                tabs={tabs}
                setTabs={setTabs}
                currentTab={currentTab}
                windowIndex={2}
                debounce={debounce}
                onDrop={onDrop}
                onOptionSelect={onOptionSelect}
                chartId="tertiary"
                onSidebarToggle={onSidebarToggle}
                model={model}
                dataSource={dataSource}
                isLoading={isLoading}
                syncAllCharts={syncAllCharts}
                syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
            </Box>
          </Box>
          <Box sx={{ 
            width: '50%', 
            height: '100%', 
            display: 'flex', 
            flexDirection: 'column',
            gap: 0
          }}>
            <Box sx={{ 
              height: 'calc(50% - 1px)', 
              width: '100%',
              paddingBottom: '16px',
              borderBottom: '2px solid #e0e0e0'
            }}>
              <DropArea
                traces={secondaryTraces}
                layout={secondaryLayout}
                tabs={tabs}
                setTabs={setTabs}
                currentTab={currentTab}
                windowIndex={1}
                debounce={debounce}
                onDrop={onDrop}
                onOptionSelect={onOptionSelect}
                chartId="secondary"
                onSidebarToggle={onSidebarToggle}
                model={model}
                dataSource={dataSource}
                isLoading={isLoading}
                syncAllCharts={syncAllCharts}
                syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
            </Box>
            <Box sx={{ 
              height: '50%', 
              width: '100%',
              paddingTop: '16px'
            }}>
              <DropArea
                traces={quaternaryTraces}
                layout={quaternaryLayout}
                tabs={tabs}
                setTabs={setTabs}
                currentTab={currentTab}
                windowIndex={3}
                debounce={debounce}
                onDrop={onDrop}
                onOptionSelect={onOptionSelect}
                chartId="quaternary"
                onSidebarToggle={onSidebarToggle}
                model={model}
                dataSource={dataSource}
                isLoading={isLoading}
                syncAllCharts={syncAllCharts}
                syncRange={syncRange}
            handleSyncRangeChange={handleSyncRangeChange}
            sidebarOpen={sidebarOpen}
          />
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  return null;
};

export default TabContent;