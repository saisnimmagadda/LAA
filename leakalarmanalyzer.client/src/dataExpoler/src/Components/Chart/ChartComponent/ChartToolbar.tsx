import React from 'react';
import { Box, IconButton, Tooltip, Button, ButtonGroup } from '@mui/material';
import {
  ZoomIn as ZoomInIcon,
  ZoomOut as ZoomOutIcon,
  PanTool as PanToolIcon,
  AutoGraph as AutoGraphIcon,
  GridOn as GridOnIcon,
  GridOff as GridOffIcon,
  Save as SaveIcon,
  TableChart as TableChartIcon,
  Fullscreen as FullscreenIcon,
} from '@mui/icons-material';
import type { RangeSelectorButton } from 'plotly.js';

interface ChartToolbarProps {
onRangeButtonClick: (label: string) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPan: () => void;
  onReset: () => void;
  onToggleGrid: () => void;
  onSave: () => void;
  onShowTable: () => void;
  onFullscreen: () => void;
  showGrid: boolean;
  rangeSelectorButtons: Partial<RangeSelectorButton>[];
  hasData?: boolean;
}

const ChartToolbar: React.FC<ChartToolbarProps> = ({
  onRangeButtonClick,
  onZoomIn,
  onZoomOut,
  onPan,
  onReset,
  onToggleGrid,
  onSave,
  onShowTable,
  onFullscreen,
  showGrid,
  rangeSelectorButtons,
  hasData = false,
}) => {
  if (!hasData) return null;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px',
        backgroundColor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        width: '100%',
      }}
    >
      <ButtonGroup size="small" variant="outlined">
        {rangeSelectorButtons.map((button) => (
          <Button
            key={button.label}
            onClick={() => button.label && onRangeButtonClick(button.label)}
            size="small"
          >
            {button.label}
          </Button>
        ))}
      </ButtonGroup>

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Tooltip title="Zoom In - Enlarge chart view">
          <IconButton size="small" onClick={onZoomIn}>
            <ZoomInIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Zoom Out - Reduce chart view">
          <IconButton size="small" onClick={onZoomOut}>
            <ZoomOutIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Pan Mode - Move chart around">
          <IconButton size="small" onClick={onPan}>
            <PanToolIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Reset View - Return to original view">
          <IconButton size="small" onClick={onReset}>
            <AutoGraphIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title={showGrid ? "Hide Grid Lines" : "Show Grid Lines"}>
          <IconButton size="small" onClick={onToggleGrid}>
            {showGrid ? <GridOnIcon /> : <GridOffIcon />}
          </IconButton>
        </Tooltip>
        <Tooltip title="Save Chart">
          <IconButton size="small" onClick={onSave}>
            <SaveIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Show Data Table">
          <IconButton size="small" onClick={onShowTable}>
            <TableChartIcon />
          </IconButton>
        </Tooltip>
        <Tooltip title="Fullscreen View">
          <IconButton size="small" onClick={onFullscreen}>
            <FullscreenIcon />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
};

export default ChartToolbar; 