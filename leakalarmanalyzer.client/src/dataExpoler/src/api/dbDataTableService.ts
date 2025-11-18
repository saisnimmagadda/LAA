import  apiClient  from './apiClient';

/**
 * Interface for database data table request parameters
 */
export interface DbDataTableRequest {
  StartDate: string;
  EndDate: string;
  Series: Array<{
    Label: string;
    QueryTemplateId: string;
    Path: Array<{
      Entity: string;
      Id: string;
      Label: string;
    }>;
  }>;
  Page: number;
  PageSize: number;
}

/**
 * Interface for database data table response
 */
export interface DbDataTableResponse {
  success: boolean;
  message: string;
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
 * Fetches paginated data table data from database sources
 * @param request - Request parameters for database data table data
 * @returns Promise<DbDataTableResponse> Database data table response with pagination
 * @throws Error when API call fails
 */
export const fetchDbDataTableData = async (request: DbDataTableRequest): Promise<DbDataTableResponse> => {
  try {
    const response = await apiClient.post('/api/DataTable/data', request);
    return response.data;
  } catch (error: any) {
    console.error('Error fetching database data table data:', error);
    const errorMessage = error.response?.data || error.message || 'Failed to fetch database data table data';
    throw new Error(errorMessage);
  }
};
