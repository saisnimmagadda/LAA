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
  Select,
  MenuItem,
  InputLabel,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import './AddSeriesModal.css';

interface Legend {
  value: string;
  label?: string;
}

interface SeriesConfig {
  objectType: string;
  objectName: string;
  property: string;
  newPane: boolean;
  rightAxis: boolean;
}

interface AddSeriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (config: SeriesConfig) => void;
  availableLegends?: Legend[];
}

const AddSeriesModal: React.FC<AddSeriesModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  availableLegends = []
}) => {
  const [seriesConfig, setSeriesConfig] = useState<SeriesConfig>({
    objectType: 'instrument',
    objectName: availableLegends[0]?.value || '',
    property: 'Value',
    newPane: false,
    rightAxis: false,
  });

  const objectTypes = [
    { value: 'instrument', label: 'Instrument' },
    { value: 'calculation', label: 'Calculation' },
    { value: 'signal', label: 'Signal' },
  ];

  const properties = [
    { value: 'Value', label: 'Value' },
    { value: 'Status', label: 'Status' },
  ];

  const handleAdd = () => {
    onAdd(seriesConfig);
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
          Add New Series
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
      <DialogContent sx={{ mt: 2 }}>
        <Box sx={{ p: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormControl fullWidth>
            <InputLabel id="object-type-label" sx={{
              fontFamily: '"Century Gothic", sans-serif',
              color: '#666666'
            }}>
              Object Type
            </InputLabel>
            <Select
              labelId="object-type-label"
              value={seriesConfig.objectType}
              label="Object Type"
              onChange={(e) => setSeriesConfig({ ...seriesConfig, objectType: e.target.value })}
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
              {objectTypes.map((type) => (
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
            <InputLabel id="object-name-label" sx={{
              fontFamily: '"Century Gothic", sans-serif',
              color: '#666666'
            }}>
              Object Name
            </InputLabel>
            <Select
              labelId="object-name-label"
              value={seriesConfig.objectName}
              label="Object Name"
              onChange={(e) => setSeriesConfig({ ...seriesConfig, objectName: e.target.value })}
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
              {availableLegends.map((legend) => (
                <MenuItem
                  key={legend.value}
                  value={legend.value}
                  sx={{ fontFamily: '"Century Gothic", sans-serif' }}
                >
                  {legend.label || legend.value}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth>
            <InputLabel id="property-label" sx={{
              fontFamily: '"Century Gothic", sans-serif',
              color: '#666666'
            }}>
              Property
            </InputLabel>
            <Select
              labelId="property-label"
              value={seriesConfig.property}
              label="Property"
              onChange={(e) => setSeriesConfig({ ...seriesConfig, property: e.target.value })}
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
              {properties.map((prop) => (
                <MenuItem
                  key={prop.value}
                  value={prop.value}
                  sx={{ fontFamily: '"Century Gothic", sans-serif' }}
                >
                  {prop.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={{ display: 'flex', gap: 3, mt: 1 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={seriesConfig.newPane}
                  onChange={(e) => setSeriesConfig({ ...seriesConfig, newPane: e.target.checked })}
                  sx={{
                    color: '#666666',
                    '&.Mui-checked': {
                      color: '#666666',
                    },
                  }}
                />
              }
              label="New Pane"
              sx={{
                fontFamily: '"Century Gothic", sans-serif',
                color: '#666666',
              }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={seriesConfig.rightAxis}
                  onChange={(e) => setSeriesConfig({ ...seriesConfig, rightAxis: e.target.checked })}
                  sx={{
                    color: '#666666',
                    '&.Mui-checked': {
                      color: '#666666',
                    },
                  }}
                />
              }
              label="Right Axis"
              sx={{
                fontFamily: '"Century Gothic", sans-serif',
                color: '#666666',
              }}
            />
          </Box>
        </Box>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ p: 2, justifyContent: 'flex-end' }}>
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
          onClick={handleAdd}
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
          Add Series
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddSeriesModal;
