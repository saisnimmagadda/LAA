import React from 'react';
import { TableHead, TableRow, TableCell, TableSortLabel } from '@mui/material';
import type { LeakIncident } from '../types';

interface TableHeaderProps {
  orderBy: keyof LeakIncident;
  order: 'asc' | 'desc';
  onRequestSort: (property: keyof LeakIncident) => void;
}

const columns: { id: keyof LeakIncident; label: string; width: string }[] = [
  { id: 'model', label: 'Model', width: '11%' },
  { id: 'vbs', label: 'VBS', width: '11%' },
  { id: 'vbsAvgPeriod', label: 'Avg. Period', width: '11%' },
  { id: 'leakSize', label: 'Leak Size (bbl/h)', width: '11%' },
  { id: 'leakDistance', label: 'Mile Post (miles)', width: '11%' },
  { id: 'leakStartTime', label: 'Start Time', width: '11%' },
  { id: 'leakEndTime', label: 'End Time', width: '11%' },
  { id: 'isAnalyzed', label: 'Is Analyzed', width: '11%' }
];

const TableHeader: React.FC<TableHeaderProps> = ({ orderBy, order, onRequestSort }) => {
  return (
    <TableHead>
      <TableRow
        sx={{
          bgcolor: '#3e3d45',
          '& .MuiTableCell-root': {
            fontWeight: 'bold',
            color: 'white',
            py: 1.5,
            borderBottom: 'none',
            fontFamily: 'Century Gothic',
            fontSize: '13px',
            width: 'auto',
            height: '48px',
            lineHeight: '1.2',
            display: 'table-cell',
            verticalAlign: 'middle'
          }
        }}
      >
        {columns.map((column) => (
          <TableCell
            key={column.id}
            align="center"
            width={column.width}
            sx={{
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
            }}
          >
            <TableSortLabel
              active={orderBy === column.id}
              direction={orderBy === column.id ? order : 'asc'}
              onClick={() => onRequestSort(column.id as keyof LeakIncident)}
              sx={{
                color: 'white !important',
                '&.MuiTableSortLabel-active': {
                  color: 'white !important',
                },
                '& .MuiTableSortLabel-icon': {
                  color: 'white !important',
                },
              }}
            >
              {column.label}
            </TableSortLabel>
          </TableCell>
        ))}
        <TableCell align="center" width="12%">Action</TableCell>
      </TableRow>
    </TableHead>
  );
};

export default TableHeader; 