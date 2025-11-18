import apiClient from './apiClient';

/**
 * Interface for data table request parameters
 */
export interface DataTableRequest {
  StartDate: string;
  EndDate: string;
  ColumnNames: string[];
  SheetNames: string[];
  DataSource: string;
  FileName: string;
  Page: number;
  PageSize: number;
}

/**
 * Interface for data table response
 */
export interface DataTableResponse {
  data: Record<string, any>[];
  columns: string[];
  totalRows: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/**
 * Fetches paginated data table data from the backend
 * @param request - Request parameters for data table data
 * @returns Promise<DataTableResponse> Data table response with pagination
 * @throws Error when API call fails
 */
export const fetchDataTableData = async (request: DataTableRequest): Promise<DataTableResponse> => {
  try {
    // All files are now processed as Parquet, use unified File endpoint
    const response = await apiClient.post('/api/FileDataTable/data-table', request);
    return response.data;
  } catch (error: any) {
    console.error('Error fetching data table data:', error);
    const errorMessage = error.response?.data || error.message || 'Failed to fetch data table data';
    throw new Error(errorMessage);
  }
}; 