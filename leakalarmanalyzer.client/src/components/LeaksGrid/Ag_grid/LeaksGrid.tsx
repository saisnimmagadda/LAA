import React, { useMemo, useCallback, useState, useRef, useEffect, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AgGridReact } from 'ag-grid-react';
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community';
import { Box, Alert, CircularProgress, Button, Snackbar } from '@mui/material';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';
import './AgGridStyles.css';
// CSVDataModal import removed - component not found

// Register AG Grid modules
ModuleRegistry.registerModules([AllCommunityModule]);

// Redux-powered data fetching
import { useAppDispatch, useAppSelector } from '../../../store/hooks.ts';
import {
    fetchLeakAlarms,
    analyzeLeakAlarm,
    generateReport,
    selectFilteredLeakAlarms,
    selectSearchQuery as selectSearchQueryState,
    setSearchQuery as setSearchQueryAction,
    selectAnalysisInProgress,
    fetchTrends,
} from '../../../store/slices/leakAlarmsSlice.ts';
import { exportToExcel, exportToCSV } from '../gridutils/export';
import TableToolbar from '../gridcomponents/TableToolbar';
import type { LeakIncident, BackendReportResponse } from '../types';
import CustomHeader from './CustomHeader';
import type { ColDef } from 'ag-grid-community';

// Grid Props Interface
interface LeaksGridProps {
    customData?: LeakIncident[];
    customActions?: {
        onAnalyze?: (data: any) => Promise<void>;
        onReport?: (data: any) => Promise<void>;
        onEdit?: (data: any) => void;
        onDelete?: (data: any) => void;
        onView?: (data: any) => void;
        onExport?: (data: any) => void;
        onCustomAction?: (actionType: string, data: any) => void;
        onTrends?: (data: any) => Promise<void>; // Add this to the interface
    };
    enableCustomToolbar?: boolean;
    customColumns?: ColDef<LeakIncident>[];
    onGridAction?: (action: string, data: any) => void;
}


// Enhanced Action Cell Renderer Component
const ActionCellRenderer: React.FC<any> = (props) => {
    const [analyzingId, setAnalyzingId] = useState<number | string | null>(null);
    const [reportingId, setReportingId] = useState<number | string | null>(null);
    const [editingId, setEditingId] = useState<number | string | null>(null);
    const [trendingId, setTrendingId] = useState<number | string | null>(null);
    
    const { 
        data, 
        onAnalyze, 
        onReport, 
        onEdit,
        onDelete,
        onView,
        onTrends,
        isAnalysisInProgress,
        isGeneratingReport,
        customActions = {}
    } = props;

    const handleAnalyze = async () => {
        const rowId = data?.Id ?? data?.id ?? data?.ID ?? null;
        setAnalyzingId(rowId);
        const dateStartTime = new Date(data.leakStartTime);
        const dateEndTime = new Date(data.leakEndTime);

        try {
            // Using ISO format for backend
            await onAnalyze(
                rowId,
                data.model,
                data.vbs,
                data.vbsAvgPeriod,
                data.leakLeg,
                data.leakSize,
                data.leakDistance,
                dateStartTime,  // Pass the parsed startDate
                dateEndTime   // Pass the parsed endDate
            );
        } finally {
            setAnalyzingId(null);
        }
    };

      

    // downloadReportHtml function removed - now handled by report viewer

    const handleReport = async () => {
        const rowId = data?.Id ?? data?.id ?? data?.ID ?? null;
        setReportingId(rowId);
        try {
            // Call the onReport function to generate the report
        await onReport(
                rowId,
                data.model,
                data.vbs,
                data.vbsAvgPeriod,
                data.leakLeg,
                data.leakSize,
                data.leakDistance,
                data.leakStartTime,
                data.leakEndTime
            );
        
        } catch (error) {
            console.error('❌ Error in handleReport:', error);
        } finally {
            setReportingId(null);
        }
    };

    const handleTrends = async () => {
        const rowId = data?.Id ?? data?.id ?? data?.ID ?? null;
        setTrendingId(rowId);
        try {
            // Call the onTrends function
            await onTrends(
                rowId,
                data.model,
                data.vbs,
                data.vbsAvgPeriod,
                data.leakLeg,
                data.leakSize,
                data.leakDistance,
                data.leakStartTime,
                data.leakEndTime
            );
        } catch (error) {
            console.error('❌ Error in handleTrends:', error);
        } finally {
            setTrendingId(null);
        }
    };

    const handleEdit = () => {
        const rowId = data?.Id ?? data?.id ?? data?.ID ?? null;
        setEditingId(rowId);
        if (onEdit || customActions.onEdit) {
            (customActions.onEdit || onEdit)?.(data);
        }
        setEditingId(null);
    };

    const handleDelete = () => {
        if (onDelete || customActions.onDelete) {
            (customActions.onDelete || onDelete)?.(data);
        }
    };

    const handleView = () => {
        if (onView || customActions.onView) {
            (customActions.onView || onView)?.(data);
        }
    };    
    return (
        <div 
            style={{ 
                display: 'flex', 
                flexDirection: 'row', 
                flexWrap: 'wrap', 
                 columnGap: '6px',
                 rowGap: '4px',
                alignItems: 'center', 
                justifyContent: 'center', 
                height: '100%'
            }}
            data-actions={[
                onAnalyze ? 'Analyze' : '',
                onReport ? 'Report' : '',
                onTrends ? 'Trends' : '' // Add Trends to data-actions
            ].filter(Boolean).join(' ')}
        >
            {/* Default Actions */}
            {onAnalyze && (
            <Button
                variant="contained"
                color="info"
                size="small"
                disabled={data.isAnalyzed === 1 || analyzingId === (data?.Id ?? data?.id) || reportingId === (data?.Id ?? data?.id) || isAnalysisInProgress}
                onClick={handleAnalyze}
                sx={{ 
                    minHeight: 22,
                    fontSize: '0.68rem',
                    px: 1.2,
                    py: 0.2,
                    position: 'relative',
                    overflow: 'hidden',
                    borderRadius: '999px',
                    textTransform: 'none',
                    fontWeight: 600
                }}
            >
                <span style={{ opacity: analyzingId === (data?.Id ?? data?.id) ? 0.4 : 1 }}>
                    Analyze
                </span>
                {analyzingId === (data?.Id ?? data?.id) && (
                    <CircularProgress 
                        size={12} 
                        color="inherit" 
                        sx={{ 
                            position: 'absolute', 
                            top: '50%', 
                            left: '50%', 
                            marginTop: '-6px', 
                            marginLeft: '-6px' 
                        }} 
                    />
                )}
            </Button>
            )}
            
            {onReport && (
            <Button
                variant="contained"
                color="secondary"
                size="small"
                disabled={data.isAnalyzed === 0 || analyzingId === (data?.Id ?? data?.id) || reportingId === (data?.Id ?? data?.id) || isAnalysisInProgress || isGeneratingReport}
                onClick={() => {
                    console.log('🔘 Report button clicked for:', data);
                    handleReport();
                }}
                sx={{ 
                    minHeight: 22,
                    fontSize: '0.68rem',
                    px: 1.2,
                    py: 0.2,
                    position: 'relative',
                    overflow: 'hidden',
                    borderRadius: '999px',
                    textTransform: 'none',
                    fontWeight: 600
                }}
            >
                <span style={{ opacity: reportingId === (data?.Id ?? data?.id) ? 0.4 : 1 }}>
                    Report
                </span>
                {reportingId === (data?.Id ?? data?.id) && (
                    <CircularProgress 
                        size={12} 
                        color="inherit" 
                        sx={{ 
                            position: 'absolute', 
                            top: '50%', 
                            left: '50%', 
                            marginTop: '-6px', 
                            marginLeft: '-6px' 
                        }} 
                    />
                )}
                {isGeneratingReport && reportingId === (data?.Id ?? data?.id) && (
                    <CircularProgress 
                        size={12} 
                        color="inherit" 
                        sx={{ 
                            position: 'absolute', 
                            top: '50%', 
                            left: '50%', 
                            marginTop: '-6px', 
                            marginLeft: '-6px' 
                        }} 
                    />
                )}
            </Button>
            )}

            {onTrends && (
<Button
    variant="contained"
    color="success"
    size="small"
    disabled={data.isAnalyzed === 0 || analyzingId === (data?.Id ?? data?.id) || reportingId === (data?.Id ?? data?.id) || trendingId === (data?.Id ?? data?.id) || isAnalysisInProgress || isGeneratingReport}
    onClick={() => {
        console.log('📈 Trends button clicked for:', data);
        handleTrends();
    }}
    sx={{ 
        minHeight: 22,
        fontSize: '0.68rem',
        px: 1.2,
        py: 0.2,
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '999px',
        textTransform: 'none',
        fontWeight: 600
    }}
>
    <span style={{ opacity: trendingId === (data?.Id ?? data?.id) ? 0.4 : 1 }}>
        Trends
    </span>
    {trendingId === (data?.Id ?? data?.id) && (
        <CircularProgress 
            size={12} 
            color="inherit" 
            sx={{ 
                position: 'absolute', 
                top: '50%', 
                left: '50%', 
                marginTop: '-6px', 
                marginLeft: '-6px' 
            }} 
        />
    )}
</Button>
)}

            {/* Additional Custom Actions */}
            {(onEdit || customActions.onEdit) && (
                <Button
                    variant="outlined"
                    color="primary"
                    size="small"
                    onClick={handleEdit}
                    disabled={editingId === (data?.Id ?? data?.id)}
                    sx={{ 
                        minHeight: 22,
                        fontSize: '0.68rem',
                        px: 1.2,
                        py: 0.2,
                        borderRadius: '999px',
                        textTransform: 'none',
                        fontWeight: 600
                    }}
                >
                    Edit
                </Button>
            )}

            {(onView || customActions.onView) && (
                <Button
                    variant="outlined"
                    color="success"
                    size="small"
                    onClick={handleView}
                    sx={{ 
                        minHeight: 22,
                        fontSize: '0.68rem',
                        px: 1.2,
                        py: 0.2,
                        borderRadius: '999px',
                        textTransform: 'none',
                        fontWeight: 600
                    }}
                >
                    View
                </Button>
            )}

            {(onDelete || customActions.onDelete) && (
                <Button
                    variant="outlined"
                    color="error"
                    size="small"
                    onClick={handleDelete}
                    sx={{ 
                        minHeight: 22,
                        fontSize: '0.68rem',
                        px: 1.2,
                        py: 0.2,
                        borderRadius: '999px',
                        textTransform: 'none',
                        fontWeight: 600
                    }}
                >
                    Delete
                </Button>
            )}
        </div>
    );
};

const LeaksGrid: React.FC<LeaksGridProps> = memo(({
    customData,
    customActions,
    enableCustomToolbar = true,
    customColumns,
    onGridAction
}) => {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const hookData = useAppSelector(selectFilteredLeakAlarms as unknown as (state: any) => LeakIncident[]);
    // const isLoading = useAppSelector(selectLeakAlarmsLoading as unknown as (state: any) => boolean);
    const isAnalysisInProgress = useAppSelector(selectAnalysisInProgress as unknown as (state: any) => boolean);

    const searchQuery = useAppSelector(selectSearchQueryState as unknown as (state: any) => string);

    // Report generation state
    const [isGeneratingReport, setIsGeneratingReport] = useState(false);

    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [showError, setShowError] = useState(false);

    const setSearchQuery = useCallback((q: string) => {
        dispatch(setSearchQueryAction(q));
    }, [dispatch]);

     
      
 
      
      const handleAnalyze = useCallback(async (
        id: number,
        model: string,
        vbs: string,
        vbsAvgPeriod: string,
        leakLeg: string,
        leakSize: string,
        leakDistance: string,
        StartTime:  Date,
        EndTime:  Date |null
      ) => {
        try {
          const analyzePayload = {
             id, model, vbs, vbsAvgPeriod, leakLeg, leakSize, leakDistance,StartTime, EndTime          // Date object or null
           };
          const result = await dispatch(analyzeLeakAlarm(analyzePayload as any));
          
          // Check if analysis was successful
          if (result.payload && typeof result.payload === 'object' && 'success' in result.payload && result.payload.success) {
            const analyzeDebugMode = Boolean(
                (result.payload as any)?.debugMode ?? (result.payload as any)?.DebugMode
            );
            console.log('✅ Analysis successful, generating report automatically...');
            
            // Automatically generate report with same parameters
            const reportPayload = {
              id, model, vbs, vbsAvgPeriod, leakLeg, leakSize, leakDistance, StartTime, EndTime
            };
            
            const reportResult = await dispatch(generateReport(reportPayload as any));
            const leakData = hookData.find(item => item.Id === id) || null;
            
            if (leakData && reportResult.payload) {
              const reportData = reportResult.payload as BackendReportResponse;
              const reportDebugMode = Boolean(reportData?.DebugMode ?? reportData?.debugMode);
              const debugMode = analyzeDebugMode || reportDebugMode;
              // Navigate to report viewer
              navigate('/report-viewer', {
                state: {
                  leakData,
                  reportData,
                  debugMode
                }
              });
              console.log('📊 Report opened in viewer automatically');
            }
          } else {
            console.log('❌ Analysis failed or returned success: false');
            const errorMsg = (result.payload as any)?.errorMessage || 'Analysis failed';
            setErrorMessage(errorMsg);
            setShowError(true);
            
            // Auto-hide after 5 seconds
            setTimeout(() => {
                setShowError(false);
                setErrorMessage(null);
            }, 5000);
          }
        } catch (error) {
          console.error('❌ Error during analysis:', error);
        }
      }, [dispatch, hookData, navigate]);
      
    const handleReport = useCallback(async (
        id: number,
        model: string,
        vbs: string,
        vbsAvgPeriod: string,
        leakLeg: string,
        leakSize: string,
        leakDistance: string,
        StartTime:  Date,
        EndTime:  Date |null
    ) => {
        try {
            setIsGeneratingReport(true);
            const reportPayload = {
                id, model, vbs, vbsAvgPeriod, leakLeg, leakSize, leakDistance, StartTime, EndTime
            };
            const result = await dispatch(generateReport(reportPayload as any));
            const leakData = hookData.find(item => item.Id === id) || null;
            if (leakData && result.payload) {
                const reportData = result.payload as BackendReportResponse;
                const debugMode = Boolean(reportData?.DebugMode ?? reportData?.debugMode);
                // Navigate to report viewer instead of downloading
                navigate('/report-viewer', {
                    state: {
                        leakData,
                        reportData,
                        debugMode
                    }
                });
                console.log('📊 Report opened in viewer');
            }
            
            return result.payload;
        } catch (error) {
            console.error('❌ Error generating report:', error);
            alert('Failed to generate report. Please try again.');
            return null;
        } finally {
            setIsGeneratingReport(false);
        }
    }, [dispatch, hookData, navigate]);

    // const handleTrends = useCallback(async (
    //     Id: number,
    //     model: string,
    //     vbs: string,
    //     vbsAvgPeriod: string,
    //     leakLeg: string,
    //     leakSize: string,
    //     leakDistance: string,
    //     StartTime: Date,
    //     EndTime: Date
    // ) => {
     
    //     try {
    //         navigate('/trends', { 
    //             state: { 
    //                 q: { Id, model, vbs, vbsAvgPeriod, leakLeg, leakSize, leakDistance,StartTime, EndTime }
    //             } 
    //         });
    //     } catch (error) {
    //     }
    // }, [navigate]);
     function isoLocalUnspecified(d?: Date | string | number | null) {
        if (d == null) return null;
        const x = new Date(d);
        if (isNaN(x.getTime())) return null;
        const pad2 = (n: number) => String(n).padStart(2, '0');
        return `${x.getFullYear()}-${pad2(x.getMonth()+1)}-${pad2(x.getDate())}` +
               `T${pad2(x.getHours())}:${pad2(x.getMinutes())}:${pad2(x.getSeconds())}`;
      }

      
    const handleTrends = useCallback(async (
        Id: number,
        model: string,
        vbs: string,
        vbsAvgPeriod: string,
        leakLeg: string,
        leakSize: string,
        leakDistance: string,
        StartTime: Date,
        EndTime: Date
    ) => {
        try {
            // Prepare the query payload for the API call
            const queryPayload = {
                id: Id,
                model,
                vbs,
                vbsAvgPeriod,
                leakSize,
                leakLeg,
                leakDistance,
                StartTime,
                EndTime
            };
         ////  await dispatch(fetchTrends(queryPayload));
            const payloadData = {
                Id,
                model,
                vbs,
                vbsAvgPeriod,
                leakLeg,
                leakSize,
                leakDistance,
                StartTime: isoLocalUnspecified(StartTime),
                EndTime: isoLocalUnspecified(EndTime),
                applicationType: 'LAA',
            };
            const trendsUrl = 'http://localhost:5173/';
            const urlWithParams = new URL(trendsUrl);
            
            // Add payload data as URL parameters
            Object.entries(payloadData).forEach(([key, value]) => {
                urlWithParams.searchParams.append(key, String(value));
            });

            // Open in new tab/window
            window.open(urlWithParams.toString(), '_blank');
            
        } catch (error) {
            console.error('❌ Error fetching trends data:', error);
            // Fallback: navigate without API data if the call fails
            const startTimeISO = StartTime instanceof Date 
                ? StartTime.toISOString() 
                : new Date(StartTime).toISOString();
            
            const endTimeISO = EndTime instanceof Date 
                ? EndTime.toISOString() 
                : new Date(EndTime).toISOString();

            const fallbackPayload = {
                Id,
                model,
                vbs,
                vbsAvgPeriod,
                leakLeg,
                leakSize,
                leakDistance,
                StartTime: startTimeISO,
                EndTime: endTimeISO,
                applicationType: 'LAA',
            };

            const trendsUrl = 'http://localhost:5173/';
            const urlWithParams = new URL(trendsUrl);
            
            Object.entries(fallbackPayload).forEach(([key, value]) => {
                urlWithParams.searchParams.append(key, String(value));
            });

            window.open(urlWithParams.toString(), '_blank');
        }
    }, [dispatch]);

    useEffect(() => {
        // initial fetch; ongoing polling handled by middleware
        dispatch(fetchLeakAlarms());
    }, [dispatch]);

    // Use custom data if provided, otherwise use hook data
    const data: LeakIncident[] = (customData as LeakIncident[] | undefined) || (hookData as unknown as LeakIncident[]);

    // Grid action handler
    const handleGridAction = useCallback((action: string, rowData: any) => {
        if (onGridAction) {
            onGridAction(action, rowData);
        }
        console.log(`Grid action: ${action}`, rowData);
    }, [onGridAction]);

    const rowHeight = 40;
    const headerHeight = 40;

    const containerRef = useRef<HTMLDivElement>(null);
    const gridApiRef = useRef<any>(null);
    const lastFilterColIdRef = useRef<string | null>(null);
    const [pageSize, setPageSize] = useState(10);

    // Fit columns responsively
    const fitColumns = useCallback((api: any) => {
        if (!api) return;
        try {
            if (typeof api.sizeColumnsToFit === 'function') {
                api.sizeColumnsToFit();
            } else if (api.getColumns && api.autoSizeColumns) {
                const allIds = api.getColumns().map((c: any) => c.getColId?.()).filter(Boolean);
                api.autoSizeColumns(allIds, true);
            }
        } catch (_) {
            // ignore
        }
    }, []);

    const calculatePageSize = useCallback(() => {
        if (!containerRef.current || !gridApiRef.current) return;

        const containerHeight = containerRef.current.clientHeight;
        const availableHeight = containerHeight - headerHeight;
        const rowsFit = Math.floor(availableHeight / rowHeight);
        const newPageSize = Math.min(Math.max(rowsFit, 1), data.length);

        if (newPageSize !== pageSize) {
            setPageSize(newPageSize);
            
            // Use the correct AG Grid API methods
            try {
                // Try different API methods that might be available
                if (gridApiRef.current.paginationSetPageSize) {
                    gridApiRef.current.paginationSetPageSize(newPageSize);
                } else if (gridApiRef.current.setGridOption) {
                    gridApiRef.current.setGridOption('paginationPageSize', newPageSize);
                } else if (gridApiRef.current.gridOptions) {
                    gridApiRef.current.gridOptions.paginationPageSize = newPageSize;
                    gridApiRef.current.refreshCells();
                }
            } catch (error) {
                console.warn('Could not set pagination page size:', error);
                // Fallback: just update the state and let the grid re-render
                setPageSize(newPageSize);
            }
        }
    }, [pageSize, data.length]);

    useEffect(() => {
        calculatePageSize();
        const handleResize = () => {
            calculatePageSize();
            if (gridApiRef.current) fitColumns(gridApiRef.current);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [calculatePageSize, fitColumns]);

    const onGridReady = useCallback((params: any) => {
        gridApiRef.current = params.api;
        // Wait a bit for the grid to be fully initialized
        setTimeout(() => {
            calculatePageSize();
            try {
                params.api.ensureColumnVisible('leakEndTime');
            } catch (e) {
                // ignore
            }
            fitColumns(params.api);
        }, 100);
    }, [calculatePageSize, fitColumns]);

    // Allow only one active column filter at a time
    const handleFilterOpened = useCallback((e: any) => {
        try {
            const colId = e?.column?.getColId?.() || null;
            lastFilterColIdRef.current = colId;
            const api = gridApiRef.current || e?.api;
            if (!api) return;
            const model = (api.getFilterModel && api.getFilterModel()) || {};
            if (!colId) return;
            const next: any = {};
            if (model[colId]) next[colId] = model[colId];
            api.setFilterModel(next);
        } catch (_) {
            // ignore
        }
    }, []);

    const handleFilterChanged = useCallback((e: any) => {
        try {
            const api = gridApiRef.current || e?.api;
            if (!api) return;
            const colId = lastFilterColIdRef.current;
            const model = (api.getFilterModel && api.getFilterModel()) || {};
            const keys = Object.keys(model);
            if (keys.length <= 1) return;
            const keepId = colId && model[colId] ? colId : keys[keys.length - 1];
            const next: any = {};
            next[keepId] = model[keepId];
            api.setFilterModel(next);
        } catch (_) {
            // ignore
        }
    }, []);

    // Your existing columnDefs, actionsColumn, filteredData etc. remain unchanged

    // Update your gridOptions to use dynamic paginationPageSize
    const gridOptions = useMemo(() => ({
        theme: 'legacy' as 'legacy', // Use legacy theme to avoid conflicts with CSS
        pagination: true,
        paginationPageSize: pageSize,
        paginationPageSizeSelector: [5, 10, 25, 50, 100],
        // Horizontal scroll hidden per request; vertical remains
        suppressScrollOnNewData: false,
        suppressHorizontalScroll: false,
        suppressVerticalScroll: false,
        // Enable column virtualization for better performance
        suppressColumnVirtualisation: false,
        suppressRowVirtualisation: true,
        defaultColDef: {
            sortable: true,
            resizable: true,
            headerComponent: CustomHeader,
            // use minWidth without flex so columns don't shrink off-screen
            minWidth: 120,
            cellStyle: {
                fontFamily: 'Century Gothic',
                fontSize: '13px',
                textAlign: 'center',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            },
            headerClass: 'custom-header-cell',
            headerComponentParams: {
                style: {
                    textAlign: 'center',
                    justifyContent: 'center'
                }
            }
        },
        rowHeight: 40,
        headerHeight: 40,
        animateRows: true,
        rowSelection: 'single' as 'single',
        suppressRowClickSelection: true,
        rowClass: 'custom-row',
        getRowStyle: (_params: any) => ({
            backgroundColor: '#fff',
            borderBottom: '1px solid #e0e0e0'
        })
    }), [pageSize]);
    const defaultColumns: ColDef<LeakIncident>[] = [
        {
            headerName: 'Model',
            field: 'model',
            filter: 'agTextColumnFilter',
            cellRenderer: (params: any) => params.value || 'N/A',
            minWidth: 140,
            headerClass: 'custom-header'
        },
        {
            headerName: 'VBS',
            field: 'vbs',
            filter: 'agTextColumnFilter', 
            cellRenderer: (params: any) => params.value || 'N/A',
            minWidth: 120,
            headerClass: 'custom-header'
        },
        {
            headerName: 'Avg. Period',
            field: 'vbsAvgPeriod',
            filter: 'agTextColumnFilter',
            minWidth: 160,
            headerClass: 'custom-header'
        },
        {
            headerName: 'Leak Size (bbl/h)',
            field: 'leakSize',
            filter: 'agNumberColumnFilter',
            filterParams: {
                allowedCharPattern: '\\d\\-\\.',
                numberParser: (text: string) => {
                    if (!text) return null;
                    const numericPart = text.split(' ')[0];
                    const parsed = parseFloat(numericPart);
                    return isNaN(parsed) ? null : parsed;
                },
                suppressAndOrCondition: false,
            },
            cellRenderer: (params: any) => {
                const value = params.value;
                if (value == null || value === '') return 'N/A';
                const numericPart = String(value).split(' ')[0];
                return numericPart || 'N/A';
            },
            valueGetter: (params) => {
                const raw = params.data?.leakSize;
                if (raw == null) return null;
                const numericPart = String(raw).split(' ')[0];
                const parsed = parseFloat(numericPart);
                return isNaN(parsed) ? null : parsed;
            },
            minWidth: 190,
            headerClass: 'custom-header'
        },
        {
            headerName: 'Mile Post (miles)',
            field: 'leakDistance',
            filter: 'agNumberColumnFilter',
            filterParams: {
                allowedCharPattern: '\\d\\-\\.',
                numberParser: (text: string) => {
                    if (!text) return null;
                    const numericPart = text.split(' ')[1];
                    const parsed = parseFloat(numericPart);
                    return isNaN(parsed) ? null : parsed;
                },
                suppressAndOrCondition: false,
            },
            cellRenderer: (params: any) => {
                const value = params.value;
                if (value == null || value === '') return 'N/A';
                const numericPart = String(value).split(' ')[0];
                return numericPart || 'N/A';
            },
            valueGetter: (params) => {
                const raw = params.data?.leakDistance;
                if (raw == null) return null;
                const numericPart = String(raw).split(' ')[0];
                const parsed = parseFloat(numericPart);
                return isNaN(parsed) ? null : parsed;
            },
            minWidth: 190,
            headerClass: 'custom-header'
        },
        {
            headerName: 'Start Time',
            field: 'leakStartTime',
            filter: 'agDateColumnFilter',
            filterParams: {
                comparator: (filterLocalDateAtMidnight: Date, cellValue: string) => {
                    if (!cellValue) return -1;
                    
                    const cellDate = new Date(cellValue);
                    if (isNaN(cellDate.getTime())) return -1;
                    
                    // Compare dates only (ignore time for filtering)
                    const cellDateOnly = new Date(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate());
                    const filterDateOnly = new Date(filterLocalDateAtMidnight.getFullYear(), filterLocalDateAtMidnight.getMonth(), filterLocalDateAtMidnight.getDate());
                    
                    if (cellDateOnly < filterDateOnly) return -1;
                    if (cellDateOnly > filterDateOnly) return 1;
                    return 0;
                },
                browserDatePicker: true,
                minValidYear: 2000,
                maxValidYear: 2100,
                suppressAndOrCondition: false,
                inRangeFloatingFilterDateFormat: 'yyyy-MM-dd',
            },
            cellRenderer: (params: any) => {
                if (!params.value) return 'N/A';
                const date = new Date(params.value);
                if (isNaN(date.getTime())) return 'Invalid Date';
                
                // Debug: Show what datetime values we're getting from grid
                console.log('📅 Start Time - Raw from grid:', params.value, 'Parsed date:', date.toISOString());
                
                // Format: MM/DD/YYYY HH:MM:SS AM/PM
                return date.toLocaleString('en-US', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false
                });
            },
            // valueGetter: (params) => {
            //     const raw = params.data?.leakStartTime;
            //     if (!raw) return null;
            //     const date = new Date(raw);
            //     console.log('📅 End Time - Raw from grid:', raw, 'Parsed date:', date.toISOString());
            //     return isNaN(date.getTime()) ? null : date;
            // },
            minWidth: 220,
            headerClass: 'custom-header'
        },
        {
            headerName: 'End Time',
            field: 'leakEndTime',
            filter: 'agDateColumnFilter',
            filterParams: {
                comparator: (filterLocalDateAtMidnight: Date, cellValue: string) => {
                    if (!cellValue) return -1;
                    
                    const cellDate = new Date(cellValue);
                    if (isNaN(cellDate.getTime())) return -1;
                    
                    // Compare dates only (ignore time for filtering)
                    const cellDateOnly = new Date(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate());
                    const filterDateOnly = new Date(filterLocalDateAtMidnight.getFullYear(), filterLocalDateAtMidnight.getMonth(), filterLocalDateAtMidnight.getDate());
                    
                    if (cellDateOnly < filterDateOnly) return -1;
                    if (cellDateOnly > filterDateOnly) return 1;
                    return 0;
                },
                browserDatePicker: true,
                minValidYear: 2000,
                maxValidYear: 2100,
                suppressAndOrCondition: false,
                inRangeFloatingFilterDateFormat: 'yyyy-MM-dd',
                // Handle null values for end time
                nullComparator: (filterLocalDateAtMidnight: Date, cellValue: any) => {
                    return cellValue == null ? 0 : -1;
                }
            },
            cellRenderer: (params: any) => {
                if (!params.value) return 'N/A';
                const date = new Date(params.value);
                if (isNaN(date.getTime())) return 'Invalid Date';
                
                // Debug: Show what datetime values we're getting from grid
                console.log('📅 End Time - Raw from grid:', params.value, 'Parsed date:', date.toISOString());
                
                // Format: MM/DD/YYYY HH:MM:SS AM/PM
                return date.toLocaleString('en-US', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false
                });
            },
            // valueGetter: (params) => {
            //     const raw = params.data?.leakEndTime;
            //     if (!raw) return null;
            //     const date = new Date(raw);
            //     console.log('📅 End Time - Raw from grid:', raw, 'Parsed date:', date.toISOString());
            //     return isNaN(date.getTime()) ? null : date;
            // },
            minWidth: 220,
            headerClass: 'custom-header'
        },
        {
            headerName: 'Is Analyzed',
            field: 'isAnalyzed',
            hide: true,
            filter: 'agTextColumnFilter', 
            cellRenderer: (params: any) => {
                const v = params.value;
                const isEnabled = v === 1 || v === '1' || v === true || v === 'true';
                return isEnabled ? 'Enabled' : 'Disabled';
            },
            minWidth: 140,
            headerClass: 'custom-header'
        }
    ];

    // Actions column
    const actionsColumn: ColDef<LeakIncident> = {
        headerName: 'Actions',
        field: 'actions' as any,
        // Show Actions column; not pinned so it scrolls with others
        hide: false,
        sortable: false,
        filter: 'agTextColumnFilter',
        suppressHeaderMenuButton: true,
        headerComponent: CustomHeader,
        cellRenderer: ActionCellRenderer,
        // Ensure enough room for small pill buttons and prevent size-to-fit from shrinking too far
        minWidth: 220,  // Increase from 220 to 280
        width: 240,     // Increase from 220 to 280
        suppressSizeToFit: true,
        resizable: true,
        cellRendererParams: {
            onAnalyze: customActions?.onAnalyze || handleAnalyze,
            onReport: customActions?.onReport || handleReport,
            onTrends: customActions?.onTrends || handleTrends,  // Add this line
            onEdit: customActions?.onEdit,
            onDelete: customActions?.onDelete,
            onView: customActions?.onView,
            onCustomAction: customActions?.onCustomAction,
            customActions,
            isAnalysisInProgress,
            isGeneratingReport,
            onGridAction: handleGridAction
        }
    };

    // Column Definitions - use custom columns if provided, otherwise use defaults
    const columnDefs = useMemo((): ColDef<LeakIncident>[] => {
        const columns = customColumns || defaultColumns;
        return [...columns, actionsColumn];
    }, [customColumns, customActions, handleAnalyze, handleReport, isAnalysisInProgress, handleGridAction]);

    const filteredData: LeakIncident[] = useMemo(() => {
        let filtered: LeakIncident[] = data;
        if (searchQuery && searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter((incident: LeakIncident) => 
                Object.values(incident).some((value) =>
                    value?.toString().toLowerCase().includes(query)
                )
            );
        }
        return filtered;
    }, [data, searchQuery]);

    // Grid ready callback

    // Do not block the grid with a spinner; show data immediately and refresh in the background

    return (
        <>
            <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                height: 'calc(100vh - 91px)',
                width: '100%',
                px: 0,
                bgcolor: '#fff',
                overflow: 'hidden'
            }}>

            <Snackbar 
            open={showError}
            autoHideDuration={5000}
            onClose={() => setShowError(false)}
            anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            >
                <Alert 
                        onClose={() => setShowError(false)} 
                        severity="error" 
                        sx={{ 
                            width: '100%',
                            fontFamily: 'Century Gothic',
                            fontSize: '14px'
                        }}
                    >
                        {errorMessage}
                    </Alert>
            </Snackbar>

            
            {isAnalysisInProgress && (
                <Alert 
                    severity="info" 
                    sx={{ 
                        mx: 2, 
                        mt: 1, 
                        mb: 1,
                        fontFamily: 'Century Gothic',
                        fontSize: '13px'
                    }}
                >
                    Analysis in progress... Please wait. Database updates are paused during analysis.
                </Alert>
            )}
            

            
            {enableCustomToolbar && (
                <TableToolbar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                    onExportExcel={() => {
                        if (customActions?.onExport) {
                            customActions.onExport(filteredData);
                        } else {
                            exportToExcel(filteredData);
                        }
                    }}
                    onExportCSV={() => {
                        if (customActions?.onExport) {
                            customActions.onExport(filteredData);
                        } else {
                            exportToCSV(filteredData);
                        }
                    }}
                />
            )}

            <Box 
                ref={containerRef}
                sx={{ 
                mx: 2,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                flex: 1,
                mb: 1
                }}
            >
               <div className="ag-theme-alpine custom-ag-grid" style={{ 
                   width: '100%', 
                   height: '100%',
                   borderRadius: '10px',
                   overflow: 'auto',
                   border: '1px solid #e0e0e0'
               }}>
        <AgGridReact
          columnDefs={columnDefs}
          rowData={filteredData}
          gridOptions={gridOptions}
          onGridReady={onGridReady}
          onFilterOpened={handleFilterOpened}
          onFilterChanged={handleFilterChanged}
          onGridSizeChanged={(e: any) => { try { fitColumns(e.api); } catch(_) {} }}
          onFirstDataRendered={(e: any) => { try { fitColumns(e.api); } catch(_) {} }}
        />
      </div>
            </Box>
        </Box>
        </>
    );
});

export default LeaksGrid; 