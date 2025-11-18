import React, { useState, useEffect, useRef } from 'react';
import {
    Box,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    Typography,
    CircularProgress,
    Alert,
    Chip,
    Grid,
    Paper,
    Divider,
    IconButton,
    Tooltip
} from '@mui/material';
import {
    Close as CloseIcon,
    Download as DownloadIcon,
    Print as PrintIcon,
    Fullscreen as FullscreenIcon,
    FullscreenExit as FullscreenExitIcon
} from '@mui/icons-material';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip as ChartTooltip, Legend, TimeScale } from 'chart.js';
import { Line } from 'react-chartjs-2';
import 'chartjs-adapter-date-fns';
import type { LeakIncident, BackendReportResponse } from '../types';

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

// Backend response interface imported from types

interface LeakReportViewerProps {
    open: boolean;
    onClose: () => void;
    leakData: LeakIncident | null;
    reportData: BackendReportResponse | null;
    isLoading?: boolean;
    error?: string | null;
}

const LeakReportViewer: React.FC<LeakReportViewerProps> = ({
    open,
    onClose,
    leakData,
    reportData,
    isLoading = false,
    error = null
}) => {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [selectedSeries, setSelectedSeries] = useState<string[]>([]);
    const contentRef = useRef<HTMLDivElement>(null);

    // Debug logging
    useEffect(() => {
        console.log('🔍 LeakReportViewer props changed:', {
            open,
            leakData,
            reportData,
            isLoading,
            error
        });
    }, [open, leakData, reportData, isLoading, error]);

    // Auto-select all series when report data changes
    useEffect(() => {
        if (reportData?.seriesMeta) {
            setSelectedSeries(reportData.seriesMeta.map(s => s.key));
        }
    }, [reportData]);

    const toggleFullscreen = () => {
        setIsFullscreen(!isFullscreen);
    };

    const handlePrint = () => {
        window.print();
    };

    const handleDownload = () => {
        if (!leakData || !reportData) return;
        
        // Import the buildReportHtml function dynamically
        import('../gridutils/buildReportHtml').then(({ buildReportHtml }) => {
            const html = buildReportHtml(leakData, reportData);
            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `LeakReport_${leakData.Id || 'incident'}.html`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        });
    };

    const toggleSeries = (seriesKey: string) => {
        setSelectedSeries(prev => 
            prev.includes(seriesKey)
                ? prev.filter(k => k !== seriesKey)
                : [...prev, seriesKey]
        );
    };

    const prepareChartData = () => {
        if (!reportData?.points || !reportData?.seriesMeta) {
            return { labels: [], datasets: [] };
        }

        const points = reportData.points;
        const labels = points.map(p => new Date(p.t));

        const datasets = reportData.seriesMeta
            .filter(series => selectedSeries.includes(series.key))
            .map((series, index) => {
                const colors = [
                    '#3498db', '#e74c3c', '#f39c12', '#27ae60', 
                    '#9b59b6', '#1abc9c', '#e67e22', '#34495e'
                ];

                const data = points.map(p => {
                    const value = p[series.key];
                    return value !== null && value !== undefined ? parseFloat(value) : null;
                });

                return {
                    label: series.key,
                    data: data,
                    borderColor: colors[index % colors.length],
                    backgroundColor: colors[index % colors.length] + '20',
                    borderWidth: 3,
                    fill: false,
                    tension: 0.2,
                    pointRadius: 0,
                    pointHoverRadius: 6
                };
            });

        return { labels, datasets };
    };

    const chartData = prepareChartData();

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
            mode: 'index' as const,
            intersect: false,
        },
        plugins: {
            title: {
                display: true,
                text: 'Time Series Data',
                font: { size: 16, weight: 'bold' }
            },
            legend: {
                position: 'top' as const,
                labels: { padding: 20, usePointStyle: true },
                onClick: (e: any, legendItem: any) => {
                    toggleSeries(legendItem.text);
                }
            },
            tooltip: {
                callbacks: {
                    title: function(context: any) {
                        return new Date(context[0].label).toLocaleString();
                    }
                }
            }
        },
        scales: {
            x: {
                type: 'time' as const,
                time: {
                    unit: 'minute' as const,
                    displayFormats: {
                        minute: 'MMM dd, HH:mm'
                    }
                },
                title: {
                    display: true,
                    text: 'Time',
                    font: { weight: 'bold' }
                },
                grid: { color: '#ecf0f1' }
            },
            y: {
                title: {
                    display: true,
                    text: 'Value',
                    font: { weight: 'bold' }
                },
                grid: { color: '#ecf0f1' }
            }
        }
    };

    if (!leakData) {
        return null;
    }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth={false}
            fullWidth
            fullScreen={isFullscreen}
            PaperProps={{
                sx: {
                    minHeight: isFullscreen ? '100vh' : '85vh',
                    maxHeight: isFullscreen ? '100vh' : '95vh'
                }
            }}
        >
            <DialogTitle sx={{ 
                m: 0, 
                p: 2, 
                background: 'linear-gradient(135deg, #2c3e50 0%, #34495e 100%)',
                color: 'white',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
            }}>
                <Typography variant="h5" component="div">
                    Leak Analysis Report - {leakData.model}
                </Typography>
                <Box>
                    <Tooltip title="Toggle Fullscreen">
                        <IconButton
                            onClick={toggleFullscreen}
                            sx={{ color: 'white' }}
                            size="small"
                        >
                            {isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Close">
                        <IconButton
                            onClick={onClose}
                            sx={{ color: 'white' }}
                            size="small"
                        >
                            <CloseIcon />
                        </IconButton>
                    </Tooltip>
                </Box>
            </DialogTitle>

            <DialogContent sx={{ p: 0, overflow: 'hidden' }}>
                {isLoading && (
                    <Box display="flex" justifyContent="center" alignItems="center" p={4}>
                        <CircularProgress />
                        <Typography sx={{ ml: 2 }}>Loading report data...</Typography>
                    </Box>
                )}

                {error && (
                    <Alert severity="error" sx={{ m: 2 }}>
                        {error}
                    </Alert>
                )}

                {!isLoading && !error && reportData && (
                    <Box ref={contentRef} sx={{ p: 3 }}>
                        {/* Report Header */}
                        <Paper elevation={2} sx={{ p: 3, mb: 3, background: '#ecf0f1' }}>
                            <Typography variant="h6" gutterBottom sx={{ color: '#2c3e50', fontWeight: 600 }}>
                                📊 Report Summary
                            </Typography>
                            <Grid container spacing={2}>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography variant="body2" color="textSecondary" sx={{ textTransform: 'uppercase', fontWeight: 600 }}>Model</Typography>
                                    <Typography variant="body1" sx={{ fontWeight: 500 }}>{leakData.model}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography variant="body2" color="textSecondary" sx={{ textTransform: 'uppercase', fontWeight: 600 }}>VBS</Typography>
                                    <Typography variant="body1" sx={{ fontWeight: 500 }}>{leakData.vbs}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography variant="body2" color="textSecondary" sx={{ textTransform: 'uppercase', fontWeight: 600 }}>Series Count</Typography>
                                    <Typography variant="body1" sx={{ fontWeight: 500 }}>{reportData.seriesCount}</Typography>
                                </Grid>
                                <Grid item xs={12} sm={6} md={3}>
                                    <Typography variant="body2" color="textSecondary" sx={{ textTransform: 'uppercase', fontWeight: 600 }}>Data Points</Typography>
                                    <Typography variant="body1" sx={{ fontWeight: 500 }}>{reportData.points.length}</Typography>
                                </Grid>
                            </Grid>
                        </Paper>

                        {/* Section 1: Leak Detection Parameters */}
                        <Paper elevation={3} sx={{ mb: 3, borderRadius: 2, overflow: 'hidden' }}>
                            <Box sx={{ 
                                background: 'linear-gradient(135deg, #3498db 0%, #2980b9 100%)', 
                                color: 'white', 
                                p: 2.5, 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: 2 
                            }}>
                                <Typography variant="h6" sx={{ fontWeight: 500 }}>
                                    📊 Leak Detection Parameters
                                </Typography>
                            </Box>
                            <Box sx={{ p: 3 }}>
                                <Typography variant="h6" gutterBottom sx={{ textAlign: 'center', color: '#2c3e50', mb: 3 }}>
                                    Detection Parameters Over Time
                                </Typography>
                                <Box sx={{ height: 400, position: 'relative' }}>
                                    {chartData.datasets.length > 0 ? (
                                        <Line data={chartData} options={chartOptions} />
                                    ) : (
                                        <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                                            <Typography color="textSecondary">
                                                Select series to display chart
                                            </Typography>
                                        </Box>
                                    )}
                                </Box>
                            </Box>
                        </Paper>

                        {/* Section 2: Instruments Data */}
                        <Paper elevation={3} sx={{ mb: 3, borderRadius: 2, overflow: 'hidden' }}>
                            <Box sx={{ 
                                background: 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)', 
                                color: 'white', 
                                p: 2.5, 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: 2 
                            }}>
                                <Typography variant="h6" sx={{ fontWeight: 500 }}>
                                    🔧 Instruments Data
                                </Typography>
                            </Box>
                            <Box sx={{ p: 3 }}>
                                <Typography variant="h6" gutterBottom sx={{ textAlign: 'center', color: '#2c3e50', mb: 3 }}>
                                    Instrument Readings Over Time
                                </Typography>
                                <Box sx={{ height: 400, position: 'relative' }}>
                                    {chartData.datasets.length > 0 ? (
                                        <Line data={chartData} options={chartOptions} />
                                    ) : (
                                        <Box display="flex" justifyContent="center" alignItems="center" height="100%">
                                            <Typography color="textSecondary">
                                                Select series to display chart
                                            </Typography>
                                        </Box>
                                    )}
                                </Box>
                            </Box>
                        </Paper>

                        {/* Section 3: Analysis Results & Causes */}
                        <Paper elevation={3} sx={{ mb: 3, borderRadius: 2, overflow: 'hidden' }}>
                            <Box sx={{ 
                                background: 'linear-gradient(135deg, #27ae60 0%, #2ecc71 100%)', 
                                color: 'white', 
                                p: 2.5, 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: 2 
                            }}>
                                <Typography variant="h6" sx={{ fontWeight: 500 }}>
                                    📋 Analysis Results & Causes
                                </Typography>
                            </Box>
                            <Box sx={{ p: 3 }}>
                                {/* Data Quality Metrics */}
                                <Paper elevation={1} sx={{ p: 3, mb: 3, background: 'linear-gradient(135deg, #27ae60 0%, #2ecc71 100%)', color: 'white' }}>
                                    <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                                        📈 Data Quality Metrics
                                    </Typography>
                                    <Grid container spacing={2}>
                                        <Grid item xs={6} sm={3}>
                                            <Box sx={{ textAlign: 'center', background: 'rgba(255,255,255,0.2)', p: 2, borderRadius: 2 }}>
                                                <Typography variant="h4" sx={{ fontWeight: 700 }}>{reportData.seriesCount}</Typography>
                                                <Typography variant="body2">Total Series</Typography>
                                            </Box>
                                        </Grid>
                                        <Grid item xs={6} sm={3}>
                                            <Box sx={{ textAlign: 'center', background: 'rgba(255,255,255,0.2)', p: 2, borderRadius: 2 }}>
                                                <Typography variant="h4" sx={{ fontWeight: 700 }}>{reportData.points.length}</Typography>
                                                <Typography variant="body2">Data Points</Typography>
                                            </Box>
                                        </Grid>
                                        <Grid item xs={6} sm={3}>
                                            <Box sx={{ textAlign: 'center', background: 'rgba(255,255,255,0.2)', p: 2, borderRadius: 2 }}>
                                                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                                                    {reportData.seriesCount > 0 ? Math.round((reportData.points.length / reportData.seriesCount) * 100) / 100 : 0}
                                                </Typography>
                                                <Typography variant="body2">Avg Points/Series</Typography>
                                            </Box>
                                        </Grid>
                                        <Grid item xs={6} sm={3}>
                                            <Box sx={{ textAlign: 'center', background: 'rgba(255,255,255,0.2)', p: 2, borderRadius: 2 }}>
                                                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                                                    {reportData.nearestIndex !== null ? '✓' : '✗'}
                                                </Typography>
                                                <Typography variant="body2">Start Time Match</Typography>
                                            </Box>
                                        </Grid>
                                    </Grid>
                                </Paper>

                                {/* Series Selection */}
                                <Paper elevation={1} sx={{ p: 3, mb: 3, background: '#f8f9fa' }}>
                                    <Typography variant="h6" gutterBottom sx={{ color: '#2c3e50', mb: 2 }}>
                                        📊 Series Selection
                                    </Typography>
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                        {reportData.seriesMeta.map((series) => (
                                            <Chip
                                                key={series.key}
                                                label={`${series.key} (${series.count})`}
                                                onClick={() => toggleSeries(series.key)}
                                                color={selectedSeries.includes(series.key) ? "primary" : "default"}
                                                variant={selectedSeries.includes(series.key) ? "filled" : "outlined"}
                                                size="small"
                                                sx={{ fontWeight: 500 }}
                                            />
                                        ))}
                                    </Box>
                                </Paper>

                                {/* Series Details */}
                                <Paper elevation={1} sx={{ p: 3, background: '#f8f9fa' }}>
                                    <Typography variant="h6" gutterBottom sx={{ color: '#2c3e50', mb: 2 }}>
                                        📋 Series Details
                                    </Typography>
                                    <Grid container spacing={2}>
                                        {reportData.seriesMeta.map((series) => (
                                            <Grid item xs={12} sm={6} md={4} key={series.key}>
                                                <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, '&:hover': { boxShadow: 2 } }}>
                                                    <Typography variant="subtitle2" color="primary" gutterBottom sx={{ fontWeight: 600 }}>
                                                        {series.key}
                                                    </Typography>
                                                    <Typography variant="body2" color="textSecondary">
                                                        <strong>File:</strong> {series.file}
                                                    </Typography>
                                                    <Typography variant="body2" color="textSecondary">
                                                        <strong>Tag:</strong> {series.tag || 'N/A'}
                                                    </Typography>
                                                    <Typography variant="body2" color="textSecondary">
                                                        <strong>Points:</strong> {series.count}
                                                    </Typography>
                                                </Paper>
                                            </Grid>
                                        ))}
                                    </Grid>
                                </Paper>
                            </Box>
                        </Paper>
                    </Box>
                )}
            </DialogContent>

            <DialogActions sx={{ p: 2, background: '#ecf0f1' }}>
                <Button
                    onClick={handlePrint}
                    startIcon={<PrintIcon />}
                    variant="outlined"
                    sx={{ fontWeight: 500 }}
                >
                    Print
                </Button>
                <Button
                    onClick={handleDownload}
                    startIcon={<DownloadIcon />}
                    variant="contained"
                    disabled={!reportData}
                    sx={{ 
                        background: 'linear-gradient(135deg, #3498db 0%, #2980b9 100%)',
                        fontWeight: 500 
                    }}
                >
                    Download HTML
                </Button>
                <Button onClick={onClose} variant="text" sx={{ fontWeight: 500 }}>
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default LeakReportViewer;
