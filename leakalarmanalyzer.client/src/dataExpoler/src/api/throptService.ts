import apiClient from './apiClient';
import type { TreeNode } from '../Components/Layout/Sidebar/types';

// Function to format date in local time for API calls (similar to toISOString but local time)
const formatDateForAPI = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const milliseconds = String(date.getMilliseconds()).padStart(3, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.${milliseconds}`;
};

export interface ProcessResult {
  success: boolean;
  treeView: TreeNode | null;
  message?: string;
}

export interface ThroptDataRequest {
  modelName: string;
  files?: string[];
  columns?: string[];
  fileColumnPairs?: FileColumnPair[];
  startTime?: Date;
  endTime?: Date;
}

export interface FileColumnPair {
  fileName: string;
  columnName: string;
}

export interface ThroptZoomedDataRequest {
  modelName: string;
  files?: string[];
  columns?: string[];
  fileColumnPairs?: FileColumnPair[];
  startDate: string;
  endDate: string;
}

export interface ThroptDataChild {
  name: string;
  children: any[];
  values: string[];
}

export interface ThroptDataResult {
  key: string;
  data: {
    children: ThroptDataChild[];
  };
}

export interface ThroptZoomedDataResponse {
  results: ThroptDataResult[];
}

/**
 * Retrieves available THROPT models from the server
 * @returns Promise<string[]> Array of THROPT model names
 * @throws Error when API call fails
 */
export const getThroptModels = async (): Promise<string[]> => {
  try {
    const response = await apiClient.get('/api/ThroptModel/models');
    return response.data || [];
  } catch (error) {
    console.error('Error fetching THROPT models:', error);
    throw new Error('Failed to fetch THROPT models. Please try again.');
  }
};

/**
 * Processes a THROPT model and returns its tree structure
 * @param modelName - Name of the THROPT model to process
 * @returns Promise<ProcessResult> Processing result with tree data
 * @throws Error when processing fails
 */
export const processThroptModel = async (modelName: string): Promise<ProcessResult> => {
  try {
    const response = await apiClient.post('/api/ThroptModel/process-model', {
      modelName
    });
    
    return {
      success: true,
      message: response.data.message,
      treeView: response.data.treeView
    };
  } catch (error: any) {
    console.error('Error processing THROPT model:', error);
    const errorMessage = error.response?.data || error.message || 'Failed to process THROPT model';
    throw new Error(errorMessage);
  }
};

/**
 * Fetches THROPT data for chart visualization
 * @param request - Request parameters for THROPT data
 * @returns Promise<any> THROPT data response
 * @throws Error when API call fails
 */
export const getThroptData = async (request: ThroptDataRequest): Promise<any> => {
  try {
    const payload: any = {
      modelName: request.modelName
    };

    // Use file-column pairs if provided, otherwise fall back to files/columns arrays
    if (request.fileColumnPairs && request.fileColumnPairs.length > 0) {
      payload.fileColumnPairs = request.fileColumnPairs;
      // Also extract unique column names for the columns field for compatibility
      const uniqueColumns = [...new Set(request.fileColumnPairs.map(pair => pair.columnName))];
      payload.columns = uniqueColumns;
    } else if (request.files && request.columns) {
      payload.files = request.files;
      payload.columns = request.columns;
    }

    if (request.startTime) payload.startTime = formatDateForAPI(request.startTime);
    if (request.endTime) payload.endTime = formatDateForAPI(request.endTime);
    
    const response = await apiClient.post('/api/ThroptData/extract', payload);
    return response.data;
  } catch (error: any) {
    console.error('Error fetching THROPT data:', error);
    const errorMessage = error.response?.data || error.message || 'Failed to fetch THROPT data';
    throw new Error(errorMessage);
  }
};

/**
 * Fetches THROPT zoomed chart data for file-column pairs within a date range
 * @param request - Request parameters for THROPT zoomed data
 * @returns Promise<ThroptZoomedDataResponse> THROPT zoomed data response
 * @throws Error when API call fails
 */
export const getThroptZoomedData = async (request: ThroptZoomedDataRequest): Promise<ThroptZoomedDataResponse> => {
  try {
    const payload: any = {
      modelName: request.modelName,
      startDate: request.startDate,
      endDate: request.endDate
    };

    // Use file-column pairs if provided, otherwise fall back to files/columns arrays
    if (request.fileColumnPairs && request.fileColumnPairs.length > 0) {
      payload.fileColumnPairs = request.fileColumnPairs;
      // Also extract unique column names for the columns field for compatibility
      const uniqueColumns = [...new Set(request.fileColumnPairs.map(pair => pair.columnName))];
      payload.columns = uniqueColumns;
    } else if (request.files && request.columns) {
      payload.files = request.files;
      payload.columns = request.columns;
    }

    const response = await apiClient.post('/api/ThroptZoomedChart/data', payload);
    return response.data;
  } catch (error: any) {
    console.error('Error fetching THROPT zoomed data:', error);
    const errorMessage = error.response?.data || error.message || 'Failed to fetch THROPT zoomed data';
    throw new Error(errorMessage);
  }
};
