import type { DataSourceOption, TreeNode } from '../../../api/dataSourceService';

/**
 * Main content component props interface
 */
export interface MainContentProps {
  open: boolean;
  setOpenTableInTabRef?: (fn: (data: any[]) => void) => void;
  setTabComponentRef?: (ref: React.RefObject<any>) => void;
  model?: string;
  dataSource?: string;
  trendsData?: any;
}

/**
 * Submit data structure
 */
export interface SubmitData {
  model: string;
  dataSource: string;
}

/**
 * Data source selector component props
 */
export interface DataSourceSelectorProps {
  selectedSourceKey: string;
  dataSources: DataSourceOption[];
  onSourceChange: (sourceKey: string) => void;
  disabled?: boolean;
}

/**
 * File manager component props
 */
export interface FileManagerProps {
  selectedSourceKey: string;
  files: string[];
  selectedFile: string;
  onFileChange: (fileName: string) => void;
  onFileUpload: (file: File) => Promise<void>;
  isUploading: boolean;
  disabled?: boolean;
}

/**
 * Model selector component props
 */
export interface ModelSelectorProps {
  selectedModel: string;
  models: string[];
  onModelChange: (model: string) => void;
  disabled?: boolean;
}

/**
 * Submission handler component props
 */
export interface SubmissionHandlerProps {
  onSubmit: () => Promise<void>;
  disabled: boolean;
  isLoading: boolean;
  buttonText?: string;
}

/**
 * Main content state interface using reducer pattern
 */
export interface MainContentState {
  // Data source related state
  selectedSourceKey: string;
  dataSources: DataSourceOption[];
  selectedSourceValue: string;
  fileSourceTypes: string[];
  
  // Model related state
  selectedModel: string;
  models: string[];
  
  // File related state
  files: string[];
  selectedFile: string;
  fileListRefresh: number; // Timestamp to trigger file list refresh
  
  // UI state
  isButtonClicked: boolean;
  isUploading: boolean;
  uploadError: string | null;
  uploadSuccess: boolean;
}

/**
 * Main content actions for reducer
 */
export type MainContentAction = 
  | { type: 'SET_DATA_SOURCES'; payload: DataSourceOption[] }
  | { type: 'SET_SELECTED_SOURCE'; payload: string }
  | { type: 'SET_SELECTED_SOURCE_VALUE'; payload: string }
  | { type: 'SET_FILE_SOURCE_TYPES'; payload: string[] }
  | { type: 'SET_MODELS'; payload: string[] }
  | { type: 'SET_SELECTED_MODEL'; payload: string }
  | { type: 'SET_FILES'; payload: string[] }
  | { type: 'SET_SELECTED_FILE'; payload: string }
  | { type: 'SET_FILE_LIST_REFRESH'; payload: number }
  | { type: 'SET_BUTTON_CLICKED'; payload: boolean }
  | { type: 'SET_UPLOADING'; payload: boolean }
  | { type: 'SET_UPLOAD_ERROR'; payload: string | null }
  | { type: 'SET_UPLOAD_SUCCESS'; payload: boolean }
  | { type: 'RESET_UPLOAD_STATE' };

/**
 * File types supported by the application
 */
export enum FileType {
  FILE = 'parquet' // All files are converted to Parquet
}

/**
 * Upload result interface
 */
export interface UploadResult {
  success: boolean;
  message?: string;
  fileName?: string;
  storedFileName?: string;
}

/**
 * Alert state interface
 */
export interface AlertState {
  show: boolean;
  type: 'error' | 'success' | 'warning' | 'info';
  message: string;
}

/**
 * Processing result interface
 */
export interface ProcessingResult {
  success: boolean;
  message?: string;
  treeView?: TreeNode;
} 