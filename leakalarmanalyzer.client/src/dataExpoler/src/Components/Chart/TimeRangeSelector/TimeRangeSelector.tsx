import React, { useState, useRef, useEffect } from 'react';
import { Select, MenuItem, FormControl } from '@mui/material';
import type { SelectChangeEvent } from '@mui/material';
import './TimeRangeSelector.css';

// Calendar icon component
const CalendarIcon: React.FC = () => (
  <svg 
    width="16" 
    height="16" 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2" 
    strokeLinecap="round" 
    strokeLinejoin="round"
    style={{ marginRight: '6px' }}
  >
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
    <line x1="16" y1="2" x2="16" y2="6"></line>
    <line x1="8" y1="2" x2="8" y2="6"></line>
    <line x1="3" y1="10" x2="21" y2="10"></line>
  </svg>
);

export interface TimeRangeOption {
  label: string;
  value: string;
  count?: number;
  step?: string;
  stepmode?: string;
}

export interface TimeRangeSelectorProps {
  options: TimeRangeOption[];
  selectedValue: string;
  onSelect: (value: string) => void;
  onChooseClick?: () => void;
  className?: string;
  customizationSettings?: {
    fontFamily?: string;
    deskForeground?: string;
  };
  windowLayout?: 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants';
  isExactMatch?: boolean; // New prop to indicate if current zoom matches any predefined range
}

const TimeRangeSelector: React.FC<TimeRangeSelectorProps> = ({
  options,
  selectedValue,
  onSelect,
  onChooseClick,
  className = '',
  customizationSettings,
  windowLayout = 'single',
  isExactMatch = true, // Default to true to maintain backward compatibility
}) => {
  const [isDropdown, setIsDropdown] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Determine if we should use dropdown mode based on window layout and container width
  useEffect(() => {
    const checkWidth = () => {
      if (!containerRef.current) return;
      
      const containerWidth = containerRef.current.offsetWidth;
      const isNarrowLayout = windowLayout === 'dualVertical' || windowLayout === 'quadrants';
      const shouldUseDropdown = isNarrowLayout && containerWidth < 400;
      
      setIsDropdown(shouldUseDropdown);
    };

    checkWidth();
    
    // Add resize observer to monitor container width changes
    const resizeObserver = new ResizeObserver(checkWidth);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [windowLayout]);

  const handleDropdownChange = (event: SelectChangeEvent<string>) => {
    onSelect(event.target.value);
  };

  if (isDropdown) {
    return (
      <div className={`time-range-selector-container ${className}`} ref={containerRef}>
        <div className="time-range-dropdown">
          <FormControl size="small" sx={{ minWidth: 80 }}>
            <Select
              value={selectedValue}
              onChange={handleDropdownChange}
              displayEmpty
              sx={{
                fontFamily: customizationSettings?.fontFamily || 'Century Gothic',
                fontSize: '12px',
                color: customizationSettings?.deskForeground || '#000000',
                '& .MuiSelect-select': {
                  padding: '6px 12px',
                },
                '& .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#e0e0e0',
                },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#d0d0d0',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#66d67a',
                },
              }}
            >
              {options.map((option) => (
                <MenuItem 
                  key={option.value} 
                  value={option.value}
                  sx={{
                    fontFamily: customizationSettings?.fontFamily || 'Century Gothic',
                    fontSize: '12px',
                  }}
                >
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {onChooseClick && (
            <button
              onClick={onChooseClick}
              className="choose-button-dropdown"
              style={{
                fontFamily: customizationSettings?.fontFamily || 'Century Gothic',
                color: customizationSettings?.deskForeground || '#000000',
              }}
            >
              <CalendarIcon />
              CHOOSE
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`time-range-selector-container ${className}`} ref={containerRef}>
      <div className="time-range-selector">
        {options.map((option) => (
          <button
            key={option.value}
            className={`time-range-button ${selectedValue === option.value && isExactMatch ? 'selected' : ''} ${selectedValue === option.value && !isExactMatch ? 'partial-match' : ''}`}
            onClick={() => onSelect(option.value)}
            type="button"
            title={selectedValue === option.value && !isExactMatch ? 'Current zoom does not exactly match this duration' : ''}
          >
            {option.label}
          </button>
        ))}
      </div>
      {onChooseClick && (
        <button
          onClick={onChooseClick}
          className="choose-button"
          style={{
            fontFamily: 'Century Gothic',
            color: '#000000',
          }}
        >
          <CalendarIcon />
          CHOOSE
        </button>
      )}
    </div>
  );
};

export default TimeRangeSelector; 