import * as XLSX from 'xlsx';
import type { LeakIncident } from '../types';

const formatDateTime = (date: Date | null) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toISOString().replace('T', ' ').slice(0, 19);
};

const prepareExportData = (data: LeakIncident[]) => {
    return data.map(row => ({
        'Model': row.model,
        'VBS': row.vbs,
        'Avg. Period': row.vbsAvgPeriod,
        'Leak Size (bbl/h)': row.leakSize?.split(' ')[0],
        'Mile Post (miles)': row.leakDistance?.split(' ')[0],
        'Start Time': row.leakStartTime ? new Date(row.leakStartTime).toLocaleString() : 'N/A',
        'End Time': row.leakEndTime ? new Date(row.leakEndTime).toLocaleString() : 'N/A',
        'Is Analyzed': row.isAnalyzed
    }));
};

export const exportToExcel = (data: LeakIncident[]) => {
    const exportData = prepareExportData(data);
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Leak Incidents');
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'leak_incidents.xlsx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};

export const exportToCSV = (data: LeakIncident[]) => {
    const csvContent = "data:text/csv;charset=utf-8," +
        "Model,VBS,Avg. Period,Leak Size (bbl/h),Mile Post (miles),Start Time,End Time,Is Analyzed\n" +
        data.map(row =>
            `${row.model},${row.vbs},${row.vbsAvgPeriod},${row.leakSize?.split(' ')[0]},${row.leakDistance?.split(' ')[0]},` +
            `${formatDateTime(row.leakStartTime)},` +
            `${formatDateTime(row.leakEndTime)},` +
            `${row.isAnalyzed}`
        ).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "leak_incidents.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}; 