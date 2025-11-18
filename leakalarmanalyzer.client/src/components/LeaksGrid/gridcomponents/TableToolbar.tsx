import React from 'react';
import { Box, Button, TextField, InputAdornment, IconButton, Tooltip } from '@mui/material';
import GetAppIcon from '@mui/icons-material/GetApp';
import SearchIcon from '@mui/icons-material/Search';
import FilterListIcon from '@mui/icons-material/FilterList';
import ClearIcon from '@mui/icons-material/Clear';

interface TableToolbarProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
    onExportExcel: () => void;
    onExportCSV: () => void;
    onToggleFilters?: () => void;
    showFilters?: boolean;
}

const TableToolbar: React.FC<TableToolbarProps> = ({
    searchQuery,
    onSearchChange,
    onExportExcel,
    onExportCSV,
    onToggleFilters,
    showFilters = false
}) => {
    return (
        <Box sx={{
            px: 0,
            py: 1.25,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #e5e7eb',
            mx: 2,
            flexShrink: 0,
            height: 56,
            gap: 1.5,
        }}>
            {/* Export group */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Tooltip title="Export to Excel (.xlsx)">
                    <Button
                        variant="contained"
                        startIcon={<GetAppIcon sx={{ fontSize: 16 }} />}
                        onClick={onExportExcel}
                        sx={{
                            bgcolor: '#16a34a',
                            '&:hover': { bgcolor: '#15803d' },
                            boxShadow: 'none',
                            textTransform: 'none',
                            height: 32,
                            minWidth: 96,
                            borderRadius: 999,
                            px: 1.5,
                            fontFamily: 'Century Gothic',
                            fontSize: 13,
                        }}
                    >
                        Excel
                    </Button>
                </Tooltip>
                <Tooltip title="Export to CSV (.csv)">
                    <Button
                        variant="contained"
                        startIcon={<GetAppIcon sx={{ fontSize: 16 }} />}
                        onClick={onExportCSV}
                        sx={{
                            bgcolor: '#f59e0b',
                            color: '#111827',
                            '&:hover': { bgcolor: '#d97706' },
                            boxShadow: 'none',
                            textTransform: 'none',
                            height: 32,
                            minWidth: 88,
                            borderRadius: 999,
                            px: 1.5,
                            fontFamily: 'Century Gothic',
                            fontSize: 13,
                        }}
                    >
                        CSV
                    </Button>
                </Tooltip>
            </Box>

            {/* Search + filters */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 240 }}>
                    <TextField
                        placeholder="Search…"
                        variant="outlined"
                        fullWidth
                        size="small"
                        value={searchQuery}
                        onChange={(e) => onSearchChange(e.target.value)}
                        sx={{
                            '& .MuiOutlinedInput-root': {
                                height: 34,
                                bgcolor: '#fff',
                                borderRadius: 999,
                                '& fieldset': { borderColor: '#e5e7eb' },
                                '&:hover fieldset': { borderColor: '#d1d5db' },
                                '&.Mui-focused fieldset': { borderColor: '#93c5fd' },
                                pl: 1,
                            },
                            '& .MuiInputBase-input': {
                                padding: '0 6px',
                                fontFamily: 'Century Gothic',
                                fontSize: 13,
                                color: '#111827',
                            },
                        }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon sx={{ color: '#6b7280', fontSize: 18 }} />
                                </InputAdornment>
                            ),
                            endAdornment: (
                                searchQuery ? (
                                    <InputAdornment position="end">
                                        <IconButton aria-label="Clear search" onClick={() => onSearchChange('')} size="small">
                                            <ClearIcon sx={{ fontSize: 16 }} />
                                        </IconButton>
                                    </InputAdornment>
                                ) : undefined
                            )
                        }}
                    />
                </Box>

                {onToggleFilters && (
                    <Tooltip title={showFilters ? 'Hide Filters' : 'Show Filters'}>
                        <IconButton
                            onClick={onToggleFilters}
                            sx={{
                                bgcolor: showFilters ? '#1f2937' : '#f3f4f6',
                                color: showFilters ? '#fff' : '#374151',
                                border: '1px solid #e5e7eb',
                                '&:hover': { bgcolor: showFilters ? '#111827' : '#e5e7eb' },
                                width: 34,
                                height: 34,
                                borderRadius: 999,
                            }}
                        >
                            <FilterListIcon sx={{ fontSize: 18 }} />
                        </IconButton>
                    </Tooltip>
                )}
            </Box>
        </Box>
    );
};

export default TableToolbar; 