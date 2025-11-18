import { useReducer } from 'react';
import type { SidebarState, SidebarAction, UseSidebarStateReturn } from '../types';
import { SIDEBAR_DIMENSIONS } from '../SidebarConstants';

/**
 * Initial state for the sidebar component
 */
const initialState: SidebarState = {
  // Data states
  treeData: null,
  formulas: [],
  sensorData: [],
  availableProperties: [],
  selectedProperties: [],
  
  // Loading states
  isLoadingFormulas: false,
  isLoadingTable: false,
  
  // UI states
  anchorEl: null,
  contextMenuPosition: null,
  selectedNode: null,
  selectedNodePath: [], // Add path array for accurate file name construction
  isTableOpen: false,
  isColumnModalOpen: false,
  isFormulaBuilderOpen: false,
  formulaToEdit: null,
  error: null, // Add error state
  
  // Sidebar dimension state
  dimensions: {
    width: SIDEBAR_DIMENSIONS.MIN_WIDTH,
    minWidth: SIDEBAR_DIMENSIONS.MIN_WIDTH,
    maxWidth: SIDEBAR_DIMENSIONS.MAX_WIDTH,
  },
};

/**
 * Reducer function for managing sidebar state
 * 
 * @param state - Current state
 * @param action - Action to perform
 * @returns New state
 */
const sidebarReducer = (state: SidebarState, action: SidebarAction): SidebarState => {
  switch (action.type) {
    // Data state updates
    case 'SET_TREE_DATA':
      return { ...state, treeData: action.payload };
    
    case 'SET_FORMULAS':
      return { ...state, formulas: action.payload };
    
    case 'SET_SENSOR_DATA':
      return { ...state, sensorData: action.payload };
    
    case 'SET_AVAILABLE_PROPERTIES':
      return { ...state, availableProperties: action.payload };
    
    case 'SET_SELECTED_PROPERTIES':
      return { ...state, selectedProperties: action.payload };
    
    // Loading state updates
    case 'SET_LOADING_FORMULAS':
      return { ...state, isLoadingFormulas: action.payload };
    
    case 'SET_LOADING_TABLE':
      return { ...state, isLoadingTable: action.payload };
    
    // UI state updates
    case 'SET_ANCHOR_EL':
      return { ...state, anchorEl: action.payload };
    
    case 'SET_CONTEXT_MENU_POSITION':
      return { ...state, contextMenuPosition: action.payload };
    
    case 'SET_SELECTED_NODE':
      return { ...state, selectedNode: action.payload };
    
    case 'SET_SELECTED_NODE_PATH':
      return { ...state, selectedNodePath: action.payload };
    
    case 'SET_TABLE_OPEN':
      return { ...state, isTableOpen: action.payload };
    
    case 'SET_COLUMN_MODAL_OPEN':
      return { ...state, isColumnModalOpen: action.payload };
    
    case 'SET_FORMULA_BUILDER_OPEN':
      return { ...state, isFormulaBuilderOpen: action.payload };
    
    case 'SET_FORMULA_TO_EDIT':
      return { ...state, formulaToEdit: action.payload };
    
    // Error state updates
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    
    // Dimension state updates
    case 'SET_WIDTH':
      return {
        ...state,
        dimensions: {
          ...state.dimensions,
          width: action.payload,
        },
      };
    
    // Reset state
    case 'RESET_STATE':
      return initialState;
    
    default:
      return state;
  }
};

/**
 * Custom hook for managing sidebar state with useReducer
 * 
 * Provides centralized state management for the sidebar component,
 * replacing multiple useState hooks with a single reducer pattern.
 * 
 * @returns Object containing state and dispatch function
 */
export const useSidebarState = (): UseSidebarStateReturn => {
  const [state, dispatch] = useReducer(sidebarReducer, initialState);

  return {
    state,
    dispatch,
  };
}; 