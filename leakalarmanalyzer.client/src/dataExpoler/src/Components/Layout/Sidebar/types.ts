/**
 * TypeScript interfaces and types for Sidebar component
 */

import type { Property } from '../../../utils/sensorService';

/**
 * Props interface for the main Sidebar component
 */
export interface SidebarProps {
  /** Whether the sidebar is expanded or collapsed */
  open: boolean;
  /** Function to toggle sidebar open/closed state */
  toggleSidebar: () => void;
  /** Current model name */
  model: string;
  /** Current data source */
  dataSource: string;
  /** Optional function to open table data in a new tab */
  openTableInTab?: (data: SensorTableData[], selectedColumns?: ColumnType[]) => void;
  /** Current selected file name */
  currentFile?: string;
  /** Function to handle file changes */
  onFileChange?: (newFileName: string) => Promise<void>;
  /** Function to navigate back to grid */
  onBackToGrid?: () => void;
}

/**
 * Chart data structure from the API
 */
export interface Chart {
  id: string;
  name: string;
  fileName: string;
  childNodeNames: string[];
  sheetNames: string[];
  dataSourceType: string;
  // Database-specific chart data (saved series definitions)
  dbChartData?: {
    series: Array<{
      label: string;
      queryTemplateId: string;
      path: Array<{ entity: string; id: any; label: string; order_index?: number }>;
    }>;
  };
  // THROPT-specific chart data
  throptChartData?: {
    model: string;
    files: Array<{
      fileName: string;
      columns: string[];
    }>;
  };
}

/**
 * Child node structure within a chart
 * @deprecated Use childNodeNames array directly on Chart instead
 */
export interface ChartChildNode {
  id: number;
  chartId: number;
  childNodeName: string;
}

/**
 * Formula data structure from the API
 */
export interface Formula {
  id: string;
  name: string;
  fileName: string;
  expression: string;
  dataSourceType?: string;
  sheetNames?: string[];
  // ThroptFormula specific fields
  model?: string;
  fileNames?: string[];
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Sensor table data structure for displaying in tables
 */
export interface SensorTableData {
  sno: number;
  name: string;
  [key: string]: string | number | undefined;
}

/**
 * Column type for table column selection
 */
export interface ColumnType {
  name: string;
  type: 'Value' | 'Filtered';
}

/**
 * Tree node structure with proper typing
 * Compatible with both dataSourceService and sensorService TreeNode types
 * Also supports backend TreeNode<T> structure
 */
export interface TreeNode {
  name: string;
  children?: TreeNode[];
  values?: any[];
  // Backend TreeNode<T> structure support
  key?: string;
  label?: string;
  type?: string;
  data?: any;
}

/**
 * Tree data structure returned from API
 */
export interface TreeData extends TreeNode {
  children: TreeNode[];
}

/**
 * Context menu position coordinates
 */
export interface ContextMenuPosition {
  x: number;
  y: number;
}

/**
 * Selected node data for context menu operations
 */
export interface SelectedNodeData extends TreeNode {
  id?: string | number;
  expression?: string;
  modelName?: string;
}

/**
 * Drag item data for react-dnd
 */
export interface DragItem {
  name: string;
  label?: string; // Add label property for consistency
  instrumentedName?: string; // Combined parent^child name for drag drop
  breadcrumb: string[];
  expression?: string;
  isFormula?: boolean;
  isChart?: boolean;
  childNodes?: string[];
  // Chart-specific properties for saved charts
  fileName?: string;
  childNodeNames?: string[];
  sheetNames?: string[];
  dataSourceType?: string;
  // Database saved chart payload data
  dbChartData?: Chart['dbChartData'];
  // THROPT-specific chart properties
  throptChartData?: {
    model: string;
    files: Array<{
      fileName: string;
      columns: string[];
    }>;
  };
  // Drag drop API request properties
  isDragDropRequest?: boolean;
  leakAlarmData?: {
    id: number;
    model: string;
    vbs: string;
    vbsAvgPeriod: string;
    leakSize: string;
    leakDistance: string;
    leakLeg: string;
    startTime: string;
    endTime: string;
    instrumentedName?: string; // Add instrumentedName to leakAlarmData too
  };
  // Trends data
  trendsData?: any;
}

/**
 * File upload success event detail
 */
export interface FileUploadSuccessEvent extends CustomEvent {
  detail: {
    treeData: TreeData;
  };
}

/**
 * Props for DraggableTreeItem component
 */
export interface DraggableTreeItemProps {
  node: TreeNode;
  pathArray?: string[];
  formulas: Formula[];
  isLoadingFormulas: boolean;
  onContextMenu: (event: React.MouseEvent, node: TreeNode, pathArray: string[]) => void;
}

/**
 * State for sidebar dimensions and resizing
 */
export interface SidebarDimensions {
  width: number;
  minWidth: number;
  maxWidth: number;
}

/**
 * Sidebar state management interface
 */
export interface SidebarState {
  // Data states
  treeData: TreeData | null;
  formulas: Formula[];
  sensorData: SensorTableData[];
  availableProperties: Property[];
  selectedProperties: Property[];
  
  // Loading states
  isLoadingFormulas: boolean;
  isLoadingTable: boolean;
  
  // UI states
  anchorEl: HTMLElement | null;
  contextMenuPosition: ContextMenuPosition | null;
  selectedNode: SelectedNodeData | null;
  selectedNodePath: string[]; // Add path array for accurate file name construction
  isTableOpen: boolean;
  isColumnModalOpen: boolean;
  isFormulaBuilderOpen: boolean;
  formulaToEdit: Formula | null;
  error: string | null; // Add error state
  
  // Sidebar dimension state
  dimensions: SidebarDimensions;
}

/**
 * Action types for sidebar state reducer
 */
export type SidebarAction = 
  | { type: 'SET_TREE_DATA'; payload: TreeData }
  | { type: 'SET_FORMULAS'; payload: Formula[] }
  | { type: 'SET_SENSOR_DATA'; payload: SensorTableData[] }
  | { type: 'SET_AVAILABLE_PROPERTIES'; payload: Property[] }
  | { type: 'SET_SELECTED_PROPERTIES'; payload: Property[] }
  | { type: 'SET_LOADING_FORMULAS'; payload: boolean }
  | { type: 'SET_LOADING_TABLE'; payload: boolean }
  | { type: 'SET_ANCHOR_EL'; payload: HTMLElement | null }
  | { type: 'SET_CONTEXT_MENU_POSITION'; payload: ContextMenuPosition | null }
  | { type: 'SET_SELECTED_NODE'; payload: SelectedNodeData | null }
  | { type: 'SET_SELECTED_NODE_PATH'; payload: string[] }
  | { type: 'SET_TABLE_OPEN'; payload: boolean }
  | { type: 'SET_COLUMN_MODAL_OPEN'; payload: boolean }
  | { type: 'SET_FORMULA_BUILDER_OPEN'; payload: boolean }
  | { type: 'SET_FORMULA_TO_EDIT'; payload: Formula | null }
  | { type: 'SET_ERROR'; payload: string }
  | { type: 'SET_WIDTH'; payload: number }
  | { type: 'RESET_STATE' };

/**
 * API response for database table data
 */
export interface DatabaseTableDataResponse {
  data: {
    children: Array<{
      name: string;
      values: unknown[];
    }>;
  };
  key: string;
}

/**
 * Props for TreeManager component
 */
export interface TreeManagerProps {
  treeData: TreeData | null;
  formulas: Formula[];
  charts: Chart[];
  isLoadingFormulas: boolean;
  dataSource?: string; // Add dataSource prop to determine if it's THROPT
  onContextMenu: (event: React.MouseEvent, node: TreeNode, pathArray: string[]) => void;
  currentFile?: string;
  onFileChange?: (newFileName: string) => Promise<void>;
}

/**
 * Props for ChartManager component
 */
export interface ChartManagerProps {
  charts: Chart[];
  isLoading: boolean;
  onRefresh: () => void;
}

/**
 * Props for FormulaManager component
 */
export interface FormulaManagerProps {
  formulas: Formula[];
  model: string;
  isLoading: boolean;
  onRefresh: () => void;
  onCreate: () => void;
  onEdit: (formula: Formula) => void;
  onDelete: (formulaName: string) => void;
}

/**
 * Props for ContextMenuManager component
 */
export interface ContextMenuManagerProps {
  position: ContextMenuPosition | null;
  selectedNode: SelectedNodeData | null;
  selectedNodePath: string[]; // Add path array to determine if it's the first root node
  formulas: Formula[];
  charts: Chart[];
  isRootNode: boolean;
  dataSource?: string; // Add dataSource prop to determine if it's THROPT
  onClose: () => void;
  onShowTable: () => void;
  onCreateFormula: () => void;
  onEditFormula: () => void;
  onDeleteFormula: () => void;
  onDeleteChart: () => void;
  onChangeFile?: () => void;
}

/**
 * Props for SidebarHeader component
 */
export interface SidebarHeaderProps {
  open: boolean;
  onToggle: () => void;
  onProfileClick: (event: React.MouseEvent<HTMLElement>) => void;
  onBackToGrid?: () => void;
}

/**
 * Props for ProfileMenu component
 */
export interface ProfileMenuProps {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
}

/**
 * Hook return type for useResizeHandler
 */
export interface UseResizeHandlerReturn {
  handleMouseDown: (e: React.MouseEvent) => void;
  width: number;
  sidebarRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Hook return type for useSidebarState
 */
export interface UseSidebarStateReturn {
  state: SidebarState;
  dispatch: React.Dispatch<SidebarAction>;
}

/**
 * Hook return type for useEventListeners
 */
export interface UseEventListenersReturn {
  // This hook manages event listeners internally
  // No return value needed
}

/**
 * Data type discriminator for different table types
 */
export type TableDataType = 'tankFarmBalance' | 'sensors' | 'tanksBalance'; 