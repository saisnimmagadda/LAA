import { useEffect, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks.ts';
import {
  fetchLeakAlarms,
  analyzeLeakAlarm,
  generateReport,
  setSearchQuery,
  selectLeakAlarms,
  selectFilteredLeakAlarms,
  selectLeakAlarmsLoading,
  selectLeakAlarmsError,
  selectAnalysisInProgress,
  selectSearchQuery,
} from '../../../store/slices/leakAlarmsSlice.ts';
import type { AnalysisRequest, ReportRequest } from '../../../store/types.ts';

// Redux-based hook for leak data management
export const useLeakDataRedux = () => {
  const dispatch = useAppDispatch();
  
  // Selectors
  const data = useAppSelector(selectLeakAlarms);
  const filteredData = useAppSelector(selectFilteredLeakAlarms);
  const isLoading = useAppSelector(selectLeakAlarmsLoading);
  const error = useAppSelector(selectLeakAlarmsError);
  const analysisInProgress = useAppSelector(selectAnalysisInProgress);
  const searchQuery = useAppSelector(selectSearchQuery);

  // Fetch data on mount
  useEffect(() => {
    dispatch(fetchLeakAlarms());
  }, [dispatch]);

  // Handle search
  const handleSearchChange = useCallback((query: string) => {
    dispatch(setSearchQuery(query));
  }, [dispatch]);

  // Handle analyze
  const handleAnalyze = useCallback(async (
    id: number,
    model: string,
    vbs: string,
    vbsAvgPeriod: string,
    leakLeg: string,
    leakStartTime: Date,
    leakEndTime: Date,
    leakDistance: string,
    leakSize: string,
  ) => {

    const request: AnalysisRequest = {
      id,
      model,
      vbs,
      vbsAvgPeriod,
      leakLeg,
      StartTime: leakStartTime,
      EndTime: leakEndTime,
      leakDistance,
      leakSize,
    };
    
    try {
      await dispatch(analyzeLeakAlarm(request)).unwrap();
      // Refresh data after analysis
      dispatch(fetchLeakAlarms());
    } catch (error) {
      console.error('Analysis failed:', error);
      throw error;
    }
  }, [dispatch]);

  // Handle report generation
  const handleReport = useCallback(async (
    id: number,
    model: string,
    vbs: string,
    vbsAvgPeriod: string,
    leakLeg: string,
    leakStartTime: string
  ) => {
    const request: ReportRequest = {
      id,
      model,
      vbs,
      vbsAvgPeriod,
      leakLeg,
      leakStartTime: leakStartTime,
    };
    
    try {
      await dispatch(generateReport(request)).unwrap();
    } catch (error) {
      console.error('Report generation failed:', error);
      throw error;
    }
  }, [dispatch]);

  return {
    data,
    filteredData,
    isLoading,
    error,
    analysisInProgress,
    searchQuery,
    setSearchQuery: handleSearchChange,
    handleAnalyze,
    handleReport,
    refreshData: () => dispatch(fetchLeakAlarms()),
  };
}; 