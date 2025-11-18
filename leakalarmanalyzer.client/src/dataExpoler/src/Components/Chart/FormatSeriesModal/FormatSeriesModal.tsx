import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Typography,
  Box,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

interface FormatConfig {
  color: string;
  curveType: string;
  lineType: string;
  pointType: string;
}

interface FormatSeriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  series: FormatConfig | null;
  onApply: (config: FormatConfig) => void;
}

const FormatSeriesModal: React.FC<FormatSeriesModalProps> = ({
  isOpen,
  onClose,
  series,
  onApply
}) => {
  const [formatConfig, setFormatConfig] = useState<FormatConfig>({
    color: series?.color || '#8884d8',
    curveType: series?.curveType || 'linear',
    lineType: series?.lineType || 'solid',
    pointType: series?.pointType || 'circle'
  });

  if (!series) return null;

  const curveTypes = [
    { value: 'linear', label: 'Linear' },
    { value: 'spline', label: 'Smooth' },
    { value: 'hv', label: 'Step (HV)' },
    { value: 'vh', label: 'Step (VH)' }
  ];

  const lineTypes = [
    { value: 'solid', label: 'Solid' },
    { value: 'dot', label: 'Dotted' },
    { value: 'dash', label: 'Dashed' },
    { value: 'longdash', label: 'Long Dash' },
    { value: 'dashdot', label: 'Dash-Dot' }
  ];

  const pointTypes = [
    { value: 'circle', label: 'Circle' },
    { value: 'square', label: 'Square' },
    { value: 'diamond', label: 'Diamond' },
    { value: 'triangle-up', label: 'Triangle' },
    { value: 'star', label: 'Star' }
  ];

  const handleApply = () => {
    onApply(formatConfig);
    onClose();
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
          slotProps={{
              paper: {
                  sx: {
                      borderRadius: '8px',
                      maxWidth: '400px'
                  }
              }
          }}
    >
      <DialogTitle
        sx={{
          m: 0,
          p: 2,
          backgroundColor: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: '#333333'
        }}
      >
        <Typography
          variant="h6"
          component="div"
          sx={{
            fontSize: '1.1rem',
            fontWeight: 500,
            fontFamily: '"Century Gothic", sans-serif'
          }}
        >
          Format Series
        </Typography>
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{
            color: '#666666',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{
        p: 3,        
        maxHeight: '60vh',
        overflowY: 'auto',
        '&::-webkit-scrollbar': {
          width: '8px',
          backgroundColor: '#f5f5f5',
        },
        '&::-webkit-scrollbar-thumb': {
          backgroundColor: '#cccccc',
          borderRadius: '4px',
          '&:hover': {
            backgroundColor: '#999999',
          },
        },
        '&::-webkit-scrollbar-track': {
          backgroundColor: '#f5f5f5',
          borderRadius: '4px',
        },
      }}>
        <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <FormControl fullWidth>
            <Typography
              sx={{
                mb: 1,
                fontSize: '14px',
                fontFamily: '"Century Gothic", sans-serif',
                color: '#666666'
              }}
            >
              Line Color
            </Typography>
            <input
              type="color"
              value={formatConfig.color}
              onChange={(e) => setFormatConfig({ ...formatConfig, color: e.target.value })}
              style={{
                width: '100%',
                height: '40px',
                padding: '2px',
                border: '1px solid #E3E7EA',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            />
          </FormControl>

          <FormControl fullWidth>
            <InputLabel id="curve-type-label" sx={{
              fontFamily: '"Century Gothic", sans-serif',
              color: '#666666'
            }}>
              Curve Type
            </InputLabel>
            <Select
              labelId="curve-type-label"
              value={formatConfig.curveType}
              label="Curve Type"
              onChange={(e) => setFormatConfig({ ...formatConfig, curveType: e.target.value })}
              sx={{
                fontFamily: '"Century Gothic", sans-serif',
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#E3E7EA',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
              }}
            >
              {curveTypes.map((type) => (
                <MenuItem
                  key={type.value}
                  value={type.value}
                  sx={{ fontFamily: '"Century Gothic", sans-serif' }}
                >
                  {type.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel id="line-type-label" sx={{
              fontFamily: '"Century Gothic", sans-serif',
              color: '#666666'
            }}>
              Line Type
            </InputLabel>
            <Select
              labelId="line-type-label"
              value={formatConfig.lineType}
              label="Line Type"
              onChange={(e) => setFormatConfig({ ...formatConfig, lineType: e.target.value })}
              sx={{
                fontFamily: '"Century Gothic", sans-serif',
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#E3E7EA',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
              }}
            >
              {lineTypes.map((type) => (
                <MenuItem
                  key={type.value}
                  value={type.value}
                  sx={{ fontFamily: '"Century Gothic", sans-serif' }}
                >
                  {type.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel id="point-type-label" sx={{
              fontFamily: '"Century Gothic", sans-serif',
              color: '#666666'
            }}>
              Point Type
            </InputLabel>
            <Select
              labelId="point-type-label"
              value={formatConfig.pointType}
              label="Point Type"
              onChange={(e) => setFormatConfig({ ...formatConfig, pointType: e.target.value })}
              sx={{
                fontFamily: '"Century Gothic", sans-serif',
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#E3E7EA',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#666666',
                },
              }}
            >
              {pointTypes.map((type) => (
                <MenuItem
                  key={type.value}
                  value={type.value}
                  sx={{ fontFamily: '"Century Gothic", sans-serif' }}
                >
                  {type.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ p: 2, justifyContent: 'flex-end' ,mr: 1}}>
        <Button
          onClick={onClose}
          sx={{
            color: '#666666',
            borderColor: '#E3E7EA',
            textTransform: 'none',
            fontFamily: '"Century Gothic", sans-serif',
            '&:hover': {
              borderColor: '#666666',
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
          }}
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          onClick={handleApply}
          variant="contained"
          sx={{
            backgroundColor: '#666666',
            color: 'white',
            textTransform: 'none',
            fontFamily: '"Century Gothic", sans-serif',
            '&:hover': {
              backgroundColor: '#4d4d4d',
            },
          }}
        >
          Ok
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default FormatSeriesModal;
