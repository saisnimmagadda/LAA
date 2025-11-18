import apiClient from './apiClient';

/**
 * Interface for THROPT file configuration
 */
export interface ThroptFileConfig {
  fileName: string;
  columns: string[];
}

/**
 * Interface for THROPT data table request parameters
 */
export interface ThroptDataTableRequest {
  StartDate: string;
  EndDate: string;
  ModelName: string;
  FileConfigs: ThroptFileConfig[];
  Page: number;
  PageSize: number;
}

/**
 * Interface for THROPT data table response
 */
export interface ThroptDataTableResponse {
  data: Record<string, any>[];
  columns: string[];
  totalRows: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  modelName: string;
  success: boolean;
  message: string;
}

/**
 * Interface for THROPT last timestamp data request
 */
export interface ThroptLastTimestampDataRequest {
  ModelName: string;
  fileName: string;
}

/**
 * Interface for THROPT last timestamp data response
 */
export interface ThroptLastTimestampDataResponse {
  lastTimestamp: string;
  columns: string[];
  data: Record<string, any>[];
  success: boolean;
  message: string;
}

/**
 * Fetches THROPT data table with pagination
 */
export const fetchThroptDataTable = async (request: ThroptDataTableRequest): Promise<ThroptDataTableResponse> => {
  try {
    const response = await apiClient.post<ThroptDataTableResponse>('/api/ThroptDataTable/data', request);
    return response.data;
  } catch (error) {
    console.error('Error fetching THROPT data table:', error);
    throw error;
  }
};

/**
 * Fetches THROPT last timestamp data
 */
export const fetchThroptLastTimestampData = async (request: ThroptLastTimestampDataRequest): Promise<ThroptLastTimestampDataResponse> => {
  try {
    const response = await apiClient.post<ThroptLastTimestampDataResponse>('/api/ThroptDataTable/last-timestamp-data', request);
    return response.data;
  } catch (error) {
    console.error('Error fetching THROPT last timestamp data:', error);
    throw error;
  }
}; 