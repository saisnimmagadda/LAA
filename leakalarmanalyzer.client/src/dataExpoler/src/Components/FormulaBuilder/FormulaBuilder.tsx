import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  Button,
  Box,
  Typography,
  IconButton,
  Alert,
  Divider,
  Tabs,
  Tab,
  Zoom,
  CircularProgress,
} from '@mui/material';
import { SimpleTreeView, TreeItem } from '@mui/x-tree-view';
import CloseIcon from '@mui/icons-material/Close';
import FolderIcon from '@mui/icons-material/Folder';
import ShowChartIcon from '@mui/icons-material/ShowChart';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CleaningServicesIcon from '@mui/icons-material/CleaningServices';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import { useDrag } from 'react-dnd';
import apiClient from '../../api/apiClient';
import { throptFormulaService } from '../../api/throptFormulaService';
import type { ThroptFormula } from '../../api/throptFormulaService';
import { throptValidationService } from '../../api/throptValidationService';
import type { ThroptFormulaValidationResponse, VariablePathDto } from '../../api/throptValidationService';
import { formulaValidationService } from '../../api/formulaValidationService';
import type { FormulaValidationResponse } from '../../api/formulaValidationService';
import { dbFormulaValidationService } from '../../api/dbFormulaValidationService';
import type { DbFormulaValidationRequest, DbFormulaValidationResponse } from '../../api/dbFormulaValidationService';
import { formulaService, dbFormulaService } from '../../api/dataSourceService';
import LoadingOverlay from '../Common/LoadingOverlay';
import './FormulaBuilder.css';

interface Formula {
  id: string;
  name: string;
  fileName: string;
  expression: string;
  dataSourceType?: string;
  sheetNames?: string[];
  // ThroptFormula specific fields
  model?: string;
  fileNames?: string[];
  createdAt?: string;
  updatedAt?: string;
}

interface FormulaBuilderProps {
  open: boolean;
  onClose: () => void;
  treeData: any;
  model: string;
  formulaToEdit: Formula | null;
  onFormulaSaved?: () => void; // Add this prop
  dataSource?: string; // Add dataSource prop
}

// Define Operator type
interface Operator {
  symbol: string;
  label: string;
}

// Define operators type with specific keys
interface Operators {
  arithmetic: Operator[];
  comparison: Operator[];
  logical: Operator[];
  functions: Operator[];
}

const FormulaBuilder: React.FC<FormulaBuilderProps> = ({ open, onClose, treeData, model, formulaToEdit, onFormulaSaved, dataSource }) => {
  const [formulaName, setFormulaName] = useState('');
  const [formula, setFormula] = useState('');
  const [originalFormula, setOriginalFormula] = useState(''); // Track original formula for comparison
  const [validationMessage, setValidationMessage] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [treeViewWidth, setTreeViewWidth] = useState(30);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [isFormulaValid, setIsFormulaValid] = useState(false);
  const [variablePaths, setVariablePaths] = useState<VariablePathDto[]>([]);
  const [previewResult, setPreviewResult] = useState<ThroptFormulaValidationResponse | FormulaValidationResponse | DbFormulaValidationResponse | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [isNameValidating, setIsNameValidating] = useState(false);
  const [isNameValid, setIsNameValid] = useState(false);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  // Database formula series collected from tree selections
  const [dbSeries, setDbSeries] = useState<Array<{
    Label?: string;
    QueryTemplateId?: string;
    Path: Array<{ Entity: string; Id?: any; Label?: string }>;
  }>>([]);

  // Load formula data when editing
  useEffect(() => {
    if (formulaToEdit) {
      setFormulaName(formulaToEdit.name);
      setFormula(formulaToEdit.expression);
      setOriginalFormula(formulaToEdit.expression); // Store original formula
      // Clear variable paths when editing existing formula - user will need to re-add variables
      setVariablePaths([]);
      setDbSeries([]);
      // For existing formulas, start as invalid since user needs to re-add variables and re-validate
      setIsFormulaValid(false);
    } else {
      setFormulaName('');
      setFormula('');
      setOriginalFormula('');
      setVariablePaths([]);
      setDbSeries([]);
      setIsFormulaValid(false);
    }
    setIsInitialLoad(false);
  }, [formulaToEdit]);

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (!open) {
      // Reset form when dialog closes
      setFormulaName('');
      setFormula('');
      setOriginalFormula('');
      setVariablePaths([]);
      setDbSeries([]);
      setIsFormulaValid(false);
      setIsNameValid(false);
      setValidationMessage(null);
      setPreviewResult(null);
      setActiveTab(0);
      setIsInitialLoad(true);
    } else {
      // Reset initial load state when dialog opens
      setIsInitialLoad(true);
    }
  }, [open]);

  // Check if formula name already exists
  const checkFormulaNameExists = async (name: string) => {
    if (!name.trim()) {
      setIsNameValid(false);
      return;
    }

    setIsNameValidating(true);
    try {
      const dataSourceType = dataSource?.toLowerCase();
      let nameExists = false;

      if (dataSourceType === 'thropt' || dataSourceType === 'thr_opt') {
        // Check THROPT formulas
        const throptFormulas = await throptFormulaService.getAllThroptFormulas(model);
        nameExists = throptFormulas.some(f => f.name.toLowerCase() === name.toLowerCase());
      } else if (dataSourceType === 'database') {
        // Check Database formulas
        const formulas = await dbFormulaService.getAllDbFormulas();
        nameExists = formulas.some((f: any) => f.name.toLowerCase() === name.toLowerCase());
      } else {
        // Check regular formulas (Parquet)
        const formulas = await formulaService.getAllFormulas('parquet');
        nameExists = formulas.some(f => f.name.toLowerCase() === name.toLowerCase());
      }

      // Check if this is the same formula being edited
      const isSameFormula = formulaToEdit && formulaToEdit.name.toLowerCase() === name.toLowerCase();
      
      // Name is valid if it doesn't exist, or if it exists but it's the same formula being edited
      const isValidName = !nameExists || !!isSameFormula;
      setIsNameValid(isValidName);
      
      if (nameExists && !formulaToEdit) {
        setValidationMessage({ type: 'error', message: `Formula name '${name}' already exists. Please choose a different name.` });
      } else if (nameExists && formulaToEdit && !isSameFormula) {
        setValidationMessage({ type: 'error', message: `Formula name '${name}' already exists. Please choose a different name.` });
      } else {
        setValidationMessage(null);
      }
    } catch (error) {
      console.error('Error checking formula name:', error);
      setIsNameValid(false);
    } finally {
      setIsNameValidating(false);
    }
  };

  // Debounced formula name validation
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (formulaName.trim()) {
        checkFormulaNameExists(formulaName);
      } else {
        setIsNameValid(false);
        setValidationMessage(null);
      }
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
  }, [formulaName, dataSource, model, formulaToEdit]);

  // Update validation state when formula or name changes
  useEffect(() => {
    // Don't reset validation state during initial load when editing
    if (!isInitialLoad) {
      // Only reset validation if formula has changed from original (for editing mode)
      if (formulaToEdit && formula !== originalFormula) {
        setIsFormulaValid(false);
        setPreviewResult(null);
      } else if (!formulaToEdit) {
        // For new formulas, always reset when formula changes
        setIsFormulaValid(false);
        setPreviewResult(null);
      }
    }
  }, [formula, formulaName, isInitialLoad, formulaToEdit, originalFormula]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !dialogRef.current) return;
    const dialogRect = dialogRef.current.getBoundingClientRect();
    const newWidth = ((e.clientX - dialogRect.left) / dialogRect.width) * 100;
    setTreeViewWidth(Math.min(Math.max(newWidth, 20), 80));
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'ew-resize';
    } else {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const operators: Operators = {
    arithmetic: [
      { symbol: '+', label: 'Add (+)' },
      { symbol: '-', label: 'Subtract (-)' },
      { symbol: '*', label: 'Multiply (*)' },
      { symbol: '/', label: 'Divide (/)' },
    ],
    comparison: [
      { symbol: '<', label: 'Less Than (<)' },
      { symbol: '<=', label: 'Less Than or Equal (<=)' },
      { symbol: '>', label: 'Greater Than (>)' },
      { symbol: '>=', label: 'Greater Than or Equal (>=)' },
      { symbol: '=', label: 'Equal (=)' },
      { symbol: '<>', label: 'Not Equal (<>)' },
    ],
    logical: [
      { symbol: 'AND', label: 'AND' },
      { symbol: 'OR', label: 'OR' },
      { symbol: 'NOT', label: 'NOT' },
    ],
    functions: [
      { symbol: 'ABS', label: 'ABS()' },
      { symbol: '(', label: 'Open Bracket ((' },
      { symbol: ')', label: 'Close Bracket ())' },
    ],
  };

  const categoryNames = ['arithmetic', 'comparison', 'logical', 'functions'] as const;
  type Category = typeof categoryNames[number];
  const categories: Category[] = Object.keys(operators) as Category[];

  const handleOperatorClick = (operator: string) => {
    setFormula(prev => prev + ' ' + operator + ' ');
  };

  const handleClearFormula = () => {
    setFormula('');
    setVariablePaths([]);
    setDbSeries([]);
    setValidationMessage(null);
    setPreviewResult(null);
    setIsFormulaValid(false);
  };

  const handleCancel = () => {
    // Clear all form data
    setFormulaName('');
    setFormula('');
    setOriginalFormula('');
    setVariablePaths([]);
    setDbSeries([]);
    setValidationMessage(null);
    setPreviewResult(null);
    setIsFormulaValid(false);
    setIsNameValid(false);
    setActiveTab(0);
    setIsInitialLoad(true);
    // Close the dialog
    onClose();
  };

  const DraggableTreeItem = ({ node, pathArray = [] }: { node: any; pathArray?: string[] }) => {
    const leaf = isLeaf(node);
    const [{ isDragging }, drag] = useDrag(
      () => ({
        type: 'tree-item',
        item: { name: node.name, breadcrumb: [...pathArray, node.name] },
        canDrag: leaf,
        collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
      }),
      [leaf]
    );

    const key = [...pathArray, node.name].join('/');

    const treeItemProps: any = {
      itemId: key,
      draggable: leaf,
      onClick: (e: React.MouseEvent) => handleTreeItemClick(e, node.name, pathArray),
      label: (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            opacity: isDragging ? 0.5 : 1,
            color: 'text.primary',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            '& .MuiSvgIcon-root': { color: 'text.secondary' },
          }}
        >
          {leaf ? <ShowChartIcon fontSize="small" /> : <FolderIcon fontSize="small" />}
          <span>{node.name}</span>
        </Box>
      ),
    };

    if (leaf) {
      treeItemProps.ref = drag;
    }

    return (
      <TreeItem key={key} {...treeItemProps}>
        {node.children &&
          node.children.map((child: any) => (
            <DraggableTreeItem
              key={child.name}
              node={child}
              pathArray={[...pathArray, node.name]}
            />
          ))}
      </TreeItem>
    );
  };

  const handleTreeItemClick = (event: React.MouseEvent, nodeId: string, pathArray: string[] = []) => {
    event.preventDefault();
    event.stopPropagation();
    const node = findNode(treeData, nodeId);
    if (isLeaf(node)) {
      const pathWithoutModel = pathArray.slice(1); // Remove the first element (model name)
      const fullPath = pathWithoutModel.join('-');
      
      // Add the variable name to the formula expression in double quotes
      setFormula(prev => prev + ' "' + node.name + '" ');
      
      // Add this variable-path combination to our array
      setVariablePaths(prev => [...prev, { Variable: node.name, Path: fullPath }]);
      
      // If database source, collect DB series definition for the clicked node
      if ((dataSource || '').toLowerCase() === 'database') {
        const built = buildDbSeriesForNode(node, pathArray);
        if (built) {
          setDbSeries(prev => {
            // Deduplicate by Label + QueryTemplateId
            const key = (s: { Label?: string; QueryTemplateId?: string; Path: Array<{ Entity: string; Id?: any; Label?: string }> }) => `${s.Label || ''}|${s.QueryTemplateId || ''}`;
            const exists = prev.some(s => key(s) === key(built));
            return exists ? prev : [...prev, built];
          });
        }
      }
      setIsFormulaValid(false); // Invalidate until re-validated
    }
  };

  // Build a DB series from the clicked leaf and its ancestors path
  const buildDbSeriesForNode = (leafNode: any, pathArray: string[]) => {
    try {
      // Reconstruct path nodes following pathArray and include the leaf
      const nodes: any[] = [];
      let cursor: any = treeData;
      for (const name of pathArray) {
        if (!cursor || !Array.isArray(cursor.children)) break;
        const next = cursor.children.find((c: any) => c.name === name);
        if (!next) break;
        nodes.push(next);
        cursor = next;
      }
      nodes.push(leafNode);

      // Map to Path hops using __db metadata when available
      const pathHops: Array<{ Entity: string; Id?: any; Label?: string }> = [];
      nodes.forEach((n) => {
        const db = n && (n as any).__db;
        const entity = db?.entity || '';
        const id = db?.id;
        const label = n?.name || undefined;
        if (entity) {
          pathHops.push({ Entity: entity, Id: id, Label: label });
        }
      });

      const leafDb = (leafNode as any).__db || {};
      const label = leafDb?.drag?.label || leafNode?.name || 'Series';
      const queryTemplateId = leafDb?.drag?.queryTemplateId || undefined;

      return {
        Label: label,
        QueryTemplateId: queryTemplateId,
        Path: pathHops,
      };
    } catch (e) {
      console.warn('Failed to build DB series for node:', e);
      return null;
    }
  };

  const isLeaf = (node: any): boolean => {
    return !node?.children || node.children.length === 0;
  };

  const findNode = (node: any, nodeId: string): any => {
    if (node.name === nodeId) return node;
    if (node.children) {
      for (const child of node.children) {
        const found = findNode(child, nodeId);
        if (found) return found;
      }
    }
    return null;
  };

  // Get all variable names directly from treeview data
  const getAllTreeViewVariables = (node: any): string[] => {
    const variables: string[] = [];
    
    if (!node) return variables;
    
    // If this is a leaf node (has no children), it's a variable
    if (!node.children || node.children.length === 0) {
      variables.push(node.name);
    } else {
      // If it has children, recursively get variables from all children
      for (const child of node.children) {
        const childVariables = getAllTreeViewVariables(child);
        variables.push(...childVariables);
      }
    }
    
    return variables;
  };

    const validateFormula = async (
    formulaName: string,
    formulaText: string
  ): Promise<{ isValid: boolean; error?: string }> => {
    try {
      if (!formulaName || !formulaText) {
        return { isValid: false, error: 'Please enter a formula name and formula' };
      }
  
      const processedFormula = formulaText.trim().replace(/\s+/g, ' ');
      const operators = ['+', '-', '*', '/', '>', '<', '=', '>=', '<=', '<>', 'AND', 'OR', 'NOT', '(', ')'];
      const numericRegex = /^-?\d*\.?\d+$/;
      
      // Get all variable names from treeview data
      const treeViewVariables = getAllTreeViewVariables(treeData);
      
      // Extract variables from formula - handle function-style names like Avg(Q) properly
      const formulaVariables: string[] = [];
      
      // Improved approach: handle nested functions and function-style variable names
      // First, let's normalize the formula by removing extra spaces around parentheses
      let normalizedFormula = processedFormula.replace(/\s*\(\s*/g, '(').replace(/\s*\)\s*/g, ')');
      
      // Extract variables from nested functions like ABS(Avg(QCond))
      const extractVariablesFromNestedFunctions = (formula: string): string[] => {
        const variables: string[] = [];
        
        // First, extract quoted column names - these are direct from treeview, no regex needed
        const quotedVarRegex = /"([^"]+)"/g;
        let match;
        while ((match = quotedVarRegex.exec(formula)) !== null) {
          // The content inside quotes is exactly as it appears in the treeview
          // No need to apply regex patterns - just use it as-is
          variables.push(match[1]); // Add the content inside quotes exactly as it is
        }
        
        // Create a version of the formula with quoted content removed to avoid double extraction
        let formulaWithoutQuotes = formula.replace(/"([^"]+)"/g, '');
        
        // Find all function calls and extract their arguments (for unquoted function calls)
        const functionCallRegex = /([A-Za-z_][\w]*)\s*\(([^)]+)\)/g;
        
        while ((match = functionCallRegex.exec(formulaWithoutQuotes)) !== null) {
          const functionName = match[1];
          const argument = match[2];
          
          // If the function is ABS, AND, OR, NOT, extract the variable from its argument
          if (['ABS', 'AND', 'OR', 'NOT'].includes(functionName)) {
            // Recursively extract variables from the argument
            const nestedVars = extractVariablesFromNestedFunctions(argument);
            variables.push(...nestedVars);
          } else {
            // This is a function-style variable name like Avg(QCond)
            variables.push(match[0]); // Add the entire function call as a variable
          }
        }
        
        // Also find simple variables (not in function calls and not quoted)
        const simpleVarRegex = /\b([A-Za-z_][\w]*)\b/g;
        while ((match = simpleVarRegex.exec(formulaWithoutQuotes)) !== null) {
          const varName = match[1];
          if (!['ABS', 'AND', 'OR', 'NOT', 'AND', 'OR', 'NOT'].includes(varName) && 
              !numericRegex.test(varName) && 
              !operators.includes(varName)) {
            variables.push(varName);
          }
        }
        
        return variables;
      };
      
      const extractedVars = extractVariablesFromNestedFunctions(normalizedFormula);
      
      // Remove duplicates and filter out numbers
      for (const variable of extractedVars) {
        if (!numericRegex.test(variable) && 
            !operators.includes(variable) && 
            !['AND', 'OR', 'NOT', 'ABS'].includes(variable)) {
          formulaVariables.push(variable);
        }
      }
      
      
      // Check if all formula variables exist in treeview
      for (const variable of formulaVariables) {
        // For quoted variables, check if the exact string exists in treeview
        // For unquoted variables, check if the variable name exists
        if (!treeViewVariables.includes(variable)) {
          return { isValid: false, error: `Invalid variable: '${variable}' is not a valid variable from the treeview. Please use only variables from the data source.` };
        }
      }
      
      // Basic syntax validation - simplified approach
      let parenthesesCount = 0;
      let expectOperand = true;
      
      for (let i = 0; i < processedFormula.length; i++) {
        const char = processedFormula[i];
        
        if (char === '(') {
          parenthesesCount++;
          expectOperand = true;
        } else if (char === ')') {
          parenthesesCount--;
          if (parenthesesCount < 0) {
            return { isValid: false, error: 'Invalid formula: Unmatched closing parenthesis' };
          }
          expectOperand = false;
        } else if (operators.includes(char)) {
          if (expectOperand && char !== '-') {
            return { isValid: false, error: 'Invalid formula: Operator at invalid position' };
          }
          expectOperand = true;
        } else if (char === ' ') {
          // Skip spaces
          continue;
        } else {
          // This is part of a variable or number
          if (!expectOperand) {
            // We're expecting an operator but found a character
            // This might be part of a multi-character variable, so we'll be more lenient
            continue;
          }
          expectOperand = false;
        }
      }
      
      if (parenthesesCount !== 0) {
        return { isValid: false, error: 'Invalid formula: Unmatched parentheses' };
      }
      
      if (expectOperand) {
        return { isValid: false, error: 'Invalid formula: Unexpected end of formula' };
      }
  
      // If we reach here, the formula syntax is valid
      return { isValid: true };
    } catch (err) {
      console.error('Validation error:', err);
      return { isValid: false, error: 'Unhandled validation error' };
    }
  };
  
  const handleValidate = async () => {
    if (!formula.trim()) {
      setValidationMessage({ type: 'error', message: 'Formula cannot be empty' });
      setIsFormulaValid(false);
      setPreviewResult(null);
      return;
    }

    if (!formulaName.trim()) {
      setValidationMessage({ type: 'error', message: 'Please enter a formula name' });
      setIsFormulaValid(false);
      setPreviewResult(null);
      return;
    }

    // First, validate the formula syntax and variables locally
    const localValidation = await validateFormula(formulaName, formula);
    if (!localValidation.isValid) {
      setValidationMessage({ type: 'error', message: localValidation.error || 'Invalid formula' });
      setIsFormulaValid(false);
      setPreviewResult(null);
      return;
    }

    // Check data source type and use appropriate backend validation
    const dataSourceType = dataSource?.toLowerCase();
    
    if (dataSourceType === 'thropt' || dataSourceType === 'thr_opt') {
      // Use THROPT validation endpoint for preview
      await handleThroptValidation();
    } else if (dataSourceType === 'database') {
      // Use Database validation endpoint for database sources
      await handleDatabaseValidation();
    } else if (dataSourceType === 'csv' || dataSourceType === 'excel' || dataSourceType === 'parquet' || !dataSourceType) {
      // Use File validation endpoint for CSV, Excel, Parquet, and any other file types
      await handleFileValidation();
    } else {
      // For other sources, local validation is sufficient
      setValidationMessage({ type: 'success', message: 'Validation done successfully! You can now save the formula.' });
      setIsFormulaValid(true);
      setPreviewResult(null);
    }
  };

  const handleThroptValidation = async () => {
    if (!formula.trim() || variablePaths.length === 0) {
      setValidationMessage({ type: 'error', message: 'Please add variables to the formula before validating' });
      setIsFormulaValid(false);
      setPreviewResult(null);
      return;
    }

    // Local validation is already done in handleValidate, so we can proceed with backend validation

    setIsValidating(true);
    setPreviewResult(null);

    try {
      const validationResponse = await throptValidationService.validateFormula({
        modelName: model,
        expression: formula.trim(),
        variablePaths: variablePaths
      });

      setPreviewResult(validationResponse);

      if (validationResponse.success) {
        setValidationMessage({ type: 'success', message: 'Preview generated successfully! You can now save the formula.' });
        setIsFormulaValid(true);
      } else {
        setValidationMessage({ type: 'error', message: validationResponse.message });
        setIsFormulaValid(false);
      }
    } catch (error) {
      console.error('Validation error:', error);
      setValidationMessage({ type: 'error', message: 'Failed to validate formula' });
      setIsFormulaValid(false);
      setPreviewResult(null);
    } finally {
      setIsValidating(false);
    }
  };

  const handleDatabaseValidation = async () => {
    if (!formula.trim() || dbSeries.length === 0) {
      setValidationMessage({ type: 'error', message: 'Please add variables to the formula before validating' });
      setIsFormulaValid(false);
      setPreviewResult(null);
      return;
    }

    // Local validation is already done in handleValidate, so we can proceed with backend validation

    setIsValidating(true);
    setPreviewResult(null);

    try {
      // Convert dbSeries to the format expected by the backend
      const requests = dbSeries.map(series => ({
        drag: {
          label: series.Label || '',
          queryTemplateId: series.QueryTemplateId || ''
        },
        path: series.Path.map(pathItem => ({
          entity: pathItem.Entity,
          id: pathItem.Id?.toString() || '',
          label: pathItem.Label || ''
        }))
      }));

      const validationRequest: DbFormulaValidationRequest = {
        formulaName: formulaName.trim(),
        expression: formula.trim(),
        requests: requests
      };

      // Use the Database validation endpoint
      const validationResponse: DbFormulaValidationResponse = await dbFormulaValidationService.validateFormula(validationRequest);

      setPreviewResult(validationResponse);

      if (validationResponse.success) {
        setValidationMessage({ type: 'success', message: 'Preview generated successfully! You can now save the formula.' });
        setIsFormulaValid(true);
      } else {
        setValidationMessage({ type: 'error', message: validationResponse.message });
        setIsFormulaValid(false);
      }
    } catch (error) {
      console.error('Database validation error:', error);
      setValidationMessage({ type: 'error', message: 'Failed to validate database formula' });
      setIsFormulaValid(false);
      setPreviewResult(null);
    } finally {
      setIsValidating(false);
    }
  };

  const handleFileValidation = async () => {
    if (!formula.trim() || variablePaths.length === 0) {
      setValidationMessage({ type: 'error', message: 'Please add variables to the formula before validating' });
      setIsFormulaValid(false);
      setPreviewResult(null);
      return;
    }

    // Local validation is already done in handleValidate, so we can proceed with backend validation

    setIsValidating(true);
    setPreviewResult(null);

    try {
      // Extract sheet names for Parquet files
      const extractSheetNames = (): string[] => {
        
        // All files are converted to Parquet, so check if tree data has sheet-like structure
        if (treeData && treeData.children) {
          const sheetNames: string[] = [];
          treeData.children.forEach((child: any) => {
            // Check if this child looks like a sheet (has children/columns and is not a special node)
            const hasColumns = child.children && child.children.length > 0;
            const isNotSpecialNode = child.name !== 'Calculated Data' && 
                                    child.name !== 'Saved Chart' &&
                                    child.name !== 'Formulas';
            
            if (hasColumns && isNotSpecialNode) {
              sheetNames.push(child.name);
            }
          });
          
          
          // If we found sheet names, return them
          if (sheetNames.length > 0) {
            return sheetNames;
          }
        }
        
        // For flat structures (no sheet names found), return empty array
        return [];
      };

      const sheetNames = extractSheetNames();
      
      const validationRequest = {
        FileName: model,
        DataSourceType: 'parquet', // All files are converted to Parquet
        Expression: formula.trim(),
        VariablePaths: variablePaths,
        SheetNames: sheetNames
      };
      

      // Use the File validation endpoint for all file types
      const validationResponse: FormulaValidationResponse = await formulaValidationService.validateFormula(validationRequest);

      setPreviewResult(validationResponse);

      if (validationResponse.success) {
        setValidationMessage({ type: 'success', message: 'Preview generated successfully! You can now save the formula.' });
        setIsFormulaValid(true);
      } else {
        setValidationMessage({ type: 'error', message: validationResponse.message });
        setIsFormulaValid(false);
      }
    } catch (error) {
      console.error('Validation error:', error);
      setValidationMessage({ type: 'error', message: 'Failed to validate formula' });
      setIsFormulaValid(false);
      setPreviewResult(null);
    } finally {
      setIsValidating(false);
    }
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    
    if (!formulaName.trim()) {
      setValidationMessage({ type: 'error', message: 'Please enter a formula name' });
      return;
    }

    // Check if formula name is valid (doesn't exist)
    if (!isNameValid && !isNameValidating) {
      setValidationMessage({ type: 'error', message: 'Please enter a unique formula name' });
      return;
    }

    // Wait for name validation to complete if it's still in progress
    if (isNameValidating) {
      setValidationMessage({ type: 'error', message: 'Please wait for name validation to complete' });
      return;
    }

    // Check if this is a data source that uses backend validation
    const dataSourceType = dataSource?.toLowerCase();
    const usesBackendValidation = dataSourceType === 'thropt' || dataSourceType === 'thr_opt' || dataSourceType === 'database' || dataSourceType === 'parquet' || !dataSourceType;
    
    // Only use local validation for data sources that don't have backend validation
    if (!usesBackendValidation) {
      const result = await validateFormula(formulaName, formula);
      if (!result.isValid) {
        setValidationMessage({ type: 'error', message: result.error || 'Please validate the formula before saving' });
        return;
      }
    } else {
      // For backend-validated sources, check if formula has been validated
      if (!isFormulaValid) {
        setValidationMessage({ type: 'error', message: 'Please validate the formula before saving' });
        return;
      }
    }

    try {
      setIsSubmitting(true);
      
      // Check if this is a THROPT data source
      const isThroptDataSource = dataSourceType === 'thropt' || dataSourceType === 'thr_opt';
      
      if (isThroptDataSource) {
        // Handle THROPT formula
        await handleThroptFormulaSave();
      } else if (dataSourceType === 'database') {
        // Handle Database formula
        await handleDbFormulaSave();
      } else {
        // Handle regular formula (CSV/Excel)
        await handleRegularFormulaSave();
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || 'Failed to save formula';
      setValidationMessage({ type: 'error', message: errorMessage });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleThroptFormulaSave = async () => {
    // Extract file names from tree data for THROPT based on columns used in formula
    const extractFileNames = (): string[] => {
      if (!formula.trim()) {
        return [];
      }

      // Get unique paths from variablePaths array
      const filePaths: string[] = [...new Set(variablePaths.map(vp => vp.Path))];
      
      return filePaths;
    };





    const fileNames = extractFileNames();
    
    if (formulaToEdit) {
      // Update existing THROPT formula
      const updatePayload: ThroptFormula = {
        id: formulaToEdit.id,
        name: formulaName.trim(),
        model: model,
        fileNames: fileNames,
        expression: formula.trim(),
        dataSourceType: 'thr_opt',
        createdAt: formulaToEdit.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      const result = await throptFormulaService.updateThroptFormula(updatePayload);
      
      if (result.success) {
        setValidationMessage({ type: 'success', message: 'THROPT formula updated successfully!' });
        handleFormulaSaved();
      } else {
        setValidationMessage({ type: 'error', message: result.message });
      }
    } else {
      // Save new THROPT formula
      const savePayload = {
        name: formulaName.trim(),
        model: model,
        fileNames: fileNames,
        expression: formula.trim(),
        dataSourceType: 'thr_opt'
      };
      
      const result = await throptFormulaService.saveThroptFormula(savePayload);
      
      if (result.success) {
        setValidationMessage({ type: 'success', message: 'THROPT formula saved successfully!' });
        handleFormulaSaved();
      } else {
        setValidationMessage({ type: 'error', message: result.message });
      }
    }
  };

  const handleRegularFormulaSave = async () => {
    // Extract sheet names for Parquet files
    const extractSheetNames = (): string[] => {
      
      // All files are converted to Parquet, so check if tree data has sheet-like structure
      if (treeData && treeData.children) {
        const sheetNames: string[] = [];
        treeData.children.forEach((child: any) => {
          // Check if this child looks like a sheet (has children/columns and is not a special node)
          const hasColumns = child.children && child.children.length > 0;
          const isNotSpecialNode = child.name !== 'Calculated Data' && 
                                  child.name !== 'Saved Chart' &&
                                  child.name !== 'Formulas';
          
          if (hasColumns && isNotSpecialNode) {
            sheetNames.push(child.name);
          }
        });
        
        
        // If we found sheet names, return them
        if (sheetNames.length > 0) {
          return sheetNames;
        }
      }
      
      // For flat structures (no sheet names found), return empty array
      return [];
    };

    const sheetNames = extractSheetNames();
    
    
    let response;
    if (formulaToEdit) {
      response = await apiClient.put('/api/Formula/update', {
        id: formulaToEdit.id,
        name: formulaName.trim(),
        fileName: model,
        expression: formula.trim(),
        dataSourceType: 'parquet', // All files are converted to Parquet
        sheetNames: sheetNames
      });
    } else {
      response = await apiClient.post('/api/Formula/save', {
        name: formulaName.trim(),
        fileName: model,
        expression: formula.trim(),
        dataSourceType: 'parquet', // All files are converted to Parquet
        sheetNames: sheetNames
      });
    }

    if (response.status === 200) {
      setValidationMessage({ type: 'success', message: `Formula ${formulaToEdit ? 'updated' : 'saved'} successfully!` });
      handleFormulaSaved();
    }
  };

  const handleDbFormulaSave = async () => {
    if (!formulaName.trim() || !formula.trim()) {
      setValidationMessage({ type: 'error', message: 'Please enter a formula name and formula' });
      return;
    }

    let result;
    if (formulaToEdit) {
      result = await dbFormulaService.updateDbFormula({
        id: formulaToEdit.id,
        name: formulaName.trim(),
        expression: formula.trim(),
      });
    } else {
      result = await dbFormulaService.saveDbFormula({
        name: formulaName.trim(),
        expression: formula.trim(),
        series: dbSeries,
      });
    }

    if (result.success) {
      setValidationMessage({ type: 'success', message: `Formula ${formulaToEdit ? 'updated' : 'saved'} successfully!` });

      // Dispatch formulasUpdated event for database
      const formulasUpdatedEvent = new CustomEvent('formulasUpdated', {
        detail: { dataSourceType: 'database' }
      });
      window.dispatchEvent(formulasUpdatedEvent);

      handleFormulaSaved();
    } else {
      setValidationMessage({ type: 'error', message: result.message || 'Failed to save formula' });
    }
  };

  const handleFormulaSaved = () => {
    if (onFormulaSaved) {
      onFormulaSaved();
    }

    // Dispatch formulasUpdated event
    const formulasUpdatedEvent = new CustomEvent('formulasUpdated', {
      detail: {
        dataSourceType: 'parquet' // All files are converted to Parquet
      }
    });
    window.dispatchEvent(formulasUpdatedEvent);

    setTimeout(() => {
      setValidationMessage(null);
      onClose();
      // Clear the fields after successful save
      setFormulaName('');
      setFormula('');
      setVariablePaths([]);
    }, 500);
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  // Capitalize category names for display
  const displayCategoryName = (category: Category): string => {
    return category.charAt(0).toUpperCase() + category.slice(1);
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={handleCancel}
        maxWidth="lg"
        fullWidth
        TransitionComponent={Zoom}
        transitionDuration={300}
        PaperProps={{
          sx: {
            height: '90vh',
            maxHeight: '92vh',
            borderRadius: 2,
            overflow: 'hidden',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
          },
        }}
      >
        <DialogTitle
          sx={{
            m: 0,
            p: 2,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography
              variant="h6"
              component="div"
              sx={{ fontWeight: 500, fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' }}
            >
              {formulaToEdit ? 'Edit Formula' : 'Create Formula'}
            </Typography>
            {validationMessage && (
              <Alert
                severity={validationMessage.type}
                variant="filled"
                sx={{
                  py: 0,
                  px: 1,
                  minHeight: 0,
                  height: '24px',
                  fontFamily: 'Century Gothic, sans-serif',
                  fontSize: '12px',
                  '& .MuiAlert-icon': {
                    fontSize: '18px',
                    mr: 0.5,
                    p: 0,
                  },
                  '& .MuiAlert-message': {
                    p: 0,
                    lineHeight: '24px',
                  },
                }}
              >
                {validationMessage.message}
              </Alert>
            )}
          </Box>
          <IconButton
            aria-label="close"
            onClick={handleCancel}
            sx={{
              color: 'text.secondary',
              transition: 'color 0.2s',
              '&:hover': { color: 'text.primary' },
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers ref={dialogRef} sx={{ p: 0, display: 'flex', overflow: 'hidden' }}>
          <Box sx={{ display: 'flex', width: '100%', height: '100%', position: 'relative' }}>
            <Box
              sx={{
                width: `${treeViewWidth}%`,
                borderRight: '1px solid',
                borderColor: 'divider',
                height: '100%',
                overflow: 'hidden',
                transition: isDragging ? 'none' : 'width 0.3s ease',
              }}
            >
              <SimpleTreeView
                sx={{
                  height: '100%',
                  overflowY: 'auto',
                  p: 2,
                  fontFamily: 'Century Gothic, sans-serif',
                  fontSize: '13px',
                }}
              >
                {treeData && <DraggableTreeItem node={treeData} pathArray={[]} />}
              </SimpleTreeView>
            </Box>
            <Box
              sx={{
                position: 'absolute',
                top: 0,
                left: `${treeViewWidth}%`,
                width: '10px',
                height: '100%',
                transform: 'translateX(-50%)',
                cursor: 'ew-resize',
                zIndex: 10,
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  top: 0,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: '4px',
                  height: '100%',
                  backgroundColor: isDragging ? 'primary.main' : 'divider',
                  transition: 'background-color 0.2s ease',
                },
                '&:hover::after': { backgroundColor: 'primary.light' },
              }}
              onMouseDown={handleMouseDown}
            />
            <Box
              sx={{
                width: `${100 - treeViewWidth}%`,
                height: '100%',
                overflow: 'auto',
                transition: isDragging ? 'none' : 'width 0.3s ease',
                display: 'flex',
                flexDirection: 'column',
                p: 3,
                gap: 2,
              }}
            >
              <Zoom in={true} timeout={500}>
                <Box sx={{ mb: 2 }}>
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 500,
                      mb: 1,
                      fontFamily: 'Century Gothic, sans-serif',
                      fontSize: '13px',
                    }}
                  >
                    Formula Details
                  </Typography>
                  <Box sx={{ position: 'relative', mb: 2 }}>
                    <TextField
                      label="Formula Name"
                      value={formulaName}
                      onChange={(e) => setFormulaName(e.target.value)}
                      fullWidth
                      variant="outlined"
                      size="small"
                      disabled={!!formulaToEdit}
                      error={validationMessage?.type === 'error' && (!formulaName.trim() || !isNameValid)}
                      helperText={
                        validationMessage?.type === 'error' && !formulaName.trim()
                          ? 'Formula name is required'
                          : validationMessage?.type === 'error' && !isNameValid && formulaName.trim()
                          ? validationMessage.message
                          : formulaToEdit ? 'Formula name cannot be changed in edit mode' : ''
                      }
                      InputLabelProps={{
                        sx: { fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' },
                      }}
                      InputProps={{
                        sx: { fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' },
                        endAdornment: isNameValidating ? (
                          <CircularProgress size={20} sx={{ color: '#666666' }} />
                        ) : null,
                      }}
                    />
                  </Box>
                  <Typography
                    variant="subtitle1"
                    sx={{
                      fontWeight: 500,
                      mb: 1,
                      fontFamily: 'Century Gothic, sans-serif',
                      fontSize: '13px',
                    }}
                  >
                    Formula Expression
                  </Typography>
                  <TextField
                    label="Formula"
                    value={formula}
                    onChange={(e) => setFormula(e.target.value)}
                    multiline
                    minRows={4}
                    maxRows={8}
                    fullWidth
                    variant="outlined"
                    error={validationMessage?.type === 'error' && validationMessage.message !== 'Please enter a formula name'}
                    sx={{ '& .MuiInputBase-root': { fontFamily: 'Century Gothic', fontSize: '13px' } }}
                    InputLabelProps={{
                      sx: { fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' },
                    }}
                    InputProps={{
                      sx: { fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' },
                    }}
                  />
                </Box>
              </Zoom>
              <Divider />
              <Box sx={{ width: '100%', mt: 3 }}>
                <Typography
                  variant="subtitle1"
                  sx={{
                    fontWeight: 500,
                    mb: 1,
                    fontFamily: 'Century Gothic, sans-serif',
                    fontSize: '13px',
                  }}
                >
                  Operators
                </Typography>
                <Tabs
                  value={activeTab}
                  onChange={handleTabChange}
                  variant="fullWidth"
                  sx={{
                    mb: 2,
                    minHeight: '36px',
                    '& .MuiTab-root': {
                      minHeight: '36px',
                      py: 0.5,
                      fontFamily: 'Century Gothic, sans-serif',
                      fontSize: '13px',
                    },
                  }}
                >
                  {categoryNames.map((name, index) => (
                    <Tab
                      key={index}
                      label={displayCategoryName(name)}
                      sx={{
                        textTransform: 'none',
                        fontWeight: 400,
                        fontFamily: 'Century Gothic, sans-serif',
                        fontSize: '13px',
                      }}
                    />
                  ))}
                </Tabs>
                {categories.map((category, index) => (
                  <Box
                    key={category}
                    role="tabpanel"
                    hidden={activeTab !== index}
                    sx={{ display: activeTab === index ? 'block' : 'none' }}
                  >
                    {activeTab === index && (
                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                          gap: 1,
                        }}
                      >
                        {operators[category].map((op: Operator, opIndex: number) => (
                          <Zoom
                            key={op.symbol}
                            in={true}
                            style={{ transitionDelay: `${opIndex * 25}ms` }}
                          >
                            <Button
                              variant="outlined"
                              onClick={() => handleOperatorClick(op.symbol)}
                              sx={{
                                fontWeight: 400,
                                textTransform: 'none',
                                minHeight: '40px',
                                borderRadius: 1,
                                color: 'text.primary',
                                borderColor: 'divider',
                                transition: 'all 0.2s',
                                fontFamily: 'Century Gothic, sans-serif',
                                fontSize: '13px',
                                '&:hover': {
                                  backgroundColor: 'action.hover',
                                  borderColor: 'primary.main',
                                },
                              }}
                            >
                              {op.label}
                            </Button>
                          </Zoom>
                        ))}
                      </Box>
                    )}
                  </Box>
                ))}
              </Box>

              {/* Preview Section - For THROPT, CSV, Excel, Parquet, Database, and other file data sources */}
              {(dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt' || dataSource?.toLowerCase() === 'csv' || dataSource?.toLowerCase() === 'excel' || dataSource?.toLowerCase() === 'parquet' || dataSource?.toLowerCase() === 'database' || !dataSource) && (
                <>
                  <Divider />
                  <Box sx={{ mt: 2 }}>
                    <Typography
                      variant="subtitle1"
                      sx={{
                        fontWeight: 500,
                        mb: 1,
                        fontFamily: 'Century Gothic, sans-serif',
                        fontSize: '13px',
                      }}
                    >
                      Preview
                    </Typography>
                    
                    {isValidating && (
                      <Box sx={{ p: 2, textAlign: 'center' }}>
                        <Typography sx={{ fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' }}>
                          Validating formula...
                        </Typography>
                      </Box>
                    )}

                                         {previewResult && !isValidating && (
                       <Box 
                         sx={{ 
                           p: 2, 
                           border: '1px solid', 
                           borderColor: previewResult.success ? 'success.main' : 'error.main',
                           borderRadius: 1,
                           bgcolor: 'white'
                         }}
                       >
                        {previewResult.success ? (
                          <Box>
                            {/* Show original formula with variable names */}
                            <Typography 
                              variant="body2" 
                              sx={{ 
                                fontFamily: 'Century Gothic, sans-serif',
                                fontSize: '13px',
                                mb: 1,
                                wordBreak: 'break-all'
                              }}
                            >
                              {formula.trim()}
                            </Typography>
                            
                            {/* Show calculation with substituted values and result */}
                            <Typography 
                              variant="body2" 
                              sx={{ 
                                fontFamily: 'Century Gothic, sans-serif',
                                fontSize: '13px',
                                wordBreak: 'break-all'
                              }}
                            >
                              {(() => {
                                let calculation = formula.trim();
                                // Sort variables by length (longest first) to avoid partial replacements
                                const sortedVariables = Object.entries(previewResult.variableValues)
                                  .sort(([a], [b]) => b.length - a.length);
                                
                                sortedVariables.forEach(([variable, value]) => {
                                  // Handle both quoted and unquoted variable names
                                  const quotedVariable = `"${variable}"`;
                                  const escapedVariable = variable.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                  const escapedQuotedVariable = quotedVariable.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                  
                                  // Replace quoted variables first
                                  calculation = calculation.replace(
                                    new RegExp(escapedQuotedVariable, 'g'), 
                                    value
                                  );
                                  
                                  // Then replace unquoted variables
                                  calculation = calculation.replace(
                                    new RegExp(escapedVariable, 'g'), 
                                    value
                                  );
                                });
                                
                                // Remove ABS function from display
                                calculation = calculation.replace(/ABS\s*\(\s*([^)]+)\s*\)/g, '$1');
                                
                                return `${calculation} = ${previewResult.result}`;
                              })()}
                            </Typography>
                          </Box>
                        ) : (
                          <Typography 
                            variant="body2" 
                            sx={{ 
                              color: 'error.dark',
                              fontFamily: 'Century Gothic, sans-serif',
                              fontSize: '13px'
                            }}
                          >
                            {previewResult.message}
                          </Typography>
                        )}
                      </Box>
                    )}

                    {!previewResult && !isValidating && (
                      <Box 
                        sx={{ 
                          p: 2, 
                          border: '1px dashed', 
                          borderColor: 'divider',
                          borderRadius: 1,
                          textAlign: 'center'
                        }}
                      >
                        <Typography 
                          variant="body2" 
                          sx={{ 
                            color: 'text.secondary',
                            fontFamily: 'Century Gothic, sans-serif',
                            fontSize: '13px'
                          }}
                        >
                          Click Validate to see the first row calculation result
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </>
              )}

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.5, mt: 'auto', pt: 2 }}>
                <Button
                  variant="outlined"
                  color="primary"
                  startIcon={<CheckCircleOutlineIcon />}
                  onClick={handleValidate}
                  disabled={isValidating}
                  sx={{
                    textTransform: 'none',
                    borderRadius: 1,
                    px: 2,
                    fontWeight: 500,
                    fontFamily: 'Century Gothic, sans-serif',
                    fontSize: '13px',
                  }}
                >
                  {isValidating ? 'Validating...' : 'Validate'}
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  startIcon={<CleaningServicesIcon />}
                  onClick={handleClearFormula}
                  sx={{
                    textTransform: 'none',
                    borderRadius: 1,
                    px: 2,
                    fontWeight: 500,
                    fontFamily: 'Century Gothic, sans-serif',
                    fontSize: '13px',
                  }}
                >
                  Clear
                </Button>
                <Button
                  variant="contained"
                  startIcon={<SaveIcon />}
                  onClick={handleSave}
                  disabled={!isFormulaValid || !isNameValid || isNameValidating || !formulaName.trim()}
                  sx={{
                    bgcolor: (!isFormulaValid || !isNameValid || isNameValidating || !formulaName.trim()) ? '#cccccc' : 'success.main',
                    borderRadius: 1,
                    textTransform: 'none',
                    px: 2,
                    fontWeight: 500,
                    fontFamily: 'Century Gothic, sans-serif',
                    fontSize: '13px',
                    '&:hover': { 
                      bgcolor: (!isFormulaValid || !isNameValid || isNameValidating || !formulaName.trim()) ? '#cccccc' : 'success.dark' 
                    },
                    '&:disabled': {
                      bgcolor: '#cccccc',
                      color: '#999999',
                    },
                  }}
                >
                  {isNameValidating ? 'Validating...' : (formulaToEdit ? 'Update' : 'Save')}
                </Button>
                <Button
                  variant="outlined"
                  startIcon={<CancelIcon />}
                  onClick={handleCancel}
                  sx={{
                    textTransform: 'none',
                    borderRadius: 1,
                    px: 2,
                    fontWeight: 500,
                    fontFamily: 'Century Gothic, sans-serif',
                    fontSize: '13px',
                  }}
                >
                  Cancel
                </Button>
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <LoadingOverlay isOpen={isSubmitting} message="Saving formula..." />
      </Dialog>
    </>
  );
};

export default FormulaBuilder;