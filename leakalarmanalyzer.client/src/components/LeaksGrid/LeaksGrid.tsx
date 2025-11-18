// components/LeakIncidentGrid.tsx
import React from 'react';
import { Box, Table, TableContainer, Paper, Typography, Alert } from '@mui/material';
import './LeaksGrid.css';

import TableHeader from './gridcomponents/TableHeader';
import TableRows from './gridcomponents/TableRows';
import TableToolbar from './gridcomponents/TableToolbar';
import TablePagination from './gridcomponents/TablePagination';

import { useLeakData } from './gridhooks/useLeakData';
import { useTableState } from './gridhooks/useTableState';
import { getSortedData } from './gridutils/sorting';
import { exportToExcel, exportToCSV } from './gridutils/export';

const LeaksGrid: React.FC = () => {
    const {
        data,
        isLoading,
        searchQuery,
        setSearchQuery,
        handleAnalyze,
        handleReport,
        isAnalysisInProgress,
        //analysisSuccessMessage
    } = useLeakData();

    const {
        page,
        rowsPerPage,
        order,
        orderBy,
        tableContainerRef,
        handleRequestSort,
        handleChangePage
    } = useTableState();

  if (isLoading) {
    return (
            <Box sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: 2
            }}>
                <Typography sx={{
            fontFamily: 'Arial, sans-serif',
            fontSize: '13px',
            color: '#666'
                }}>
          Loading data...
        </Typography>
      </Box>
    );
  }

    const sortedData = getSortedData(data, order, orderBy);
    const paginatedData = sortedData.slice(page * rowsPerPage, (page + 1) * rowsPerPage);

  return (
    <Box sx={{
      display: 'flex',
      flexDirection: 'column',
      height: 'calc(100vh - 120px)',
      width: '100%',
      px: 0,
      bgcolor: '#fff',
      overflow: 'hidden'
    }}>
      {/* {analysisSuccessMessage && (
    <div className="success-message" style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        backgroundColor: '#4CAF50',
        color: 'white',
        padding: '10px 20px',
        borderRadius: '5px',
        zIndex: 1000,
        animation: 'fadeInOut 5s ease-in-out'
    }}>
        {analysisSuccessMessage}
    </div>
)} */}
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
            
            <TableToolbar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onExportExcel={() => exportToExcel(sortedData)}
                onExportCSV={() => exportToCSV(sortedData)}
            />

      <Box sx={{ 
        mx: 2,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        flex: 'none',
        maxHeight: 'unset',
        mb: 0
      }}>
        <TableContainer
          ref={tableContainerRef}
          component={Paper}
          sx={{
            boxShadow: 'none',
            borderRadius: 0,
            display: 'flex',
            flexDirection: 'column',
            bgcolor: '#fff',
            width: '100%',
            overflowY: 'auto',
            height: 'auto',
          }}
        >
                    <Table sx={{
              tableLayout: 'fixed',
              width: '100%',
              '& .MuiTableCell-root': {
                padding: '12px 8px',
              },
              '& .MuiTableRow-root:last-child': {
                '& .MuiTableCell-body': {
                  borderBottom: 'none'
                }
              }
                    }}>
                        <TableHeader
                            orderBy={orderBy}
                            order={order}
                            onRequestSort={handleRequestSort}
                        />
                        <TableRows
                            data={paginatedData}
                            onAnalyze={handleAnalyze}
                            onReport={handleReport}
                            isAnalysisInProgress={isAnalysisInProgress}
                        />
          </Table>
        </TableContainer>
      </Box>

            <TablePagination
                page={page}
                rowsPerPage={rowsPerPage}
                totalItems={data.length}
                onPageChange={handleChangePage}
            />
    </Box>
  );
};

export default LeaksGrid;
