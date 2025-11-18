# Leak Alarm Grid - Report Functionality

## Overview

The Leak Alarm Grid now includes comprehensive report generation and viewing capabilities with interactive charts and data visualization.

## Features

### 1. HTML Report Generation
- **Automatic HTML Report**: Generates professional HTML reports with embedded charts
- **Chart.js Integration**: Uses Chart.js for interactive time series visualization
- **Responsive Design**: Mobile-friendly report layout with print support
- **Data Quality Metrics**: Shows series count, data points, and quality indicators

### 2. Interactive Report Viewer
- **In-App Viewing**: View reports directly in the application without downloading
- **Series Selection**: Toggle individual series on/off in charts
- **Fullscreen Mode**: Expand reports for better analysis
- **Print Support**: Print reports directly from the viewer

### 3. Chart Features
- **Overlay Charts**: View all series together for comparison
- **Individual Charts**: Detailed view of each series
- **Time Series**: Proper time axis with date formatting
- **Interactive Legends**: Click legends to show/hide series
- **Tooltips**: Hover for detailed data points

## Components

### LeakReportViewer
- Main report viewing component
- Handles chart rendering and interaction
- Provides download and print functionality

### buildReportHtml
- Utility function for generating HTML reports
- Creates standalone HTML files with embedded charts
- Includes error handling and fallbacks

## Usage

### Generating Reports
1. Click the "Report" button on any analyzed leak alarm row
2. The system will fetch data from the backend
3. Report viewer opens automatically with the data

### Viewing Reports
- **Series Selection**: Use chips to toggle series visibility
- **Chart Interaction**: Hover over charts for tooltips
- **Fullscreen**: Click fullscreen button for better viewing
- **Navigation**: Use scroll to explore different sections

### Downloading Reports
- Click "Download HTML" to save as standalone HTML file
- Reports include all charts and can be opened in any browser
- No external dependencies required

## Data Structure

### Backend Response (AlarmReportController.cs)
```typescript
interface BackendReportResponse {
    model: string;           // Model name
    startStamp: string;      // Start timestamp
    folder: string;          // Data folder path
    seriesCount: number;     // Total number of series
    seriesMeta: Array<{      // Series metadata
        key: string;         // Series identifier
        file: string;        // Source file name
        tag: string | null;  // Instrument tag
        count: number;       // Number of data points
    }>;
    nearestIndex: number | null;  // Index closest to start time
    points: Array<{          // Time series data
        t: string;           // Timestamp
        [key: string]: any;  // Series values
    }>;
}
```

### Chart Data Format
```typescript
interface ChartData {
    labels: Date[];          // Time axis labels
    datasets: Array<{        // Series data
        label: string;       // Series name
        data: (number | null)[];  // Values
        borderColor: string;      // Line color
        backgroundColor: string;  // Fill color
        // ... other Chart.js properties
    }>;
}
```

## Technical Details

### Dependencies
- **Chart.js**: For chart rendering
- **react-chartjs-2**: React wrapper for Chart.js
- **chartjs-adapter-date-fns**: Date handling for time series

### Error Handling
- Graceful fallbacks for missing data
- Error messages for failed report generation
- Validation of input data

### Performance
- Lazy loading of chart components
- Efficient data processing
- Responsive chart rendering

## Customization

### Chart Colors
Modify the color palette in `prepareChartData()` function:
```typescript
const colors = [
    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
    '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
];
```

### Report Styling
Customize CSS in the `buildReportHtml()` function for:
- Color schemes
- Layout adjustments
- Print styles
- Responsive breakpoints

### Chart Options
Modify chart configuration in both components:
- Axis labels
- Tooltip formatting
- Legend positioning
- Chart dimensions

## Troubleshooting

### Common Issues
1. **Charts not rendering**: Check if Chart.js is properly loaded
2. **Data not displaying**: Verify backend response format
3. **Performance issues**: Limit series count for large datasets

### Debug Information
- Check browser console for error messages
- Verify data structure in network tab
- Test with sample data first

## Future Enhancements

- **Export to PDF**: PDF generation with charts
- **More Chart Types**: Bar charts, scatter plots
- **Data Filtering**: Time range selection
- **Report Templates**: Customizable report layouts
- **Batch Processing**: Generate multiple reports
