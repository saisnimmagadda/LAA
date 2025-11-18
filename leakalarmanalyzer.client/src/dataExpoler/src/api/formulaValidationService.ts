import apiClient from './apiClient';

export interface VariablePathDto {
  Variable: string;
  Path: string;
}

export interface FormulaValidationRequest {
  FileName: string;
  DataSourceType: string;
  Expression: string;
  VariablePaths: VariablePathDto[];
  SheetNames: string[];
}

export interface FormulaValidationResponse {
  success: boolean;
  message: string;
  result?: string;
  variableValues: Record<string, string>;
}

export const formulaValidationService = {
  /**
   * Validates a formula and returns the first row calculation result
   * (files are automatically converted to Parquet format)
   */
  async validateFormula(request: FormulaValidationRequest): Promise<FormulaValidationResponse> {
    try {
      console.log('validateFormula called with request:', request);
      console.log('API URL:', '/api/FileFormulaValidation/validate-formula');
      console.log('Base URL:', import.meta.env.VITE_API_BASE_URL || 'http://localhost:7000');
      console.log('Full URL:', (import.meta.env.VITE_API_BASE_URL || 'http://localhost:7000') + '/api/FileFormulaValidation/validate-formula');
      
      const response = await apiClient.post('/api/FileFormulaValidation/validate-formula', request);
      console.log('API response:', response);
      return response.data;
    } catch (error: any) {
      console.error('Error validating formula:', error);
      console.error('Error response:', error.response);
      console.error('Error request:', error.request);
      
      // Extract error message from response if available
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.Message || 
                          error.message || 
                          'Failed to validate formula';
      
      return {
        success: false,
        message: errorMessage,
        variableValues: {}
      };
    }
  }
}; 