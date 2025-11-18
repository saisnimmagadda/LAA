import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import type { RefObject } from 'react';

export interface ChartDataTableRow {
  [key: string]: string | number;
}

export interface PlotTrace {
  name?: string;
  x: (string | Date)[];
  y: number[];
}


export const transformPlotDataToTable = (traces: PlotTrace[]) => {
  const rowMap: { [key: string]: { [traceName: string]: number } } = {};

  traces.forEach(trace => {
    if (!trace.x || !trace.y) return;
    trace.x.forEach((xVal, index) => {
      const date = new Date(xVal as string);
      const formatted = `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`; // 🛠 No comma
      if (!rowMap[formatted]) rowMap[formatted] = {};
      rowMap[formatted][trace.name || 'Unnamed'] = trace.y[index];
    });
  });

  const allDates = Object.keys(rowMap).sort(
    (a, b) => new Date(a).getTime() - new Date(b).getTime()
  );
  const allSeries = Array.from(new Set(traces.map(t => t.name || 'Unnamed')));

  const formattedRows = allDates.map(dateTime => {
    const row: any = { DateTime: dateTime };
    allSeries.forEach(series => {
      row[series] = rowMap[dateTime][series] ?? '';
    });
    return row;
  });

  return formattedRows;
};


export const exportToExcel = (data: ChartDataTableRow[]): void => {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Chart Data');
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  saveAs(blob, 'chart-data.xlsx');
};

export const exportToCSV = (data: ChartDataTableRow[]): void => {
  const header = Object.keys(data[0]);
  const csvRows = [
    header.join(','), // Header
    ...data.map(row => header.map(key => row[key]).join(',')), // Data
  ];
  const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', 'chart-data.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const exportToImage = async (
  format: string,
  chartRef: RefObject<HTMLElement>
): Promise<void> => {
  if (!chartRef.current) return;
  const canvas = await html2canvas(chartRef.current);
  const imageData = canvas.toDataURL(`image/${format}`);
  const link = document.createElement('a');
  link.href = imageData;
  link.download = `chart.${format}`;
  link.click();
};

export const exportToPDF = async (
  chartRef: RefObject<HTMLElement>
): Promise<void> => {
  if (!chartRef.current) return;
  const canvas = await html2canvas(chartRef.current);
  const imageData = canvas.toDataURL('image/png');
  const pdf = new jsPDF();
  pdf.addImage(imageData, 'PNG', 0, 0, 210, 150); // Adjust dimensions as needed
  pdf.save('chart.pdf');
};

export interface Theme {
  lineColor: string;
  backgroundColor: string;
  gridColor: string;
}

export const changeTheme = (type: string): Theme => {
  const themes: { [key: string]: Theme } = {
    default: { lineColor: '#8884d8', backgroundColor: '#ffffff', gridColor: '#ccc' },
    dark: { lineColor: '#82ca9d', backgroundColor: '#283747', gridColor: '#555' },
    colorful: { lineColor: '#ff7300', backgroundColor: '#f8f9fa', gridColor: '#2196f3' },
  };
  return themes[type] || themes.default;
};
