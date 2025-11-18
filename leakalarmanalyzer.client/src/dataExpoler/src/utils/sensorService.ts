import apiClient from '../../src/api/apiClient';
import { useState } from 'react';
import { fetchThroptLastTimestampData as fetchThroptLastTimestampDataAPI } from '../api/throptDataTableService';
import type { ThroptLastTimestampDataRequest } from '../api/throptDataTableService';

export interface SensorData {
  name: string;
  [key: string]: string | number | undefined; // Add index signature to allow dynamic property access
}

export interface Property {
  name: string;
  type: 'Value' | 'Filtered';
}

interface TreeNode {
  name: string;
  children?: TreeNode[];
  values: any[];
}

const isInOutputsFolder = (_node: TreeNode, parentNames: string[] = []): boolean => {
  return parentNames.includes('Outputs');
};

const isInSensorsFolder = (parentNames: string[] = []): boolean => {
  return parentNames.includes('Sensors');
};

const findSensorNodes = (node: TreeNode, parentNames: string[] = []): string[] => {
  const sensorNames: string[] = [];
  const currentPath = [...parentNames, node.name];

  if (!isInSensorsFolder(parentNames) && node.name !== 'Sensors') {
    if (node.children) {
      for (const child of node.children) {
        sensorNames.push(...findSensorNodes(child, currentPath));
      }
    }
    return sensorNames;
  }

  if (node.children) {
    const hasValue = node.children.some(child => child.name === 'Value');
    const hasFiltered = node.children.some(child => child.name === 'Filtered');

    if (
      (hasValue || hasFiltered) &&
      node.name !== 'Value' &&
      node.name !== 'Filtered' &&
      node.name !== 'Outputs' &&
      !isInOutputsFolder(node, parentNames)
    ) {
      const baseKey = node.name;
      if (hasValue) sensorNames.push(baseKey);
      if (hasFiltered) sensorNames.push(`${baseKey}_ema`);
    } else if (
      !node.children.length &&
      node.name !== 'Value' &&
      node.name !== 'Filtered' &&
      node.name !== 'Outputs' &&
      !isInOutputsFolder(node, parentNames)
    ) {
      sensorNames.push(node.name);
    }

    for (const child of node.children) {
      sensorNames.push(...findSensorNodes(child, currentPath));
    }
  }

  return sensorNames;
};

export const getLeafNodesFromTree = (node: TreeNode, parentNames: string[] = []): Property[] => {
  const leafNodes: Property[] = [];
  const currentPath = [...parentNames, node.name];

  // Check if this is Tank Farm Balance or Tanks Balance
  const isTankBalanceNode = node.name === 'Tank Farm Balance' || node.name === 'Tanks Balance' ||
    parentNames.some(name => name === 'Tank Farm Balance' || name === 'Tanks Balance');

  if (!node.children || node.children.length === 0) {
    if (node.name !== 'Value' && node.name !== 'Filtered' && node.name !== 'Outputs') {
      leafNodes.push({
        name: node.name,
        type: 'Value'
      });
    }
  } else {
    const hasValue = node.children.some(child => child.name === 'Value');
    const hasFiltered = node.children.some(child => child.name === 'Filtered');

    if (node.name !== 'Value' && node.name !== 'Filtered' && node.name !== 'Outputs') {
      if (hasValue) {
        leafNodes.push({
          name: node.name,
          type: 'Value'
        });
      }
      // Only add Filtered type if it's not within Tank Balance hierarchy
      if (hasFiltered && !isTankBalanceNode) {
        leafNodes.push({
          name: node.name,
          type: 'Filtered'
        });
      }
    }

    // Recursively process children
    for (const child of node.children) {
      leafNodes.push(...getLeafNodesFromTree(child, currentPath));
    }
  }
  return leafNodes;
};

export const fetchSensorData = async (model: string, dataSource: string): Promise<SensorData[]> => {
  try {
    // Use the new last-timestamp-data endpoint for root node table view
    const request: LastTimestampDataRequest = {
      dataSource: dataSource.toLowerCase(),
      fileName: model,
      sheetNames: []
    };

    const response = await apiClient.post<LastTimestampDataResponse>('/api/FileDataTable/last-timestamp-data', request);
    
    return transformLastTimestampDataToSensorData(response.data);
  } catch (error) {
    console.error('Error fetching sensor data:', error);
    throw error;
  }
};

export interface LastTimestampDataRequest {
  dataSource: string;
  fileName: string;
  sheetNames?: string[];
}

export interface LastTimestampDataResponse {
  lastTimestamp: string;
  columns: string[];
  data: { [key: string]: any };
  totalRows: number;
  fileName: string;
  dataSource: string;
}

/**
 * Fetches the last timestamp data from a file (auto-converted to Parquet)
 */
export const fetchFileLastTimestampData = async (fileName: string, sheetNames: string[] = []): Promise<SensorData[]> => {
  try {
    const request: LastTimestampDataRequest = {
      dataSource: 'parquet',
      fileName,
      sheetNames
    };

    const response = await apiClient.post<LastTimestampDataResponse>('/api/FileDataTable/last-timestamp-data', request);
    
    return transformLastTimestampDataToSensorData(response.data);
  } catch (error) {
    console.error('Error fetching file last timestamp data:', error);
    throw error;
  }
};

/**
 * Fetches the last timestamp data from a THROPT model
 */
export const fetchThroptLastTimestampData = async (modelName: string, nodeName?: string, fileName?: string): Promise<SensorData[]> => {
  try {
    if (!nodeName || !fileName) {
      console.warn('Missing node name or file name for THROPT last timestamp request');
      return [];
    }

    console.log('fetchThroptLastTimestampData called with:', { modelName, nodeName, fileName });

    const request: ThroptLastTimestampDataRequest = {
      ModelName: modelName,
      fileName: fileName
    };

    console.log('Sending request to backend:', request);

    const response = await fetchThroptLastTimestampDataAPI(request);
    
    if (!response.success) {
      throw new Error(response.message || 'Failed to fetch THROPT last timestamp data');
    }

    // Convert response to SensorData format
    if (!response.data || response.data.length === 0) {
      console.warn('No data returned from THROPT last timestamp API');
      return [];
    }

    // Transform the data to SensorData format
    const sensorDataList: SensorData[] = [];
    
    // Get the first data row (last timestamp data)
    const dataRow = response.data[0] as Record<string, any>;
    
    // Create SensorData entries for each column
    response.columns.forEach(columnName => {
      const value = dataRow[columnName];
      
      const sensorData: SensorData = {
        name: columnName,
        value: value !== null && value !== undefined ? value : '-',
        timestamp: response.lastTimestamp,
        dataSource: 'thropt',
        fileName: fileName
      };

      sensorDataList.push(sensorData);
    });

    return sensorDataList;

  } catch (error) {
    console.error('Error fetching THROPT last timestamp data:', error);
    throw error;
  }
};

/**
 * Generic function to fetch last timestamp data based on data source type
 */
export const fetchLastTimestampData = async (dataSource: string, fileName: string, sheetNames: string[] = [], nodeName?: string, treeData?: any): Promise<SensorData[]> => {
  switch (dataSource.toLowerCase()) {
    case 'parquet':
      return fetchFileLastTimestampData(fileName, sheetNames);
    case 'thr_opt':
      return fetchThroptLastTimestampData(fileName, nodeName, treeData);
    default:
      throw new Error(`Unsupported data source: ${dataSource}`);
  }
};

/**
 * Transforms the last timestamp data response into SensorData format
 */
const transformLastTimestampDataToSensorData = (response: LastTimestampDataResponse): SensorData[] => {
  const sensorDataList: SensorData[] = [];
  
  // Skip timestamp column if it exists
  const dataColumns = response.columns.filter(col => 
    !col.toLowerCase().includes('timestamp') && 
    !col.toLowerCase().includes('date') &&
    !col.toLowerCase().includes('time')
  );

  dataColumns.forEach(columnName => {
    const value = (response.data as Record<string, any>)[columnName];
    
    // Create sensor data entry
    const sensorData: SensorData = {
      name: columnName,
      value: value !== null && value !== undefined ? value : '-',
      timestamp: response.lastTimestamp,
      dataSource: response.dataSource || 'unknown',
      fileName: response.fileName || 'unknown'
    };

    sensorDataList.push(sensorData);
  });

  return sensorDataList;
};



/**
 * Transforms SensorData array to SensorTableData format required by the table component
 */
export const transformSensorDataToTableData = (sensorData: SensorData[]): SensorTableData[] => {
  return sensorData.map((data, index) => ({
    sno: index + 1,
    ...data // spread all properties from SensorData
  }));
};

export interface SensorTableData extends SensorData {
  sno: number;
}

/**
 * Hook for managing table data with last timestamp functionality
 */
export const useTableData = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tableData, setTableData] = useState<SensorTableData[]>([]);

  const fetchTableData = async (dataSource: string, fileName: string, sheetNames: string[] = []) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const sensorData = await fetchLastTimestampData(dataSource, fileName, sheetNames);
      const transformedData = transformSensorDataToTableData(sensorData);
      setTableData(transformedData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch table data';
      setError(errorMessage);
      console.error('Error fetching table data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const clearTableData = () => {
    setTableData([]);
    setError(null);
  };

  return {
    tableData,
    isLoading,
    error,
    fetchTableData,
    clearTableData
  };
};
