import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import './global.css';
import Layout from './components/Layout/Layout';
import { CircularProgress, Box } from '@mui/material';

// Lazy load components for better performance
const GridPage = lazy(() => import('./pages/GridPage/GridPage'));
const AnalysisResults = lazy(() => import('./pages/AnalysisResults/AnalysisResults'));
const LeakResults = lazy(() => import('./pages/LeakResults/LeakResults'));
const ReportViewer = lazy(() => import('./pages/ReportViewer/ReportViewer'));
const DebugViewer = lazy(() => import('./pages/DebugViewer/DebugViewer'));
const LeaksGrid = lazy(() => import('./components/LeaksGrid/Ag_grid'));
const Trends = lazy(() => import('./dataExpoler/src/App.tsx'));

// Loading component
const LoadingSpinner = () => (
  <Box 
    display="flex" 
    justifyContent="center" 
    alignItems="center" 
    height="100vh"
    flexDirection="column"
    gap={2}
  >
    <CircularProgress size={40} />
    <Box sx={{ fontSize: '14px', color: '#666' }}>Loading...</Box>
  </Box>
);

const App: React.FC = () => {

  return (
    <Router>
      <Suspense fallback={<LoadingSpinner />}>
        <Routes>
          {/* Main app */}
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/grid" replace />} />
            <Route path="grid" element={<LeaksGrid />} />
            <Route path="grid/legacy" element={<GridPage />} />
            <Route path="analysis-results" element={<AnalysisResults />} />
            <Route path="leak-results" element={<LeakResults />} />
            <Route path="report-viewer" element={<ReportViewer />} />
            <Route path="debug-viewer" element={<DebugViewer />} />
          </Route>
          <Route path="/trends" element={<Trends />}>
          
          
          </Route>
        </Routes>
      </Suspense>
    </Router>
  );
};

export default App;
