import  apiClient  from './apiClient';

export interface DbFormulaValidationRequest {
  formulaName: string;
  expression: string;
  requests: Array<{
    drag: {
      label: string;
      queryTemplateId: string;
    };
    path: Array<{
      entity: string;
      id: string;
      label: string;
    }>;
  }>;
}

export interface DbFormulaValidationResponse {
  success: boolean;
  message: string;
  result?: string;
  variableValues: Record<string, string>;
}

export const dbFormulaValidationService = {
  /**
   * Validates a database formula and returns the latest datapoint calculation result
   */
  async validateFormula(request: DbFormulaValidationRequest): Promise<DbFormulaValidationResponse> {
    try {
      const response = await apiClient.post('/api/FormulaData/validate', request);
      return response.data;
    } catch (error: any) {
      console.error('Error validating database formula:', error);
      
      // Extract error message from response if available
      const errorMessage = error.response?.data?.message || 
                          error.response?.data?.Message || 
                          error.message || 
                          'Failed to validate database formula';
      
      return {
        success: false,
        message: errorMessage,
        variableValues: {}
      };
    }
  }
};
