import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { CssBaseline } from '@mui/material';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import Footer from './Components/Layout/Footer/Footer';
import Sidebar from './Components/Layout/Sidebar/Sidebar';
import LoadingOverlay from './Components/Common/LoadingOverlay';
import { processFile, dispatchFileUploadSuccess, processThroptModel, getParquetFiles, getThroptModels, fetchDataSources, processDatabase } from './api/dataSourceService';
import './Styles/global.css';
import { MainContent } from './Components/Layout/MainContent';
import { fetchTrends } from '../../store/slices/leakAlarmsSlice';
import { useAppDispatch } from '../../store/hooks';
import type { TreeNodeIndex } from '../../types';
import type { TabComponentHandle } from './Components/Tab/TabComponent';

// Configuration for default datasource - can be easily changed
// Priority order: the system will try each datasource until it finds one with available data
// Options: 'parquet' (FILE), 'thr_opt' (THROPT), 'database' (DATABASE)
// Note: This is now used as fallback only - the system will first try to get available datasources from backend
const DEFAULT_DATASOURCE_PRIORITY = ['parquet', 'thr_opt']; // Try FILE first, then THROPT

const App: React.FC = () => {
    const location = useLocation();
    const dispatch = useAppDispatch();
    const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
    const [model, setModel] = useState<string>('');
    const [dataSource, setDataSource] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [currentFile, setCurrentFile] = useState<string>('');
    const [isInitialized, setIsInitialized] = useState<boolean>(false);
    const openTableInTabRef = useRef<((data: any[]) => void) | undefined>(undefined);
    const tabComponentRef = useRef<TabComponentHandle | null>(null);
    const [trendsData, setTrendsData] = useState<any>(null);

    const toggleSidebar = () => {
        setSidebarOpen(!sidebarOpen);
    };

    const handleBackToGrid = () => {
        // Navigate back to the grid page
        window.location.href = '/grid';
    };



    const setOpenTableInTabRef = useCallback((fn: (data: any[]) => void) => {
        openTableInTabRef.current = fn;
    }, []);

    const setTabComponentRef = useCallback((ref: React.RefObject<any>) => {
        tabComponentRef.current = ref.current;
    }, []);

    const openTableInTab = useCallback((data: any[]) => {
        if (openTableInTabRef.current) {
            setIsLoading(true);
            setTimeout(() => {
                console.log("Calling TabComponent's openTableInTab function");
                openTableInTabRef.current!(data);
                setIsLoading(false);
            }, 100);
        } else {
            console.error("openTableInTabRef.current is not set!");
        }
    }, [openTableInTabRef]);

    /**
     * Handle file/model change from the change file modal
     */
    const handleFileChange = useCallback(async (newSelection: string) => {
        try {
            setIsLoading(true);
            setCurrentFile(newSelection);
            
            let result;
            let newDataSource = dataSource; // Keep current datasource by default
            
            // Determine action based on current datasource
            if (dataSource?.toLowerCase() === 'parquet' || dataSource?.toLowerCase().includes('file')) {
                // Handle file change for FILE datasource
                result = await processFile(newSelection);
                newDataSource = 'parquet';
            } else if (dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt') {
                // Handle model change for THROPT datasource
                result = await processThroptModel(newSelection);
                newDataSource = 'thr_opt';
            } else if (dataSource?.toLowerCase() === 'database') {
                // Handle database datasource (no change needed, just refresh)
                result = await processDatabase();
                newDataSource = 'database';
            }
            
            if (result && result.treeView) {
                dispatchFileUploadSuccess(result.treeView);
            }
            
            // Update the model and dataSource
            setModel(newSelection);
            setDataSource(newDataSource);
        } catch (error) {
            console.error('Error changing selection:', error);
        } finally {
            setIsLoading(false);
        }
    }, [dataSource]);

    /**
     * Handle trends data from navigation state
     */
    useEffect(() => {
        const state = location.state as { q?: any } | null;
        if (state?.q) {
            const trendsParams = state.q;
            
            // Fetch trends data from API
            const fetchTrendsData = async () => {
                try {
                    setIsLoading(true);

               const response = await dispatch(fetchTrends(trendsParams)).unwrap();
                    
                    console.log('Trends API response:', response);
                    setTrendsData(response);
                    
                    // Call the new trends click handler to create multiple tabs
                    if (tabComponentRef.current) {
                        await tabComponentRef.current.handleTrendsClick(response);
                    }
                    
                    // Convert trends data to tree format and dispatch
                    if (response) {
                        // Use the tree structure from TrendsResponse if available
                        if (response.tree && Array.isArray(response.tree)) {
                            // Transform TreeNode<T> to the expected TreeNode structure
                            const transformTreeNode = (node: TreeNodeIndex): any => ({
                                name: node.label,
                                children: node.children ? node.children.map(transformTreeNode) : [],
                                values: [],
                                // Preserve leak alarm data from trends response
                                trendsData: {
                                    id: trendsParams.id || 0,
                                    model: trendsParams.model || '',
                                    vbs: trendsParams.vbs || '',
                                    vbsAvgPeriod: trendsParams.vbsAvgPeriod || '',
                                    leakSize: trendsParams.leakSize || '',
                                    leakDistance: trendsParams.leakDistance || '',
                                    leakLeg: trendsParams.leakLeg || '',
                                    startTime: trendsParams.StartTime || '',
                                    endTime: trendsParams.EndTime || ''
                                }
                            });
                            
                            const treeData = {
                                name: trendsParams.model,
                                children: response.tree.map(transformTreeNode),
                                values: []
                            };
                            dispatchFileUploadSuccess(treeData);
                        } else {
                            // Fallback: create a simple tree structure
                            const treeNode = {
                                name: trendsParams.model,
                                children: [{
                                    name: 'Trends Data',
                                    children: [],
                                    values: [],
                                    // Include leak alarm data in fallback
                                    trendsData: {
                                        id: trendsParams.id || 0,
                                        model: trendsParams.model || '',
                                        vbs: trendsParams.vbs || '',
                                        vbsAvgPeriod: trendsParams.vbsAvgPeriod || '',
                                        leakSize: trendsParams.leakSize || '',
                                        leakDistance: trendsParams.leakDistance || '',
                                        leakLeg: trendsParams.leakLeg || '',
                                        startTime: trendsParams.StartTime || '',
                                        endTime: trendsParams.EndTime || ''
                                    }
                                }],
                                values: []
                            };
                            dispatchFileUploadSuccess(treeNode);
                        }
                        setModel(trendsParams.model);
                        setDataSource('trends');
                        setCurrentFile(trendsParams.model);
                    }
                } catch (error) {
                    console.error('Error fetching trends data:', error);
                } finally {
                    setIsLoading(false);
                }
            };
            
            fetchTrendsData();
        }
    }, [location.state]);

    /**
     * Auto-initialize with default datasource and file/model on startup
     */
    useEffect(() => {
        const initializeApp = async () => {
            if (!isInitialized && !location.state?.q) {
                try {
                    setIsLoading(true);
                    
                    // First, fetch available datasources from backend
                    let availableDataSources: string[] = [];
                    try {
                        const dataSourceOptions = await fetchDataSources();
                        availableDataSources = dataSourceOptions.map(ds => ds.value);
                        console.log('Available datasources from backend:', availableDataSources);
                    } catch (error) {
                        console.warn('Failed to fetch datasources from backend, using fallback priority:', error);
                        // Fallback to hardcoded priority if backend call fails
                        availableDataSources = DEFAULT_DATASOURCE_PRIORITY;
                    }
                    
                    console.log('Will try datasources in this order:', availableDataSources);
                    
                    // Try datasources in order of availability from backend
                    let initializationSuccessful = false;
                    
                    for (const datasourceToTry of availableDataSources) {
                        if (initializationSuccessful) break;
                        
                        try {
                            let defaultSelection = '';
                            let result = null;
                            
                            console.log(`Trying to initialize with datasource: ${datasourceToTry}`);
                            
                            if (datasourceToTry === 'parquet') {
                                // Fetch files and use first one as default
                                const files = await getParquetFiles();
                                if (files && files.length > 0) {
                                    defaultSelection = files[0];
                                    console.log(`Found ${files.length} files, using '${defaultSelection}' as default`);
                                    
                                    // Process the default file
                                    result = await processFile(defaultSelection);
                                } else {
                                    console.log('No files found for FILE datasource, trying next...');
                                    continue;
                                }
                            } else if (datasourceToTry === 'thropt' || datasourceToTry === 'thr_opt') {
                                // Fetch models and use first one as default
                                const models = await getThroptModels();
                                if (models && models.length > 0) {
                                    defaultSelection = models[0];
                                    console.log(`Found ${models.length} models, using '${defaultSelection}' as default`);
                                    
                                    // Process the default model
                                    result = await processThroptModel(defaultSelection);
                                } else {
                                    console.log('No models found for THROPT datasource, trying next...');
                                    continue;
                                }
                            } else if (datasourceToTry === 'database') {
                                // Process database directly (no file/model selection needed)
                                console.log('Processing database datasource...');
                                result = await processDatabase();
                                defaultSelection = 'DATABASE'; // Use a default name for database
                                console.log('Successfully processed database datasource');
                            }
                            
                            if (result && result.treeView) {
                                dispatchFileUploadSuccess(result.treeView);
                            }
                            
                            // Set the values if we have a successful initialization
                            if (defaultSelection) {
                                setModel(defaultSelection);
                                // Normalize datasource value to ensure consistency
                                const normalizedDataSource = (datasourceToTry === 'thropt' || datasourceToTry === 'thr_opt') ? 'thr_opt' : datasourceToTry;
                                setDataSource(normalizedDataSource);
                                setCurrentFile(defaultSelection);
                                initializationSuccessful = true;
                                console.log(`Successfully initialized with ${normalizedDataSource} datasource and '${defaultSelection}'`);
                            }
                            
                        } catch (datasourceError) {
                            console.warn(`Failed to initialize with ${datasourceToTry}:`, datasourceError);
                            continue;
                        }
                    }
                    
                    if (!initializationSuccessful) {
                        // Fallback if no datasources worked
                        const fallbackDataSource = availableDataSources.length > 0 ? availableDataSources[0] : DEFAULT_DATASOURCE_PRIORITY[0];
                        // Normalize fallback datasource value to ensure consistency
                        const normalizedFallbackDataSource = (fallbackDataSource === 'thropt' || fallbackDataSource === 'thr_opt') ? 'thr_opt' : fallbackDataSource;
                        setDataSource(normalizedFallbackDataSource);
                        console.warn('Could not initialize with any available datasource, starting with empty state');
                    }
                    
                    setIsInitialized(true);
                } catch (error) {
                    console.error('Error during app initialization:', error);
                    // Still mark as initialized to prevent infinite retries
                    setIsInitialized(true);
                } finally {
                    setIsLoading(false);
                }
            }
        };

        initializeApp();
    }, [isInitialized]);

    return (
        <DndProvider  backend={HTML5Backend}>
    <div className="App">
            <CssBaseline />
            <Sidebar
                open={sidebarOpen}
                toggleSidebar={toggleSidebar}
                model={model}
                dataSource={dataSource}
                openTableInTab={openTableInTab}
                currentFile={currentFile}
                onFileChange={handleFileChange}
                onBackToGrid={handleBackToGrid}
            />
            <MainContent
                open={sidebarOpen}
                setOpenTableInTabRef={setOpenTableInTabRef}
                setTabComponentRef={setTabComponentRef}
                model={model}
                dataSource={dataSource}
                trendsData={trendsData}
            />
            <Footer open={sidebarOpen} />
            <LoadingOverlay isOpen={isLoading} message="Loading table data..." />
        </div>
  </DndProvider>
       
    );
};

export default App;
