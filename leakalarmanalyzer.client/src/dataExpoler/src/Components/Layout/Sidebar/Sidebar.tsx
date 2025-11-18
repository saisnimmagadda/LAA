import React, { useEffect, useCallback } from 'react';
import {
  Drawer,
  Divider,
  Box,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { fetchSensorData, fetchLastTimestampData, fetchThroptLastTimestampData, getLeafNodesFromTree } from '../../../utils/sensorService';
import type { SensorData, SensorTableData } from '../../../utils/sensorService';
import '../../../../../../src/dataExpoler/src/Components/Layout/Sidebar/Sidebar.css'
import SensorTable from '../../Table/SensorTable';
import apiClient from '../../../api/apiClient';
import ColumnSelectionModal from '../../Table/ColumnSelectionModal';
import FormulaBuilder from '../../FormulaBuilder/FormulaBuilder';
import LoadingOverlay from '../../Common/LoadingOverlay';
import DeleteConfirmationDialog from '../../Common/DeleteConfirmationDialog';
import { chartService, formulaService, dbFormulaService } from '../../../api/dataSourceService';
import { throptFormulaService } from '../../../api/throptFormulaService';
import type { ThroptFormula } from '../../../api/throptFormulaService';
import { fetchDbLatestData } from '../../../api/dbLatestDataService';


// Import extracted components and hooks
import SidebarHeader from './components/SidebarHeader';
import ProfileMenu from './components/ProfileMenu';
import TreeManager from './components/TreeManager';
import ContextMenuManager from './components/ContextMenuManager';
import ChangeFileModal from './components/ChangeFileModal';
import { useResizeHandler } from './hooks/useResizeHandler';
import { useSidebarState } from './hooks/useSidebarState';

// Import types and constants
import type { 
  SidebarProps, 
  TreeNode,
  DatabaseTableDataResponse,
  Chart
} from './types';
import { 
  API_ENDPOINTS, 
  EVENTS, 
  TREE_NODES, 
  CSS_CLASSES, 
  ANIMATION_TIMINGS,
  DIALOG_DIMENSIONS,
  THROPT_SCENARIO_NODES
} from './SidebarConstants';

/**
 * Sidebar component - Main sidebar for data navigation and visualization
 * 
 * Provides tree navigation, formula management, chart saving, and table viewing.
 * Uses extracted components and hooks for better maintainability and testing.
 * 
 * @param props - Component props
 * @returns JSX element
 */
const Sidebar: React.FC<SidebarProps> = ({ open, toggleSidebar, model, dataSource, openTableInTab, currentFile, onFileChange, onBackToGrid }) => {
  // Use extracted hooks for state management and resizing
  const { state, dispatch } = useSidebarState();
  const { handleMouseDown, sidebarRef } = useResizeHandler(open);

  // Destructure state for easier access
  const {
    treeData,
    formulas,
    sensorData,
    availableProperties,
    selectedProperties,
    isLoadingFormulas,
    isLoadingTable,
    anchorEl,
    contextMenuPosition,
    selectedNode,
    isTableOpen,
    isColumnModalOpen,
    isFormulaBuilderOpen,
    formulaToEdit,
  } = state;

  // Derived state
  const menuOpen = Boolean(anchorEl);

  // Add state for saved charts
  const [charts, setCharts] = React.useState<Chart[]>([]);

  // Add state for delete confirmation dialogs
  const [deleteConfirmDialog, setDeleteConfirmDialog] = React.useState<{
    isOpen: boolean;
    type: 'formula' | 'chart' | null;
    itemName: string;
    itemToDelete: any; // Store the actual item to delete
  }>({
    isOpen: false,
    type: null,
    itemName: '',
    itemToDelete: null,
  });

  // Add state for change file modal
  const [isChangeFileModalOpen, setIsChangeFileModalOpen] = React.useState<boolean>(false);

  // Fetch saved charts with debouncing to prevent duplicate API calls
  React.useEffect(() => {
    const timeoutId = setTimeout(async () => {
      if (dataSource) {
        let charts: Chart[];
        
        // Use THROPT-specific method for THROPT data source
        if (dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt') {
          charts = await chartService.getAllThroptCharts();
        } else {
          charts = await chartService.getAllCharts(dataSource.toLowerCase());
        }
        
        setCharts(charts);
      } else {
        setCharts([]);
      }
    }, 100); // 100ms debounce

    return () => clearTimeout(timeoutId);
  }, [model, dataSource]);

  // Listen for charts updated events to refresh the charts list
  React.useEffect(() => {
    const handleChartsUpdated = (event: CustomEvent) => {
      const { charts: updatedCharts, dataSourceType } = event.detail;
      // Compare lowercase to ensure consistency, with special handling for THROPT
      const currentDataSourceLower = dataSource?.toLowerCase();
      const eventDataSourceLower = dataSourceType?.toLowerCase();
      
      // Handle THROPT variations
      const isThroptMatch = (currentDataSourceLower === 'thropt' || currentDataSourceLower === 'thr_opt') && 
                           (eventDataSourceLower === 'thropt' || eventDataSourceLower === 'thr_opt');
      
      if (dataSourceType === dataSource?.toLowerCase() || isThroptMatch) {
        setCharts(updatedCharts);
      }
    };

    window.addEventListener('chartsUpdated', handleChartsUpdated as EventListener);
    
    return () => {
      window.removeEventListener('chartsUpdated', handleChartsUpdated as EventListener);
    };
  }, [dataSource]);

    /**
   * Refresh formulas after modifications
   */
    const refreshFormulas = useCallback(async () => {
      try {
        // Check if this is a THROPT data source
        const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
        
        let formulas;
        if (isThroptDataSource) {
          // Refresh THROPT formulas
          const throptFormulas = await throptFormulaService.getAllThroptFormulas(model);
          // Convert ThroptFormula to Formula format for compatibility
          formulas = throptFormulas.map((tf: ThroptFormula) => ({
            id: tf.id,
            name: tf.name,
            fileName: tf.model, // Use model as fileName for compatibility
            expression: tf.expression,
            dataSourceType: tf.dataSourceType,
            sheetNames: [], // THROPT doesn't use sheet names
            model: tf.model,
            fileNames: tf.fileNames,
            createdAt: tf.createdAt,
            updatedAt: tf.updatedAt
          }));
        } else if (dataSource.toLowerCase() === 'database') {
          // Refresh database formulas
          formulas = await dbFormulaService.getAllDbFormulas();
        } else {
          // Refresh regular formulas (Parquet)
          formulas = await formulaService.getAllFormulas('parquet');
        }
        
        dispatch({ type: 'SET_FORMULAS', payload: formulas });
      } catch (error) {
        console.error('Error refreshing formulas:', error);
      }
    }, [dataSource, model, dispatch]);
  

  // Listen for formulas updated events to refresh the formulas list
  React.useEffect(() => {
    const handleFormulasUpdated = (event: CustomEvent) => {
      const { dataSourceType } = event.detail;
      // Compare lowercase to ensure consistency, with special handling for THROPT
      const currentDataSourceLower = dataSource?.toLowerCase();
      const eventDataSourceLower = dataSourceType?.toLowerCase();
      
      // Handle THROPT variations
      const isThroptMatch = (currentDataSourceLower === 'thropt' || currentDataSourceLower === 'thr_opt') && 
                           (eventDataSourceLower === 'thropt' || eventDataSourceLower === 'thr_opt');
      
      if (dataSourceType === dataSource?.toLowerCase() || isThroptMatch) {
        // Refresh formulas instead of using the event data
        refreshFormulas();
      }
    };

    window.addEventListener('formulasUpdated', handleFormulasUpdated as EventListener);
    
    return () => {
      window.removeEventListener('formulasUpdated', handleFormulasUpdated as EventListener);
    };
  }, [dataSource, refreshFormulas]);


  /**
   * Listen for file upload success events to get tree data directly from processing
   */
  useEffect(() => {
    const handleFileUploadSuccess = (event: CustomEvent) => {
      const { treeData: uploadedTreeData } = event.detail;
      if (uploadedTreeData) {
        dispatch({ type: 'SET_TREE_DATA', payload: uploadedTreeData });
        
        // Extract leaf nodes when tree data is received
        const leafNodes = getLeafNodesFromTree(uploadedTreeData);
        dispatch({ type: 'SET_AVAILABLE_PROPERTIES', payload: leafNodes });
      }
    };

    window.addEventListener(EVENTS.FILE_UPLOAD_SUCCESS, handleFileUploadSuccess as EventListener);
    
    return () => {
      window.removeEventListener(EVENTS.FILE_UPLOAD_SUCCESS, handleFileUploadSuccess as EventListener);
    };
  }, [dispatch]);



  /**
   * Fetch formulas from API
   */
  const fetchFormulas = useCallback(async () => {
      if (!dataSource) return;
      
      try {
      dispatch({ type: 'SET_LOADING_FORMULAS', payload: true });
      
      // Check if this is a THROPT data source
      const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
      
      let formulas;
      if (isThroptDataSource) {
        // Fetch THROPT formulas
        const throptFormulas = await throptFormulaService.getAllThroptFormulas(model);
        // Convert ThroptFormula to Formula format for compatibility
        formulas = throptFormulas.map((tf: ThroptFormula) => ({
          id: tf.id,
          name: tf.name,
          fileName: tf.model, // Use model as fileName for compatibility
          expression: tf.expression,
          dataSourceType: tf.dataSourceType,
          sheetNames: [], // THROPT doesn't use sheet names
          model: tf.model,
          fileNames: tf.fileNames,
          createdAt: tf.createdAt,
          updatedAt: tf.updatedAt
        }));
      } else if (dataSource.toLowerCase() === 'database') {
        // Fetch database formulas
        formulas = await dbFormulaService.getAllDbFormulas();
      } else {
        // Fetch regular formulas (Parquet)
        formulas = await formulaService.getAllFormulas('parquet');
      }
      
      dispatch({ type: 'SET_FORMULAS', payload: formulas });
      } catch (error) {
        console.error('Error fetching formulas:', error);
      } finally {
      dispatch({ type: 'SET_LOADING_FORMULAS', payload: false });
      }
  }, [dataSource, model, dispatch]);


  /**
   * Initialize formulas when dataSource changes
   */
  useEffect(() => {
    fetchFormulas();
  }, [fetchFormulas]);

  /**
   * Handle profile menu click
   */
  const handleProfileClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
    dispatch({ type: 'SET_ANCHOR_EL', payload: event.currentTarget });
  }, [dispatch]);

  /**
   * Handle profile menu close
   */
  const handleProfileMenuClose = useCallback(() => {
    dispatch({ type: 'SET_ANCHOR_EL', payload: null });
  }, [dispatch]);

  /**
   * Handle context menu trigger
   */
  const handleContextMenu = useCallback((event: React.MouseEvent, node: TreeNode, pathArray: string[] = []) => {
    event.preventDefault();
    event.stopPropagation();

    // Allow context menu for all data nodes - the logic is handled in TreeManager
    dispatch({ 
      type: 'SET_CONTEXT_MENU_POSITION', 
      payload: { x: event.clientX, y: event.clientY } 
    });
    dispatch({ type: 'SET_SELECTED_NODE', payload: node });
    // Store the path array for accurate file name construction
    dispatch({ type: 'SET_SELECTED_NODE_PATH', payload: pathArray });
  }, [dispatch]);

  /**
   * Handle context menu close
   */
  const handleContextMenuClose = useCallback(() => {
    dispatch({ type: 'SET_CONTEXT_MENU_POSITION', payload: null });
    dispatch({ type: 'SET_SELECTED_NODE', payload: null });
  }, [dispatch]);

  /**
   * Get leaf keys from tree node
   */
  const getLeafKeys = useCallback((node: TreeNode, parentName?: string): string[] => {
    if (!node.children || node.children.length === 0) {
      return parentName ? [parentName] : [node.name];
    }
    return node.children.flatMap((child: TreeNode) =>
      getLeafKeys(
        child,
        child.children && child.children.length > 0 ? child.name : parentName
      )
    );
  }, []);

  /**
   * Fetch node data from API
   */
  const fetchNodeData = useCallback(async (nodeNames: string[]): Promise<SensorTableData[]> => {
    try {
      const response = await apiClient.post(API_ENDPOINTS.DB_TABLE_DATA, {
        keys: nodeNames,
        model
      });

      const dataPoints: SensorTableData[] = [];
      if (response.data && Array.isArray(response.data)) {
        response.data.forEach((item: DatabaseTableDataResponse, index: number) => {
          const value = extractLatestValueFromResponse(item.data, item.key);
          dataPoints.push({
            sno: index + 1,
            name: item.key,
            value: value ?? '-',
            filtered: '-'
          });
        });
      }
      return dataPoints;
    } catch (error) {
      console.error('Error in fetchNodeData:', error);
      return [];
    }
  }, [model]);

  /**
   * Extract latest value from API response
   */
  const extractLatestValueFromResponse = useCallback((data: any, key: string): any | null => {
    if (data && data.children && Array.isArray(data.children)) {
      const valueNode = data.children.find((c: any) => c.name === key);
      if (valueNode?.values?.length > 0) {
        return valueNode.values[valueNode.values.length - 1];
      }
    }
    return null;
  }, []);

  /**
   * Handle fetched table data
   */
  const handleFetchedData = useCallback((dataPoints: SensorTableData[]) => {
    const formattedData = dataPoints.map((item, index) => {
      if (selectedNode?.name === TREE_NODES.TANK_FARM_BALANCE || selectedNode?.name === TREE_NODES.TANKS_BALANCE) {
        return {
          sno: index + 1,
          name: item.name,
          value: item.value ?? '-'
        };
      }
      return {
        sno: index + 1,
        name: item.name,
        value: item.value ?? '-',
        filtered: item.filtered ?? '-'
      };
    });

    if (openTableInTab) {
      openTableInTab(formattedData, []); 
      handleContextMenuClose();
    } else {
      dispatch({ type: 'SET_SENSOR_DATA', payload: formattedData });
      dispatch({ type: 'SET_TABLE_OPEN', payload: true });
      handleContextMenuClose();
    }
  }, [selectedNode, openTableInTab, handleContextMenuClose, dispatch]);

  /**
   * Fetch tank farm balance data
   */
  const fetchTankFarmBalanceData = useCallback(async () => {
    if (!selectedNode) return;
    
    try {
      dispatch({ type: 'SET_LOADING_TABLE', payload: true });
      const leafNodeNames = getLeafKeys(selectedNode);
      const dataPoints = await fetchNodeData(leafNodeNames);
      handleFetchedData(dataPoints);
    } catch (error) {
      console.error('Error fetching tank farm balance data:', error);
    } finally {
      dispatch({ type: 'SET_LOADING_TABLE', payload: false });
    }
  }, [selectedNode, getLeafKeys, fetchNodeData, handleFetchedData, dispatch]);

  /**
   * Fetch tanks balance data
   */
  const fetchTanksBalanceData = useCallback(async () => {
    if (!selectedNode) return;
    
    try {
      dispatch({ type: 'SET_LOADING_TABLE', payload: true });
      const leafNodeNames = getLeafKeys(selectedNode);
      const dataPoints = await fetchNodeData(leafNodeNames);
      handleFetchedData(dataPoints);
    } catch (error) {
      console.error('Error fetching tanks balance data:', error);
    } finally {
      dispatch({ type: 'SET_LOADING_TABLE', payload: false });
    }
  }, [selectedNode, getLeafKeys, fetchNodeData, handleFetchedData, dispatch]);

  /**
   * Extract sheet names from tree node for Excel files
   */
  const extractSheetNames = useCallback((node: TreeNode | null): string[] => {
    if (!node || !node.children) return [];
    
    // For Excel files, sheet names are typically the direct children of the file node
    // Filter out only the special nodes (calculated data, saved chart), but include all other children
    // regardless of whether they have children or not, as they represent sheet names
    const sheetNames = node.children
      .filter(child => {
        const isNotSpecialNode = child.name !== TREE_NODES.CALCULATED_DATA && 
                                child.name !== TREE_NODES.SAVED_CHART;
        
        return isNotSpecialNode;
      })
      .map(child => child.name);
    
    return sheetNames;
  }, []);

  /**
   * Prepare payload for database latest data requests
   * Maps tree data to the format expected by the database latest data API
   * Matches the drag functionality format for consistency
   * 
   * Generates payload structure like:
   * {
   *   "requests": [
   *     {
   *       "drag": {
   *         "label": "GRN-PS-FIT-80301@GSFlwRate",
   *         "queryTemplateId": "pipes_hydraulic_metrics.byPipeOpStateVarMetric"
   *       },
   *       "path": [
   *         {
   *           "entity": "dbo.instruments",
   *           "id": 1,
   *           "label": "GRN-PS-FIT-80301@GSFlwRate"
   *         }
   *       ]
   *     }
   *   ]
   * }
   */
  const prepareDbLatestDataPayload = useCallback((node: TreeNode, ancestorNamePath: string[] = [], root: TreeNode | null = null): any => {
    const requests: Array<{
      drag: {
        label: string;
        queryTemplateId: string;
      };
      path: Array<{
        entity: string;
        id: string;
        label: string;
      }>;
    }> = [];

    // Resolve actual ancestor nodes using the provided names so we can include their DB metadata
    const resolveNodesByPath = (rootNode: any, names: string[]): any[] => {
      if (!rootNode || !Array.isArray(names)) return [];
      const nodes: any[] = [];
      let cursor: any = rootNode;
      names.forEach((name) => {
        const next = (cursor?.children || []).find((c: any) => c.name === name);
        if (next) {
          nodes.push(next);
          cursor = next;
        }
      });
      return nodes;
    };

    const initialMetaPath: Array<{ name: string; db: any }> = root && ancestorNamePath.length > 0
      ? resolveNodesByPath(root, ancestorNamePath).map((n: any) => ({ name: n.name, db: n.__db }))
      : [];

    const traverse = (currentNode: TreeNode, path: string[] = [], metaPath: Array<{ name: string; db: any }> = []) => {
      if (currentNode.children && currentNode.children.length > 0) {
        currentNode.children.forEach(child => {
          // Skip special nodes for latest data
          if (child.name === TREE_NODES.CALCULATED_DATA || child.name === TREE_NODES.SAVED_CHART) {
            return;
          }
          
          const currentPath = [...path, child.name];
          const currentMetaPath = [...metaPath, { name: (child as any).name, db: (child as any).__db }];
          
          if (child.children && child.children.length > 0) {
            // If it's a folder, recursively traverse its children
            traverse(child, currentPath, currentMetaPath);
          } else {
            // If it's a leaf node, create a request entry
            // Build FULL path from root to this leaf using collected __db metadata
            const dbMetadata = (child as any).__db;
            const dragInfo = dbMetadata?.drag;
            // Build path as: ancestors -> currentNode (parent folder) if not already in metaPath -> leaf
            const fullMetaPath = (() => {
              const base = [...initialMetaPath];
              // Ensure the selected folder (currentNode) is appended once
              if (!base.length || base[base.length - 1]?.name !== (currentNode as any).name) {
                base.push({ name: (currentNode as any).name, db: (currentNode as any).__db });
              }
              // Then add down-chain meta to the leaf (which currently only adds the leaf)
              // currentMetaPath already includes the leaf; we only want the leaf from it
              const leafMeta = { name: (child as any).name, db: (child as any).__db };
              return [...base, leafMeta];
            })();

            const fullPathItems = fullMetaPath
              .map(p => ({
                entity: p.db?.entity || '',
                id: p.db?.metaId ?? p.db?.id ?? null,
                label: p.name
              }))
              // Exclude hops without an Id (e.g., Company/Regions category headers)
              .filter(p => p.entity && p.id !== null && p.id !== undefined);

            const requestObject = {
              drag: {
                label: (child as any).label || child.name,
                queryTemplateId: dragInfo?.queryTemplateId
              },
              path: fullPathItems
            };
            
            console.log('Child node data for debugging:', {
              childName: child.name,
              childLabel: (child as any).label,
              dbMetadata: dbMetadata,
              dragInfo: dragInfo,
              hasDragInfo: !!dragInfo,
              dragQueryTemplateId: dragInfo?.queryTemplateId,
              fullChildObject: child
            });
            
            console.log('Database request object being created:', requestObject);
            console.log('Request object structure verification:', {
              hasDrag: !!requestObject.drag,
              dragLabel: requestObject.drag.label,
              dragQueryTemplateId: requestObject.drag.queryTemplateId,
              pathLength: requestObject.path.length,
              pathEntity: requestObject.path[0]?.entity,
              pathId: requestObject.path[0]?.id,
              pathLabel: requestObject.path[0]?.label
            });
            requests.push(requestObject);
          }
        });
      }
    };

    // Start traversal from the selected node, while initialMetaPath provides the ancestors
    traverse(node, [node.name], [{ name: (node as any).name, db: (node as any).__db }]);
    
    return {
      requests: requests
    };
  }, []);

  /**
   * Handle show table context menu action
   */
  const handleShowTable = useCallback(async () => {
    // Check if this is a root node (no path array or matches model name)
    const isRootNode = !state.selectedNodePath || state.selectedNodePath.length === 0 || selectedNode?.name === model;
    
    // Check if this is a 4th level THROPT scenario folder
    const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
    const isThroptScenarioNode = selectedNode && THROPT_SCENARIO_NODES.includes(selectedNode.name as any);
    const is4thLevelThroptFolder = isThroptDataSource && isThroptScenarioNode;
    
    // Check if this is a database data source
    const isDatabaseDataSource = dataSource.toLowerCase() === 'database';
    
    if (selectedNode?.name === TREE_NODES.TANK_FARM_BALANCE) {
      await fetchTankFarmBalanceData();
    } else if (selectedNode?.name === TREE_NODES.TANKS_BALANCE) {
      await fetchTanksBalanceData();
         } else if (isDatabaseDataSource && selectedNode) {
       // Handle database data source - prepare payload and fetch latest data
       try {
         dispatch({ type: 'SET_LOADING_TABLE', payload: true });
         
         // Prepare payload for database latest data request
         console.log('Selected node for database:', selectedNode);
         console.log('Selected node children:', selectedNode?.children);
         // Build ancestor path names from selectedNodePath to include full path from root
         const ancestorNames = (state.selectedNodePath || []).slice();
         const payload = prepareDbLatestDataPayload(selectedNode, ancestorNames, treeData as any);
         
         console.log('Database payload prepared:', payload);
         console.log('Payload structure matches your requirement:', JSON.stringify(payload, null, 2));
         console.log('First request object structure:', payload.requests[0]);
         console.log('First request drag object:', payload.requests[0]?.drag);
         
         // Transform the payload to match the existing API format
         // The existing API expects { Series: [...] } format
         const apiPayload = {
           Series: payload.requests.map((req: any) => ({
             drag: {
               label: req.drag.label,
               queryTemplateId: req.drag.queryTemplateId
             },
             Path: req.path.map((p: any) => ({
               Entity: p.entity,
               Id: p.id,
               Label: p.label
             }))
           }))
         };
         
         console.log('Transformed API payload:', apiPayload);
         
         try {
           // Use the existing fetchDbLatestData service
           const response = await fetchDbLatestData(apiPayload);
           console.log('API response:', response);
           
           if (response.success && response.dataPoints) {
             // Transform the response to table format
             const formattedData: SensorTableData[] = response.dataPoints.map((point: any, index: number) => ({
               sno: index + 1,
               name: point.seriesLabel || point.label || point.name || `Series ${index + 1}`,
               value: point.value ?? '-',
               timestamp: point.timestamp ?? '-',
               hasData: point.hasData ? 'Yes' : 'No',
               errorMessage: point.errorMessage ?? '-'
             }));

             if (openTableInTab) {
               openTableInTab(formattedData, []); 
               handleContextMenuClose();
             } else {
               dispatch({ type: 'SET_SENSOR_DATA', payload: formattedData });
               dispatch({ type: 'SET_SELECTED_PROPERTIES', payload: [] });
               dispatch({ type: 'SET_TABLE_OPEN', payload: true });
               handleContextMenuClose();
             }
           } else {
             throw new Error(response.message || 'Failed to fetch database latest data');
           }
         } catch (apiError) {
           console.error('API call failed:', apiError);
           throw new Error('Failed to fetch database latest data');
         }
       } catch (error) {
         console.error('Error fetching database latest data:', error);
         dispatch({ type: 'SET_ERROR', payload: `Failed to fetch database latest data: ${error instanceof Error ? error.message : String(error)}` });
       } finally {
         dispatch({ type: 'SET_LOADING_TABLE', payload: false });
       }
    } else if (isRootNode || is4thLevelThroptFolder) {
      try {
        dispatch({ type: 'SET_LOADING_TABLE', payload: true });

        const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';

        let data: SensorData[];

        if (isThroptDataSource) {
          if (is4thLevelThroptFolder) {
            // For 4th level THROPT folders, construct the proper file path
            console.log('Debug - selectedNodePath:', state.selectedNodePath);
            console.log('Debug - model:', model);
            console.log('Debug - selectedNode.name:', selectedNode.name);
            
            // For 4th level folders, construct the path like: 'V04-P01-Baseline'
            // The selectedNodePath should be like: ['NECL', 'V04', 'P01'] when we're at 'Baseline'
            // We want to skip the root (model name) and include the current node name
            const pathWithoutModel = state.selectedNodePath.filter(path => path !== model);
            const fileName = [...pathWithoutModel, selectedNode.name].join('-');
            console.log('Constructing THROPT file name for 4th level folder:', fileName, 'from path:', pathWithoutModel, 'and node:', selectedNode.name);
            
            // Parameters: modelName, nodeName, fileName
            data = await fetchThroptLastTimestampData(model, selectedNode.name, fileName);
          } else {
            // For THROPT root nodes, call fetchThroptLastTimestampData
            data = await fetchThroptLastTimestampData(model, model, model); 
          }
        } else {
          // For other data sources (Parquet etc.), use fetchSensorData
          data = await fetchSensorData(model, dataSource);
        }

        const formattedData: SensorTableData[] = data.map((item: SensorData, index: number) => ({
          ...item,
          sno: index + 1
        }));

        if (openTableInTab) {
          openTableInTab(formattedData, []); 
          handleContextMenuClose();
        } else {
          dispatch({ type: 'SET_SENSOR_DATA', payload: formattedData });
          dispatch({ type: 'SET_SELECTED_PROPERTIES', payload: [] });
          dispatch({ type: 'SET_TABLE_OPEN', payload: true });
          handleContextMenuClose();
        }
      } catch (error) {
        console.error('Error fetching root node data:', error);
        dispatch({ type: 'SET_ERROR', payload: `Failed to fetch root node data: ${error instanceof Error ? error.message : String(error)}` });
      } finally {
        dispatch({ type: 'SET_LOADING_TABLE', payload: false });
      }
    } else {
      try {
        dispatch({ type: 'SET_LOADING_TABLE', payload: true });
        
                 // Extract sheet names for Excel files
         let sheetNames: string[] = [];
         if (dataSource.toLowerCase() === 'excel') {
           // Debug: Log the full tree structure for Excel files
           if (treeData?.children) {
             console.log('Full tree structure for debugging:');
             treeData.children.forEach((child, index) => {
               console.log(`Child ${index}:`, {
                 name: child.name,
                 hasChildren: !!child.children,
                 childrenCount: child.children?.length,
                 children: child.children?.map(c => c.name)
               });
             });
           }
           
                       // Check if treeData itself is the file node (matches the model name)
            if (treeData && treeData.name === model) {
              console.log('TreeData itself is the file node');
              sheetNames = extractSheetNames(treeData);
              console.log('Final extracted sheet names for Excel (from treeData):', sheetNames);
            } else {
              // Fallback: Find the root file node from treeData children that matches the model name
              const fileNode = treeData?.children?.find(child => child.name === model) || null;
              console.log('Found file node from children:', fileNode);
              
              // If fileNode is null, try to find it by checking if the model name contains the file name
              if (!fileNode && treeData?.children) {
                console.log('File node not found by exact match, trying partial match...');
                const partialMatchNode = treeData.children.find(child => 
                  child.name.includes(model) || model.includes(child.name)
                );
                console.log('Partial match node:', partialMatchNode);
                
                if (partialMatchNode) {
                  sheetNames = extractSheetNames(partialMatchNode);
                  console.log('Final extracted sheet names for Excel (partial match):', sheetNames);
                }
              } else {
                sheetNames = extractSheetNames(fileNode);
                console.log('Final extracted sheet names for Excel:', sheetNames);
              }
            }
         }
        
        // Use the last-timestamp-data endpoint for CSV, Excel, and THROPT files
        // For THROPT, use the selectedNodePath to construct the correct file name
        const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
        
        if (isThroptDataSource && selectedNode && (state.selectedNodePath.length > 0 || is4thLevelThroptFolder)) {
          // For THROPT, construct the file name from the path array (excluding the model name)
          // Filter out the model name from the path to avoid including it in the file name
          console.log('Debug - THROPT path construction:');
          console.log('  selectedNodePath:', state.selectedNodePath);
          console.log('  model:', model);
          console.log('  selectedNode.name:', selectedNode.name);
          console.log('  is4thLevelThroptFolder:', is4thLevelThroptFolder);
          
          // For THROPT, construct the path like: 'V04-P01-Baseline'
          // The selectedNodePath should be like: ['NECL', 'V04', 'P01'] when we're at 'Baseline'
          // We want to skip the root (model name) and include the current node name
          const pathWithoutModel = state.selectedNodePath.filter(path => path !== model);
          const fileName = [...pathWithoutModel, selectedNode.name].join('-');
          console.log('Constructing THROPT file name from path:', fileName, 'from path:', pathWithoutModel, 'and node:', selectedNode.name);
          
          const data = await fetchThroptLastTimestampData(model, selectedNode.name, fileName);
          const formattedData: SensorTableData[] = data.map((item: SensorData, index: number) => ({
            ...item,
            sno: index + 1
          }));

          if (openTableInTab) {
            openTableInTab(formattedData, []); 
            handleContextMenuClose();
          } else {
            dispatch({ type: 'SET_SENSOR_DATA', payload: formattedData });
            dispatch({ type: 'SET_SELECTED_PROPERTIES', payload: [] });
            dispatch({ type: 'SET_TABLE_OPEN', payload: true });
            handleContextMenuClose();
          }
        } else {
          // For CSV and Excel, use the original approach
          const data = await fetchLastTimestampData(dataSource, model, sheetNames, selectedNode?.name, treeData);
          const formattedData: SensorTableData[] = data.map((item: SensorData, index: number) => ({
            ...item,
            sno: index + 1
          }));

          if (openTableInTab) {
            openTableInTab(formattedData, []); 
            handleContextMenuClose();
          } else {
            dispatch({ type: 'SET_SENSOR_DATA', payload: formattedData });
            dispatch({ type: 'SET_SELECTED_PROPERTIES', payload: [] });
            dispatch({ type: 'SET_TABLE_OPEN', payload: true });
            handleContextMenuClose();
          }
        }
      } catch (error) {
        console.error('Error fetching last timestamp data:', error);
        
        // Only use fallback for non-THROPT data sources to avoid unwanted API calls
        const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
        
        if (!isThroptDataSource) {
          // Fallback to original method for CSV/Excel if new method fails
          try {
            const data = await fetchSensorData(model, dataSource);
            const formattedData: SensorTableData[] = data.map((item: SensorData, index: number) => ({
              ...item,
              sno: index + 1
            }));

            if (openTableInTab) {
              openTableInTab(formattedData, []); 
              handleContextMenuClose();
            } else {
              dispatch({ type: 'SET_SENSOR_DATA', payload: formattedData });
              dispatch({ type: 'SET_SELECTED_PROPERTIES', payload: [] });
              dispatch({ type: 'SET_TABLE_OPEN', payload: true });
              handleContextMenuClose();
            }
          } catch (fallbackError) {
            console.error('Error with fallback method:', fallbackError);
            dispatch({ type: 'SET_ERROR', payload: `Failed to fetch data: ${fallbackError instanceof Error ? fallbackError.message : String(fallbackError)}` });
          }
        } else {
          // For THROPT, if last timestamp data fetch fails, just show error without fallback
          dispatch({ type: 'SET_ERROR', payload: `Failed to fetch THROPT last timestamp data: ${error instanceof Error ? error.message : String(error)}` });
        }
      } finally {
        dispatch({ type: 'SET_LOADING_TABLE', payload: false });
      }
    }
  }, [selectedNode, dataSource, model, treeData, state.selectedNodePath, openTableInTab, dispatch, handleContextMenuClose, prepareDbLatestDataPayload]);

  /**
   * Handle create formula context menu action
   */
  const handleCreateFormula = useCallback(() => {
    dispatch({ type: 'SET_CONTEXT_MENU_POSITION', payload: null });
    dispatch({ type: 'SET_FORMULA_TO_EDIT', payload: null });
    dispatch({ type: 'SET_FORMULA_BUILDER_OPEN', payload: true });
  }, [dispatch]);



  /**
   * Handle edit formula context menu action
   */
  const handleEditFormula = useCallback(() => {
    if (!selectedNode) return;
    const formulaToEdit = formulas.find(f => f.name === selectedNode.name);
    if (formulaToEdit) {
      // For THROPT formulas, ensure we have the correct structure
      const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
      
      if (isThroptDataSource && formulaToEdit.model) {
        // Ensure THROPT formula has the correct structure for editing
        const throptFormulaToEdit = {
          ...formulaToEdit,
          fileName: formulaToEdit.model, // Use model as fileName for compatibility
          dataSourceType: 'thr_opt'
        };
        dispatch({ type: 'SET_FORMULA_TO_EDIT', payload: throptFormulaToEdit });
      } else {
        dispatch({ type: 'SET_FORMULA_TO_EDIT', payload: formulaToEdit });
      }
      
      dispatch({ type: 'SET_FORMULA_BUILDER_OPEN', payload: true });
      handleContextMenuClose();
    }
  }, [selectedNode, formulas, dataSource, handleContextMenuClose, dispatch]);

  /**
   * Handle delete chart context menu action
   */
  const handleDeleteChart = useCallback(() => {
    console.log('handleDeleteChart called with selectedNode:', selectedNode);
    if (!selectedNode) return;

    const chartToDelete = charts.find(c => c.name === selectedNode.name);
    console.log('chartToDelete found:', chartToDelete);
    if (!chartToDelete) return;

    // Show confirmation dialog
    console.log('Setting delete confirmation dialog for chart:', selectedNode.name);
    setDeleteConfirmDialog({
      isOpen: true,
      type: 'chart',
      itemName: selectedNode.name,
      itemToDelete: chartToDelete,
    });
    handleContextMenuClose();
  }, [selectedNode, charts, handleContextMenuClose]);

  /**
   * Handle actual chart deletion after confirmation
   */
  const handleConfirmDeleteChart = useCallback(async () => {
    console.log('handleConfirmDeleteChart called');
    const chartToDelete = deleteConfirmDialog.itemToDelete;
    console.log('chartToDelete from dialog state:', chartToDelete);
    if (!chartToDelete) return;

    try {
      let result;
      let updatedCharts: Chart[] = [];
      
      console.log('Attempting to delete chart with ID:', chartToDelete.id);
      // Use THROPT-specific method for THROPT data source
      if (dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt') {
        result = await chartService.deleteThroptChart(chartToDelete.id);
        if (result.success) {
          updatedCharts = await chartService.getAllThroptCharts();
        }
      } else if (dataSource.toLowerCase() === 'database') {
        result = await chartService.deleteDbChart(chartToDelete.id);
        if (result.success) {
          updatedCharts = await chartService.getAllCharts('database');
        }
      } else {
        result = await chartService.deleteChart(chartToDelete.id, dataSource.toLowerCase());
        if (result.success) {
          updatedCharts = await chartService.getAllCharts(dataSource.toLowerCase());
        }
      }
      
      console.log('Delete result:', result);
      if (result.success) {
        setCharts(updatedCharts || []);
        console.log('Charts updated successfully');
      }
    } catch (error) {
      console.error('Error deleting chart:', error);
    } finally {
      setDeleteConfirmDialog({ isOpen: false, type: null, itemName: '', itemToDelete: null });
    }
  }, [deleteConfirmDialog.itemToDelete, dataSource]);

  /**
   * Handle delete formula context menu action
   */
  const handleDeleteFormula = useCallback(() => {
    console.log('handleDeleteFormula called with selectedNode:', selectedNode);
    if (!selectedNode) return;

    const formulaToDelete = formulas.find(f => f.name === selectedNode.name);
    console.log('formulaToDelete found:', formulaToDelete);
    if (!formulaToDelete) return;

    // Show confirmation dialog
    console.log('Setting delete confirmation dialog for formula:', selectedNode.name);
    setDeleteConfirmDialog({
      isOpen: true,
      type: 'formula',
      itemName: selectedNode.name,
      itemToDelete: formulaToDelete,
    });
    handleContextMenuClose();
  }, [selectedNode, formulas, handleContextMenuClose]);

  /**
   * Handle actual formula deletion after confirmation
   */
  const handleConfirmDeleteFormula = useCallback(async () => {
    console.log('handleConfirmDeleteFormula called');
    const formulaToDelete = deleteConfirmDialog.itemToDelete;
    console.log('formulaToDelete from dialog state:', formulaToDelete);
    if (!formulaToDelete) return;

    try {
      // Check if this is a THROPT data source
      const isThroptDataSource = dataSource.toLowerCase() === 'thropt' || dataSource.toLowerCase() === 'thr_opt';
      
      console.log('Attempting to delete formula with ID:', formulaToDelete.id);
      let result;
      if (isThroptDataSource) {
        // Delete THROPT formula
        result = await throptFormulaService.deleteThroptFormula(formulaToDelete.id);
      } else if (dataSource.toLowerCase() === 'database') {
        // Delete Database formula
        result = await dbFormulaService.deleteDbFormula(formulaToDelete.id);
      } else {
        // Delete regular formula
        result = await formulaService.deleteFormula(formulaToDelete.id);
      }
      
      if (result.success) {
        // Refresh formulas list
        await refreshFormulas();
      }
    } catch (error) {
      console.error('Error deleting formula:', error);
    } finally {
      setDeleteConfirmDialog({ isOpen: false, type: null, itemName: '', itemToDelete: null });
    }
  }, [deleteConfirmDialog.itemToDelete, dataSource, refreshFormulas]);

  /**
   * Handle column selection for table
   */
  const handleColumnSelectionSave = useCallback((selectedProps: any[]) => {
    dispatch({ type: 'SET_SELECTED_PROPERTIES', payload: selectedProps });
    const filteredData = sensorData.map(item => {
      const newItem: { [key: string]: string | number } = { sno: item.sno, name: item.name };
      selectedProps.forEach(prop => {
        const key = prop.name.toLowerCase();
        if (key in item) {
          newItem[key] = item[key] as string | number;
        }
      });
      return newItem as SensorTableData;
    });

    if (openTableInTab) {
      openTableInTab(filteredData, selectedProps);
    } else {
      dispatch({ type: 'SET_SENSOR_DATA', payload: filteredData });
      dispatch({ type: 'SET_TABLE_OPEN', payload: true });
    }
    dispatch({ type: 'SET_COLUMN_MODAL_OPEN', payload: false });
  }, [sensorData, openTableInTab, dispatch]);

  /**
   * Handle sidebar toggle with transition
   */
  const handleToggleSidebar = useCallback(() => {
    if (sidebarRef.current) {
      sidebarRef.current.style.transition = `width ${ANIMATION_TIMINGS.SIDEBAR_TRANSITION}ms ease-in-out`;
    }
    toggleSidebar();
    setTimeout(() => {
      if (sidebarRef.current) {
        sidebarRef.current.style.transition = '';
      }
    }, ANIMATION_TIMINGS.SIDEBAR_TRANSITION);
  }, [toggleSidebar]);

  return (
    <Drawer
      variant="permanent"
      className={`${CSS_CLASSES.SIDEBAR_DRAWER} ${open ? CSS_CLASSES.EXPANDED : CSS_CLASSES.COLLAPSED}`}
      sx={{ '& .MuiDrawer-paper': { border: 'none', overflow: 'visible' } }}
    >
      <Box
        ref={sidebarRef}
        className={`${CSS_CLASSES.SIDEBAR_CONTAINER} ${!open ? CSS_CLASSES.COLLAPSED : ''}`}
      >
        {/* Header Section */}
        <SidebarHeader 
          open={open} 
          onToggle={handleToggleSidebar} 
          onProfileClick={handleProfileClick}
          onBackToGrid={onBackToGrid}
        />

        {/* Divider */}
        <Divider className="dividers" />

        {/* Tree Section */}
        {open && (
          <TreeManager
            treeData={treeData}
            formulas={formulas}
            charts={charts}
            isLoadingFormulas={isLoadingFormulas}
            dataSource={dataSource}
            onContextMenu={handleContextMenu}
            currentFile={currentFile}
            onFileChange={onFileChange}
          />
        )}

        {/* Resize Handle */}
        {open && <div className={CSS_CLASSES.RESIZE_HANDLE} onMouseDown={handleMouseDown} />}
      </Box>

            {/* Context Menu */}
      <ContextMenuManager
        position={contextMenuPosition}
        selectedNode={selectedNode}
        selectedNodePath={state.selectedNodePath}
        formulas={formulas}
        charts={charts}
        isRootNode={!state.selectedNodePath || state.selectedNodePath.length === 0 || selectedNode?.name === model}
        dataSource={dataSource}
        onClose={handleContextMenuClose}
        onShowTable={handleShowTable}
        onCreateFormula={handleCreateFormula}
        onEditFormula={handleEditFormula}
        onDeleteFormula={handleDeleteFormula}
        onDeleteChart={handleDeleteChart}
        onChangeFile={() => {
          setIsChangeFileModalOpen(true);
          handleContextMenuClose();
        }}
      />

      {/* Table Dialog */}
      {!openTableInTab && (
        <Dialog
          open={isTableOpen}
          onClose={() => dispatch({ type: 'SET_TABLE_OPEN', payload: false })}
          maxWidth={DIALOG_DIMENSIONS.MAX_WIDTH}
          fullWidth
        >
          <DialogTitle sx={{
            m: 0,
            p: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: 'Century Gothic, CenturyGothic, AppleGothic, sans-serif',
            fontSize: '15px',
            fontWeight: 600,
          }}>
            Data
            <IconButton
              aria-label="close"
              onClick={() => dispatch({ type: 'SET_TABLE_OPEN', payload: false })}
              sx={{
                color: (theme) => theme.palette.grey[500],
              }}
            >
              <CloseIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent sx={{
            p: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            height: DIALOG_DIMENSIONS.TABLE_HEIGHT,
            maxHeight: DIALOG_DIMENSIONS.TABLE_HEIGHT,
            fontFamily: 'Century Gothic, CenturyGothic, AppleGothic, sans-serif',
            fontSize: '13px',
          }}>
            <SensorTable
              data={sensorData}
              dataType={selectedNode?.name === TREE_NODES.TANK_FARM_BALANCE || selectedNode?.name === TREE_NODES.TANKS_BALANCE ? 'tankFarmBalance' : 'sensors'}
              selectedColumns={selectedProperties}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Column Selection Modal */}
      <ColumnSelectionModal
        open={isColumnModalOpen}
        onClose={() => dispatch({ type: 'SET_COLUMN_MODAL_OPEN', payload: false })}
        availableProperties={availableProperties}
        selectedProperties={selectedProperties}
        onSave={handleColumnSelectionSave}
        dataType={selectedNode?.name === 'TankFarmBalance' ? 'tankFarmBalance' : 'sensors'}
      />

      {/* Formula Builder */}
      <FormulaBuilder
        open={isFormulaBuilderOpen}
        onClose={() => {
          dispatch({ type: 'SET_FORMULA_BUILDER_OPEN', payload: false });
          dispatch({ type: 'SET_FORMULA_TO_EDIT', payload: null });
        }}
        treeData={treeData}
        model={model}
        formulaToEdit={formulaToEdit}
        onFormulaSaved={refreshFormulas}
        dataSource={dataSource}
      />

      {/* Loading Overlay */}
      <LoadingOverlay isOpen={isLoadingTable} message="Loading table data..." />

      {/* Delete Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={deleteConfirmDialog.isOpen}
        onClose={() => {
          setDeleteConfirmDialog({ isOpen: false, type: null, itemName: '', itemToDelete: null });
        }}
        onConfirm={() => {
          console.log('Delete confirmation dialog confirmed, type:', deleteConfirmDialog.type);
          if (deleteConfirmDialog.type === 'formula') {
            handleConfirmDeleteFormula();
          } else if (deleteConfirmDialog.type === 'chart') {
            handleConfirmDeleteChart();
          }
        }}
        title={deleteConfirmDialog.type === 'formula' ? 'Delete Formula' : 'Delete Chart'}
        message={deleteConfirmDialog.type === 'formula' 
          ? 'Are you sure you want to delete this calculated data formula' 
          : 'Are you sure you want to delete this saved chart'}
        itemName={deleteConfirmDialog.itemName}
      />

      {/* Change File Modal */}
      <ChangeFileModal
        open={isChangeFileModalOpen}
        onClose={() => setIsChangeFileModalOpen(false)}
        onFileChange={onFileChange || (async () => {})}
        currentFile={currentFile}
        dataSource={dataSource}
      />
    </Drawer>
  );
};

export default Sidebar;

