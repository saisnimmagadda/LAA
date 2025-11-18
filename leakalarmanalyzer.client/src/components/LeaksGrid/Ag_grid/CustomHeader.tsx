import React, { useState, useCallback, useEffect } from 'react';
import { 
    Box, 
    IconButton, 
    Menu, 
    MenuItem, 
    ListItemText,
    TextField,
    Checkbox,
    Typography,
    List,
    ListItem,
    ListItemButton,
    Tabs,
    Tab,
    Button
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import { 
    ArrowUpward, 
    ArrowDownward, 
    FilterAltOutlined as FilterIcon,
    Search as SearchIcon,
    Check as CheckIcon
} from '@mui/icons-material';
import type { IHeaderParams } from 'ag-grid-community';

const CustomHeader: React.FC<IHeaderParams> = (props) => {
    const [sort, setSort] = useState(props.column.getSort());
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const [isFilterActive, setIsFilterActive] = useState(props.column.isFilterActive());
    const [searchValue, setSearchValue] = useState('');
    const [selectedValues, setSelectedValues] = useState<Set<string>>(new Set());
    const [columnValues, setColumnValues] = useState<string[]>([]);
    const [filteredValues, setFilteredValues] = useState<string[]>([]);
    const [isHovered, setIsHovered] = useState(false);
    
    // Filter type and tab states
    const [filterType, setFilterType] = useState<'text' | 'number' | 'date'>('text');
    const [tabValue, setTabValue] = useState(0);
    
    // Number range states
    const [minValue, setMinValue] = useState<number>(0);
    const [maxValue, setMaxValue] = useState<number>(100);
    const [numberRange, setNumberRange] = useState<number[]>([0, 100]);
    
    // Date range states
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');
    const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
    
    // Helper function to safely create dayjs objects
    const safeDayjs = (date: string | null) => {
        if (!date) return null;
        try {
            const parsed = dayjs(date);
            return parsed.isValid() ? parsed : null;
        } catch (error) {
            console.error('Error parsing date:', error);
            return null;
        }
    };
    
    const open = Boolean(anchorEl);

    // Auto-apply removed per request; filters apply only when pressing Apply

    // Helper: apply filter model for a specific column id (defaults to current column)
    const applyFilterModelForThisColumn = useCallback((modelEntry: any | null, targetColId?: string) => {
        const colId = targetColId ?? props.column.getColId();
        const currentModel = { ...(props.api.getFilterModel() || {}) } as Record<string, any>;
        if (modelEntry == null) {
            delete currentModel[colId];
        } else {
            currentModel[colId] = modelEntry;
        }
        props.api.setFilterModel(currentModel);
    }, [props.api, props.column]);

    // Helper: build filter model entry for multi-selected values
    const buildModelFromSelected = useCallback((values: Set<string>) => {
        if (values.size === 0) return null;
        if (filterType === 'text') {
            // Special handling: boolean-like 0/1 fields (e.g., isAnalyzed)
            const field = props.column.getColDef().field;
            if (field === 'isAnalyzed') {
                // Map human labels to underlying values
                const desired = new Set(Array.from(values).map(v => {
                    const val = String(v).toLowerCase();
                    if (val === 'enabled' || val === '1' || val === 'true' || val === 'yes') return '1';
                    if (val === 'disabled' || val === '0' || val === 'false' || val === 'no') return '0';
                    return val;
                }));
                return {
                    filterType: 'text',
                    operator: 'OR',
                    conditions: Array.from(desired).map(v => ({ type: 'equals', filter: v }))
                };
            }
            return {
                filterType: 'text',
                operator: 'OR',
                conditions: Array.from(values).map(v => ({ type: 'equals', filter: v }))
            };
        }
        if (filterType === 'number') {
            // For numeric columns, values in the list might be formatted strings (e.g., "5.2 L/min").
            // We compare using equals on parsed numbers which correspond to filterValueGetter in the column.
            const numericConditions = Array.from(values)
                .map(v => parseFloat(String(v).split(' ')[0]))
                .filter(v => !isNaN(v))
                .map(num => ({ type: 'equals', filter: num }));
            if (numericConditions.length === 0) return null;
            return {
                filterType: 'number',
                operator: 'OR',
                conditions: numericConditions
            };
        }
        if (filterType === 'date') {
            // For dates, convert formatted display dates back to ISO format for filtering
            const dateConditions = Array.from(values)
                .map(v => {
                    // Convert MM/DD/YYYY back to YYYY-MM-DD for filtering
                    const date = new Date(String(v));
                    if (!isNaN(date.getTime())) {
                        return date.toISOString().split('T')[0];
                    }
                    return String(v);
                })
                .filter(v => v)
                .map(v => ({ type: 'equals', dateFrom: v }));
            if (dateConditions.length === 0) return null;
            return {
                filterType: 'date',
                operator: 'OR',
                conditions: dateConditions
            };
        }
        return null;
    }, [filterType]);

    const onSortRequested = useCallback((order: 'asc' | 'desc' | null, event: React.MouseEvent) => {
        props.setSort(order, event.shiftKey);
    }, [props]);

    const handleSort = (event: React.MouseEvent) => {
        const currentSort = props.column.getSort();
        let nextSort: 'asc' | 'desc' | null = null;
        if (currentSort === null) {
            nextSort = 'asc';
        } else if (currentSort === 'asc') {
            nextSort = 'desc';
        }
        onSortRequested(nextSort, event);
    };
    
    useEffect(() => {
        const onSortChanged = () => setSort(props.column.getSort());
        const onFilterChanged = () => setIsFilterActive(props.column.isFilterActive());

        props.column.addEventListener('sortChanged', onSortChanged);
        props.column.addEventListener('filterChanged', onFilterChanged);
        
        return () => {
            props.column.removeEventListener('sortChanged', onSortChanged);
            props.column.removeEventListener('filterChanged', onFilterChanged);
        };
    }, [props.column]);

    // Get column values and detect filter type
    const getColumnValues = useCallback(() => {
        const values = new Set<string>();
        const fieldName = props.column.getColDef().field;
        const columnFilter = props.column.getColDef().filter;
        const columnName = props.column.getColDef().headerName;
        let detectedType: 'text' | 'number' | 'date' = 'text';
        let numericValues: number[] = [];
        let dateValues: Date[] = [];
        
        // Special handling for Actions column
        if (columnName === 'Actions') {
            const actionValues = ['Analyze', 'Report', 'Trends'];
            setFilterType('text');
            setColumnValues(actionValues);
            setFilteredValues(actionValues);
            return;
        }
        
        // Detect filter type from column definition
        if (columnFilter === 'agNumberColumnFilter') {
            detectedType = 'number';
        } else if (columnFilter === 'agDateColumnFilter') {
            detectedType = 'date';
        } else {
            detectedType = 'text';
        }
        
        if (fieldName) {
            props.api.forEachNode((node) => {
                const value = node.data?.[fieldName];
                if (value !== null && value !== undefined && value !== '') {
                    // For date columns, format the display value properly
                    if (detectedType === 'date') {
                        const dateValue = new Date(value);
                        if (!isNaN(dateValue.getTime())) {
                            // Store both formatted display date and ISO date for filtering
                            const formattedDate = dateValue.toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit'
                            });
                            const isoDate = dateValue.toISOString().split('T')[0]; // YYYY-MM-DD format
                            values.add(formattedDate);
                            dateValues.push(dateValue);
                        }
                    } else {
                        values.add(String(value));
                    }
                    
                    // Collect numeric values for range calculation
                    if (detectedType === 'number') {
                        const numValue = parseFloat(String(value).split(' ')[0]); // Handle "5.2 L/min" format
                        if (!isNaN(numValue)) {
                            numericValues.push(numValue);
                        }
                    }
                }
            });
        }
        
        // Set up ranges for numeric columns
        if (detectedType === 'number' && numericValues.length > 0) {
            const min = Math.min(...numericValues);
            const max = Math.max(...numericValues);
            setMinValue(min);
            setMaxValue(max);
            setNumberRange([min, max]);
        }
        
        // Set up ranges for date columns
        if (detectedType === 'date' && dateValues.length > 0) {
            const minDate = new Date(Math.min(...dateValues.map(d => d.getTime())));
            const maxDate = new Date(Math.max(...dateValues.map(d => d.getTime())));
            setStartDate(dayjs(minDate).format('YYYY-MM-DD'));
            setEndDate(dayjs(maxDate).format('YYYY-MM-DD'));
        }
        
        setFilterType(detectedType);
        const sortedValues = Array.from(values).sort();
        setColumnValues(sortedValues);
        setFilteredValues(sortedValues);
    }, [props.api, props.column]);
    
    const showFilterMenu = (event: React.MouseEvent<HTMLElement>) => {
        setAnchorEl(event.currentTarget);
        getColumnValues();
    };

    const handleClose = () => {
        setAnchorEl(null);
        setSearchValue('');
    };

    const handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const value = event.target.value.toLowerCase();
        setSearchValue(value);
        
        if (value === '') {
            setFilteredValues(columnValues);
        } else {
            const filtered = columnValues.filter(item => 
                item.toLowerCase().includes(value)
            );
            setFilteredValues(filtered);
        }
    };

    const handleValueToggle = (value: string) => {
        const newSelected = new Set(selectedValues);
        if (newSelected.has(value)) {
            newSelected.delete(value);
        } else {
            newSelected.add(value);
        }
        setSelectedValues(newSelected);
        
        // Build and apply filter model based on multi-selected values
        const colName = props.column.getColDef().headerName;
        if (colName === 'Actions') {
            // Map Actions selections to isAnalyzed: Analyze -> 0, Report -> 1, Trends -> 1
            const selected = Array.from(newSelected);
            if (selected.length === 0) {
                // none -> clear isAnalyzed filter
                applyFilterModelForThisColumn(null, 'isAnalyzed');
            } else if (selected.length === 3) {
                // all selected -> clear filter (show all)
                applyFilterModelForThisColumn(null, 'isAnalyzed');
            } else {
                // specific selections
                const hasAnalyze = selected.includes('Analyze');
                const hasReport = selected.includes('Report');
                const hasTrends = selected.includes('Trends');
                
                if (hasAnalyze && !hasReport && !hasTrends) {
                    // Only Analyze selected -> show non-analyzed (0)
                    applyFilterModelForThisColumn({
                        filterType: 'text',
                        type: 'equals',
                        filter: '0'
                    }, 'isAnalyzed');
                } else if ((hasReport || hasTrends) && !hasAnalyze) {
                    // Only Report/Trends selected -> show analyzed (1)
                    applyFilterModelForThisColumn({
                        filterType: 'text',
                        type: 'equals',
                        filter: '1'
                    }, 'isAnalyzed');
                } else {
                    // Mixed selection -> show all
                    applyFilterModelForThisColumn(null, 'isAnalyzed');
                }
            }
        } else if (colName === 'Start Time' || colName === 'End Time') {
            // Special handling for date columns
            if (newSelected.size === 0) {
                applyFilterModelForThisColumn(null);
            } else {
                // Convert selected display dates back to ISO format for filtering
                const selectedDates = Array.from(newSelected).map(dateStr => {
                    // Convert MM/DD/YYYY back to YYYY-MM-DD for filtering
                    const date = new Date(dateStr);
                    if (!isNaN(date.getTime())) {
                        return date.toISOString().split('T')[0];
                    }
                    return dateStr;
                });
                
                if (selectedDates.length === 0) {
                    applyFilterModelForThisColumn(null);
                } else {
                    applyFilterModelForThisColumn({
                        filterType: 'date',
                        operator: 'OR',
                        conditions: selectedDates.map(date => ({ type: 'equals', dateFrom: date }))
                    });
                }
            }
        } else {
            const modelEntry = buildModelFromSelected(newSelected);
            applyFilterModelForThisColumn(modelEntry);
        }
    };

    const handleSelectAll = () => {
        const colName = props.column.getColDef().headerName;
        if (colName === 'Actions') {
            // Toggle-all for Actions
            if (selectedValues.size === filteredValues.length) {
                setSelectedValues(new Set());
                applyFilterModelForThisColumn(null, 'isAnalyzed');
            } else {
                const newSelection = new Set(filteredValues);
                setSelectedValues(newSelection);
                // all selected -> clear filter (show all)
                applyFilterModelForThisColumn(null, 'isAnalyzed');
            }
        } else {
            if (selectedValues.size === filteredValues.length) {
                setSelectedValues(new Set());
                applyFilterModelForThisColumn(null);
            } else {
                const newSelection = new Set(filteredValues);
                setSelectedValues(newSelection);
                const modelEntry = buildModelFromSelected(newSelection);
                applyFilterModelForThisColumn(modelEntry);
            }
        }
    };

    // Enhanced select all options were removed in the simplified header design



    const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
        setTabValue(newValue);
    };

    // Apply number range filter
    const handleApplyNumberFilter = () => {
        const [min, max] = numberRange;
        const hasMin = Number.isFinite(min);
        const hasMax = Number.isFinite(max);

        if (hasMin && hasMax) {
            applyFilterModelForThisColumn({
                filterType: 'number',
                type: 'inRange',
                filter: min,
                filterTo: max
            });
            return;
        }

        if (hasMin && !hasMax) {
            applyFilterModelForThisColumn({
                filterType: 'number',
                type: 'greaterThan',
                filter: min
            });
            return;
        }

        if (!hasMin && hasMax) {
            applyFilterModelForThisColumn({
                filterType: 'number',
                type: 'lessThan',
                filter: max
            });
            return;
        }

        // Neither bound provided -> clear
        applyFilterModelForThisColumn(null);
    };

    // Apply date range filter
    const handleApplyDateFilter = () => {
        const hasStart = Boolean(startDate);
        const hasEnd = Boolean(endDate);

        if (hasStart && hasEnd) {
            // Ensure start date is before end date
            const start = new Date(startDate);
            const end = new Date(endDate);
            if (start > end) {
                alert('Start date must be before end date');
                return;
            }
            
            applyFilterModelForThisColumn({
                filterType: 'date',
                type: 'inRange',
                dateFrom: startDate,
                dateTo: endDate
            });
            return;
        }

        if (hasStart && !hasEnd) {
            applyFilterModelForThisColumn({
                filterType: 'date',
                type: 'greaterThan',
                dateFrom: startDate
            });
            return;
        }

        if (!hasStart && hasEnd) {
            applyFilterModelForThisColumn({
                filterType: 'date',
                type: 'lessThan',
                dateFrom: endDate
            });
            return;
        }

        // Neither date provided -> clear
        applyFilterModelForThisColumn(null);
    };

    // Auto-apply removed; use explicit Apply buttons

    // Date picker handlers removed; DatePicker manages its own dialogs

    // Clear filter action
    const handleClearFilter = () => {
        setSelectedValues(new Set());
        setNumberRange([minValue, maxValue]);
        setStartDate('');
        setEndDate('');
        setSearchValue('');
        applyFilterModelForThisColumn(null);
    };

    // Quick date range helper
    const applyQuickDateRange = (days: number) => {
        const end = new Date();
        const start = new Date();
        if (days === 0) {
            // Today
            // keep start = end = today
        } else {
            start.setDate(end.getDate() - days);
        }
        const startStr = start.toISOString().split('T')[0];
        const endStr = end.toISOString().split('T')[0];
        setStartDate(startStr);
        setEndDate(endStr);
        const filterModel = {
            filterType: 'date',
            type: 'inRange',
            dateFrom: startStr,
            dateTo: endStr
        };
        applyFilterModelForThisColumn(filterModel);
    };

    return (
        <Box 
            sx={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between', 
                width: '100%', 
                height: '100%',
                padding: '0 8px'
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Column Title with Sort */}
            <Box 
                onClick={handleSort} 
                sx={{ 
                    cursor: 'pointer', 
                    flexGrow: 1, 
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 1,
                    textAlign: 'center'
                }}
            >
                <span style={{ textAlign: 'center' }}>{props.displayName}</span>
                {props.enableSorting && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        {sort === 'asc' && <ArrowUpward sx={{ fontSize: 14 }} />}
                        {sort === 'desc' && <ArrowDownward sx={{ fontSize: 14 }} />}
                        {!sort && <ArrowUpward sx={{ fontSize: 14, opacity: 0.3 }} />}
                    </Box>
                )}
            </Box>

            {/* Filter Icon - Show on Hover */}
            <IconButton 
                onClick={showFilterMenu} 
                size="small" 
                sx={{ 
                    color: isFilterActive ? '#FFD700' : '#fff',
                    opacity: isHovered || isFilterActive ? 1 : 0,
                    transition: 'opacity 0.2s ease-in-out',
                    '&:hover': {
                        backgroundColor: 'rgba(255, 255, 255, 0.1)'
                    }
                }}
            >
                <FilterIcon fontSize="small" />
            </IconButton>

            {/* Enhanced Filter Menu with Tabs */}
            <Menu
                anchorEl={anchorEl}
                open={open}
                onClose={handleClose}
                PaperProps={{
                    sx: {
                        minWidth: 240,
                        maxHeight: 350,
                        borderRadius: 1,
                        overflow: 'hidden',
                        backgroundColor: '#f7f7f7',
                        '& .MuiMenuItem-root': {
                            fontSize: '10px',
                            fontFamily: 'Century Gothic',
                            py: 0.2,
                            minHeight: 24
                        }
                    }
                }}
                transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
            >
                {/* Header */}
                <Box sx={{ 
                    p: 0, 
                    background: 'transparent',
                    color: '#000'
                }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '11px', m: 0, p: 0, color: '#000', textAlign: 'center', width: '100%' }}>
                        Filter: {props.displayName}
                    </Typography>
                </Box>

                {/* Filter Type Tabs */}
                <Tabs 
                    value={tabValue} 
                    onChange={handleTabChange}
                    sx={{ 
                        borderBottom: '1px solid #e0e0e0',
                        '& .MuiTab-root': {
                            fontSize: '10px',
                            fontFamily: 'Century Gothic',
                            minHeight: 10,
                            color: '#333',
                            textTransform: 'none',
                            border: 'none',
                            outline: 'none',
                            fontWeight: 500,
                            '&.Mui-selected': {
                                color: '#333',
                                backgroundColor: 'transparent',
                                border: 'none',
                                outline: 'none',
                                fontWeight: 600
                            },
                            '&:hover': {
                                backgroundColor: 'rgba(0,0,0,0.03)',
                                border: 'none',
                                outline: 'none',
                                color: '#000'
                            },
                            '&:focus': {
                                border: 'none',
                                outline: 'none'
                            },
                            '&:active': {
                                border: 'none',
                                outline: 'none'
                            }
                        },
                        '& .MuiTabs-indicator': {
                            backgroundColor: '#bbb',
                            height: '1px'
                        },
                        '& .MuiTabs-root': {
                            border: 'none',
                            outline: 'none'
                        }
                    }}
                >
                    <Tab  label="Values" />
                    {filterType === 'number' && <Tab  label="Number Range" />}
                    {filterType === 'date' && <Tab  label="Date Range" />}
                </Tabs>

                {/* Tab Content */}
                <Box sx={{ minHeight: 120, maxHeight: 180, overflow: 'auto', p: 0.5 }}>
                    {/* Values Tab */}
                    {tabValue === 0 && (
                        <Box>
                            {/* Header for Values tab */}
                            {filterType === 'date' && (
                                <Typography variant="body2" sx={{ mb: 0.5, fontWeight: 600, fontSize: '10px', color: '#1976d2', textAlign: 'center' }}>
                                    📅 Select Specific Dates
                                </Typography>
                            )}
                            {/* Search */}
                            <Box sx={{ p: 0.5 }}>
                                <TextField
                                    size="small"
                                    fullWidth
                                    placeholder="Search values..."
                                    value={searchValue}
                                    onChange={handleSearchChange}
                                    InputProps={{
                                        startAdornment: <SearchIcon sx={{ mr: 0.2, color: '#666', fontSize: 12 }} />,
                                        sx: { fontSize: '10px' }
                                    }}
                                    sx={{
                                        '& .MuiInputBase-input': {
                                            fontSize: '10px',
                                            py: 0.1,
                                            px: 0.5
                                        },
                                        '& .MuiInputLabel-root': {
                                            fontSize: '10px',
                                            lineHeight: 1
                                        }
                                    }}
                                />
                            </Box>

                            {/* Actions */}
                            <Box sx={{ 
                                p: 0.5, 
                                display: 'flex', 
                                flexDirection: 'column',
                                gap: 0.5,
                                borderTop: '1px solid #e0e0e0',
                                borderBottom: '1px solid #e0e0e0',
                                backgroundColor: '#eee'
                            }}>
                                {/* Check All Button */}
                                <MenuItem 
                                    onClick={handleSelectAll}
                                    sx={{
                                        borderRadius: 0.3,
                                        backgroundColor: selectedValues.size === filteredValues.length && filteredValues.length > 0 
                                            ? 'rgba(76, 175, 80, 0.1)' 
                                            : 'transparent',
                                        '&:hover': {
                                            backgroundColor: 'rgba(76, 175, 80, 0.1)'
                                        }
                                    }}
                                >
                                    <Checkbox
                                        checked={selectedValues.size === filteredValues.length && filteredValues.length > 0}
                                        size="small"
                                        sx={{ mr: 0.3, '& .MuiSvgIcon-root': { fontSize: 14 } }}
                                    />
                                    <ListItemText 
                                        primary="Check All"
                                        primaryTypographyProps={{
                                            fontSize: '10px',
                                            fontWeight: 500,
                                            color: selectedValues.size === filteredValues.length && filteredValues.length > 0 
                                                ? '#4CAF50' 
                                                : 'inherit'
                                            }}
                                        />
                                </MenuItem>
                            </Box>

                            {/* Values List */}
                            <Box sx={{ maxHeight: 100, overflow: 'auto' }}>
                                {filteredValues.length === 0 ? (
                                    <Box sx={{ p: 0.5, textAlign: 'center', color: 'text.secondary' }}>
                                        <Typography variant="body2" sx={{ fontSize: '10px' }}>No values found</Typography>
                                    </Box>
                                ) : (
                                    <List dense sx={{ py: 0 }}>
                        {filteredValues.map((value, index) => (
                                            <ListItem key={index} sx={{ py: 0 }}>
                                                <ListItemButton 
                                                    onClick={() => handleValueToggle(value)}
                                                    sx={{ 
                                                        borderRadius: 0.3,
                                                        mx: 0.2,
                                                        py: 0.1,
                                                        '&:hover': {
                                                            backgroundColor: 'rgba(103, 126, 234, 0.1)'
                                                        }
                                                    }}
                                                >
                                                    <Checkbox
                                                        checked={selectedValues.has(value)}
                                                        size="small"
                                                        sx={{ mr: 0.2, '& .MuiSvgIcon-root': { fontSize: 14 } }}
                                                    />
                                                    <ListItemText 
                                                        primary={
                                                            <Typography variant="body2" sx={{ fontSize: '10px', color: '#000' }}>
                                                                {props.column.getColDef().field === 'isAnalyzed'
                                                                    ? ((value === '1' || value === 'true') ? 'Enabled' : 'Disabled')
                                                                    : value}
                                                            </Typography>
                                                        }
                                                    />
                                                </ListItemButton>
                                            </ListItem>
                                        ))}
                                    </List>
                                )}
                            </Box>
                        </Box>
                    )}

                    {/* Number Range Tab */}
                    {tabValue === 1 && filterType === 'number' && (
                        <Box sx={{ p: 0.5 }}>
                            <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 600, fontSize: '10px' }}>
                                Number Range: {numberRange[0]} - {numberRange[1]}
                            </Typography>
                            <Box sx={{
                                p: 0.75,
                                border: '1px solid #e0e0e0',
                                borderRadius: 1,
                                bgcolor: '#fafafa'
                            }}>
                                <Box sx={{ display: 'flex', gap: 0.75, mb: 0.75 }}>
                                    <TextField
                                        label="Min"
                                        type="number"
                                        size="small"
                                        value={numberRange[0]}
                                        onChange={(e) => setNumberRange([Number(e.target.value), numberRange[1]])}
                                        inputProps={{ min: minValue, max: maxValue }}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                height: 28
                                            },
                                            '& .MuiInputBase-input': { 
                                                fontSize: '10px',
                                                py: 0.2,
                                                px: 0.75
                                            },
                                            '& .MuiInputLabel-root': { 
                                                fontSize: '10px',
                                                lineHeight: 1
                                            },
                                            mt: '10px'
                                        }}
                                    />
                                    <TextField
                                        label="Max"
                                        type="number"
                                        size="small"
                                        value={numberRange[1]}
                                        onChange={(e) => setNumberRange([numberRange[0], Number(e.target.value)])}
                                        inputProps={{ min: minValue, max: maxValue }}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                height: 28
                                            },
                                            '& .MuiInputBase-input': { 
                                                fontSize: '10px',
                                                py: 0.2,
                                                px: 0.75
                                            },
                                            '& .MuiInputLabel-root': { 
                                                fontSize: '10px',
                                                lineHeight: 1
                                            },
                                            mt: '10px'
                                        }}
                                    />
                                </Box>
                                <Button
                                    size="small"
                                    variant="contained"
                                    onClick={handleApplyNumberFilter}
                                    fullWidth
                                    sx={{
                                        mt: 0.25,
                                        height: 24,
                                        fontSize: '10px',
                                        textTransform: 'none'
                                    }}
                                    startIcon={<CheckIcon sx={{ fontSize: 14 }} />}
                                >
                                    Apply Number Filter
                                </Button>
                            </Box>
                        </Box>
                    )}

                    {/* Date Range Tab */}
                    {tabValue === 1 && filterType === 'date' && (
                        <Box sx={{ p: 0.5 }}>
                            <Typography variant="body2" sx={{ mb: 0.5, fontWeight: 600, fontSize: '10px', color: '#1976d2' }}>
                                📅 Date Range Filter
                            </Typography>
                            
                            <LocalizationProvider dateAdapter={AdapterDayjs}>
                                <Box sx={{
                                    p: 0.75,
                                    border: '1px solid #e0e0e0',
                                    borderRadius: 1,
                                    bgcolor: '#fafafa',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '1px',
                                    mb: 0.5
                                }}>
                                    <DatePicker
                                        label="Start Date"
                                        value={safeDayjs(startDate)}
                                        onChange={(newValue) => {
                                            try {
                                                if (newValue && dayjs.isDayjs(newValue)) {
                                                    const formattedDate = newValue.format('YYYY-MM-DD');
                                                    setStartDate(formattedDate);
                                                    
                                                    // Auto-update end date if it's before start date
                                                    if (endDate && newValue.isAfter(dayjs(endDate))) {
                                                        setEndDate(formattedDate);
                                                    }
                                                } else {
                                                    setStartDate('');
                                                }
                                            } catch (error) {
                                                console.error('Date picker error:', error);
                                                setStartDate('');
                                            }
                                        }}
                                        minDate={dayjs().subtract(10, 'year')}
                                        maxDate={endDate ? dayjs(endDate) : dayjs().add(1, 'year')}
                                        shouldDisableDate={(date) => {
                                            // Disable dates after end date if end date is set
                                            if (endDate && date.isAfter(dayjs(endDate))) {
                                                return true;
                                            }
                                            // Disable future dates beyond reasonable range
                                            if (date.isAfter(dayjs().add(1, 'year'))) {
                                                return true;
                                            }
                                            // Disable very old dates
                                            if (date.isBefore(dayjs().subtract(10, 'year'))) {
                                                return true;
                                            }
                                            return false;
                                        }}
                                        slotProps={{
                                            textField: {
                                                size: 'small',
                                                fullWidth: true,
                                                error: false,
                                                onClick: () => setIsDatePickerOpen(true),
                                                sx: {
                                                    '& .MuiInputBase-input': { 
                                                        fontSize: '10px',
                                                        py: 0.1,
                                                        cursor: 'pointer'
                                                    },
                                                    '& .MuiInputLabel-root': { 
                                                        fontSize: '10px',
                                                        lineHeight: 1
                                                    },
                                                    mt: '10px'
                                                }
                                            },
                                            popper: {
                                                sx: {
                                                    '& .MuiPickersCalendarHeader-root': {
                                                        backgroundColor: '#f5f5f5',
                                                        borderBottom: '1px solid #e0e0e0'
                                                    },
                                                    '& .MuiDayCalendar-weekContainer': {
                                                        '& .MuiPickersDay-root.Mui-disabled': {
                                                            color: '#ccc',
                                                            backgroundColor: '#f9f9f9'
                                                        },
                                                        '& .MuiPickersDay-root:not(.Mui-disabled)': {
                                                            '&:hover': {
                                                                backgroundColor: '#e3f2fd'
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }}
                                    />
                                    
                                    <DatePicker
                                        label="End Date"
                                        value={safeDayjs(endDate)}
                                        onChange={(newValue) => {
                                            try {
                                                if (newValue && dayjs.isDayjs(newValue)) {
                                                    const formattedDate = newValue.format('YYYY-MM-DD');
                                                    setEndDate(formattedDate);
                                                    
                                                    // Auto-update start date if it's after end date
                                                    if (startDate && newValue.isBefore(dayjs(startDate))) {
                                                        setStartDate(formattedDate);
                                                    }
                                                } else {
                                                    setEndDate('');
                                                }
                                            } catch (error) {
                                                console.error('Date picker error:', error);
                                                setEndDate('');
                                            }
                                        }}
                                        minDate={startDate ? dayjs(startDate) : dayjs().subtract(10, 'year')}
                                        maxDate={dayjs().add(1, 'year')}
                                        shouldDisableDate={(date) => {
                                            // Disable dates before start date if start date is set
                                            if (startDate && date.isBefore(dayjs(startDate))) {
                                                return true;
                                            }
                                            // Disable future dates beyond reasonable range
                                            if (date.isAfter(dayjs().add(1, 'year'))) {
                                                return true;
                                            }
                                            // Disable very old dates
                                            if (date.isBefore(dayjs().subtract(10, 'year'))) {
                                                return true;
                                            }
                                            return false;
                                        }}
                                        slotProps={{
                                            textField: {
                                                size: 'small',
                                                fullWidth: true,
                                                error: false,
                                                onClick: () => setIsDatePickerOpen(true),
                                                sx: {
                                                    '& .MuiInputBase-input': { 
                                                        fontSize: '10px',
                                                        py: 0.1,
                                                        cursor: 'pointer'
                                                    },
                                                    '& .MuiInputLabel-root': { 
                                                        fontSize: '10px',
                                                        lineHeight: 1
                                                    },
                                                    mt: '10px'
                                                }
                                            },
                                            popper: {
                                                sx: {
                                                    '& .MuiPickersCalendarHeader-root': {
                                                        backgroundColor: '#f5f5f5',
                                                        borderBottom: '1px solid #e0e0e0'
                                                    },
                                                    '& .MuiDayCalendar-weekContainer': {
                                                        '& .MuiPickersDay-root.Mui-disabled': {
                                                            color: '#ccc',
                                                            backgroundColor: '#f9f9f9'
                                                        },
                                                        '& .MuiPickersDay-root:not(.Mui-disabled)': {
                                                            '&:hover': {
                                                                backgroundColor: '#e3f2fd'
                                                            }
                                                        }
                                                    }
                                                }
                                            }
                                        }}
                                    />
                                    {/* Date summary card */}
                                    {(startDate || endDate) && (
                                        <Box sx={{
                                            mt: 0.25,
                                            p: 0.75,
                                            border: '1px solid #1976d2',
                                            borderRadius: 1,
                                            bgcolor: '#e3f2fd'
                                        }}>
                                            <Typography variant="body2" sx={{ fontSize: '10px', color: '#1976d2', fontWeight: 600 }}>
                                                📅 Selected Range: {startDate || '—'} → {endDate || '—'}
                                            </Typography>
                                        </Box>
                                    )}
                                    {/* Quick ranges */}
                                    <Box sx={{ display: 'flex', gap: 0.75, mt: 0.5, flexWrap: 'wrap' }}>
                                        <Button size="small" variant="outlined" onClick={() => applyQuickDateRange(0)} sx={{ fontSize: '10px', height: 22 }}>Today</Button>
                                        <Button size="small" variant="outlined" onClick={() => applyQuickDateRange(7)} sx={{ fontSize: '10px', height: 22 }}>Last 7 days</Button>
                                        <Button size="small" variant="outlined" onClick={() => applyQuickDateRange(30)} sx={{ fontSize: '10px', height: 22 }}>Last 30 days</Button>
                                    </Box>
                                </Box>
                            </LocalizationProvider>

                            <Button
                                size="small"
                                variant="contained"
                                onClick={handleApplyDateFilter}
                                fullWidth
                                sx={{
                                    mt: 0.5,
                                    height: 24,
                                    fontSize: '10px',
                                    textTransform: 'none'
                                }}
                                startIcon={<CheckIcon sx={{ fontSize: 14 }} />}
                            >
                                Apply Date Filter
                            </Button>
                        </Box>
                    )}
                </Box>
                {/* Footer actions */}
                <Box sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    px: 1,
                    py: 0.5,
                    borderTop: '1px solid #e0e0e0',
                    bgcolor: 'background.paper'
                }}>
                    <Button size="small" color="inherit" onClick={handleClearFilter} sx={{ fontSize: '10px' }}>Clear</Button>
                    <Button size="small" variant="contained" onClick={handleClose} sx={{ fontSize: '10px' }}>Close</Button>
                </Box>
            </Menu>

            {/* Date Picker Dialogs */}
            {/* These dialogs are no longer needed as DatePicker handles its own dialog */}


        </Box>
    );
};

export default CustomHeader;
