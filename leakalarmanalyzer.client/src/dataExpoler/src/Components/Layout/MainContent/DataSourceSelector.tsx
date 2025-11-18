import React, { memo } from 'react';
import { FormControl, Select, MenuItem, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import type { DataSourceSelectorProps } from './types';

/**
 * DataSourceSelector component for selecting data source types
 * 
 * This component provides a dropdown interface for selecting from available
 * data sources and notifies parent components of selection changes.
 * 
 * @param props - DataSourceSelector component props
 * @returns JSX.Element
 */
const DataSourceSelector: React.FC<DataSourceSelectorProps> = memo(({
  selectedSourceKey,
  dataSources,
  onSourceChange,
  disabled = false
}) => {
  /**
   * Handles data source selection change
   * @param value - Selected data source key
   */
  const handleSourceChange = (value: string): void => {
    onSourceChange(value);
  };

  return (
    <FormControl fullWidth className="form-control-container">
      <Typography className="label">Datasource</Typography>
      <Select
        value={selectedSourceKey}
        onChange={(e) => handleSourceChange(e.target.value)}
        displayEmpty
        disabled={disabled}
        className="dropdown"
        IconComponent={KeyboardArrowDownIcon}
        MenuProps={{
          PaperProps: {
            sx: {
              backgroundColor: '#FFFFFF !important',
              borderRadius: '8px',
              border: '1px solid #808080 !important',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              marginTop: '0px',
              padding: 0,
              '& .MuiList-padding': {
                padding: 0,
                backgroundColor: '#FFFFFF !important'
              },
              '& .MuiMenuItem-root': {
                fontSize: '13px',
                fontFamily: '"Century Gothic", sans-serif',
                minHeight: '32px',
                padding: '6px 16px',
                backgroundColor: '#FFFFFF !important',
                '&:hover': {
                  backgroundColor: '#767676 !important',
                  color: '#FFFFFF'
                }
              }
            }
          }
        }}
        sx={{
          '& .MuiSelect-select': {
            padding: '6px 32px 6px 12px',
          },
          '& .MuiOutlinedInput-notchedOutline': {
            border: '1px solid #E0E0E0',
            borderRadius: '4px'
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            border: '2px solid #3e3d45',
            borderRadius: '4px'
          }
        }}
        aria-label="Select data source type"
      >
        {dataSources.map((item) => (
          <MenuItem key={item.key} value={item.key}>
            {item.key}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
});

DataSourceSelector.displayName = 'DataSourceSelector';

export default DataSourceSelector; 