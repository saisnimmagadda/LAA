import apiClient from './apiClient';

/**
 * Interface for database latest data request parameters
 */
export interface DbLatestDataRequest {
  Series: Array<{
    drag: {
      label: string;
      queryTemplateId: string;
    };
    Path: Array<{
      Entity: string;
      Id: string;
      Label: string;
    }>;
  }>;
}

/**
 * Interface for a single latest data point
 */
export interface DbLatestDataPoint {
  seriesLabel: string;
  queryTemplateId: string;
  timestamp: string | null;
  value: any;
  hasData: boolean;
  errorMessage: string | null;
}

/**
 * Interface for database latest data response
 */
export interface DbLatestDataResponse {
  success: boolean;
  message: string;
  dataPoints: DbLatestDataPoint[];
  totalSeries: number;
}

/**
 * Fetches the latest data points from database sources
 * @param request - Request parameters for database latest data
 * @returns Promise<DbLatestDataResponse> Database latest data response
 * @throws Error when API call fails
 */
export const fetchDbLatestData = async (request: DbLatestDataRequest): Promise<DbLatestDataResponse> => {
  try {
    const response = await apiClient.post('/api/DataTable/latest-data', request);
    return response.data;
  } catch (error: any) {
    console.error('Error fetching database latest data:', error);
    const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch database latest data';
    throw new Error(errorMessage);
  }
};
