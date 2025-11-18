import apiClient from './apiClient';

// Types for ThroptFormula
export interface ThroptFormula {
  id: string;
  name: string;
  model: string;
  fileNames: string[];
  expression: string;
  dataSourceType: string;
  createdAt: string;
  updatedAt: string;
}

export interface ThroptFormulaResponse {
  success: boolean;
  message: string;
  id: string;
}

// ThroptFormula service for CRUD operations
export const throptFormulaService = {
  /**
   * Fetch all saved THROPT formulas, optionally filtered by model
   * @param model - Optional model filter
   * @returns Promise<ThroptFormula[]> - Array of saved THROPT formulas
   */
  async getAllThroptFormulas(model?: string): Promise<ThroptFormula[]> {
    try {
      const response = await apiClient.get('/api/ThroptFormula/all', {
        params: { model },
      });
      return response.data || [];
    } catch (error) {
      console.error('Error fetching saved THROPT formulas:', error);
      return [];
    }
  },

  /**
   * Get a THROPT formula by ID
   * @param id - The formula ID
   * @returns Promise<ThroptFormula | null> - The formula or null if not found
   */
  async getThroptFormulaById(id: string): Promise<ThroptFormula | null> {
    try {
      const response = await apiClient.get(`/api/ThroptFormula/${id}`);
      return response.data || null;
    } catch (error) {
      console.error('Error fetching THROPT formula by ID:', error);
      return null;
    }
  },

  /**
   * Get a THROPT formula by name and model
   * @param formulaName - The formula name
   * @param model - Optional model filter
   * @returns Promise<ThroptFormula | null> - The formula or null if not found
   */
  async getThroptFormulaByName(formulaName: string, model?: string): Promise<ThroptFormula | null> {
    try {
      const response = await apiClient.get(`/api/ThroptFormula/byname/${formulaName}`, {
        params: { model },
      });
      return response.data || null;
    } catch (error) {
      console.error('Error fetching THROPT formula by name:', error);
      return null;
    }
  },

  /**
   * Save a new THROPT formula
   * @param payload - THROPT formula data to save
   * @returns Promise<ThroptFormulaResponse>
   */
  async saveThroptFormula(payload: Omit<ThroptFormula, 'id' | 'createdAt' | 'updatedAt'>): Promise<ThroptFormulaResponse> {
    try {
      const response = await apiClient.post('/api/ThroptFormula/save', payload);
      return response.data;
    } catch (error: any) {
      console.error('Error saving THROPT formula:', error);
      const errorMessage = error.response?.data?.message || 'Failed to save THROPT formula.';
      return { success: false, message: errorMessage, id: '' };
    }
  },

  /**
   * Update an existing THROPT formula
   * @param payload - THROPT formula data to update (must include id)
   * @returns Promise<ThroptFormulaResponse>
   */
  async updateThroptFormula(payload: ThroptFormula): Promise<ThroptFormulaResponse> {
    try {
      const response = await apiClient.put('/api/ThroptFormula/update', payload);
      return response.data;
    } catch (error: any) {
      console.error('Error updating THROPT formula:', error);
      const errorMessage = error.response?.data?.message || 'Failed to update THROPT formula.';
      return { success: false, message: errorMessage, id: '' };
    }
  },

  /**
   * Delete a saved THROPT formula
   * @param formulaId - ID of the THROPT formula to delete
   * @returns Promise<ThroptFormulaResponse>
   */
  async deleteThroptFormula(formulaId: string): Promise<ThroptFormulaResponse> {
    try {
      const response = await apiClient.delete(`/api/ThroptFormula/${formulaId}`);
      return response.data;
    } catch (error: any) {
      console.error('Error deleting THROPT formula:', error);
      const errorMessage = error.response?.data?.message || 'Failed to delete THROPT formula.';
      return { success: false, message: errorMessage, id: '' };
    }
  },
}; 