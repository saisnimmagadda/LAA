import React, { memo } from 'react';
import { FormControl, Select, MenuItem, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import type { ModelSelectorProps } from './types';

/**
 * ModelSelector component for selecting models from data sources
 * 
 * This component provides a dropdown interface for selecting from available
 * models for non-file based data sources (e.g., THROPT, databases, APIs).
 * 
 * @param props - ModelSelector component props
 * @returns JSX.Element
 */
const ModelSelector: React.FC<ModelSelectorProps> = memo(({
  selectedModel,
  models,
  onModelChange,
  disabled = false
}) => {
  /**
   * Handles model selection change
   * @param value - Selected model name
   */
  const handleModelChange = (value: string): void => {
    onModelChange(value);
  };

  /**
   * Renders placeholder text when no model is selected
   * @returns JSX.Element
   */
  const renderPlaceholder = (): JSX.Element => (
    <span style={{ 
      color: '#999', 
      fontSize: '13px', 
      fontFamily: '"Century Gothic", sans-serif' 
    }}>
      {models.length === 0 ? 'No models available' : 'Select a model'}
    </span>
  );

  return (
    <FormControl fullWidth className="form-control-container">
      <Typography className="label">Model</Typography>
      <Select
        value={selectedModel}
        onChange={(e) => handleModelChange(e.target.value)}
        displayEmpty
        disabled={disabled || models.length === 0}
        className="dropdown"
        IconComponent={KeyboardArrowDownIcon}
        renderValue={(value) => {
          if (!value) {
            return renderPlaceholder();
          }
          return value;
        }}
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
              },
              '& .no-models-text': {
                fontSize: '13px',
                fontFamily: '"Century Gothic", sans-serif',
                color: '#999',
                fontStyle: 'italic',
                cursor: 'default',
                '&:hover': {
                  backgroundColor: '#FFFFFF !important',
                  color: '#999 !important'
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
        aria-label="Select model"
      >
        {models.length === 0 ? (
          <MenuItem 
            disabled 
            className="no-models-text"
            sx={{
              cursor: 'default !important',
              '&.Mui-disabled': {
                opacity: '1 !important',
                color: '#999 !important'
              }
            }}
          >
            No models available
          </MenuItem>
        ) : (
          models.map((model) => (
            <MenuItem key={model} value={model}>
              {model}
            </MenuItem>
          ))
        )}
      </Select>
    </FormControl>
  );
});

ModelSelector.displayName = 'ModelSelector';

export default ModelSelector; 