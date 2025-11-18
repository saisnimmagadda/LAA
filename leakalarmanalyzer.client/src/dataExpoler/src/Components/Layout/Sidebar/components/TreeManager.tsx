import React, { useCallback, useEffect } from 'react';
import { Box, Typography } from '@mui/material';
import { SimpleTreeView, TreeItem } from '@mui/x-tree-view';
import { useDrag } from 'react-dnd';
import FolderIcon from '@mui/icons-material/Folder';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import type { TreeManagerProps, TreeNode, DragItem } from '../types';
import { TREE_NODES, DND_TYPES, CSS_CLASSES, ICON_SIZES, THROPT_SCENARIO_NODES } from '../SidebarConstants';

/**
 * TreeManager component handles tree data rendering and drag-and-drop
 * 
 * Renders the hierarchical tree structure with formulas and charts.
 * Manages drag-and-drop functionality for tree items.
 * Handles tree item overflow and text ellipsis.
 * 
 * @param props - Component props
 * @returns JSX element
 */
const TreeManager: React.FC<TreeManagerProps> = React.memo(({
  treeData,
  formulas,
  charts,
  isLoadingFormulas,
  dataSource,
  onContextMenu,
  currentFile,
  onFileChange,
}) => {
 
  /**
   * Determines if a tree node is a leaf (has no children)
   */
  const isLeaf = useCallback((node: TreeNode): boolean => {
    return !node.children || node.children.length === 0;
  }, []);

  /**
   * Gets top-level folder names from tree data
   */
  const getTopLevelFolders = useCallback((data: TreeNode | null): string[] => {
    if (!data || !data.children) return [];
    return data.children.map((child: TreeNode) => child.name || child.label || '');
  }, []);

  /**
   * DraggableTreeItem component for rendering individual tree items
   */
  const DraggableTreeItem = useCallback(({ 
    node, 
    pathArray = [],
    pathMeta = []
  }: { 
    node: any; 
    pathArray?: string[];
    pathMeta?: any[];
  }) => {
    const leaf = isLeaf(node);
    
    const nodeName = node.name || node.label || '';
    const nodeKey = node.key || nodeName;
    
    // Helper function to build instrumentedName by combining parent and child labels
    const buildInstrumentedName = (node: any, pathArray: string[]): string => {
      // If this is a child node (has parent in path), combine parent^child
      if (pathArray.length > 0) {
        const parentLabel = pathArray[pathArray.length - 1]; // Get the immediate parent
        return `${parentLabel}^${nodeName}`;
      }
      // If this is a root node, just return the node name
      return nodeName;
    };

    const [{ isDragging }, drag] = useDrag(
      () => ({
        type: DND_TYPES.TREE_ITEM,
        item: { 
          name: nodeName, 
          label: nodeName, // Add label property for consistency
          instrumentedName: buildInstrumentedName(node, pathArray), // Combined parent^child name
          breadcrumb: [...pathArray, nodeName],
          db: node.__db || undefined,
          dbPath: [...(pathArray || [])],
          dbPathMeta: [...(pathMeta || []), node.__db || null],
          // Add trends data if available
          trendsData: node.trendsData || node.data || undefined,
          // Add drag drop request flag for all items
          isDragDropRequest: true,
          // Add leak alarm data for all drag items from sidebar
          // This ensures we always have leak alarm data when dragging from sidebar
          leakAlarmData: {
            id: node.trendsData?.id || node.data?.id || 0,
            model: node.trendsData?.model || node.data?.model || '',
            vbs: node.trendsData?.vbs || node.data?.vbs || '',
            vbsAvgPeriod: node.trendsData?.vbsAvgPeriod || node.data?.vbsAvgPeriod || '',
            leakSize: node.trendsData?.leakSize || node.data?.leakSize || '',
            leakDistance: node.trendsData?.leakDistance || node.data?.leakDistance || '',
            leakLeg: node.trendsData?.leakLeg || node.data?.leakLeg || '',
            startTime: node.trendsData?.startTime || node.data?.startTime || '',
            endTime: node.trendsData?.endTime || node.data?.endTime || '',
            instrumentedName: buildInstrumentedName(node, pathArray) // Add instrumentedName to leakAlarmData too
          }
        } as any,
        canDrag: leaf,
        collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
      }),
      [leaf, pathArray]
    );

    const key = [...pathArray, nodeName].join('/');
    
    // Create custom label for root node to show datasource and file
    const isRootNode = pathArray.length === 0;
    const getDataSourceLabel = () => {
      if (dataSource?.toLowerCase() === 'parquet' || dataSource?.toLowerCase().includes('file')) {
        return 'FILE';
      } else if (dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt') {
        return 'THROPT';
      } else if (dataSource?.toLowerCase() === 'database') {
        return 'DATABASE';
      } else if (dataSource?.toLowerCase() === 'trends') {
        return 'TRENDS';
      }
      return 'DATA';
    };
    
    const customLabel = isRootNode && currentFile ? 
      `Data (${getDataSourceLabel()}, ${currentFile})` : 
      node.name;

    const treeItemProps: any = {
      itemId: key,
      draggable: leaf,
      onContextMenu: (e: React.MouseEvent) => {
        // Different logic for different data sources
        // For CSV/Excel: Allow sheet nodes and individual data columns
        // For THROPT: Only allow specific scenario nodes
        
        // const isFormulaNode = formulas.some(f => f.name === node.name);
        // const isCalculatedData = node.name === TREE_NODES.CALCULATED_DATA;
        // const isSavedChart = node.name === TREE_NODES.SAVED_CHART;
        const isLeafNode = leaf;
        
        // Check if this is a root level node (allow context menu for root nodes)
        const isRootLevelNode = pathArray.length === 0;
        
        // Check if this is an intermediate folder node
        const isIntermediateFolder = !leaf && pathArray.length >= 1;
        
        // Determine if this is likely a CSV/Excel structure
        // CSV/Excel typically has: Root -> Sheet -> Columns
        // THROPT typically has: Root -> V04 -> P01 -> Baseline -> Columns
        
        // Define specific scenario nodes for THROPT
        const isThroptScenarioNode = THROPT_SCENARIO_NODES.includes(node.name as any);
        
        // Check if this is a THROPT data source
        const isThroptDataSource = dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt';
        
        // Logic for different data sources
        let shouldShowContextMenu = false;

        // Database specific: allow context menu for immediate parent of leaves (e.g., Operation)
        const isDatabaseDataSource = dataSource?.toLowerCase() === 'database';
        const isImmediateParentOfLeaves = !leaf && Array.isArray(node.children) && node.children.length > 0 && node.children.every((c: any) => !c.children || c.children.length === 0);
        
        if (isRootLevelNode) {
          // For THROPT: Allow context menu for root nodes (to show Change Model option)
          // For other data sources: Allow context menu for root nodes
          // For Database, do not show on root (require at least immediate parent folders like Operation)
          shouldShowContextMenu = !isDatabaseDataSource;
          
          // Debug logging for THROPT root node context menu
          if (isThroptDataSource) {
            console.log('THROPT Root Node Context Menu Debug:', {
              nodeName: node.name,
              isRootLevelNode,
              shouldShowContextMenu,
              dataSource
            });
          }
        } else if (isThroptScenarioNode) {
          // For THROPT: Only allow specific scenario nodes (regardless of path level)
          shouldShowContextMenu = true;
        } else if (isDatabaseDataSource && (isImmediateParentOfLeaves || isLeafNode)) {
          // For Database: allow on immediate parent folders and leaf nodes
          shouldShowContextMenu = true;
        } else if (pathArray.length === 1 && isIntermediateFolder) {
          // For CSV/Excel: Allow sheet nodes and leaf nodes
          // This only applies if it's NOT a THROPT scenario node
          shouldShowContextMenu = isIntermediateFolder || isLeafNode;
        } else if (isLeafNode) {
          // For CSV/Excel: Allow individual data columns
          shouldShowContextMenu = true;
        } else {
          // For other cases: Allow Calculated Data and Formula nodes
          // For THROPT: Don't allow context menu for Saved Chart folder only
          // For other sources: Allow context menu for these folders
          // if (isThroptDataSource) {
          //   // For THROPT: Allow context menu for Calculated Data and Formula nodes, but not Saved Chart
          //   shouldShowContextMenu = isCalculatedData || isFormulaNode;
          // } else {
          //   // For other sources: Allow context menu for Calculated Data and Formula nodes
          //   shouldShowContextMenu = isCalculatedData || isFormulaNode;
          // }
        }
        
        if (shouldShowContextMenu) {
          onContextMenu(e, node, pathArray);
        } else {
          // Block context menu
          e.preventDefault();
          e.stopPropagation();
        }
      },
      label: (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            opacity: isDragging ? 0.5 : 1,
          }}
        >
          {leaf ? (
            <ShowChartIcon fontSize={ICON_SIZES.SMALL} />
          ) : (
            <FolderIcon fontSize={ICON_SIZES.SMALL} />
          )}
          <span>{customLabel}</span>
        </Box>
      ),
    };

    if (leaf) {
      treeItemProps.ref = drag;
    }

    return (
      <TreeItem key={key} {...treeItemProps}>
        {/* Render child nodes */}
        {node.children &&
          node.children.map((child: any) => (
            <DraggableTreeItem
              key={child.name || child.label || child.key}
              node={child}
              pathArray={[...pathArray, nodeName]}
              pathMeta={[...(pathMeta || []), node.__db || null]}
            />
          ))}
        
        {/* Add special sections for root level */}
        {pathArray.length === 0 && (
          <>
            {/* Calculated Data Section - HIDDEN */}
            {/* <TreeItem
              key={`${key}/${TREE_NODES.CALCULATED_DATA}`}
              itemId={`${key}/${TREE_NODES.CALCULATED_DATA}`}
              onContextMenu={(e) => onContextMenu(e, { name: TREE_NODES.CALCULATED_DATA }, [])}
              label={
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  <FolderIcon fontSize={ICON_SIZES.SMALL} />
                  <span>{TREE_NODES.CALCULATED_DATA}</span>
                </Box>
              }
            >
              {isLoadingFormulas ? (
                <TreeItem
                  itemId={`${key}/${TREE_NODES.CALCULATED_DATA}/loading`}
                  label={
                    <Typography sx={{ fontFamily: "'Century Gothic'", fontSize: '13px' }}>
                      Loading...
                    </Typography>
                  }
                />
              ) : (formulas || []).length > 0 ? (
                (formulas || []).map((formula) => {
                  const [{ isDragging }, formulaDrag] = useDrag(() => ({
                    type: DND_TYPES.TREE_ITEM,
                    item: {
                      name: formula.name,
                      breadcrumb: [...pathArray, TREE_NODES.CALCULATED_DATA, formula.name],
                      expression: formula.expression,
                      isFormula: true,
                      sheetNames: formula.sheetNames || [], // Include sheetNames from formula
                      dataSourceType: formula.dataSourceType,
                      fileName: formula.fileName,
                      formulaId: formula.id // Include formula ID for database formulas
                    } as DragItem,
                    collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
                  }));

                  return (
                    <TreeItem
                      key={`${key}/${TREE_NODES.CALCULATED_DATA}/${formula.id}`}
                      itemId={`${key}/${TREE_NODES.CALCULATED_DATA}/${formula.id}`}
                      ref={formulaDrag as any}
                      onContextMenu={(e) => onContextMenu(e, formula, [])}
                      label={
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            opacity: isDragging ? 0.5 : 1,
                          }}
                        >
                          <ShowChartIcon fontSize={ICON_SIZES.SMALL} />
                          <span>{formula.name}</span>
                        </Box>
                      }
                    />
                  );
                })
              ) : (
                <TreeItem
                  itemId={`${key}/${TREE_NODES.CALCULATED_DATA}/empty`}
                  label={
                    <Typography sx={{ fontFamily: "'Century Gothic'", fontSize: '13px' }}>
                      No Data
                    </Typography>
                  }
                />
              )}
            </TreeItem> */}

            {/* Saved Chart Section - HIDDEN */}
            {/* <TreeItem
              key={`${key}/${TREE_NODES.SAVED_CHART}`}
              itemId={`${key}/${TREE_NODES.SAVED_CHART}`}
              onContextMenu={(e) => {
                // For THROPT and File data sources: Don't allow context menu for Saved Chart folder
                // This prevents white selection highlight
                const isThroptDataSource = dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt';
                const isFileDataSource = dataSource?.toLowerCase() === 'parquet' || dataSource?.toLowerCase() === 'excel' || dataSource?.toLowerCase() === 'csv';
                
                if (isThroptDataSource || isFileDataSource) {
                  // Block context menu for THROPT and File data sources
                  e.preventDefault();
                  e.stopPropagation();
                } else {
                  onContextMenu(e, { name: TREE_NODES.SAVED_CHART }, []);
                }
              }}
              label={
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  <FolderIcon fontSize={ICON_SIZES.SMALL} />
                  <span>{TREE_NODES.SAVED_CHART}</span>
                </Box>
              }
            >
              {(charts || []).length > 0 ? (
                (charts || []).map((chart) => {
                  const [{ isDragging }, chartDrag] = useDrag(() => {
                    const dragItem = {
                      name: chart.name,
                      breadcrumb: [...pathArray, TREE_NODES.SAVED_CHART, chart.name],
                      isChart: true,
                      fileName: chart.fileName,
                      childNodeNames: chart.childNodeNames,
                      sheetNames: chart.sheetNames,
                      dataSourceType: chart.dataSourceType,
                      dbChartData: chart.dbChartData,
                      // Include THROPT chart data if available
                      throptChartData: chart.throptChartData
                    };
                    return {
                      type: DND_TYPES.TREE_ITEM,
                      item: dragItem as DragItem,
                      collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
                    };
                  });
                  return (
                    <TreeItem
                      key={`${key}/${TREE_NODES.SAVED_CHART}/${chart.id}`}
                      itemId={`${key}/${TREE_NODES.SAVED_CHART}/${chart.id}`}
                      ref={chartDrag as any}
                      onContextMenu={(e) => onContextMenu(e, chart, [])}
                      label={
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            opacity: isDragging ? 0.5 : 1,
                          }}
                        >
                          <ShowChartIcon fontSize={ICON_SIZES.SMALL} />
                          <span>{chart.name || 'Unnamed Chart'}</span>
                        </Box>
                      }
                    />
                  );
                })
              ) : (
                <TreeItem
                  itemId={`${key}/${TREE_NODES.SAVED_CHART}/empty`}
                  label={
                    <Typography sx={{ fontFamily: "'Century Gothic', sans-serif", fontSize: '13px' }}>
                      No Data
                    </Typography>
                  }
                />
              )}
            </TreeItem> */}

          </>
        )}
      </TreeItem>
    );
  }, [
    treeData, 
    formulas, 
    isLoadingFormulas, 
    onContextMenu, 
    isLeaf, 
    getTopLevelFolders,
    charts,
    currentFile,
    onFileChange,
    dataSource // <-- Add dataSource to dependency array
  ]);

  /**
   * Handle tree item label overflow styling
   */
  const handleTreeItemLabelOverflow = useCallback(() => {
    const treeLabels = document.querySelectorAll('.MuiTreeItem-label');
    treeLabels.forEach((label: Element) => {
      if (label instanceof HTMLElement) {
        label.style.overflow = 'hidden';
        label.style.textOverflow = 'ellipsis';
      }
    });
  }, []);

  /**
   * Apply label overflow styling when tree data changes
   */
  useEffect(() => {
    if (treeData) {
      setTimeout(handleTreeItemLabelOverflow, 500);
    }
  }, [treeData, handleTreeItemLabelOverflow]);

  /**
   * Handle window resize events
   */
  useEffect(() => {
    window.addEventListener('resize', handleTreeItemLabelOverflow);
    return () => window.removeEventListener('resize', handleTreeItemLabelOverflow);
  }, [handleTreeItemLabelOverflow]);

  // Don't render if no tree data
  if (!treeData) {
    return <Typography variant="body2"></Typography>;
  }

  // Calculate the default expanded items (root node)
  const rootNodeKey = treeData?.name || '';
  
  return (
    <Box
      className={CSS_CLASSES.TREE_SECTION}
      role="tree"
      aria-label="Data navigation tree"
      sx={{
        flexGrow: 1,
        overflowY: 'auto',
        overflowX: 'hidden',
        whiteSpace: 'nowrap',
        minWidth: 0,
        maxWidth: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <SimpleTreeView
        disableSelection
        defaultExpandedItems={[rootNodeKey]}
        aria-label="Data source tree navigation"
        sx={{
          '& .MuiTreeItem-content': {
            '&:focus, &:active, &.Mui-selected': {
              backgroundColor: 'transparent !important',
              outline: 'none !important',
            },
          },
          '& .MuiTreeItem-label': {
            cursor: 'default',
          },
        }}
      >
        <DraggableTreeItem node={treeData} pathArray={[]} />
      </SimpleTreeView>
    </Box>
  );
});

TreeManager.displayName = 'TreeManager';

export default TreeManager; 