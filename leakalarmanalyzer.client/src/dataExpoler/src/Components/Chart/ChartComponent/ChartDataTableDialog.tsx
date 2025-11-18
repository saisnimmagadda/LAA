import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  IconButton,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  CircularProgress,
  Alert,
} from '@mui/material';
import { fetchDataTableData } from '../../../api/dataTableService';
import type { DataTableRequest, DataTableResponse } from '../../../api/dataTableService';
import { fetchThroptDataTable } from '../../../api/throptDataTableService';
import type { ThroptDataTableRequest, ThroptDataTableResponse } from '../../../api/throptDataTableService';
import { fetchDbDataTableData } from '../../../api/dbDataTableService';
import type { DbDataTableRequest, DbDataTableResponse } from '../../../api/dbDataTableService';

interface ChartDataTableDialogProps {
  open: boolean;
  startDate: string;
  endDate: string;
  columnNames: string[];
  sheetNames: string[];
  dataSource: string;
  fileName: string;
  page: number;
  setPage: (page: number) => void;
  rowsPerPage: number;
  traces?: any[]; // Add traces to access database configuration
}

const ChartDataTableDialog: React.FC<ChartDataTableDialogProps> = ({
  open,
  startDate,
  endDate,
  columnNames,
  sheetNames,
  dataSource,
  fileName,
  page,
  setPage,
  rowsPerPage,
  traces,
}) => {
  const [data, setData] = useState<DataTableResponse | ThroptDataTableResponse | DbDataTableResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isFetchingRef = useRef(false);
  const lastRequestIdRef = useRef<string>('');

  const fetchData = useCallback(async () => {
    // Create a unique request ID to prevent duplicate calls
    const requestId = `${startDate}-${endDate}-${fileName}-${page}-${rowsPerPage}`;
    
    // Prevent duplicate calls with the same parameters
    if (isFetchingRef.current && lastRequestIdRef.current === requestId) {
      console.log('ChartDataTableDialog: fetchData already in progress with same parameters, skipping');
      return;
    }
    
    console.log('ChartDataTableDialog: fetchData called', { startDate, endDate, fileName, page, requestId, dataSource });
    isFetchingRef.current = true;
    lastRequestIdRef.current = requestId;
    setLoading(true);
    setError(null);
    
    try {
      // Check data source type and route to appropriate service
      const dataSourceLower = dataSource.toLowerCase();
      
      if (dataSourceLower === 'thropt' || dataSourceLower === 'thr_opt') {
        // Use THROPT data table service
        // For THROPT, we need to extract the actual file name and column name from the column names
        // Column names are typically in format "FileName-ColumnName"
        const fileColumnPairs = columnNames.map(colName => {
          // Split by the last dash to separate file name and column name
          const lastDashIndex = colName.lastIndexOf('-');
          if (lastDashIndex !== -1) {
            const fileName = colName.substring(0, lastDashIndex);
            const columnName = colName.substring(lastDashIndex + 1);
            return { fileName, columnName };
          } else {
            // Fallback if no dash found
            return { fileName: colName, columnName: colName };
          }
        });

        // Group by file name to create FileConfigs
        const fileConfigsMap = new Map<string, string[]>();
        fileColumnPairs.forEach(({ fileName, columnName }) => {
          if (!fileConfigsMap.has(fileName)) {
            fileConfigsMap.set(fileName, []);
          }
          fileConfigsMap.get(fileName)!.push(columnName);
        });

        const fileConfigs = Array.from(fileConfigsMap.entries()).map(([fileName, columns]) => ({
          fileName,
          columns
        }));

        const throptRequest: ThroptDataTableRequest = {
          StartDate: startDate,
          EndDate: endDate,
          ModelName: fileName, // This should be the model name (e.g., "NECL")
          FileConfigs: fileConfigs,
          Page: page,
          PageSize: rowsPerPage,
        };

        console.log('THROPT data table request:', throptRequest);
        const response = await fetchThroptDataTable(throptRequest);
        setData(response);
      } else if (dataSourceLower === 'database') {
        // Use database data table service
        // For database sources, we need to extract series information from the traces
        // Use traces directly instead of columnNames for better matching
        const seriesConfigs = traces
          ?.filter(trace => trace.metadata?.dbRequest) // Only include traces with database configuration
          .map(trace => {
            const dbRequest = trace.metadata.dbRequest;
            
            // Extract the correct QueryTemplateId from the drag property
            const queryTemplateId = dbRequest.drag?.queryTemplateId;
            if (!queryTemplateId) {
              console.warn(`No queryTemplateId found in dbRequest.drag for trace: ${trace.name}`, dbRequest);
            }
            
            return {
              Label: trace.name || trace.originalName || 'Unknown',
              QueryTemplateId: queryTemplateId || 'default',
              Path: dbRequest.path || []
            };
          })
          .filter(config => config.QueryTemplateId !== 'default') || []; // Filter out invalid configurations
        
        if (seriesConfigs.length === 0) {
          console.warn('No valid database series configurations found in traces');
          setError('No valid database series configurations found. Please check the chart configuration.');
          setData(null);
          return;
        }

        const dbRequest: DbDataTableRequest = {
          StartDate: startDate,
          EndDate: endDate,
          Series: seriesConfigs,
          Page: page,
          PageSize: rowsPerPage,
        };

        console.log('Database data table request:', dbRequest);
        console.log('Debug - Trace metadata structure:', traces?.map(t => ({
          name: t.name,
          metadata: t.metadata,
          dbRequest: t.metadata?.dbRequest
        })));
        console.log('Debug - Series configs:', seriesConfigs);
        const response = await fetchDbDataTableData(dbRequest);
        setData(response);
      } else {
        // Use regular data table service for CSV/Excel
        const request: DataTableRequest = {
          StartDate: startDate,
          EndDate: endDate,
          ColumnNames: columnNames,
          SheetNames: sheetNames,
          DataSource: dataSource,
          FileName: fileName,
          Page: page,
          PageSize: rowsPerPage,
        };

        const response = await fetchDataTableData(request);
        setData(response);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to fetch data');
      console.error('Error fetching data table data:', err);
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [startDate, endDate, columnNames, sheetNames, dataSource, fileName, page, rowsPerPage]);

  // Reset fetching ref when dialog closes
  useEffect(() => {
    if (!open) {
      isFetchingRef.current = false;
    }
  }, [open]);

  // Fetch data when dialog opens or page changes
  useEffect(() => {
    if (open && columnNames.length > 0) {
      console.log('ChartDataTableDialog: useEffect triggered', { open, columnNamesLength: columnNames.length });
      fetchData();
    }
  }, [open, fetchData]);

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  if (!open) return null;

  return (
    <>
        {loading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
            <CircularProgress />
          </div>
        )}
        
        {error && (
          <Alert severity="error" style={{ marginBottom: '16px' }}>
            {error}
          </Alert>
        )}
        
        {!loading && !error && data && (
          <>
            {/* Rounded Table Container */}
            <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid #e0e0e0' }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ backgroundColor: '#3e3d45' }}>
                    {data.columns.map((col, index) => (
                      <TableCell
                        key={col}
                        align="center"
                        sx={{
                          fontFamily: '"Century Gothic", sans-serif',
                          color: 'white',
                          fontWeight: 'bold',
                          borderRight: index !== data.columns.length - 1 ? '1px solid #E3E7EA' : 'none',
                          ...(index === 0 && { borderTopLeftRadius: 8 }),
                          ...(index === data.columns.length - 1 && { borderTopRightRadius: 8 }),
                        }}
                      >
                        {col}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.data.map((row, rowIndex, arr) => {
                    const isLast = rowIndex === arr.length - 1;
                    return (
                      <TableRow
                        key={rowIndex}
                        sx={{
                          backgroundColor: rowIndex % 2 === 0 ? '#f5f5f5' : '#ffffff',
                        }}
                      >
                        {data.columns.map((col, colIndex) => (
                          <TableCell
                            key={col}
                            align="center"
                            sx={{
                              fontFamily: '"Century Gothic", sans-serif',
                              ...(isLast && colIndex === 0 && { borderBottomLeftRadius: 8 }),
                              ...(isLast && colIndex === data.columns.length - 1 && { borderBottomRightRadius: 8 }),
                            }}
                          >
                            {row[col] !== null && row[col] !== undefined ? String(row[col]) : ''}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {/* Pagination Section */}
        {!loading && !error && data && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <div style={{ fontSize: 14, color: '#6b7280' }}>
              Showing {data.currentPage * data.pageSize + 1} to{' '}
              {Math.min((data.currentPage + 1) * data.pageSize, data.totalRows)} of {data.totalRows} entries
            </div>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <IconButton
                onClick={() => handlePageChange(Math.max(0, data.currentPage - 1))}
                disabled={!data.hasPreviousPage}
                size="small"
              >
                <span>&lt;</span>
              </IconButton>
              {Array.from({ length: Math.min(5, data.totalPages) }).map((_, idx) => {
                let pageNumber: number;
                if (data.totalPages <= 5) {
                  pageNumber = idx;
                } else if (data.currentPage < 3) {
                  pageNumber = idx;
                } else if (data.currentPage > data.totalPages - 3) {
                  pageNumber = data.totalPages - 5 + idx;
                } else {
                  pageNumber = data.currentPage - 2 + idx;
                }
                return (
                  <button
                    key={idx}
                    onClick={() => handlePageChange(pageNumber)}
                    style={{
                      padding: '4px 8px',
                      backgroundColor: data.currentPage === pageNumber ? '#3e3d45' : 'transparent',
                      color: data.currentPage === pageNumber ? 'white' : '#3e3d45',
                      border: '1px solid #ccc',
                      borderRadius: 4,
                      cursor: 'pointer',
                    }}
                  >
                    {pageNumber + 1}
                  </button>
                );
              })}
              {data.totalPages > 5 && data.currentPage < data.totalPages - 3 && (
                <>
                  <span>...</span>
                  <button
                    onClick={() => handlePageChange(data.totalPages - 1)}
                    style={{
                      padding: '4px 8px',
                      border: '1px solid #ccc',
                      borderRadius: 4,
                      cursor: 'pointer',
                    }}
                  >
                    {data.totalPages}
                  </button>
                </>
              )}
              <IconButton
                onClick={() => handlePageChange(Math.min(data.totalPages - 1, data.currentPage + 1))}
                disabled={!data.hasNextPage}
                size="small"
              >
                <span>&gt;</span>
              </IconButton>
            </div>
          </div>
        )}
    </>
  );
};

export default ChartDataTableDialog;