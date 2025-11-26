import React, { useEffect, useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../../store/hooks';
import { fetchDebugData } from '../../store/slices/leakAlarmsSlice';
import type { AnalysisRequest, DebugFileResultDto } from '../../store/slices/leakAlarmsSlice';
import type { LeakIncident } from '../../components/LeaksGrid/types';
import { AgGridReact } from 'ag-grid-react';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip as ChartTooltip, Legend, TimeScale } from 'chart.js';
import { Line } from 'react-chartjs-2';
import 'chartjs-adapter-date-fns';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import { Box, Paper, Typography, CircularProgress, Alert, Button } from '@mui/material';
import { ArrowBack as ArrowBackIcon } from '@mui/icons-material';
import './DebugViewer.css';

// Register AG Grid modules
ModuleRegistry.registerModules([AllCommunityModule]);

// Register Chart.js components
ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    ChartTooltip,
    Legend,
    TimeScale
);

interface DebugViewerState {
    leakData: LeakIncident;
}

const DebugViewer: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const state = location.state as DebugViewerState | undefined;
    
    const [debugData, setDebugData] = useState<DebugFileResultDto[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!state?.leakData) {
            console.error('Missing leak data, redirecting to grid');
            navigate('/grid');
            return;
        }

        const loadDebugData = async () => {
            try {
                setIsLoading(true);
                setError(null);
                
                const request: AnalysisRequest = {
                    id: state.leakData.Id,
                    model: state.leakData.model,
                    vbs: state.leakData.vbs,
                    vbsAvgPeriod: state.leakData.vbsAvgPeriod,
                    leakSize: state.leakData.leakSize,
                    leakLeg: state.leakData.leakLeg,
                    leakDistance: state.leakData.leakDistance,
                    StartTime: new Date(state.leakData.leakStartTime),
                    EndTime: state.leakData.leakEndTime ? new Date(state.leakData.leakEndTime) : null,
                };

                console.log('🔍 DebugViewer: Loading debug data with request:', request);
                const result = await dispatch(fetchDebugData(request));
                console.log('🔍 DebugViewer: Received result:', result);
                
                if (fetchDebugData.fulfilled.match(result)) {
                    console.log('🔍 DebugViewer: Request fulfilled, payload:', result.payload);
                    if (result.payload.success && result.payload.files) {
                        console.log('🔍 DebugViewer: Files received:', result.payload.files);
                        console.log('🔍 DebugViewer: First file structure:', result.payload.files[0]);
                        setDebugData(result.payload.files);
                    } else {
                        setError(result.payload.errorMessage || 'Failed to load debug data');
                    }
                } else if (fetchDebugData.rejected.match(result)) {
                    console.error('🔍 DebugViewer: Request rejected:', result.error);
                    setError(result.error?.message || 'Failed to load debug data');
                } else {
                    setError('Failed to load debug data');
                }
            } catch (err) {
                console.error('🔍 DebugViewer: Error loading debug data:', err);
                setError('An error occurred while loading debug data');
            } finally {
                setIsLoading(false);
            }
        };

        loadDebugData();
    }, [state, dispatch, navigate]);

    const handleBack = () => {
        navigate(-1);
    };

    const isOverlapFile = (fileName: string | undefined | null): boolean => {
        if (!fileName) return false;
        return fileName.toLowerCase().startsWith('overlap');
    };

    const prepareTableData = (file: DebugFileResultDto) => {
        const fileData = file.FileData || file.fileData || {};
        const headers = Object.keys(fileData);
        if (headers.length === 0) return [];

        const maxLength = Math.max(...headers.map(h => fileData[h].length));
        const rows: Record<string, string | null>[] = [];

        for (let i = 0; i < maxLength; i++) {
            const row: Record<string, string | null> = {};
            headers.forEach(header => {
                row[header] = fileData[header][i] ?? null;
            });
            rows.push(row);
        }

        return rows;
    };

    const prepareChartData = (file: DebugFileResultDto) => {
        const fileData = file.FileData || file.fileData || {};
        const headers = Object.keys(fileData);
        if (headers.length === 0) return null;

        const timestampHeader = headers[0];
        const timestampValues = fileData[timestampHeader];
        const otherHeaders = headers.slice(1);

        if (otherHeaders.length === 0) return null;

        const colors = [
            '#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', 
            '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'
        ];

        // Prepare data points with timestamps
        const allHeaders = [timestampHeader, ...otherHeaders];
        const maxLength = Math.max(...allHeaders.map(h => fileData[h]?.length || 0));
        const dataPoints: Array<{ x: Date | string; [key: string]: number | null | Date | string }> = [];

        for (let i = 0; i < maxLength; i++) {
            const timestamp = timestampValues[i];
            let xValue: Date | string;
            
            if (timestamp) {
                try {
                    xValue = new Date(timestamp);
                    if (isNaN(xValue.getTime())) {
                        xValue = timestamp;
                    }
                } catch {
                    xValue = timestamp;
                }
            } else {
                continue;
            }

            const point: { x: Date | string; [key: string]: number | null | Date | string } = { x: xValue };
            
            otherHeaders.forEach(header => {
                const value = fileData[header][i];
                if (value) {
                    const num = parseFloat(value);
                    point[header] = isNaN(num) ? null : num;
                } else {
                    point[header] = null;
                }
            });

            dataPoints.push(point);
        }

        const datasets = otherHeaders.map((header, index) => {
            const data = dataPoints.map(point => ({
                x: point.x,
                y: point[header] as number | null
            }));

            return {
                label: header,
                data: data,
                borderColor: colors[index % colors.length],
                backgroundColor: colors[index % colors.length] + '40',
                borderWidth: 2,
                fill: false,
                tension: 0.1,
                pointRadius: 0,
                pointHoverRadius: 4,
            };
        });

        return { datasets };
    };

    const getTableColumns = (file: DebugFileResultDto) => {
        const fileData = file.FileData || file.fileData || {};
        const headers = Object.keys(fileData);
        return headers.map(header => ({
            field: header,
            headerName: header,
            sortable: true,
            filter: true,
            resizable: true,
            flex: 1,
        }));
    };

    const renderFileContent = (file: DebugFileResultDto, fileName: string) => {
        const isOverlap = isOverlapFile(fileName);
        
        if (isOverlap) {
            const chartData = prepareChartData(file);
            if (!chartData) {
                return (
                    <Alert severity="warning">
                        No valid chart data available for this file.
                    </Alert>
                );
            }
            
            return (
                <Box className="chart-container">
                    <Line
                        data={chartData}
                        options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                                title: {
                                    display: true,
                                    text: fileName,
                                    font: { size: 16, weight: 'bold' }
                                },
                                legend: {
                                    position: 'top' as const,
                                },
                                tooltip: {
                                    mode: 'index',
                                    intersect: false,
                                },
                            },
                            scales: {
                                x: {
                                    type: 'time',
                                    time: {
                                        unit: 'minute',
                                        displayFormats: {
                                            minute: 'MMM dd, HH:mm'
                                        },
                                        tooltipFormat: 'MMM dd, yyyy HH:mm:ss'
                                    },
                                    title: {
                                        display: true,
                                        text: 'Time'
                                    }
                                },
                                y: {
                                    title: {
                                        display: true,
                                        text: 'Value'
                                    }
                                }
                            },
                            interaction: {
                                mode: 'nearest',
                                axis: 'x',
                                intersect: false
                            }
                        }}
                    />
                </Box>
            );
        } else {
            const tableData = prepareTableData(file);
            const columns = getTableColumns(file);
            
            if (tableData.length === 0) {
                return (
                    <Alert severity="warning">
                        No data available for this file.
                    </Alert>
                );
            }
            
            return (
                <Box className="table-container">
                    <div className="ag-theme-alpine debug-table-wrapper">
                        <AgGridReact
                            theme="legacy"
                            rowData={tableData}
                            columnDefs={columns}
                            defaultColDef={{
                                sortable: true,
                                filter: true,
                                resizable: true,
                                flex: 1,
                                minWidth: 100,
                            }}
                            pagination={false}
                            domLayout="autoHeight"
                            suppressHorizontalScroll={false}
                        />
                    </div>
                </Box>
            );
        }
    };

    if (isLoading) {
        return (
            <Box className="debug-viewer">
                <Box className="debug-header">
                    <Button
                        startIcon={<ArrowBackIcon />}
                        onClick={handleBack}
                        variant="outlined"
                        sx={{ mb: 2 }}
                    >
                        Back
                    </Button>
                    <Typography variant="h4" component="h1">
                        Debug Viewer
                    </Typography>
                </Box>
                <Box className="loading-container">
                    <CircularProgress />
                    <Typography sx={{ mt: 2 }}>Loading debug data...</Typography>
                </Box>
            </Box>
        );
    }

    if (error) {
        return (
            <Box className="debug-viewer">
                <Box className="debug-header">
                    <Button
                        startIcon={<ArrowBackIcon />}
                        onClick={handleBack}
                        variant="outlined"
                        sx={{ mb: 2 }}
                    >
                        Back
                    </Button>
                    <Typography variant="h4" component="h1">
                        Debug Viewer
                    </Typography>
                </Box>
                <Alert severity="error" sx={{ m: 2 }}>
                    {error}
                </Alert>
            </Box>
        );
    }

    return (
        <Box className="debug-viewer">
            <Box className="debug-header">
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={handleBack}
                    variant="outlined"
                    sx={{ mb: 2 }}
                >
                    Back
                </Button>
                <Typography variant="h4" component="h1" sx={{ mb: 3 }}>
                    Debug Viewer
                </Typography>
            </Box>

            <Box className="debug-content">
                {debugData.length === 0 ? (
                    <Alert severity="info" sx={{ m: 2 }}>
                        No debug files found.
                    </Alert>
                ) : (
                    (() => {
                        // Separate Primary Cause Result files
                        const primaryCauseFiles = debugData.filter((file) => {
                            const fileName = file.FileName || file.fileName || '';
                            return fileName === 'Primary Cause Result';
                        });

                        // Get files excluding Primary Cause Result
                        const otherFiles = debugData.filter((file) => {
                            const fileName = file.FileName || file.fileName || '';
                            return fileName !== 'Primary Cause Result';
                        });

                        // Find the index of the first Overlap file in other files
                        const firstOverlapIndex = otherFiles.findIndex((file) => {
                            const fileName = file.FileName || file.fileName || '';
                            return isOverlapFile(fileName);
                        });

                        // Split other files into two sections
                        const operationsFiles = firstOverlapIndex >= 0 
                            ? otherFiles.slice(0, firstOverlapIndex)
                            : otherFiles;
                        const correlationFiles = firstOverlapIndex >= 0
                            ? otherFiles.slice(firstOverlapIndex)
                            : [];

                        return (
                            <>
                                {/* Primary Cause Section */}
                                {primaryCauseFiles.length > 0 && (
                                    <Box className="debug-section" sx={{ mb: 4 }}>
                                        <Typography 
                                            variant="h4" 
                                            component="h2" 
                                            sx={{ 
                                                mb: 3, 
                                                fontWeight: 700,
                                                color: '#2c3e50',
                                                borderBottom: '3px solid #27ae60',
                                                pb: 1,
                                                textAlign: 'center'
                                            }}
                                        >
                                            Primary Cause Section
                                        </Typography>
                                        {primaryCauseFiles.map((file, index) => {
                                            const fileName = file.FileName || file.fileName || `File ${index + 1}`;
                                            return (
                                                <Paper key={`primary-${index}`} elevation={2} sx={{ p: 3, mb: 3 }}>
                                                    <Typography variant="h5" component="h3" sx={{ mb: 3, fontWeight: 600 }}>
                                                        {fileName}
                                                    </Typography>
                                                    {renderFileContent(file, fileName)}
                                                </Paper>
                                            );
                                        })}
                                    </Box>
                                )}

                                {/* Operations Section */}
                                {operationsFiles.length > 0 && (
                                    <Box className="debug-section" sx={{ mb: 4 }}>
                                        <Typography 
                                            variant="h4" 
                                            component="h2" 
                                            sx={{ 
                                                mb: 3, 
                                                fontWeight: 700,
                                                color: '#2c3e50',
                                                borderBottom: '3px solid #3498db',
                                                pb: 1,
                                                textAlign: 'center'
                                            }}
                                        >
                                            Operations Section
                                        </Typography>
                                        {operationsFiles.map((file, index) => {
                                            const fileName = file.FileName || file.fileName || `File ${index + 1}`;
                                            return (
                                                <Paper key={`ops-${index}`} elevation={2} sx={{ p: 3, mb: 3 }}>
                                                    <Typography variant="h5" component="h3" sx={{ mb: 3, fontWeight: 600 }}>
                                                        {fileName}
                                                    </Typography>
                                                    {renderFileContent(file, fileName)}
                                                </Paper>
                                            );
                                        })}
                                    </Box>
                                )}

                                {/* Dynamic Correlation Section */}
                                {correlationFiles.length > 0 && (
                                    <Box className="debug-section" sx={{ mb: 4 }}>
                                        <Typography 
                                            variant="h4" 
                                            component="h2" 
                                            sx={{ 
                                                mb: 3, 
                                                fontWeight: 700,
                                                color: '#2c3e50',
                                                borderBottom: '3px solid #e74c3c',
                                                pb: 1,
                                                textAlign: 'center'
                                            }}
                                        >
                                            Dynamic Correlation Section
                                        </Typography>
                                        {correlationFiles.map((file, index) => {
                                            const fileName = file.FileName || file.fileName || `File ${index + 1}`;
                                            return (
                                                <Paper key={`corr-${index}`} elevation={2} sx={{ p: 3, mb: 3 }}>
                                                    <Typography variant="h5" component="h3" sx={{ mb: 3, fontWeight: 600 }}>
                                                        {fileName}
                                                    </Typography>
                                                    {renderFileContent(file, fileName)}
                                                </Paper>
                                            );
                                        })}
                                    </Box>
                                )}
                            </>
                        );
                    })()
                )}
            </Box>
        </Box>
    );
};

export default DebugViewer;

