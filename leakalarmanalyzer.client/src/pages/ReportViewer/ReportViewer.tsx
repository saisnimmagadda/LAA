import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './ReportViewer.css';
import type { LeakIncident, BackendReportResponse } from '../../components/LeaksGrid/types';
import { buildReportHtml } from '../../components/LeaksGrid/gridutils/buildReportHtml';

interface ReportViewerState {
  leakData: LeakIncident;
  reportData: BackendReportResponse;
  debugMode?: boolean;
}

const ReportViewer: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const viewerState = location.state as ReportViewerState | undefined;
  const [reportHtml, setReportHtml] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const debugModeEnabled = Boolean(
    viewerState?.debugMode ??
    viewerState?.reportData?.DebugMode ??
    viewerState?.reportData?.debugMode
  );

  useEffect(() => {
    const state = viewerState;
    
    if (!state?.leakData || !state?.reportData) {
      console.error('Missing report data, redirecting to grid');
      navigate('/grid');
      return;
    }

    try {
      // Generate the HTML report (keep PDF button for external access)
      let html = buildReportHtml(state.leakData, state.reportData, undefined, false);
      
      // Inject custom CSS for the page styling in the viewer
      const customPageCSS = `
        .page {
          width: 100% !important;
          margin: 0 !important;
          background: var(--paper) !important;
          padding: 48px 56px !important;
          box-shadow: 0 20px 60px rgba(0, 0, 0, .08), 0 8px 32px rgba(37, 99, 235, .04) !important;
          border-radius: 16px !important;
          min-height: calc(100vh - 48px) !important;
          position: relative !important;
          border: 1px solid rgba(37, 99, 235, .08) !important;
        }
        .control-btn.primary {
          display: none !important;
        }
      `;
      
      // Insert the custom CSS before the closing </style> tag
      html = html.replace('</style>', `${customPageCSS}</style>`);
      
      setReportHtml(html);
      setIsLoading(false);
    } catch (error) {
      console.error('Error generating report:', error);
      setIsLoading(false);
    }
  }, [viewerState, navigate]);

  const handleBack = () => {
    navigate('/grid');
  };

  const handleDebugClick = () => {
    if (viewerState?.leakData) {
      navigate('/debug-viewer', {
        state: {
          leakData: viewerState.leakData
        }
      });
    }
  };

  if (isLoading) {
    return (
      <div className="report-viewer">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Generating report...</p>
        </div>
      </div>
    );
  }

  if (!reportHtml) {
    return (
      <div className="report-viewer">
        <div className="error-container">
          <h2>Error</h2>
          <p>Failed to generate report. Please try again.</p>
          <button onClick={handleBack} className="back-button">
            ← Back to Grid
          </button>
        </div>
      </div>
    );
  }

  const handleDownloadHtml = () => {
    const blob = new Blob([reportHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LeakReport_${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    try {
      // Create a new window with the report HTML for PDF generation
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        // Generate the report HTML without hiding the PDF button
        const printHtml = buildReportHtml(
          (location.state as ReportViewerState).leakData, 
          (location.state as ReportViewerState).reportData, 
          undefined, 
          false
        );
        
        // Write the HTML to the new window
        printWindow.document.write(printHtml);
        printWindow.document.close();
        
        // Wait for the content to load, then trigger print
        printWindow.onload = () => {
          setTimeout(() => {
            printWindow.print();
            // Close the window after printing
            printWindow.onafterprint = () => {
              printWindow.close();
            };
          }, 500);
        };
      } else {
        alert('Please allow popups for this site to download PDFs');
      }
    } catch (error) {
      console.error('PDF generation failed:', error);
      alert('PDF generation failed. Please try using your browser\'s Print to PDF function (Ctrl+P).');
    }
  };

  return (
    <div className="report-viewer">
      <div className="report-controls">
        {debugModeEnabled && (
          <button onClick={handleDebugClick} className="debug-button" title="Debug Mode">
            <span>🐞</span>
            <span>Debug</span>
          </button>
        )}
        <button onClick={handleBack} className="back-button" title="Back to Grid">
          <span>←</span>
          <span>Back to Grid</span>
        </button>
        <button onClick={handleDownloadHtml} className="download-html-button" title="Download HTML Report">
          <span>📄</span>
          <span>HTML</span>
        </button>
        <button onClick={handleDownloadPdf} className="download-pdf-button" title="Download PDF Report">
          <span>📋</span>
          <span>PDF</span>
        </button>
      </div>
      <iframe
        className="report-iframe"
        srcDoc={reportHtml}
        title="Leak Analysis Report"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  );
};

export default ReportViewer;
