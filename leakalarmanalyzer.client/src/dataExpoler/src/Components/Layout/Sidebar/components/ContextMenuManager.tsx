import React from 'react';
import { Menu, MenuItem } from '@mui/material';
import TableViewIcon from '@mui/icons-material/TableView';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import type { ContextMenuManagerProps } from '../types';
import { MENU_LABELS, TREE_NODES, ICON_SIZES, THROPT_SCENARIO_NODES } from '../SidebarConstants';

/**
 * ContextMenuManager component handles all context menu operations
 * 
 * Shows different menu options based on the selected node type:
 * - Calculated Data folder: Create Formula option
 * - Formula nodes: Edit and Delete options
 * - First root node only: View Table option
 * - No menu for subfolders or leaf nodes
 * 
 * @param props - Component props
 * @returns JSX element
 */
const ContextMenuManager: React.FC<ContextMenuManagerProps> = React.memo(({
  position,
  selectedNode,
  selectedNodePath,
  formulas,
  charts,  
  dataSource,
  onClose,
  onShowTable,
  onCreateFormula,
  onEditFormula,
  onDeleteFormula,
  onDeleteChart,
  onChangeFile,
}) => {
  // Don't render if no position is set
  if (!position) return null;

  /**
   * Determines if the selected node is a formula
   */
  const isFormulaNode = selectedNode && formulas.some(f => f.name === selectedNode.name);

  /**
   * Determines if the selected node is a saved chart
   */
  const isChartNode = selectedNode && charts.some(c => c.name === selectedNode.name);

  /**
   * Determines if the selected node is the Calculated Data folder
   */
  const isCalculatedDataFolder = selectedNode?.name === TREE_NODES.CALCULATED_DATA;

  /**
   * Determines if the selected node is the Saved Chart folder
   */
  const isSavedChartFolder = selectedNode?.name === TREE_NODES.SAVED_CHART;

  /**
   * Determines if this is the actual first root node (empty path array)
   * Only show View Table for the very first root node, not subfolders
   * Exclude Calculated Data and Saved Chart folders and their children from showing View Table
   */
  const isFirstRootNode = selectedNodePath.length === 0 && 
    selectedNode?.name !== TREE_NODES.CALCULATED_DATA && 
    selectedNode?.name !== TREE_NODES.SAVED_CHART &&
    !selectedNodePath.includes(TREE_NODES.CALCULATED_DATA) &&
    !selectedNodePath.includes(TREE_NODES.SAVED_CHART);

  // Debug logging for THROPT root node context menu
  if (dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt') {
    console.log('THROPT Context Menu Debug:', {
      selectedNodeName: selectedNode?.name,
      selectedNodePath,
      selectedNodePathLength: selectedNodePath.length,
      isFirstRootNode,
      dataSource,
      onChangeFile: !!onChangeFile
    });
  }

  /**
   * Determines if this is a 4th level THROPT scenario folder
   * For THROPT data source, show View Table for specific scenario nodes (Baseline, Optimized, etc.)
   */
  const isThroptDataSource = dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt';
  const isThroptScenarioNode = selectedNode && THROPT_SCENARIO_NODES.includes(selectedNode.name as any);
  const is4thLevelThroptFolder = isThroptDataSource && isThroptScenarioNode;

  // Database: allow menu for immediate parent of leaves
  const isDatabaseDataSource = dataSource?.toLowerCase() === 'database';
  const isImmediateParentOfLeaves = !!selectedNode && Array.isArray(selectedNode.children) && selectedNode.children.length > 0 && selectedNode.children.every((c: any) => !c.children || c.children.length === 0);

  // Don't show any menu for subfolders or leaf nodes that aren't formulas or charts (with database exception)
  if (!isCalculatedDataFolder && !isFormulaNode && !isChartNode && !isSavedChartFolder && !isFirstRootNode && !is4thLevelThroptFolder && !(isDatabaseDataSource && (isImmediateParentOfLeaves || (selectedNode && (!selectedNode.children || selectedNode.children.length === 0))))) {
    return null;
  }

  // For THROPT data source: only show View Table for 4th level folders, not root nodes
  // For other data sources: show View Table for root nodes
  const shouldShowViewTable = isThroptDataSource 
    ? (is4thLevelThroptFolder && !isFormulaNode && !isChartNode)  // THROPT: only 4th level folders
    : isDatabaseDataSource
      ? ((isImmediateParentOfLeaves || (selectedNode && (!selectedNode.children || selectedNode.children.length === 0))) && !isFormulaNode && !isChartNode)
      : (isFirstRootNode && !isFormulaNode && !isChartNode);        // Other sources: root nodes

  return (
    <Menu
      open={true}
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={{ top: position.y, left: position.x }}
      MenuListProps={{
        sx: {
          padding: 0,
          width: 'fit-content',
          '& .MuiList-root': {
            listStyle: 'none',
            margin: 0,
            padding: '0 !important',
            position: 'relative',
            outline: 0,
            width: 'fit-content'
          }
        }
      }}
      PaperProps={{
        sx: {
          width: 'fit-content !important',
          minWidth: '80px !important',
          boxShadow: '0px 2px 8px rgba(0,0,0,0.15)',
          borderRadius: '4px'
        }
      }}
    >
      {/* Calculated Data folder menu */}
      {isCalculatedDataFolder && (
        <MenuItem 
          onClick={onCreateFormula} 
          sx={{
            py: 1,
            minHeight: '32px',
            width: 'auto',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            gap: '8px',
            whiteSpace: 'nowrap',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            }
          }}
        >
          <AddCircleOutlineIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
          {MENU_LABELS.CREATE_FORMULA}
        </MenuItem>
      )}

      {/* Formula node menu */}
      {isFormulaNode && [
        <MenuItem 
          key="edit" 
          onClick={onEditFormula} 
          sx={{
            py: 1,
            minHeight: '32px',
            width: 'auto',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            gap: '8px',
            whiteSpace: 'nowrap',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            }
          }}
        >
          <EditIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
          {MENU_LABELS.EDIT_FORMULA}
        </MenuItem>,
        <MenuItem
          key="delete"
          onClick={() => {
            console.log('Delete formula clicked in context menu');
            onDeleteFormula();
          }}
          sx={{ 
            py: 1,
            minHeight: '32px',
            width: 'auto',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            gap: '8px',
            whiteSpace: 'nowrap',
            color: 'error.main',
            '& .MuiSvgIcon-root': {
              color: 'error.main',
            },
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            }
          }}
        >
          <DeleteIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
          {MENU_LABELS.DELETE_FORMULA}
        </MenuItem>
      ]}

      {/* Chart node menu */}
      {isChartNode && (
        <MenuItem
          onClick={() => {
            console.log('Delete chart clicked in context menu');
            onDeleteChart();
          }}
          sx={{ 
            py: 1,
            minHeight: '32px',
            width: 'auto',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            gap: '8px',
            whiteSpace: 'nowrap',
            color: 'error.main',
            '& .MuiSvgIcon-root': {
              color: 'error.main',
            },
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            }
          }}
        >
          <DeleteIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
          Delete Chart
        </MenuItem>
      )}

      {/* View Table option only for the first root node */}
      {shouldShowViewTable && (
        <MenuItem 
          onClick={onShowTable} 
          sx={{
            py: 1,
            minHeight: '32px',
            width: 'auto',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            gap: '8px',
            whiteSpace: 'nowrap',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            }
          }}
        >
          <TableViewIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
          {MENU_LABELS.VIEW_TABLE}
        </MenuItem>
      )}

      {/* Change File/Model option for root node - different based on data source */}
      {isFirstRootNode && onChangeFile && (
        <>
          {/* FILE data source: Show Change File option */}
          {dataSource?.toLowerCase() === 'parquet' && (
            <MenuItem 
              onClick={onChangeFile} 
              sx={{
                py: 1,
                minHeight: '32px',
                width: 'auto',
                fontFamily: 'Century Gothic, sans-serif',
                fontSize: '13px',
                gap: '8px',
                whiteSpace: 'nowrap',
                '&:hover': {
                  backgroundColor: 'rgba(0, 0, 0, 0.04)',
                }
              }}
            >
              <SwapHorizIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
              Change File
            </MenuItem>
          )}
          
          {/* THROPT data source: Show Change Model option */}
          {(dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt') && (
            <MenuItem 
              onClick={onChangeFile} 
              sx={{
                py: 1,
                minHeight: '32px',
                width: 'auto',
                fontFamily: 'Century Gothic, sans-serif',
                fontSize: '13px',
                gap: '8px',
                whiteSpace: 'nowrap',
                '&:hover': {
                  backgroundColor: 'rgba(0, 0, 0, 0.04)',
                }
              }}
            >
              <SwapHorizIcon sx={{ fontSize: ICON_SIZES.MEDIUM }} />
              Change Model
            </MenuItem>
          )}
          
          {/* DATABASE data source: No change option (they can't change the database) */}
        </>
      )}
    </Menu>
  );
});

ContextMenuManager.displayName = 'ContextMenuManager';

export default ContextMenuManager; 