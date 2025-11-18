import apiClient from './apiClient';
import type { Chart, Formula } from '../Components/Layout/Sidebar/types';

// Types based on backend DTOs
export interface DataSourceOption {
  key: string;
  value: string;
}

export interface FileUploadResult {
  fileName: string;
  filePath: string;
  size: number;
  success: boolean;
  message: string;
  storedFileName?: string;
}

export interface TreeNode {
  name: string;
  children: TreeNode[];
  values: any[]; // Required property to match sensorService TreeNode
}

export interface ProcessResult {
  success: boolean;
  message?: string;
  treeView?: TreeNode;
}

// Database types
export interface DbDragInfo {
  label: string;
  queryTemplateId: string;
}

export interface DbPathItem {
  entity: string;
  id: any;
  label: string;
}

export interface DbQueryRequest {
  drag: DbDragInfo;
  path: DbPathItem[];
}

// Helper to map backend database tree (TreeNodeConfig) to frontend TreeNode with metadata
const mapDbTreeToTreeNode = (node: any): any => {
  if (!node) return null;

  const mapped: any = {
    name: node.label || node.name || '',
    children: Array.isArray(node.children) ? node.children.map(mapDbTreeToTreeNode) : [],
  };

  // Attach DB metadata for drag payload building
  mapped.__db = {
    entity: node.entity || null,
    id: node.id ?? null,
    metaId: node.metaId ?? null,
    idColumn: node.idColumn || null,
    labelColumn: node.labelColumn || null,
    drag: node.drag || null,
    bind: node.bind || null,
  };

  return mapped;
};

/**
 * Fetches available data source types from the API
 * @returns Promise<DataSourceOption[]> Array of data source options
 * @throws Error when API call fails
 */
export const fetchDataSources = async (): Promise<DataSourceOption[]> => {
  try {
    const response = await apiClient.get('/api/DataSource/types');
    return response.data || [];
  } catch (error) {
    console.error('Error fetching data sources:', error);
    throw new Error('Failed to fetch data sources. Please try again.');
  }
};

/**
 * Retrieves list of available Parquet files from the server
 * @returns Promise<string[]> Array of Parquet file names
 * @throws Error when API call fails
 */
export const getParquetFiles = async (): Promise<string[]> => {
  try {
    const response = await apiClient.get('/api/DataSource/files/PARQUET');
    return response.data || [];
  } catch (error) {
    console.error('Error fetching Parquet files:', error);
    throw new Error('Failed to fetch Parquet files. Please try again.');
  }
};

/**
 * Uploads a data source file to the server
 * @param file - The file to upload
 * @returns Promise<FileUploadResult> Upload result with file information
 * @throws Error when upload fails
 */
export const uploadDataSourceFile = async (file: File): Promise<FileUploadResult> => {
  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post('/api/DataSource/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return {
      ...response.data,
      storedFileName: response.data.fileName // Backend returns fileName
    };
  } catch (error: any) {
    console.error('Error uploading file:', error);
    const errorMessage = error.response?.data?.message || error.response?.data || error.message || 'Upload failed';
    throw new Error(errorMessage);
  }
};

/**
 * Processes a file and returns its tree structure
 * @param fileName - Name of the file to process (files are automatically converted to Parquet)
 * @returns Promise<ProcessResult> Processing result with tree data
 * @throws Error when processing fails
 */
export const processFile = async (fileName: string): Promise<ProcessResult> => {
  try {
    const response = await apiClient.get(`/api/FileProcessing/process/${fileName}`);
    return {
      success: true,
      treeView: response.data
    };
  } catch (error: any) {
    console.error('Error processing file:', error);
    const errorMessage = error.response?.data || error.message || 'Failed to process file';
    throw new Error(errorMessage);
  }
};

/**
 * Retrieves available THROPT models from the server
 * @returns Promise<string[]> Array of THROPT model names
 * @throws Error when API call fails
 */
export const getThroptModels = async (): Promise<string[]> => {
  try {
    const response = await apiClient.get('/api/Thropt/models');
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
    // Use POST and send the model name in the body
    const response = await apiClient.post('/api/Thropt/process-model', { modelName });
    return {
      success: true,
      treeView: response.data.treeView // Adjust if your backend returns differently
    };
  } catch (error: any) {
    console.error('Error processing THROPT model:', error);
    throw new Error('Failed to process THROPT model. Please try again.');
  }
};

/**
 * Retrieves database tree structure
 * @returns Promise<ProcessResult> Processing result with tree data
 * @throws Error when request fails
 */
export const processDatabase = async (): Promise<ProcessResult> => {
  try {
    const response = await apiClient.get('/api/TreeView');
    const mapped = mapDbTreeToTreeNode(response.data);
    return {
      success: true,
      treeView: mapped
    };
  } catch (error: any) {
    console.error('Error fetching database tree:', error);
    throw new Error('Failed to fetch database tree. Please try again.');
  }
};

/**
 * Fetch timeseries data for database drag/drop
 */
export const getDatabaseData = async (request: DbQueryRequest): Promise<any> => {
  try {
    // Wrap single request in batch format for backend compatibility
    const batchRequest = {
      requests: [request]
    };
    const response = await apiClient.post('/api/Query/data', batchRequest);
    return response.data;
  } catch (error) {
    console.error('Error fetching database data:', error);
    throw error;
  }
};

/**
 * Fetch batch timeseries data for multiple database drag/drop requests
 * @param requests - Array of database query requests
 * @returns Promise<any> Batch response with multiple data sets
 */
export const getDatabaseDataBatch = async (requests: DbQueryRequest[]): Promise<any> => {
  try {
    if (!requests || requests.length === 0) {
      throw new Error('No requests provided for batch data fetch');
    }
    
    // Send all requests in a single batch
    const batchRequest = {
      requests: requests
    };
    const response = await apiClient.post('/api/Query/data', batchRequest);
    return response.data;
  } catch (error) {
    console.error('Error fetching batch database data:', error);
    throw error;
  }
};

/**
 * Fetch zoomed timeseries data for database drag/drop
 */
export const getDatabaseZoomedData = async (request: any): Promise<any> => {
  try {
    // Wrap single request in batch format for backend compatibility
    const batchRequest = {
      requests: [request]
    };
    const response = await apiClient.post('/api/Query/zoomed-chart-data', batchRequest);
    return response.data;
  } catch (error) {
    console.error('Error fetching database zoomed data:', error);
    throw error;
  }
};

/**
 * Fetch batch zoomed timeseries data for multiple database requests
 * @param requests - Array of database zoom requests with date ranges
 * @returns Promise<any> Batch response with multiple zoomed data sets
 */
export const getDatabaseZoomedDataBatch = async (requests: any[]): Promise<any> => {
  try {
    if (!requests || requests.length === 0) {
      throw new Error('No requests provided for batch zoomed data fetch');
    }
    
    // Send all requests in a single batch
    const batchRequest = {
      requests: requests
    };
    const response = await apiClient.post('/api/Query/zoomed-chart-data', batchRequest);
    return response.data;
  } catch (error) {
    console.error('Error fetching batch database zoomed data:', error);
    throw error;
  }
};

/**
 * Dispatches a custom event when file upload is successful
 * @param treeData - Tree data to include in the event
 */
export const dispatchFileUploadSuccess = (treeData: TreeNode): void => {
  const event = new CustomEvent('fileUploadSuccess', {
    detail: { treeData }
  });
  window.dispatchEvent(event);
};

/**
 * Fetches tree data for the sidebar display
 * @param model - Model name
 * @param dataSource - Data source type
 * @returns Promise<TreeNode> Tree data for sidebar
 * @throws Error when API call fails
 */
export const fetchTreeData = async (model: string, dataSource: string): Promise<TreeNode> => {
  try {
    const response = await apiClient.get('/api/File/tree', {
      params: { model, dataSource },
    });
    return response.data;
  } catch (error) {
    console.error('Error fetching tree data:', error);
    throw new Error('Failed to fetch tree data. Please try again.');
  }
};

/**
 * Fetches zoomed chart data with date filtering and downsampling
 * @param request - Request parameters for zoomed chart data
 * @returns Promise<any> Zoomed chart data response
 * @throws Error when API call fails
 */
export interface ZoomedChartDataRequest {
  StartDate: string;
  EndDate: string;
  ColumnNames: string[];
  SheetNames: string[];
  DataSource: string;
  FileName: string;
}

export const fetchZoomedChartData = async (request: ZoomedChartDataRequest): Promise<any> => {
  try {
    // All files are now processed as Parquet, use unified File endpoint
    const response = await apiClient.post('/api/FileZoomedChart/zoomed-chart-data', request);
    return response.data;
  } catch (error) {
    console.error('Error fetching zoomed chart data:', error);
    throw new Error('Failed to fetch zoomed chart data. Please try again.');
  }
};

// -------------------- Database Charts --------------------

// Payloads for saving database charts
export interface DbChartSeriesPathHopDto {
  Entity: string;
  Id?: any;
  Label?: string;
}

export interface DbChartSeriesDto {
  Label?: string;
  QueryTemplateId?: string;
  Path?: DbChartSeriesPathHopDto[];
}

export interface DbChartSavePayload {
  chart: {
    name: string;
    series: DbChartSeriesDto[];
  };
}

export const saveDbChart = async (payload: DbChartSavePayload): Promise<any> => {
  try {
    const response = await apiClient.post('/api/DbChart/save', payload);
    return response.data;
  } catch (error) {
    console.error('Error saving DB chart:', error);
    throw error;
  }
};

export const getAllDbCharts = async (): Promise<any[]> => {
  try {
    const response = await apiClient.get('/api/DbChart/all');
    return response.data || [];
  } catch (error) {
    console.error('Error fetching DB charts:', error);
    return [];
  }
};

export const deleteDbChart = async (chartId: string): Promise<{ success: boolean; message?: string }> => {
  try {
    await apiClient.delete(`/api/DbChart/${chartId}`);
    // Most likely 204 No Content; treat as success
    return { success: true };
  } catch (error) {
    console.error('Error deleting DB chart:', error);
    return { success: false, message: 'Failed to delete DB chart.' };
  }
};

// Chart service for saved charts
export const chartService = {
  // Cache for storing fetched charts to prevent duplicate API calls
  _chartCache: new Map<string, { charts: Chart[]; timestamp: number }>(),
  _cacheTimeout: 5000, // 5 seconds cache timeout

  /**
   * Clear expired cache entries
   */
  _clearExpiredCache() {
    const now = Date.now();
    for (const [key, value] of this._chartCache.entries()) {
      if (now - value.timestamp > this._cacheTimeout) {
        this._chartCache.delete(key);
      }
    }
  },

  /**
   * Get cache key for data source type
   */
  _getCacheKey(dataSourceType: string): string {
    return `charts_${dataSourceType.toLowerCase()}`;
  },

  /**
   * Fetch all saved charts for a given data source type (e.g., 'csv', 'excel', etc.)
   * @param dataSourceType - The data source type (string)
   * @param forceRefresh - Force refresh the cache
   * @returns Promise<Chart[]> - Array of saved charts
   */
  async getAllCharts(dataSourceType: string, forceRefresh: boolean = false): Promise<Chart[]> {
    this._clearExpiredCache();
    const cacheKey = this._getCacheKey(dataSourceType);
    
    // Check cache first (unless force refresh is requested)
    if (!forceRefresh && this._chartCache.has(cacheKey)) {
      const cached = this._chartCache.get(cacheKey)!;
      console.log(`Using cached charts for ${dataSourceType}:`, cached.charts.length);
      return cached.charts;
    }

    try {
      console.log(`Fetching charts for ${dataSourceType} from API...`);
      let charts: Chart[] = [];

      if (dataSourceType.toLowerCase() === 'database') {
        const dbCharts = await getAllDbCharts();
        // Map DB charts to common Chart interface with full series for drag payloads
        charts = (dbCharts || []).map((c: any) => ({
          id: c.id?.toString?.() || c.Id?.toString?.() || '',
          name: c.name || c.Name || 'Unnamed Chart',
          fileName: 'DATABASE',
          childNodeNames: Array.isArray(c.series) ? c.series.map((s: any) => s.label || s.Label || '') : [],
          sheetNames: [],
          dataSourceType: 'database',
          dbChartData: {
            series: (c.series || []).map((s: any) => ({
              label: s.label || s.Label || '',
              queryTemplateId: s.query_template_id || s.queryTemplateId || s.QueryTemplateId || '',
              path: (s.path || []).map((p: any) => ({
                entity: p.entity || p.Entity,
                id: p.ref_id ?? p.RefId ?? p.id ?? p.Id,
                label: p.label || p.Label,
                order_index: p.order_index ?? p.OrderIndex ?? p.order_Index ?? p.Order_Index
              }))
            }))
          }
        }));
      } else {
        const response = await apiClient.get('/api/Chart/all', {
          params: { dataSourceType },
        });
        charts = response.data || [];
      }

      // Cache the result
      this._chartCache.set(cacheKey, {
        charts,
        timestamp: Date.now()
      });
      
      console.log(`Fetched and cached ${charts.length} charts for ${dataSourceType}`);
      return charts;
    } catch (error) {
      console.error('Error fetching saved charts:', error);
      return [];
    }
  },

  /**
   * Check if a chart name already exists
   * @param chartName - The chart name to check
   * @param dataSourceType - The data source type
   * @returns Promise<boolean> - True if name exists, false otherwise
   */
  async checkChartNameExists(chartName: string, dataSourceType: string): Promise<boolean> {
    try {
      const charts = await this.getAllCharts(dataSourceType.toLowerCase());
      return charts.some(chart => chart.name.toLowerCase() === chartName.toLowerCase());
    } catch (error) {
      console.error('Error checking chart name existence:', error);
      return false;
    }
  },

  /**
   * Save a new chart
   * @param payload - Chart data to save
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async saveChart(payload: any): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await apiClient.post('/api/Chart/save', payload);
      
      // Invalidate cache for this data source type
      const dataSourceType = payload.dataSourceType?.toLowerCase();
      if (dataSourceType) {
        const cacheKey = this._getCacheKey(dataSourceType);
        this._chartCache.delete(cacheKey);
        console.log(`Invalidated cache for ${dataSourceType} after saving chart`);
      }
      
      return response.data;
    } catch (error) {
      console.error('Error saving chart:', error);
      return { success: false, message: 'Failed to save chart.' };
    }
  },

  /**
   * Delete a saved chart
   * @param chartId - ID of the chart to delete
   * @param dataSourceType - Data source type for cache invalidation
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async deleteChart(chartId: string, dataSourceType?: string): Promise<{ success: boolean; message?: string }> {
    try {
      if (dataSourceType && dataSourceType.toLowerCase() === 'database') {
        // Route to DB charts controller
        const result = await deleteDbChart(chartId);
        const cacheKey = this._getCacheKey('database');
        this._chartCache.delete(cacheKey);
        console.log('Invalidated cache for database after deleting DB chart');
        return result;
      } else {
        const response = await apiClient.delete(`/api/Chart/${chartId}`);
        // Invalidate cache for this data source type (file/thropt handled elsewhere)
        if (dataSourceType) {
          const cacheKey = this._getCacheKey(dataSourceType.toLowerCase());
          this._chartCache.delete(cacheKey);
          console.log(`Invalidated cache for ${dataSourceType} after deleting chart`);
        }
        return response.data;
      }
    } catch (error) {
      console.error('Error deleting chart:', error);
      return { success: false, message: 'Failed to delete chart.' };
    }
  },

  /**
   * Delete a database chart
   */
  async deleteDbChart(chartId: string): Promise<{ success: boolean; message?: string }> {
    const result = await deleteDbChart(chartId);
    const cacheKey = this._getCacheKey('database');
    this._chartCache.delete(cacheKey);
    console.log('Invalidated cache for database after deleting DB chart');
    return result;
  },

  /**
   * Map THROPT chart DTO to frontend Chart format
   * @param throptChart - THROPT chart DTO from backend
   * @returns Chart - Frontend chart format
   */
  mapThroptChartToChart(throptChart: any): Chart {
    console.log('Mapping THROPT chart:', throptChart); // Add debugging
    
    const mappedChart = {
      id: throptChart.id || throptChart.Id || '',
      name: throptChart.chart?.name || throptChart.chart?.Name || throptChart.name || throptChart.Name || 'Unnamed Chart',
      fileName: throptChart.chart?.model || throptChart.chart?.Model || throptChart.fileName || throptChart.FileName || '',
      childNodeNames: throptChart.chart?.files?.flatMap((file: any) => file.columns || file.Columns || []) || [],
      sheetNames: [], // THROPT doesn't use sheet names
      dataSourceType: throptChart.dataSourceType || throptChart.DataSourceType || 'thr_opt',
      // Preserve original THROPT chart data for drag and drop
      throptChartData: throptChart.chart ? {
        model: throptChart.chart.model || throptChart.chart.Model || '',
        files: throptChart.chart.files || throptChart.chart.Files || []
      } : undefined
    };
    
    console.log('Mapped to:', mappedChart); // Add debugging
    console.log('Preserved THROPT data for drag/drop:', mappedChart.throptChartData); // Add debugging for THROPT data
    return mappedChart;
  },

  /**
   * Fetch all saved THROPT charts
   * @param forceRefresh - Force refresh the cache
   * @returns Promise<Chart[]> - Array of saved THROPT charts
   */
  async getAllThroptCharts(forceRefresh: boolean = false): Promise<Chart[]> {
    this._clearExpiredCache();
    const cacheKey = this._getCacheKey('thr_opt');
    
    // Check cache first (unless force refresh is requested)
    if (!forceRefresh && this._chartCache.has(cacheKey)) {
      const cached = this._chartCache.get(cacheKey)!;
      console.log(`Using cached THROPT charts:`, cached.charts.length);
      return cached.charts;
    }

    try {
      console.log('Fetching THROPT charts from API...');
      const response = await apiClient.get('/api/ThroptChart/all');
      const throptCharts = response.data || [];
      
      // Map THROPT chart DTOs to frontend Chart format
      const mappedCharts = throptCharts.map((throptChart: any) => 
        this.mapThroptChartToChart(throptChart)
      );
      
      // Cache the result
      this._chartCache.set(cacheKey, {
        charts: mappedCharts,
        timestamp: Date.now()
      });
      
      console.log(`Fetched and cached ${mappedCharts.length} THROPT charts`);
      return mappedCharts;
    } catch (error) {
      console.error('Error fetching saved THROPT charts:', error);
      return [];
    }
  },

  /**
   * Check if a THROPT chart name already exists
   * @param chartName - The chart name to check
   * @returns Promise<boolean> - True if name exists, false otherwise
   */
  async checkThroptChartNameExists(chartName: string): Promise<boolean> {
    try {
      const charts = await this.getAllThroptCharts();
      return charts.some(chart => chart.name.toLowerCase() === chartName.toLowerCase());
    } catch (error) {
      console.error('Error checking THROPT chart name existence:', error);
      return false;
    }
  },

  /**
   * Save a new THROPT chart
   * @param payload - THROPT chart data to save
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async saveThroptChart(payload: any): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await apiClient.post('/api/ThroptChart/save', payload);
      
      // Invalidate THROPT cache
      const cacheKey = this._getCacheKey('thr_opt');
      this._chartCache.delete(cacheKey);
      console.log('Invalidated THROPT cache after saving chart');
      
      return response.data;
    } catch (error) {
      console.error('Error saving THROPT chart:', error);
      return { success: false, message: 'Failed to save THROPT chart.' };
    }
  },

  /**
   * Delete a saved THROPT chart
   * @param chartId - ID of the THROPT chart to delete
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async deleteThroptChart(chartId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await apiClient.delete(`/api/ThroptChart/${chartId}`);
      
      // Invalidate THROPT cache
      const cacheKey = this._getCacheKey('thr_opt');
      this._chartCache.delete(cacheKey);
      console.log('Invalidated THROPT cache after deleting chart');
      
      return response.data;
    } catch (error) {
      console.error('Error deleting THROPT chart:', error);
      return { success: false, message: 'Failed to delete THROPT chart.' };
    }
  },

  /**
   * Clear all chart caches
   */
  clearAllCaches(): void {
    this._chartCache.clear();
    console.log('Cleared all chart caches');
  },

  /**
   * Force refresh charts for a specific data source type
   * @param dataSourceType - The data source type to refresh
   */
  async refreshCharts(dataSourceType: string): Promise<Chart[]> {
    if (dataSourceType.toLowerCase() === 'thropt' || dataSourceType.toLowerCase() === 'thr_opt') {
      return await this.getAllThroptCharts(true);
    } else if (dataSourceType.toLowerCase() === 'database') {
      return await this.getAllCharts('database', true);
    } else {
      return await this.getAllCharts(dataSourceType, true);
    }
  }
};

// Formula service for saved formulas
export const formulaService = {
  /**
   * Fetch all saved formulas for a given data source type (e.g., 'csv', 'excel', etc.)
   * @param dataSourceType - The data source type (string)
   * @returns Promise<Formula[]> - Array of saved formulas
   */
  async getAllFormulas(dataSourceType: string): Promise<Formula[]> {
    try {
      const response = await apiClient.get('/api/Formula/all', {
        params: { dataSourceType },
      });
      return response.data || [];
    } catch (error) {
      console.error('Error fetching saved formulas:', error);
      return [];
    }
  },

  /**
   * Save a new formula
   * @param payload - Formula data to save
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async saveFormula(payload: any): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await apiClient.post('/api/Formula/save', payload);
      return response.data;
    } catch (error) {
      console.error('Error saving formula:', error);
      return { success: false, message: 'Failed to save formula.' };
    }
  },

  /**
   * Update an existing formula
   * @param payload - Formula data to update
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async updateFormula(payload: any): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await apiClient.put('/api/Formula/update', payload);
      return response.data;
    } catch (error) {
      console.error('Error updating formula:', error);
      return { success: false, message: 'Failed to update formula.' };
    }
  },

  /**
   * Delete a saved formula
   * @param formulaId - ID of the formula to delete
   * @returns Promise<{ success: boolean; message?: string }>
   */
  async deleteFormula(formulaId: string): Promise<{ success: boolean; message?: string }> {
    try {
      const response = await apiClient.delete(`/api/Formula/${formulaId}`);
      return response.data;
    } catch (error) {
      console.error('Error deleting formula:', error);
      return { success: false, message: 'Failed to delete formula.' };
    }
  },
};

// -------------------- Database Formulas --------------------

export interface DbFormulaDto {
  id?: number | string;
  name: string;
  expression: string;
  series?: Array<{
    Label?: string;
    QueryTemplateId?: string;
    Path?: Array<{ Entity: string; Id?: any; Label?: string }>;
  }>;
}

export const dbFormulaService = {
  async getAllDbFormulas(): Promise<Formula[]> {
    try {
      const response = await apiClient.get('/api/DbFormula/all');
      const rows = response.data || [];
      return rows.map((r: any) => ({
        id: (r.id ?? r.Id ?? '').toString(),
        name: r.name ?? r.Name ?? '',
        fileName: 'DATABASE',
        expression: r.expression ?? r.Expression ?? '',
        dataSourceType: 'database',
        createdAt: r.createdAt ?? r.CreatedAt ?? r.created_at ?? '',
        updatedAt: r.modifiedAt ?? r.ModifiedAt ?? r.modified_at ?? ''
      }));
    } catch (error) {
      console.error('Error fetching DB formulas:', error);
      return [];
    }
  },

  async saveDbFormula(payload: DbFormulaDto): Promise<{ success: boolean; id?: string; message?: string }> {
    try {
      const response = await apiClient.post('/api/DbFormula/save', {
        name: payload.name,
        expression: payload.expression,
        series: payload.series || [],
      });
      return { success: true, id: (response.data?.id ?? '').toString(), message: response.data?.message };
    } catch (error) {
      console.error('Error saving DB formula:', error);
      return { success: false, message: 'Failed to save DB formula.' };
    }
  },

  async updateDbFormula(payload: { id: string | number; name: string; expression: string }): Promise<{ success: boolean; message?: string }> {
    try {
      await apiClient.put('/api/DbFormula/update', {
        id: typeof payload.id === 'string' ? parseInt(payload.id, 10) : payload.id,
        name: payload.name,
        expression: payload.expression,
      });
      return { success: true };
    } catch (error) {
      console.error('Error updating DB formula:', error);
      return { success: false, message: 'Failed to update DB formula.' };
    }
  },

  async deleteDbFormula(formulaId: string): Promise<{ success: boolean; message?: string }> {
    try {
      await apiClient.delete(`/api/DbFormula/${formulaId}`);
      return { success: true };
    } catch (error) {
      console.error('Error deleting DB formula:', error);
      return { success: false, message: 'Failed to delete DB formula.' };
    }
  },

  /**
   * Evaluate a database formula by ID
   * @param formulaId - ID of the formula to evaluate
   * @param startDate - Optional start date for filtering
   * @param endDate - Optional end date for filtering
   * @returns Promise<EntityDataResponse>
   */
  async evaluateDbFormula(formulaId: number | string, startDate?: string, endDate?: string): Promise<any> {
    try {
      const payload = {
        formulaId: typeof formulaId === 'string' ? parseInt(formulaId, 10) : formulaId,
        startDate: startDate || null,
        endDate: endDate || null
      };
      
      const response = await apiClient.post('/api/FormulaData/data', payload);
      return response.data;
    } catch (error) {
      console.error('Error evaluating DB formula:', error);
      throw error;
    }
  },

  /**
   * Evaluate a database formula by ID for zoomed chart data with date range filtering
   * @param formulaId - ID of the formula to evaluate
   * @param startDate - Start date for filtering
   * @param endDate - End date for filtering
   * @returns Promise<EntityDataResponse>
   */
  async evaluateDbFormulaZoomed(formulaId: number | string, startDate: string, endDate: string): Promise<any> {
    try {
      const payload = {
        formulaId: typeof formulaId === 'string' ? parseInt(formulaId, 10) : formulaId,
        startDate: startDate,
        endDate: endDate
      };
      
      const response = await apiClient.post('/api/FormulaData/zoomed-chart-data', payload);
      return response.data;
    } catch (error) {
      console.error('Error evaluating DB formula for zoomed chart:', error);
      throw error;
    }
  },
};

