import React, { useState, useEffect } from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TableSortLabel,
  Typography,
  TextField,
  Button,
  InputAdornment,
  Menu,
  MenuItem
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import SearchIcon from '@mui/icons-material/Search';
import SearchOffIcon from '@mui/icons-material/SearchOff';
import GetAppIcon from '@mui/icons-material/GetApp';
import * as XLSX from 'xlsx';
import ColumnSelectionModal from './ColumnSelectionModal';
import '../Table/SensorTable.css';

interface BaseSensorData {
  name: string;
  value?: string | number;
  filtered?: string | number;
  [key: string]: string | number | undefined;
}

interface SensorTableData extends BaseSensorData {
  sno: number;
}

interface SensorTableProps {
  data: SensorTableData[];
  dataType: 'sensors' | 'tankFarmBalance';
  selectedColumns?: ColumnType[];
  availableColumns?: ColumnType[];
}

interface ColumnType {
  name: string;
  type: 'Value' | 'Filtered';
}

function descendingComparator<T>(a: T, b: T, orderBy: keyof T) {
  if (b[orderBy] < a[orderBy]) return -1;
  if (b[orderBy] > a[orderBy]) return 1;
  return 0;
}

function getComparator<T extends { [key: string]: any }>(
  order: 'asc' | 'desc',
  orderBy: keyof T,
): (a: T, b: T) => number {
  return order === 'desc'
    ? (a, b) => descendingComparator(a, b, orderBy)
    : (a, b) => -descendingComparator(a, b, orderBy);
}

const SensorTable: React.FC<SensorTableProps> = ({ data, dataType, selectedColumns: propSelectedColumns, availableColumns }) => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const [orderBy, setOrderBy] = useState<keyof SensorTableData>('sno');
  const [selected, setSelected] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredData, setFilteredData] = useState<SensorTableData[]>([]);
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState<ColumnType[]>(propSelectedColumns || []);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [tableHeight, setTableHeight] = useState('calc(100vh - 300px)'); // Default height increased to reduce table height

  // Get available properties dynamically from the data or use availableColumns
  const getAvailableProperties = () => {
    if (availableColumns && availableColumns.length > 0) {
      return availableColumns;
    }

    // If no available columns provided, get unique property names from data
    const properties: ColumnType[] = [];
    data.forEach(row => {
      Object.entries(row).forEach(([key, value]) => {
        if (key !== 'sno' && key !== 'name' && value !== undefined) {
          // For Tank Farm Balance, only show Value properties
          if (dataType === 'tankFarmBalance') {
            if (key === 'value' && !properties.some(p => p.name === 'Value')) {
              properties.push({ name: 'Value', type: 'Value' });
            }
          } else {
            // For other types, show both Value and Filtered if they exist
            if (key === 'value' && !properties.some(p => p.name === 'Value')) {
              properties.push({ name: 'Value', type: 'Value' });
            } else if (key === 'filtered' && value !== '-' && !properties.some(p => p.name === 'Filtered')) {
              properties.push({ name: 'Filtered', type: 'Filtered' });
            }
          }
        }
      });
    });

    return properties;
  };

  const availableColumnsLocal = getAvailableProperties();

  // Update selectedColumns when prop changes
  useEffect(() => {
    setSelectedColumns(propSelectedColumns || []);
  }, [propSelectedColumns]);

  // Adjust table height based on screen size
  useEffect(() => {
    const calculateTableHeight = () => {
      const windowWidth = window.innerWidth;

      // Increased base padding to reduce height
      const basePadding = 240; // Increased from 200px to 300px

      // Adjust height based on screen size
      if (windowWidth < 600) { // Mobile
        return `calc(100vh - ${basePadding + 50}px)`; // 350px total
      } else if (windowWidth < 960) { // Tablet
        return `calc(100vh - ${basePadding + 30}px)`; // 330px total
      } else if (windowWidth < 1280) { // Small desktop
        return `calc(100vh - ${basePadding + 20}px)`; // 320px total
      } else { // Large desktop
        return `calc(100vh - ${basePadding}px)`; // 300px total
      }
    };

    const handleResize = () => {
      setTableHeight(calculateTableHeight());
    };

    // Initial calculation
    handleResize();

    // Add resize listener
    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Adjust rows per page based on zoom level
  useEffect(() => {
    const calculateRowsPerPage = () => {
      const zoomLevel = window.devicePixelRatio;
      // Base calculation: 10 rows at 100% zoom
      // Adjust rows based on zoom level
      const baseRows = 10;
      const adjustedRows = Math.round(baseRows * (1 / zoomLevel));
      // Ensure minimum of 5 rows and maximum of 20 rows
      return Math.max(5, Math.min(20, adjustedRows));
    };

    const handleZoomChange = () => {
      const newRowsPerPage = calculateRowsPerPage();
      setRowsPerPage(newRowsPerPage);
      // Reset to first page when changing rows per page
      setPage(0);
    };

    // Initial calculation
    handleZoomChange();

    // Add resize listener for zoom changes
    window.addEventListener('resize', handleZoomChange);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleZoomChange);
    };
  }, []);

  // Filter data based on search query
  useEffect(() => {
    if (!Array.isArray(data)) {
      console.error("SensorTable: 'data' is not an array", data);
      setFilteredData([]);
      return;
    }

    const filtered = data.filter((row) =>
      Object.values(row).some((value) =>
        value?.toString().toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
    setFilteredData(filtered);
    setPage(0);
  }, [searchQuery, data]);

  const handleAddColumn = () => {
    setIsColumnModalOpen(true);
    setContextMenu(null);
  };

  const handleColumnSelectionSave = (selectedProperties: ColumnType[]) => {
    setSelectedColumns(selectedProperties);
    setIsColumnModalOpen(false);
  };

  const handleContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    setContextMenu({ x: event.clientX, y: event.clientY });
  };

  const handleContextMenuClose = () => {
    setContextMenu(null);
  };

  function handleRequestSort(property: keyof SensorTableData) {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  }

  const handleClick = (sno: number) => {
    const selectedIndex = selected.indexOf(sno);
    let newSelected: number[] = [];

    if (selectedIndex === -1) {
      newSelected = newSelected.concat(selected, sno);
    } else if (selectedIndex === 0) {
      newSelected = newSelected.concat(selected.slice(1));
    } else if (selectedIndex === selected.length - 1) {
      newSelected = newSelected.concat(selected.slice(0, -1));
    } else if (selectedIndex > 0) {
      newSelected = newSelected.concat(
        selected.slice(0, selectedIndex),
        selected.slice(selectedIndex + 1),
      );
    }
    setSelected(newSelected);
  };

  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage);
  };

  const isSelected = (sno: number) => selected.indexOf(sno) !== -1;

  const handleExportExcel = () => {
    const dataToExport = filteredData.slice().sort(getComparator(order, orderBy));
    const excelData = dataToExport.map(row => {
      const obj: any = { 'Name': row.name };
      selectedColumns.forEach(column => {
        obj[column.name] = row[column.name.toLowerCase()];
      });
      return obj;
    });

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(excelData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sensor Data');
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "sensor_data.xlsx");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const dataToExport = filteredData.slice().sort(getComparator(order, orderBy));
    const headers = ['Name', ...selectedColumns.map(col => col.name)];
    const csvContent = "data:text/csv;charset=utf-8," +
      headers.join(',') + "\n" +
      dataToExport.map(row => {
        const cells = [row.name];
        selectedColumns.forEach(col => {
          cells.push(String(row[col.name.toLowerCase()] ?? ''));
        });
        return cells.join(',');
      }).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "sensor_data.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', px: 0, bgcolor: '#fff' }}>
      <Box sx={{ px: 0, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e0e0e0', mx: 2 }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="contained"
            startIcon={<GetAppIcon sx={{ fontSize: '16px' }} />}
            onClick={handleExportExcel}
            sx={{
              bgcolor: '#388e3c',
              boxShadow: 'none',
              '&:hover': { boxShadow: 'none' },
              borderRadius: 1,
              textTransform: 'none',
              px: 1,
              py: 0.2,
              height: '28px',
              minWidth: '80px',
              fontFamily: 'Century Gothic',
              fontSize: '14px',
              '& .MuiButton-startIcon': { marginRight: '4px', marginLeft: '-2px' }
            }}
          >
            Excel
          </Button>
          <Button
            variant="contained"
            startIcon={<GetAppIcon sx={{ fontSize: '16px' }} />}
            onClick={handleExportCSV}
            sx={{
              bgcolor: '#ffc107',
              '&:hover': { boxShadow: 'none' },
              borderRadius: 1,
              textTransform: 'none',
              px: 1,
              py: 0.2,
              height: '28px',
              minWidth: '80px',
              color: '#000',
              fontFamily: 'Century Gothic',
              fontSize: '12px',
              boxShadow: 'none',
              '& .MuiButton-startIcon': { marginRight: '4px', marginLeft: '-2px' }
            }}
          >
            CSV
          </Button>
        </Box>
        <Box sx={{ width: '20%', maxWidth: '350px' }}>
          <TextField
            placeholder="Search"
            variant="outlined"
            fullWidth
            size="small"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{
              '& .MuiOutlinedInput-root': {
                height: '30px',
                bgcolor: '#fff',
                borderRadius: 2,
                paddingLeft: '0px !important',
                '& fieldset': { border: '1px solid', borderColor: '#dee2e6' },
                '&:hover fieldset': { borderColor: '#dee2e6' },
                '&.Mui-focused fieldset': { borderColor: '#dee2e6' },
              },
              '& .MuiInputBase-input': {
                height: '33px',
                padding: '0 0 0 5px !important',
                fontFamily: 'Century Gothic',
                fontSize: '12px',
                color: '#333',
              },
              '& .MuiInputAdornment-root': {
                marginRight: '8px',
                bgcolor: '#f8f9fa',
                borderRadius: '8px 0 0 8px',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                padding: '0 10px',
                border: '1px solid #dee2e6',
              },
            }}
            InputProps={{
              startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#666', fontSize: '18px' }} /></InputAdornment>
            }}
          />
        </Box>
      </Box>

      <ColumnSelectionModal
        open={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        availableProperties={availableColumnsLocal}
        selectedProperties={selectedColumns}
        onSave={handleColumnSelectionSave}
        dataType={dataType}
      />

      <Box sx={{ mx: 2, height: tableHeight, overflow: 'hidden' }}>
        <TableContainer
          component={Paper}
          sx={{ boxShadow: 'none', borderRadius: 0, height: '100%', overflow: 'auto', display: 'flex', flexDirection: 'column', bgcolor: '#fff', width: '100%', '& .MuiTable-root': { height: '100%' } }}
          onContextMenu={handleContextMenu}
        >
          <Table sx={{ tableLayout: 'fixed', width: '100%', height: '100%' }}>
            <TableHead>
              <TableRow
                sx={{
                  bgcolor: '#3e3d45',
                  '& .MuiTableCell-root': { fontWeight: 'bold', color: 'white', py: 1.5, borderBottom: 'none', fontFamily: 'Century Gothic', fontSize: '13px' }
                }}
              >
                <TableCell
                  align="center"
                  sx={{
                    width: selectedColumns.length === 0 ? '100%' : `${100 / (1 + selectedColumns.length)}%`,
                    position: 'relative',
                    '&::after': selectedColumns.length === 0 ? {} : {
                      content: '""',
                      position: 'absolute',
                      right: 0,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '1px',
                      height: '60%',
                      bgcolor: 'rgba(255, 255, 255, 0.2)'
                    },
                    fontFamily: 'Century Gothic',
                    fontSize: '13px',
                  }}
                >
                  <TableSortLabel
                    active={orderBy === 'name'}
                    direction={orderBy === 'name' ? order : 'asc'}
                    onClick={() => handleRequestSort('name')}
                    sx={{ color: 'white !important', '&.MuiTableSortLabel-active': { color: 'white !important' }, '& .MuiTableSortLabel-icon': { color: 'white !important' } }}
                  >
                    Name
                  </TableSortLabel>
                </TableCell>
                {selectedColumns.map((column) => (
                  <TableCell
                    key={column.name}
                    align="center"
                    sx={{
                      width: `${100 / (1 + selectedColumns.length)}%`,
                      position: 'relative',
                      '&::after': {
                        content: '""',
                        position: 'absolute',
                        right: 0,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '1px',
                        height: '60%',
                        bgcolor: 'rgba(255, 255, 255, 0.2)'
                      },
                      fontFamily: 'Century Gothic',
                      fontSize: '13px',
                    }}
                  >
                    <TableSortLabel
                      active={orderBy === column.name.toLowerCase()}
                      direction={orderBy === column.name.toLowerCase() ? order : 'asc'}
                      onClick={() => handleRequestSort(column.name.toLowerCase() as keyof SensorTableData)}
                      sx={{ color: 'white !important', '&.MuiTableSortLabel-active': { color: 'white !important' }, '& .MuiTableSortLabel-icon': { color: 'white !important' } }}
                    >
                      {column.name}
                    </TableSortLabel>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody sx={{ width: '100%' }}>
              {filteredData.length > 0 ? (
                filteredData
                  .slice()
                  .sort(getComparator(order, orderBy))
                  .slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
                  .map((row) => {
                    const isItemSelected = isSelected(row.sno);
                    return (
                      <TableRow
                        hover
                        onClick={() => handleClick(row.sno)}
                        aria-checked={isItemSelected}
                        tabIndex={-1}
                        key={row.sno}
                        sx={{
                          cursor: 'pointer',
                          bgcolor: 'transparent',
                          borderBottom: '1px solid black',
                          '&.Mui-selected': { bgcolor: alpha('#3e3d45', 0.08) },
                          '&.Mui-selected:hover': { bgcolor: alpha('#3e3d45', 0.12) },
                          '&:hover': { bgcolor: `${alpha('#66d67a', 0.4)} !important` },
                          '& .MuiTableCell-root': { borderBottom: 'none', py: 1.5, textAlign: 'center', fontFamily: 'Century Gothic', fontSize: '13px' }
                        }}
                      >
                        <TableCell sx={{ fontWeight: 'normal', color: 'black' }}>{row.name}</TableCell>
                        {selectedColumns.map((column) => (
                          <TableCell key={column.name} sx={{ fontWeight: 'normal', color: 'black' }}>
                            {row[column.name.toLowerCase()] ?? '-'}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={1 + selectedColumns.length}
                    sx={{ border: 'none', height: '200px', textAlign: 'center', fontFamily: 'Century Gothic', fontSize: '13px' }}
                  >
                    <SearchOffIcon sx={{ fontSize: 40, color: '#666', mb: 1 }} />
                    <Typography sx={{ fontSize: '14px', color: '#666' }}>
                      {searchQuery ? 'No matching data found' : 'No data available'}
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Menu
        open={!!contextMenu}
        onClose={handleContextMenuClose}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu ? { top: contextMenu.y, left: contextMenu.x } : undefined}
      >
        <MenuItem 
          onClick={handleAddColumn}
          sx={{
            fontFamily: 'Century Gothic',
            fontSize: '13px',
            padding: '0px 5px',
            '&:hover': {
              backgroundColor: 'transparent'
            }
          }}
        >
          Add Column
        </MenuItem>
      </Menu>

      {filteredData.length > 0 && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 2, py: 1, backgroundColor: '#fff', borderTop: '1px solid rgb(224, 224, 224)', mx: 2 }}>
          <Typography variant="body2" sx={{ fontSize: '13px', color: '#333', fontFamily: 'Century Gothic' }}>
            Showing {page * rowsPerPage + 1} to {Math.min((page + 1) * rowsPerPage, filteredData.length)} of {filteredData.length} entries (Please right-click to add columns)
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Button
              disabled={page === 0}
              onClick={(e) => handleChangePage(e, page - 1)}
              sx={{ minWidth: 'auto', textTransform: 'none', fontFamily: 'Century Gothic', fontSize: '11px', color: page === 0 ? 'text.disabled' : 'black', mr: 1, '&:hover': { backgroundColor: '#3e3d45', color: 'white' } }}
            >
              Previous
            </Button>
            {(() => {
              const totalPages = Math.ceil(filteredData.length / rowsPerPage);
              const pageButtons = [];
              let startPage = 0;
              let endPage = Math.min(4, totalPages - 1);

              if (page >= 3) {
                startPage = Math.max(0, page - 2);
                endPage = Math.min(startPage + 4, totalPages - 1);
                if (endPage === totalPages - 1 && endPage - startPage < 4) {
                  startPage = Math.max(0, endPage - 4);
                }
              }

              if (startPage > 0) {
                pageButtons.push(
                  <Button
                    key="first"
                    onClick={(e) => handleChangePage(e, 0)}
                    sx={{ minWidth: '30px', height: '30px', mx: 0.5, fontFamily: 'Century Gothic', fontSize: '11px', bgcolor: page === 0 ? 'black' : 'transparent', color: page === 0 ? 'white' : 'black', border: 'none', '&:hover': { backgroundColor: '#3e3d45', color: 'white' } }}
                  >
                    1
                  </Button>
                );
                if (startPage > 1) {
                  pageButtons.push(<Typography key="ellipsis1" sx={{ mx: 1, color: 'black', fontFamily: 'Century Gothic', fontSize: '13px' }}>...</Typography>);
                }
              }

              for (let i = startPage; i <= endPage; i++) {
                if (i === 0 && startPage > 0) continue;
                if (i === totalPages - 1 && endPage < totalPages - 1) continue;

                pageButtons.push(
                  <Button
                    key={i}
                    onClick={(e) => handleChangePage(e, i)}
                    sx={{ minWidth: '30px', height: '30px', mx: 0.5, fontFamily: 'Century Gothic', fontSize: '11px', bgcolor: 'transparent', color: '#333', border: page === i ? '1px solid #3e3d45' : 'none', '&:hover': { bgcolor: page === i ? 'transparent' : '#3e3d45', color: page === i ? '#333' : '#fff', border: page === i ? '1px solid #3e3d45' : '1px solid #333' } }}
                  >
                    {i + 1}
                  </Button>
                );
              }

              if (endPage < totalPages - 1) {
                if (endPage < totalPages - 2) {
                  pageButtons.push(<Typography key="ellipsis2" sx={{ mx: 1, color: 'black', fontFamily: 'Century Gothic', fontSize: '13px' }}>...</Typography>);
                }
                pageButtons.push(
                  <Button
                    key="last"
                    onClick={(e) => handleChangePage(e, totalPages - 1)}
                    sx={{ minWidth: '30px', height: '30px', mx: 0.5, fontFamily: 'Century Gothic', fontSize: '11px', bgcolor: page === totalPages - 1 ? 'black' : 'transparent', color: page === totalPages - 1 ? 'white' : 'black', border: 'none', '&:hover': { backgroundColor: '#3e3d45', color: 'white' } }}
                  >
                    {totalPages}
                  </Button>
                );
              }

              return pageButtons;
            })()}
            <Button
              disabled={page >= Math.ceil(filteredData.length / rowsPerPage) - 1}
              onClick={(e) => handleChangePage(e, page + 1)}
              sx={{ minWidth: 'auto', textTransform: 'none', fontFamily: 'Century Gothic', fontSize: '11px', color: page >= Math.ceil(filteredData.length / rowsPerPage) - 1 ? 'text.disabled' : 'black', ml: 1, '&:hover': { backgroundColor: '#3e3d45', color: 'white' } }}
            >
              Next
            </Button>
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default SensorTable;