import type { MainContentState, MainContentAction } from './types';

/**
 * Initial state for MainContent component
 */
export const initialMainContentState: MainContentState = {
  // Data source related state
  selectedSourceKey: '',
  dataSources: [],
  selectedSourceValue: '',
  fileSourceTypes: [],
  
  // Model related state
  selectedModel: '',
  models: [],
  
  // File related state
  files: [],
  selectedFile: '',
  fileListRefresh: 0,
  
  // UI state
  isButtonClicked: false,
  isUploading: false,
  uploadError: null,
  uploadSuccess: false,
};

/**
 * Reducer function for MainContent state management
 * 
 * This reducer handles all state transitions for the MainContent component
 * following the Redux pattern for predictable state updates.
 * 
 * @param state - Current state
 * @param action - Action to perform
 * @returns MainContentState - New state
 */
export const mainContentReducer = (
  state: MainContentState,
  action: MainContentAction
): MainContentState => {
  switch (action.type) {
    case 'SET_DATA_SOURCES':
      return {
        ...state,
        dataSources: action.payload,
        selectedSourceKey: action.payload.length > 0 ? action.payload[0].key : '',
      };

    case 'SET_SELECTED_SOURCE':
      return {
        ...state,
        selectedSourceKey: action.payload,
        // Reset file selections when source changes
        selectedFile: '',
        selectedModel: '',
        models: [],
      };

    case 'SET_SELECTED_SOURCE_VALUE':
      return {
        ...state,
        selectedSourceValue: action.payload,
      };

    case 'SET_FILE_SOURCE_TYPES':
      return {
        ...state,
        fileSourceTypes: action.payload,
      };

    case 'SET_MODELS':
      return {
        ...state,
        models: action.payload,
        selectedModel: action.payload.length > 0 ? action.payload[0] : '',
      };

    case 'SET_SELECTED_MODEL':
      return {
        ...state,
        selectedModel: action.payload,
      };

    case 'SET_FILES':
      return {
        ...state,
        files: action.payload,
        selectedFile: action.payload.length > 0 ? action.payload[0] : '',
      };

    case 'SET_SELECTED_FILE':
      return {
        ...state,
        selectedFile: action.payload,
      };

    case 'SET_FILE_LIST_REFRESH':
      return {
        ...state,
        fileListRefresh: action.payload,
      };

    case 'SET_BUTTON_CLICKED':
      return {
        ...state,
        isButtonClicked: action.payload,
      };

    case 'SET_UPLOADING':
      return {
        ...state,
        isUploading: action.payload,
        // Clear previous upload states when starting new upload
        ...(action.payload && {
          uploadError: null,
          uploadSuccess: false,
        }),
      };

    case 'SET_UPLOAD_ERROR':
      return {
        ...state,
        uploadError: action.payload,
        uploadSuccess: false,
        isUploading: false,
      };

    case 'SET_UPLOAD_SUCCESS':
      return {
        ...state,
        uploadSuccess: action.payload,
        uploadError: null,
        isUploading: false,
      };

    case 'RESET_UPLOAD_STATE':
      return {
        ...state,
        uploadError: null,
        uploadSuccess: false,
        isUploading: false,
      };

    default:
      return state;
  }
}; 