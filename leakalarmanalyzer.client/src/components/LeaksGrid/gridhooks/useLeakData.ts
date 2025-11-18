import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import type { LeakIncident, AnalysisResponse } from '../types';

export const useLeakData = () => {
    const navigate = useNavigate();
    const [data, setData] = useState<LeakIncident[]>([]);
    const [filteredData, setFilteredData] = useState<LeakIncident[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [isAnalysisInProgress, setIsAnalysisInProgress] = useState<boolean>(false);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    const fetchData = async () => {
        // Don't fetch data if analysis is in progress
        if (isAnalysisInProgress) {
            return;
        }

        setIsLoading(true);
        try {
            const response = await axios.get<LeakIncident[]>('http://localhost:5014/api/LeakAlarms/GetAll');
            const mapped = response.data.map(row => {
                console.log('Raw row data:', row); // Debug log
                return {
                    ...row,
                    Id: row.Id ?? (row as any).id,
                    leakLeg: (row as any).LeakLeg ?? (row as any).leakLeg ?? (row as any).leakleg ?? ''
                };
            });
            
            setData(mapped);
            setFilteredData(mapped);
        } catch (error) {
            console.error('Error fetching leak incidents:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const startPolling = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
        }
        intervalRef.current = setInterval(fetchData, 60000);
    };

    const stopPolling = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    };

    useEffect(() => {
        fetchData();
        startPolling();
        return () => stopPolling();
    }, []);

    // Reset analysis state when component mounts (e.g., when returning from analysis results)
    useEffect(() => {
        setIsAnalysisInProgress(false);
    }, []);

    // Pause/resume polling based on analysis state
    useEffect(() => {
        if (isAnalysisInProgress) {
            stopPolling();
        } else {
            startPolling();
        }
    }, [isAnalysisInProgress]);

    useEffect(() => {
        const filtered = data.filter((row) =>
            Object.values(row).some((value) =>
                String(value).toLowerCase().includes(searchQuery.toLowerCase())
            )
        );
        setFilteredData(filtered);
    }, [searchQuery, data]);

    const handleAnalyze = async (Id: number, model: string, vbs: string, avgPeriod: string, leakLeg: string, startTime: Date,endtime: Date |null) => {
        setIsAnalysisInProgress(true);
        try {
            const response = await axios.post<AnalysisResponse>('http://localhost:5014/api/AlarmAnalysis/Analyze', {
                Id,
                model,
                vbs,
                avgPeriod,
                leakLeg,
                startTime,
                endtime
            });
           
            if (response.data.success) {
                // Navigate to analysis results page with the data
                navigate('/analysis-results', { 
                    state: { analysisData: response.data } 
                });
            } else {
                console.error('Analysis failed');
                // You might want to show an error message to the user here
            }
        } catch (error) {
            console.error('Error analyzing leak incident:', error);
            // You might want to show an error message to the user here
        } finally {
            setIsAnalysisInProgress(false);
        }
    };

    const handleReport = async (Id: number, model: string, vbs: string, avgPeriod: string, leakLeg: string, startTime: Date) => {
        setIsAnalysisInProgress(true);
        try {
            const response = await axios.post<AnalysisResponse>('http://localhost:5014/api/AlarmAnalysis/Report', {
                Id,
                model,
                vbs,
                avgPeriod,
                leakLeg,
                startTime
            });
            // You can handle the response as needed, e.g., navigate or show a message
            if (response.data.success) {
                navigate('/analysis-results', { 
                    state: { analysisData: response.data } 
                });
            } else {
                console.error('Report failed');
            }
        } catch (error) {
            console.error('Error reporting leak incident:', error);
        } finally {
            setIsAnalysisInProgress(false);
        }
    };

    return {
        data: filteredData,
        isLoading,
        searchQuery,
        setSearchQuery,
        handleAnalyze,
        handleReport,
        isAnalysisInProgress
    };
}; 