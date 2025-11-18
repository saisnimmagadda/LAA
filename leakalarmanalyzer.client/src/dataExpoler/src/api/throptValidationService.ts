import apiClient from './apiClient';

export interface VariablePathDto {
  Variable: string;
  Path: string;
}

export interface ThroptFormulaValidationRequest {
  modelName: string;
  expression: string;
  variablePaths: VariablePathDto[];
}

export interface ThroptFormulaValidationResponse {
  success: boolean;
  message: string;
  result?: string;
  variableValues: Record<string, string>;
}

export const throptValidationService = {
  /**
   * Validates a THROPT formula and returns the first row calculation result
   */
  async validateFormula(request: ThroptFormulaValidationRequest): Promise<ThroptFormulaValidationResponse> {
    try {
      const response = await apiClient.post('/api/ThroptFormulaValidation/validate', request);
      return response.data;
    } catch (error: any) {
      console.error('Error validating THROPT formula:', error);
      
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