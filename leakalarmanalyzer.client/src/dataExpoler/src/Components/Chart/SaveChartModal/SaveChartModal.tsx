import React, { useState } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    IconButton,
    Typography,
    Box,
    Divider,
    Snackbar,
    Alert,
    CircularProgress
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { chartService, saveDbChart, getAllDbCharts } from '../../../api/dataSourceService';

interface SaveChartModalProps {
    isOpen: boolean;
    onClose: () => void;
    childNodeNames: string[];
    traces: any[]; // Add traces to extract breadcrumb info
    model: string;
    dataSource: string;
}

// Define SaveChartDto type inline (should match backend DTO)
type SaveChartDto = {
    name: string;
    fileName: string;
    childNodeNames: string[];
    sheetNames: string[];
    dataSourceType: string;
};

// Define THROPT SaveChartDto type
type ThroptSaveChartDto = {
    dataSourceType: string;
    chart: {
        name: string;
        model: string;
        files: Array<{
            fileName: string;
            columns: string[];
        }>;
    };
};

const SaveChartModal: React.FC<SaveChartModalProps> = ({ isOpen, onClose, childNodeNames, traces, model, dataSource }) => {
    const [chartName, setChartName] = useState('');
    const [error, setError] = useState('');
    const [isValidating, setIsValidating] = useState(false);
    const [isNameValid, setIsNameValid] = useState(false);
    const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
        open: false,
        message: '',
        severity: 'success',
    });

    // Helper function to process node names
    const processNodeName = (nodeName: string): string => {
        // Remove (Value) suffix if present
        let cleanedName = nodeName.replace(/\(Value\)$/i, '');

        // Handle cases with time-based changes (e.g., _change_5sec)
        const timeChangePattern = /^(.*?)(@.*?)(_change_\d+(?:sec|min|hour))(?:\((Value|Filtered)\))?$/;
        const basicPattern = /^(.*?)(@.*?)(?:\((Value|Filtered)\))?$/;

        let match = cleanedName.match(timeChangePattern);
        if (match) {
            const [, prefix, name, timeChange, type] = match;
            if (type === 'Filtered') {
                return `${prefix}${name}_ema${timeChange}`;
            }
            return `${prefix}${name}${timeChange}`;
        }

        match = cleanedName.match(basicPattern);
        if (match) {
            const [, prefix, name, type] = match;
            if (type === 'Filtered') {
                return `${prefix}${name}_ema`;
            }
            return `${prefix}${name}`;
        }

        return cleanedName;
    };

    // Helper function to extract sheet names from traces
    const extractSheetNames = (traces: any[]): string[] => {
        const sheetNames: string[] = [];
        
        traces.forEach(trace => {
            let originalName = trace.originalName?.split("/").pop()?.trim();
            console.log('🔍 [SAVE CHART] Processing trace for sheet extraction:', {
                traceName: trace.name,
                originalName: trace.originalName,
                cleanedOriginalName: originalName
            });
            
            // Try to get breadcrumb info if available first
            if (trace.breadcrumb && Array.isArray(trace.breadcrumb)) {
                // Excel breadcrumb structure: [fileName, sheetName, columnName]
                if (trace.breadcrumb.length >= 2) {
                    const sheetName = trace.breadcrumb[1]; // Second element is sheet name
                    if (sheetName && !sheetNames.includes(sheetName)) {
                        sheetNames.push(sheetName);
                        console.log('✅ [SAVE CHART] Extracted sheet name from breadcrumb:', sheetName);
                    }
                }
            } 
            // If no breadcrumb, try to extract from originalName using same logic as zoomed data
            else if (originalName && originalName.includes("-")) {
                const parts = originalName.split("-");
                console.log('🔍 [SAVE CHART] Split parts:', parts);
                
                if (parts.length >= 3) {
                    // Excel format: "fileName-SheetName-ColumnName"
                    // Extract: "SheetName" (parts[1])
                    const sheetName = parts[1];
                    console.log('✅ [SAVE CHART] Excel format detected. Extracted sheet name:', sheetName);
                    if (sheetName && !sheetNames.includes(sheetName)) {
                        sheetNames.push(sheetName);
                    }
                } else if (parts.length === 2) {
                    // CSV format: "fileName-ColumnName"
                    // No sheet name to extract for CSV format
                    console.log('✅ [SAVE CHART] CSV format detected. No sheet name to extract.');
                }
            }
        });
        
        // All files are converted to Parquet, so no need for CSV/Excel specific handling
        // Sheet names are extracted from the trace data structure
        
        console.log('📤 [SAVE CHART] Final extracted sheet names:', sheetNames);
        return sheetNames;
    };

    // Helper function to extract THROPT file-column pairs from traces
    const extractThroptFileColumnPairs = (traces: any[]): Array<{ fileName: string; columns: string[] }> => {
        const fileColumnMap = new Map<string, Set<string>>();
        
        traces.forEach(trace => {
            const treePath = trace.metadata?.treePath || "";
            const columnName = trace.metadata?.columnName || trace.originalName;
            
            if (treePath && columnName) {
                if (!fileColumnMap.has(treePath)) {
                    fileColumnMap.set(treePath, new Set());
                }
                fileColumnMap.get(treePath)!.add(columnName);
            }
        });
        
        // Convert Map to array format
        const fileColumnPairs: Array<{ fileName: string; columns: string[] }> = [];
        fileColumnMap.forEach((columns, fileName) => {
            fileColumnPairs.push({
                fileName: fileName,
                columns: Array.from(columns)
            });
        });
        
        return fileColumnPairs;
    };

    const handleSave = async () => {
        if (!chartName.trim()) {
            setError('Chart name is required');
            return;
        }

        if (!childNodeNames || childNodeNames.length === 0) {
            setSnackbar({ open: true, message: 'No trace data to save', severity: 'error' });
            return;
        }

        try {
            // Handle THROPT data source differently
            if (dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt') {
                // Check if chart name already exists for THROPT
                const nameExists = await chartService.checkThroptChartNameExists(chartName);
                if (nameExists) {
                    setError(`Chart name '${chartName}' already exists. Please choose a different name.`);
                    return;
                }

                const fileColumnPairs = extractThroptFileColumnPairs(traces);
                
                if (fileColumnPairs.length === 0) {
                    setSnackbar({ open: true, message: 'No valid THROPT file-column pairs found', severity: 'error' });
                    return;
                }
                
                const throptPayload: ThroptSaveChartDto = {
                    dataSourceType: 'thr_opt',
                    chart: {
                        name: chartName,
                        model: model,
                        files: fileColumnPairs
                    }
                };

                const response = await chartService.saveThroptChart(throptPayload);

                if (response.success) {
                    setSnackbar({ open: true, message: 'THROPT chart saved successfully!', severity: 'success' });
                    setChartName('');
                    setError('');
                    
                    // Dispatch chartsUpdated event with cached data
                    const updatedCharts = await chartService.refreshCharts('thr_opt');
                                      
                    const chartsUpdatedEvent = new CustomEvent('chartsUpdated', {
                        detail: {
                            charts: updatedCharts,
                            dataSourceType: 'thr_opt'
                        }
                    });
                    window.dispatchEvent(chartsUpdatedEvent);
                    
                    setTimeout(() => {
                        handleClose();
                    }, 1500);
                } else {
                    setSnackbar({ open: true, message: response.message || 'Failed to save THROPT chart.', severity: 'error' });
                }
            } else if (dataSource.toLowerCase() === 'database') {
                // Handle Database charts
                // Build DB series payload from traces' stored dbRequest
                const dbSeries = traces
                    .map(t => (t?.metadata?.dbRequest))
                    .filter((req: any) => req && req.drag && Array.isArray(req.path))
                    .map((req: any) => ({
                        Label: req.drag?.label,
                        QueryTemplateId: req.drag?.queryTemplateId,
                        Path: req.path.map((p: any, idx: number) => ({
                            Entity: p.entity,
                            Id: p.id,
                            Label: p.label,
                            Order_Index: idx
                        }))
                    }));

                if (!dbSeries.length) {
                    setSnackbar({ open: true, message: 'No valid database series to save.', severity: 'error' });
                    return;
                }

                // Optional: check duplicate names among DB charts
                const existingDbCharts = await getAllDbCharts();
                if (existingDbCharts.some((c: any) => (c.name || c.Name || '').toLowerCase() === chartName.toLowerCase())) {
                    setError(`Chart name '${chartName}' already exists. Please choose a different name.`);
                    return;
                }

                const dbPayload = {
                    chart: {
                        name: chartName,
                        series: dbSeries
                    }
                } as any;

                const response = await saveDbChart(dbPayload);
                if (response && (response.id || response.message)) {
                    setSnackbar({ open: true, message: 'Database chart saved successfully!', severity: 'success' });
                    setChartName('');
                    setError('');
                    // Trigger refresh of DB charts consumers via event
                    const updatedCharts = await chartService.refreshCharts('database');
                    const chartsUpdatedEvent = new CustomEvent('chartsUpdated', {
                        detail: { charts: updatedCharts, dataSourceType: 'database' }
                    });
                    window.dispatchEvent(chartsUpdatedEvent);
                    setTimeout(() => { handleClose(); }, 1500);
                } else {
                    setSnackbar({ open: true, message: 'Failed to save database chart.', severity: 'error' });
                }
            } else {
                // Handle CSV and Excel data sources
                // Check if chart name already exists for CSV/Excel
                const nameExists = await chartService.checkChartNameExists(chartName, dataSource.toLowerCase());
                if (nameExists) {
                    setError(`Chart name '${chartName}' already exists. Please choose a different name.`);
                    return;
                }

                const processedNodeNames = childNodeNames.map(processNodeName);
                const sheetNames = extractSheetNames(traces);
                
                const payload: SaveChartDto = {
                    name: chartName,
                    fileName: model,
                    childNodeNames: processedNodeNames,
                    sheetNames: sheetNames,
                    dataSourceType: dataSource.toLowerCase()
                };

                const response = await chartService.saveChart(payload);

                if (response.success) {
                    setSnackbar({ open: true, message: 'Chart saved successfully!', severity: 'success' });
                    setChartName('');
                    setError('');
                    
                    // Dispatch chartsUpdated event with cached data
                    const updatedCharts = await chartService.refreshCharts(dataSource.toLowerCase());
                    
                    const chartsUpdatedEvent = new CustomEvent('chartsUpdated', {
                        detail: {
                            charts: updatedCharts,
                            dataSourceType: dataSource.toLowerCase()
                        }
                    });
                    window.dispatchEvent(chartsUpdatedEvent);
                    
                    setTimeout(() => {
                        handleClose();
                    }, 1500);
                } else {
                    setSnackbar({ open: true, message: response.message || 'Failed to save chart.', severity: 'error' });
                }
            }
        } catch (err) {
            console.error(err);
            setSnackbar({ open: true, message: 'Failed to save chart.', severity: 'error' });
        }
    };

    const handleChartNameChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const newName = e.target.value;
        setChartName(newName);
        setError('');
        setIsNameValid(false);

        // Only validate if name is not empty
        if (newName.trim()) {
            setIsValidating(true);
            try {
                let nameExists = false;
                
                if (dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt') {
                    nameExists = await chartService.checkThroptChartNameExists(newName);
                } else {
                    nameExists = await chartService.checkChartNameExists(newName, dataSource.toLowerCase());
                }

                if (nameExists) {
                    setError(`Chart name '${newName}' already exists. Please choose a different name.`);
                    setIsNameValid(false);
                } else {
                    setIsNameValid(true);
                }
            } catch (error) {
                console.error('Error checking chart name:', error);
                // Don't show error for validation failures, just log them
                setIsNameValid(false);
            } finally {
                setIsValidating(false);
            }
        } else {
            setIsValidating(false);
        }
    };

    const handleClose = () => {
        setChartName('');
        setError('');
        setIsValidating(false);
        setIsNameValid(false);
        onClose();
    };

    return (
        <>
            <Dialog
                open={isOpen}
                onClose={handleClose}
                maxWidth="sm"
                fullWidth
                sx={{
                    '& .MuiDialog-paper': {
                        borderRadius: '8px',
                        maxWidth: '400px',
                    },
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
                        Save New Chart
                    </Typography>
                    <IconButton
                        aria-label="close"
                        onClick={handleClose}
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
                    <Box sx={{ p: 1, position: 'relative' }}>
                        <TextField
                            autoFocus
                            margin="dense"
                            label="Chart Name"
                            fullWidth
                            value={chartName}
                            onChange={handleChartNameChange}
                            error={!!error}
                            helperText={error}
                            sx={{
                                '& .MuiOutlinedInput-root': {
                                    '& fieldset': {
                                        borderColor: '#E3E7EA',
                                    },
                                    '&:hover fieldset': {
                                        borderColor: '#666666',
                                    },
                                    '&.Mui-focused fieldset': {
                                        borderColor: '#666666',
                                    },
                                },
                                '& .MuiInputLabel-root.Mui-focused': {
                                    color: '#666666',
                                },
                                '& .MuiInputLabel-root': {
                                    fontFamily: '"Century Gothic", sans-serif',
                                },
                                '& .MuiInputBase-input': {
                                    fontFamily: '"Century Gothic", sans-serif',
                                },
                            }}
                        />
                        {isValidating && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    right: 16,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    display: 'flex',
                                    alignItems: 'center',
                                }}
                            >
                                <CircularProgress size={20} sx={{ color: '#666666' }} />
                            </Box>
                        )}
                    </Box>
                </DialogContent>
                <Divider />
                <DialogActions sx={{ p: 2, mr: 2, justifyContent: 'flex-end' }}>
                    <Button
                        onClick={handleClose}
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
                        onClick={handleSave}
                        disabled={!chartName.trim() || !isNameValid || isValidating}
                        variant="contained"
                        sx={{
                            backgroundColor: !chartName.trim() || !isNameValid || isValidating ? '#cccccc' : '#666666',
                            color: 'white',
                            textTransform: 'none',
                            fontFamily: '"Century Gothic", sans-serif',
                            '&:hover': {
                                backgroundColor: !chartName.trim() || !isNameValid || isValidating ? '#cccccc' : '#4d4d4d',
                            },
                            '&:disabled': {
                                backgroundColor: '#cccccc',
                                color: '#999999',
                            },
                        }}
                    >
                        {isValidating ? 'Validating...' : 'Save'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Snackbar
                open={snackbar.open}
                autoHideDuration={3000}
                onClose={() => setSnackbar({ ...snackbar, open: false })}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </>
    );
};

export default SaveChartModal;
