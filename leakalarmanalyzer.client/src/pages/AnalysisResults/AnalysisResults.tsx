import React, { useEffect, useState } from 'react';
import { Box, Typography, Button, Paper, Divider } from '@mui/material';
import createPlotlyComponent from 'react-plotly.js/factory';
import Plotly from 'plotly.js-dist-min';
const Plot = createPlotlyComponent(Plotly);
import { jsPDF } from 'jspdf';
import DownloadIcon from '@mui/icons-material/Download';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useNavigate, useLocation } from 'react-router-dom';
import type { AnalysisResponse } from '../../components/LeaksGrid/types';
import './AnalysisResults.css';

declare global {
    interface Window { Plotly: any; }
}

const AnalysisResults: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [analysisData, setAnalysisData] = useState<AnalysisResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [plotly1Node, setPlotly1Node] = useState<HTMLElement | null>(null);
    const [plotly2Node, setPlotly2Node] = useState<HTMLElement | null>(null);
    const [pdfLoading, setPdfLoading] = useState(false);

    useEffect(() => {
        if (location.state?.analysisData) {
            setAnalysisData(location.state.analysisData);
            setIsLoading(false);
        } else {
            navigate('/grid');
        }
    }, [location.state, navigate]);

    //const convertToLocalTime = (timeString: string): Date => new Date(timeString);
    const formatTimeForDisplay = (timeString: string): string => new Date(timeString).toLocaleString();

    // PDF generation with chart images
    const generatePDF = async () => {
        if (!analysisData || !plotly1Node || !plotly2Node || !window.Plotly) return;
        setPdfLoading(true);
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        let y = 20;

        // Logo (SVG to PNG base64)
        let logoHeight = 12;
        let logoWidth = 18;
        let logoY = 20;
        let logoDrawn = false;
        try {
            // Fetch the SVG file and convert to PNG data URL
            const svgUrl = window.location.origin + '/MAIwebLogo.svg';
            const svgResp = await fetch(svgUrl);
            const svgText = await svgResp.text();
            const svgBlob = new Blob([svgText], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(svgBlob);
            const img = new window.Image();
            img.src = url;
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
            });
            // Draw SVG to canvas and get PNG data URL
            const canvas = document.createElement('canvas');
            canvas.width = 156; // 18mm at 200dpi
            canvas.height = 104; // 12mm at 200dpi
            const ctx = canvas.getContext('2d');
            ctx && ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const pngUrl = canvas.toDataURL('image/png');
            pdf.addImage(pngUrl, 'PNG', 20, logoY, logoWidth, logoHeight);
            logoDrawn = true;
            URL.revokeObjectURL(url);
        } catch (e) { /* ignore logo error */ }
        // Title and line
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(22);
        // Estimate title height (font size in mm is approx fontSize * 0.35)
        const titleFontSize = 22;
        const titleHeight = titleFontSize * 0.35;
        // Vertically center logo and title
        const titleY = logoY + logoHeight / 2 + titleHeight / 2 - 1; // -1 for fine-tuning
        pdf.text('Leak Analysis Report', pageWidth / 2, titleY, { align: 'center' });
        y = titleY + 6; // Small gap below title
        pdf.setDrawColor(41, 128, 185);
        pdf.setLineWidth(1.5);
        pdf.line(20, y, pageWidth - 20, y);
        y += 10;

        // Generated on
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(12);
        pdf.setTextColor(100);
        pdf.text(`Generated on: ${new Date().toLocaleString()}`, pageWidth / 2, y, { align: 'center' });
        y += 10;

        // Leak Detection Parameters Chart
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(15);
        pdf.setTextColor(44, 62, 80);
        pdf.text('Leak Detection Parameters', pageWidth / 2, y, { align: 'center' });
        y += 5;
        // Chart image
        try {
            const img1 = await window.Plotly.toImage(plotly1Node, { format: 'png', width: 900, height: 400, scale: 2 });
            pdf.addImage(img1, 'PNG', 20, y, pageWidth - 40, 50);
            y += 65;
        } catch (e) { y += 65; }

        // Instruments Data Chart
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(15);
        pdf.setTextColor(44, 62, 80);
        pdf.text('Instruments Data', pageWidth / 2, y, { align: 'center' });
        y += 5;
        try {
            const img2 = await window.Plotly.toImage(plotly2Node, { format: 'png', width: 900, height: 400, scale: 2 });
            pdf.addImage(img2, 'PNG', 20, y, pageWidth - 40, 50);
            y += 65;
        } catch (e) { y += 65; }

        // Causes Section
        y += 10;
        if (analysisData.causesInfo && Object.keys(analysisData.causesInfo).length > 0) {
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(14);
            pdf.setTextColor(41, 128, 185);
            pdf.text('Analysis Results & Causes', pageWidth / 2, y, { align: 'center' });
            y += 8;
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(11);
            pdf.setTextColor(44, 62, 80);
            Object.entries(analysisData.causesInfo).forEach(([heading, details]) => {
                if (y > 260) { pdf.addPage(); y = 20; }
                pdf.setFont('helvetica', 'bold');
                pdf.text(heading, 25, y);
                y += 6;
                pdf.setFont('helvetica', 'normal');
                // Render as table: align keys and values
                Object.entries(details).forEach(([key, value]) => {
                    if (y > 280) { pdf.addPage(); y = 20; }
                    // Key at x=30, value at x=70 (fixed column)
                    pdf.text(`${key}:`, 30, y);
                    const wrappedValue = pdf.splitTextToSize(`${value}`, pageWidth - 80);
                    pdf.text(wrappedValue, 70, y);
                    y += 5 * wrappedValue.length;
                });
                y += 4;
            });
        }

        // Footer
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(11);
        pdf.setTextColor(150);
        pdf.text('This report is auto generated by MidstreamAI Leak Alarm Analyzer', pageWidth / 2, 290, { align: 'center' });
        pdf.save('leak_alarm_analysis_report.pdf');
        setPdfLoading(false);
    };

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Typography>Loading analysis results...</Typography>
            </Box>
        );
    }

    if (!analysisData) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <Typography>No analysis data available</Typography>
            </Box>
        );
    }

    // Prepare chart data
    const ldChartData = Object.entries(analysisData.ldData).map(([parameter, values]) => ({
        x: analysisData.ldLocalTimes.map(formatTimeForDisplay),
        y: values,
        type: 'scatter' as const,
        mode: 'lines' as const,
        name: parameter,
        line: { width: 2 },
        showlegend: true
    }));

    const chartLayout = {
        autosize: false,
        width: 800,
        height: 400,
        margin: { l: 60, r: 60, t: 80, b: 80 },
        xaxis: {
            title: { text: 'Time', font: { size: 14, family: 'Century Gothic' } },
            tickangle: -45,
            tickmode: 'auto' as const,
            nticks: 10,
            tickfont: { family: 'Century Gothic', size: 12 }
        },
        yaxis: {
            title: { text: 'Value', font: { size: 14, family: 'Century Gothic' } },
            tickfont: { family: 'Century Gothic', size: 12 }
        },
        legend: {
            orientation: 'h' as const,
            y: -0.15,
            x: 0.5,
            xanchor: 'center' as const,
            font: { family: 'Century Gothic', size: 12 }
        },
        font: { family: 'Century Gothic' },
        plot_bgcolor: 'rgba(0,0,0,0)',
        paper_bgcolor: 'rgba(0,0,0,0)'
    };

    // Multi y-axis logic for instruments chart
    const instrumentEntries = Object.entries(analysisData.instrumentsData);
    // Find min/max for each instrument
    const instrumentRanges = instrumentEntries.map(([name, values]) => {
        const min = Math.min(...values);
        const max = Math.max(...values);
        return { name, min, max, range: Math.abs(max - min) };
    });
    // Use the first instrument as the base axis
    const baseRange = instrumentRanges[0]?.range || 1;
    // Assign y-axes: if range differs by more than 10x, assign a new axis
    let yAxisCount = 1;
    const yAxisMap: Record<string, string> = {};
    yAxisMap[instrumentRanges[0]?.name] = 'y';
    for (let i = 1; i < instrumentRanges.length; i++) {
        const { name, range } = instrumentRanges[i];
        if (range > 10 * baseRange || range < baseRange / 10) {
            yAxisCount++;
            yAxisMap[name] = `y${yAxisCount}`;
        } else {
            yAxisMap[name] = 'y';
        }
    }
    // Build chart data with yaxis assignment
    const instrumentsChartData = instrumentEntries.map(([instrument, values]) => ({
        x: analysisData.instrumentsLocalTimes.map(formatTimeForDisplay),
        y: values,
        type: 'scatter' as const,
        mode: 'lines' as const,
        name: instrument,
        line: { width: 2 },
        showlegend: true,
        yaxis: yAxisMap[instrument]
    }));
    // Build layout with extra y-axes
    const multiYAxisLayout = {
        ...chartLayout,
        title: undefined,
        plot_bgcolor: 'white',
        paper_bgcolor: 'white',
        xaxis: {
            ...chartLayout.xaxis,
            title: undefined,
            tickangle: 0,
            tickvals: [0, Math.floor((analysisData.instrumentsLocalTimes.length - 1) / 2), analysisData.instrumentsLocalTimes.length - 1],
            ticktext: [
                formatTimeForDisplay(analysisData.instrumentsLocalTimes[0]),
                formatTimeForDisplay(analysisData.instrumentsLocalTimes[Math.floor((analysisData.instrumentsLocalTimes.length - 1) / 2)]),
                formatTimeForDisplay(analysisData.instrumentsLocalTimes[analysisData.instrumentsLocalTimes.length - 1])
            ],
            nticks: 3,
            tickfont: { family: 'Century Gothic', size: 12 }
        },
        yaxis: {
            ...chartLayout.yaxis,
            title: undefined
        },
        legend: {
            ...chartLayout.legend,
            y: -0.25
        }
    } as any; // type assertion for dynamic yaxis keys
    // Add extra y-axes to layout
    let yAxisPos = 1.0;
    for (let i = 2; i <= yAxisCount; i++) {
        (multiYAxisLayout as any)[`yaxis${i}`] = {
            title: undefined,
            overlaying: 'y',
            side: 'right',
            position: yAxisPos,
            tickfont: { family: 'Century Gothic', size: 12 }
        };
        yAxisPos += 0.05;
    }
    const chartConfig = {
        responsive: false,
        displayModeBar: true,
        displaylogo: false,
        toImageButtonOptions: {
            format: 'png' as const,
            filename: 'chart',
            height: 800,
            width: 1200,
            scale: 2
        }
    };

    return (
        <Box className="analysis-results-outer">
            {/* Header Row */}
            <Box className="analysis-header-row">
                <Button
                    startIcon={<ArrowBackIcon />}
                    onClick={() => navigate('/grid')}
                    className="header-btn"
                >
                    Back To Leak Alarms
                </Button>
                <Button
                    variant="contained"
                    startIcon={<DownloadIcon />}
                    onClick={generatePDF}
                    className="header-btn pdf-btn"
                    disabled={pdfLoading || !plotly1Node || !plotly2Node}
                >
                    {pdfLoading ? 'Generating...' : 'PDF'}
                </Button>
            </Box>
            {/* Centered Card */}
            <Box className="analysis-report-card">
                <Box sx={{ display: 'flex', alignItems: 'center', width: '100%', mb: 1, position: 'relative', minHeight: '2.5rem' }}>
                    <img src="/MAIwebLogo.svg" alt="MidstreamAI Logo" style={{ height: '2.5rem', position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)' }} />
                    <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
                        <Typography variant="h3" className="report-title" sx={{ m: 0 }}>
                            Leak Analysis Report
                        </Typography>
                    </Box>
                </Box>
                <Divider className="report-divider" />
                <Typography className="report-generated" sx={{ mb: 3 }}>
                    Generated on: {new Date().toLocaleString()}
                </Typography>
                {/* Charts */}
                <Paper className="chart-paper" elevation={3}>
                    <Typography variant="h5" className="chart-title">Leak Detection Parameters</Typography>
                    <Box className="chart-container">
                        <Plot
                            data={ldChartData}
                            layout={{
                                ...chartLayout,
                                title: undefined,
                                plot_bgcolor: 'white',
                                paper_bgcolor: 'white',
                                xaxis: {
                                    ...chartLayout.xaxis,
                                    title: undefined,
                                    tickangle: 0,
                                    tickvals: [0, Math.floor((analysisData.ldLocalTimes.length - 1) / 2), analysisData.ldLocalTimes.length - 1],
                                    ticktext: [
                                        formatTimeForDisplay(analysisData.ldLocalTimes[0]),
                                        formatTimeForDisplay(analysisData.ldLocalTimes[Math.floor((analysisData.ldLocalTimes.length - 1) / 2)]),
                                        formatTimeForDisplay(analysisData.ldLocalTimes[analysisData.ldLocalTimes.length - 1])
                                    ],
                                    nticks: 3,
                                    tickfont: { family: 'Century Gothic', size: 12 }
                                },
                                yaxis: {
                                    ...chartLayout.yaxis,
                                    title: undefined
                                },
                                legend: {
                                    ...chartLayout.legend,
                                    y: -0.25
                                }
                            }}
                            config={{
                                ...chartConfig
                            }}
                            style={{ width: '100%', height: '100%' }}
                            useResizeHandler={false}
                            onInitialized={(_figure, graphDiv) => setPlotly1Node(graphDiv)}
                        />
                    </Box>
                </Paper>
                <Paper className="chart-paper" elevation={3}>
                    <Typography variant="h5" className="chart-title">Instruments Data</Typography>
                    <Box className="chart-container">
                        <Plot
                            data={instrumentsChartData}
                            layout={multiYAxisLayout}
                            config={{
                                ...chartConfig
                            }}
                            style={{ width: '100%', height: '100%' }}
                            useResizeHandler={false}
                            onInitialized={(_figure, graphDiv) => setPlotly2Node(graphDiv)}
                        />
                    </Box>
                </Paper>
                {/* Causes Section */}
                {analysisData.causesInfo && Object.keys(analysisData.causesInfo).length > 0 && (
                    <Paper className="causes-paper" elevation={3}>
                        <Typography variant="h5" className="causes-title">Analysis Results & Causes</Typography>
                        <Divider sx={{ mb: 3 }} />
                        {Object.entries(analysisData.causesInfo).map(([heading, details], index) => (
                            <Box key={index} className="cause-section">
                                <Typography variant="h6" className="cause-heading">{heading}</Typography>
                                <Box className="cause-details">
                                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                        <tbody>
                                            {Object.entries(details).map(([key, value], detailIndex) => (
                                                <tr key={detailIndex} className="cause-item">
                                                    <td className="cause-key" style={{ fontWeight: 600, color: '#34495e', minWidth: 150, padding: '4px 12px 4px 0', fontFamily: 'Century Gothic, sans-serif', verticalAlign: 'top', whiteSpace: 'nowrap' }}>{key}:</td>
                                                    <td className="cause-value" style={{ color: '#2c3e50', fontFamily: 'Century Gothic, sans-serif', lineHeight: 1.4, wordBreak: 'break-all', padding: '4px 0' }}>{value}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </Box>
                                {index < Object.keys(analysisData.causesInfo).length - 1 && (
                                    <Divider sx={{ my: 3 }} />
                                )}
                            </Box>
                        ))}
                    </Paper>
                )}
                {/* Footer */}
                <Typography className="report-footer">This report is auto generated by MidstreamAI Leak Alarm Analyzer</Typography>
            </Box>
        </Box>
    );
};

export default AnalysisResults; 