/**
 * Barrel exports for MainContent components
 * 
 * This file provides clean imports for all components in the MainContent module,
 * following React best practices for component organization.
 */

export { default as MainContent } from './MainContent';
export { default as DataSourceSelector } from './DataSourceSelector';
export { default as FileManager } from './FileManager';
export { default as ModelSelector } from './ModelSelector';
export { default as SubmissionHandler } from './SubmissionHandler';

// Export types for external use
export type {
  MainContentProps,
  DataSourceSelectorProps,
  FileManagerProps,
  ModelSelectorProps,
  SubmissionHandlerProps,
  MainContentState,
  MainContentAction,
  SubmitData,
  FileType,
  UploadResult,
  AlertState,
  ProcessingResult
} from './types';

// Export reducer and initial state for testing purposes
export { mainContentReducer, initialMainContentState } from './mainContentReducer'; 