import React, { useState } from 'react';
import { TableBody, TableRow, TableCell, Button, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import SearchOffIcon from '@mui/icons-material/SearchOff';
import type { LeakIncident } from '../types';
import CircularProgress from '@mui/material/CircularProgress';

interface TableRowsProps {
    data: LeakIncident[];
    onAnalyze: (id: number, model: string, vbs: string, avgPeriod: string, leakLeg: string, startTime: Date,endtime: Date |null) => Promise<void>;
    onReport: (id: number, model: string, vbs: string, avgPeriod: string, leakLeg: string, startTime: Date) => Promise<void>;
    isAnalysisInProgress: boolean;
}

const TableRows: React.FC<TableRowsProps> = ({ data, onAnalyze, onReport, isAnalysisInProgress }) => {
    const [analyzingId, setAnalyzingId] = useState<number | null>(null);
    const [reportingId, setReportingId] = useState<number | null>(null);

    if (data.length === 0) {
        return (
            <TableBody>
                <TableRow>
                    <TableCell
                        colSpan={9}
                        sx={{
                            border: 'none',
                            height: '200px',
                            textAlign: 'center',
                            fontFamily: 'Century Gothic',
                            fontSize: '13px',
                        }}
                    >
                        <SearchOffIcon
                            sx={{
                                fontSize: 40,
                                color: '#666',
                                mb: 1
                            }}
                        />
                        <Typography
                            sx={{
                                fontSize: '14px',
                                color: '#666'
                            }}
                        >
                            No data available
                        </Typography>
                    </TableCell>
                </TableRow>
            </TableBody>
        );
    }

    return (
        <TableBody>
            {data.map((incident, index) => (
                <TableRow
                    key={index}
                    sx={{
                        cursor: 'pointer',
                        bgcolor: 'transparent',
                        borderBottom: '1px solid #e0e0e0',
                        '&:hover': {
                            bgcolor: `${alpha('#66d67a', 0.4)} !important`,
                        },
                        '& .MuiTableCell-root': {
                            borderBottom: 'none',
                            py: 1.5,
                            px: 1,
                            textAlign: 'center',
                            fontFamily: 'Century Gothic',
                            fontSize: '13px',
                            whiteSpace: 'normal',
                            wordBreak: 'break-word',
                            minHeight: '48px',
                            height: 'auto',
                            lineHeight: '1.2',
                            display: 'table-cell',
                            verticalAlign: 'middle'
                        }
                    }}
                >
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.model || 'N/A'}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.vbs || 'N/A'}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.vbsAvgPeriod}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.leakSize?.split(' ')[0]}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.leakDistance?.split(' ')[0]}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.leakStartTime ? new Date(incident.leakStartTime).toLocaleString() : 'N/A'}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.leakEndTime ? new Date(incident.leakEndTime).toLocaleString() : 'N/A'}
                        </div>
                    </TableCell>
                    <TableCell width="11%" sx={{ fontWeight: 'normal', color: 'black' }}>
                        <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {incident.isAnalyzed}
                        </div>
                    </TableCell>
                    <TableCell width="12%" sx={{ p: 0, py: 0, verticalAlign: 'middle' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 0, padding: 0, margin: 0 }}>
                            <Button
                                className="btn btn-info btn-sm"
                                variant="contained"
                                color="info"
                                size="small"
                                disabled={incident.isAnalyzed === 1 || analyzingId === incident.Id || reportingId === incident.Id || isAnalysisInProgress}
                                onClick={async () => {
                                    setAnalyzingId(incident.Id);
                                    try {
                                        await onAnalyze(
                                            incident.Id,
                                            incident.model,
                                            incident.vbs,
                                            incident.vbsAvgPeriod,
                                            incident.leakLeg,
                                            incident.leakStartTime,
                                            incident.leakEndTime
                                        );
                                    } finally {
                                        setAnalyzingId(null);
                                    }
                                }}
                                sx={{ width: '100%', minHeight: 18, fontSize: '0.75rem', p: 0, m: 0, lineHeight: 1, position: 'relative', overflow: 'hidden', ...(incident.isAnalyzed === 1 && { cursor: 'not-allowed', opacity: 0.7 }) }}
                            >
                                <span style={{ opacity: analyzingId === incident.Id ? 0.4 : 1 }}>
                                    Analyze
                                </span>
                                {analyzingId === incident.Id && (
                                    <CircularProgress size={16} color="inherit" sx={{ position: 'absolute', top: '50%', left: '50%', marginTop: '-8px', marginLeft: '-8px' }} />
                                )}
                            </Button>
                            <Button
                                className="btn btn-secondary btn-sm"
                                variant="contained"
                                color="secondary"
                                size="small"
                                disabled={incident.isAnalyzed === 0 || analyzingId === incident.Id || reportingId === incident.Id || isAnalysisInProgress}
                                onClick={async () => {
                                    setReportingId(incident.Id);
                                    try {
                                        await onReport(
                                            incident.Id,
                                            incident.model,
                                            incident.vbs,
                                            incident.vbsAvgPeriod,
                                            incident.leakLeg,
                                            incident.leakStartTime
                                        );
                                    } finally {
                                        setReportingId(null);
                                    }
                                }}
                                sx={{ width: '100%', minHeight: 18, fontSize: '0.75rem', p: 0, m: 0, lineHeight: 1, position: 'relative', overflow: 'hidden', ...(incident.isAnalyzed === 0 && { cursor: 'not-allowed', opacity: 0.7 }) }}
                            >
                                <span style={{ opacity: reportingId === incident.Id ? 0.4 : 1 }}>
                                    Report
                                </span>
                                {reportingId === incident.Id && (
                                    <CircularProgress size={16} color="inherit" sx={{ position: 'absolute', top: '50%', left: '50%', marginTop: '-8px', marginLeft: '-8px' }} />
                                )}
                            </Button>
                        </div>
                    </TableCell>
                </TableRow>
            ))}
        </TableBody>
    );
};

export default TableRows; 