import React, { useState, useEffect, forwardRef } from 'react';
import { Modal, Box, Button, Typography, ThemeProvider, createTheme } from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { Dayjs } from 'dayjs';

interface DateRangeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (range: { startDate: string; endDate: string }) => void;
  initialStartDate: string;
  initialEndDate: string;
}

const pickerTheme = createTheme({
  typography: {
    fontFamily: `'Century Gothic', sans-serif`,
    fontSize: 13,
  },
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        input: {
          fontSize: '13px',
          fontFamily: `'Century Gothic', sans-serif`,
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          fontSize: '13px',
          fontFamily: `'Century Gothic', sans-serif`,
        },
      },
    },
    MuiTypography: {
      styleOverrides: {
        root: {
          fontFamily: `'Century Gothic', sans-serif`,
          fontSize: '13px',
        },
      },
    },
  },
});

const DateRangeModal = forwardRef<HTMLDivElement, DateRangeModalProps>(({
  isOpen,
  onClose,
  onApply,
  initialStartDate,
  initialEndDate,
}, ref) => {
  const [startDate, setStartDate] = useState<Dayjs | null>(null);
  const [endDate, setEndDate] = useState<Dayjs | null>(null);
  const [minDate, setMinDate] = useState<Dayjs | null>(null);
  const [maxDate, setMaxDate] = useState<Dayjs | null>(null);

  useEffect(() => {
    if (isOpen) {
      const start = dayjs(initialStartDate);
      const end = dayjs(initialEndDate);
      setStartDate(start);
      setEndDate(end);
      setMinDate(start);
      setMaxDate(end);
    }
  }, [isOpen, initialStartDate, initialEndDate]);

  const handleApply = () => {
    if (startDate && endDate && startDate.isBefore(endDate)) {
      onApply({
        startDate: startDate.format(),
        endDate: endDate.format(),
      });
      onClose();
    } else {
      alert('Please select a valid date range (start date must be before end date).');
    }
  };

  return (
    <Modal open={isOpen} onClose={onClose}>
      <Box
        ref={ref}
        sx={{
          position: 'absolute',
          top: '30%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 350,
          bgcolor: 'background.paper',
          boxShadow: 24,
          p: 4,
          borderRadius: 2,
        }}
      >
        <ThemeProvider theme={pickerTheme}>
          <Typography variant="h6" gutterBottom>
            Select Date Range
          </Typography>

          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DateTimePicker
              label="Start Date"
              value={startDate}
              onChange={(newValue) => setStartDate(newValue)}
              minDateTime={minDate || undefined}
              maxDateTime={(endDate || maxDate) || undefined}
              sx={{
                mt: 2,
                mb: 2,
                width: '100%',
                '& .MuiOutlinedInput-root': {
                  borderRadius: '8px',
                },
              }}
              slotProps={{
                textField: {
                  size: "small",
                },
              }}
            />

            <DateTimePicker
              label="End Date"
              value={endDate}
              onChange={(newValue) => setEndDate(newValue)}
              minDateTime={(startDate || minDate) || undefined}
              maxDateTime={maxDate || undefined}
              sx={{
                mb: 3,
                width: '100%',
                '& .MuiOutlinedInput-root': {
                  borderRadius: '8px',
                },
              }}
              slotProps={{
                textField: {
                  size: "small",
                },
              }}
            />
          </LocalizationProvider>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
            <Button
              variant="contained"
              color="primary"
              onClick={handleApply}
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                px: 3,
              }}
            >
              Apply
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={onClose}
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                px: 3,
              }}
            >
              Cancel
            </Button>
          </Box>
        </ThemeProvider>
      </Box>
    </Modal>
  );
});

export default DateRangeModal;