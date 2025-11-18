import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControl,
  Select,
  MenuItem,
  Typography,
  Box,
  IconButton,
  CircularProgress,
  Alert
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import { getParquetFiles, uploadDataSourceFile, getThroptModels } from '../../../../api/dataSourceService';

/**
 * Props for ChangeFileModal component
 */
export interface ChangeFileModalProps {
  /** Whether the modal is open */
  open: boolean;
  /** Function to close the modal */
  onClose: () => void;
  /** Function called when a file is selected and submitted */
  onFileChange: (fileName: string) => Promise<void>;
  /** Currently selected file */
  currentFile?: string;
  /** Current datasource type */
  dataSource?: string;
}

/**
 * ChangeFileModal component for changing the current file
 * 
 * Provides a modal with:
 * - Dropdown to select existing files
 * - Upload functionality for new files
 * - Submit button to apply changes
 * 
 * @param props - Component props
 * @returns JSX.Element
 */
const ChangeFileModal: React.FC<ChangeFileModalProps> = ({
  open,
  onClose,
  onFileChange,
  currentFile,
  dataSource = 'parquet'
}) => {
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [files, setFiles] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string>('');
  const [uploadSuccess, setUploadSuccess] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Determine datasource type
  const isFileSource = dataSource?.toLowerCase() === 'parquet' || dataSource?.toLowerCase().includes('file');
  const isThroptSource = dataSource?.toLowerCase() === 'thropt' || dataSource?.toLowerCase() === 'thr_opt';

  /**
   * Fetch available files when modal opens
   */
  useEffect(() => {
    if (open) {
      fetchFiles();
      setSelectedFile(currentFile || '');
      setUploadError('');
      setUploadSuccess(false);
    }
  }, [open, currentFile]);

  /**
   * Fetch available files or models from API based on datasource
   */
  const fetchFiles = useCallback(async () => {
    try {
      setIsLoading(true);
      
      if (isFileSource) {
        const fileList = await getParquetFiles();
        setFiles(fileList);
      } else if (isThroptSource) {
        const modelList = await getThroptModels();
        setFiles(modelList);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      const errorMessage = isFileSource ? 'Failed to load files. Please try again.' : 'Failed to load models. Please try again.';
      setUploadError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [isFileSource, isThroptSource]);

  /**
   * Handle file selection change
   */
  const handleFileSelectionChange = useCallback((value: string) => {
    if (value === "upload_new") {
      return;
    }
    setSelectedFile(value);
  }, []);

  /**
   * Handle upload button click
   */
  const handleUploadClick = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  /**
   * Handle file upload
   */
  const handleFileUpload = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setIsLoading(true);
      setUploadError('');
      
      const result = await uploadDataSourceFile(file);
      
      if (result?.storedFileName) {
        const fileNameWithoutExt = result.storedFileName.split('.')[0];
        setSelectedFile(fileNameWithoutExt);
        setUploadSuccess(true);
        
        // Refresh the file list
        await fetchFiles();
      }
    } catch (error: any) {
      console.error('Error uploading file:', error);
      setUploadError(error.message || 'Failed to upload file. Please try again.');
    } finally {
      setIsLoading(false);
      // Reset the input value to allow re-uploading the same file
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [fetchFiles]);

  /**
   * Handle submit
   */
  const handleSubmit = useCallback(async () => {
    if (!selectedFile) return;

    try {
      setIsSubmitting(true);
      await onFileChange(selectedFile);
      onClose();
    } catch (error) {
      console.error('Error changing file:', error);
      setUploadError('Failed to change file. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedFile, onFileChange, onClose]);

  /**
   * Handle modal close
   */
  const handleClose = useCallback(() => {
    if (!isSubmitting) {
      onClose();
    }
  }, [isSubmitting, onClose]);

  /**
   * Auto-hide alert messages after 5 seconds
   */
  useEffect(() => {
    let timer: NodeJS.Timeout;
    
    if (uploadError || uploadSuccess) {
      timer = setTimeout(() => {
        setUploadError('');
        setUploadSuccess(false);
      }, 5000);
    }
    
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [uploadError, uploadSuccess]);

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: '8px',
          minHeight: '300px'
        }
      }}
    >
      <DialogTitle
        sx={{
          m: 0,
          p: 2,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: 'Century Gothic, CenturyGothic, AppleGothic, sans-serif',
          fontSize: '18px',
          fontWeight: 600,
        }}
      >
        {isFileSource ? 'Change File' : isThroptSource ? 'Change Model' : 'Change Data Source'}
        <IconButton
          aria-label="close"
          onClick={handleClose}
          disabled={isSubmitting}
          sx={{
            color: (theme) => theme.palette.grey[500],
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 3 }}>
        {/* File Selection */}
        <FormControl fullWidth sx={{ mb: 3 }}>
          <Typography 
            sx={{ 
              mb: 1, 
              fontFamily: 'Century Gothic, sans-serif',
              fontSize: '14px',
              fontWeight: 500
            }}
          >
            {isFileSource ? 'Select File' : isThroptSource ? 'Select Model' : 'Select Data Source'}
          </Typography>
          
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={24} />
              <Typography sx={{ ml: 1, fontFamily: 'Century Gothic, sans-serif', fontSize: '13px' }}>
                {isFileSource ? 'Loading files...' : isThroptSource ? 'Loading models...' : 'Loading data...'}
              </Typography>
            </Box>
          ) : (
            <Select
              value={selectedFile}
              onChange={(e) => handleFileSelectionChange(e.target.value)}
              displayEmpty
              disabled={isSubmitting}
              IconComponent={KeyboardArrowDownIcon}
              renderValue={(value) => {
                if (!value || value === "upload_new") {
                  const placeholderText = isFileSource ? 'Select a file' : isThroptSource ? 'Select a model' : 'Select an option';
                  return (
                    <span style={{ 
                      color: '#999', 
                      fontSize: '13px', 
                      fontFamily: '"Century Gothic", sans-serif' 
                    }}>
                      {placeholderText}
                    </span>
                  );
                }
                return value;
              }}
              sx={{
                '& .MuiSelect-select': {
                  padding: '8px 32px 8px 12px',
                  fontFamily: 'Century Gothic, sans-serif',
                  fontSize: '13px'
                },
                '& .MuiOutlinedInput-notchedOutline': {
                  border: '1px solid #E0E0E0',
                  borderRadius: '4px'
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  border: '2px solid #3e3d45',
                  borderRadius: '4px'
                }
              }}
              MenuProps={{
                PaperProps: {
                  sx: {
                    backgroundColor: '#FFFFFF !important',
                    borderRadius: '8px',
                    border: '1px solid #808080 !important',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                    marginTop: '0px',
                    padding: 0,
                    '& .MuiList-padding': {
                      padding: 0,
                      backgroundColor: '#FFFFFF !important'
                    },
                    '& .MuiMenuItem-root': {
                      fontSize: '13px',
                      fontFamily: '"Century Gothic", sans-serif',
                      minHeight: '32px',
                      padding: '6px 16px',
                      backgroundColor: '#FFFFFF !important',
                      '&:hover': {
                        backgroundColor: '#767676 !important',
                        color: '#FFFFFF'
                      }
                    }
                  }
                }
              }}
            >
              {/* Only show upload option for file sources */}
              {isFileSource && (
                <MenuItem 
                  value="upload_new" 
                  onClick={handleUploadClick}
                  sx={{ 
                    borderBottom: '1px solid #E0E0E0 !important',
                    marginBottom: '4px',
                    paddingBottom: '10px !important'
                  }}
                >
                  <Box display="flex" alignItems="center">
                    <CloudUploadIcon sx={{ marginRight: 1, color: '#3e3d45', fontSize: '18px' }} />
                    <Typography sx={{ fontSize: '13px', fontFamily: '"Century Gothic", sans-serif' }}>
                      Upload New File
                    </Typography>
                  </Box>
                </MenuItem>
              )}
              
              {files.length === 0 ? (
                <MenuItem 
                  disabled 
                  sx={{ 
                    cursor: 'default !important',
                    fontSize: '13px',
                    fontFamily: '"Century Gothic", sans-serif',
                    color: '#999',
                    fontStyle: 'italic',
                    '&.Mui-disabled': {
                      opacity: '1 !important',
                      color: '#999 !important'
                    }
                  }}
                >
                  {isFileSource ? 'No files available' : isThroptSource ? 'No models available' : 'No data available'}
                </MenuItem>
              ) : (
                files.map((file) => (
                  <MenuItem key={file} value={file}>
                    {file}
                  </MenuItem>
                ))
              )}
            </Select>
          )}
        </FormControl>

        {/* Hidden file input - only for file sources */}
        {isFileSource && (
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileUpload}
            accept=".csv,.xlsx,.xls"
            style={{ display: 'none' }}
            aria-label="Upload file"
          />
        )}

        {/* Alert Messages */}
        {uploadError && (
          <Alert 
            severity="error" 
            variant="filled"
            sx={{ 
              mb: 2,
              '& .MuiAlert-message': { 
                fontFamily: 'Century Gothic, sans-serif',
                fontSize: '13px'
              }
            }}
            onClose={() => setUploadError('')}
          >
            {uploadError}
          </Alert>
        )}
        
        {uploadSuccess && (
          <Alert 
            severity="success" 
            variant="filled"
            sx={{ 
              mb: 2,
              '& .MuiAlert-message': { 
                fontFamily: 'Century Gothic, sans-serif',
                fontSize: '13px'
              }
            }}
            onClose={() => setUploadSuccess(false)}
          >
            {isFileSource ? 'File uploaded successfully!' : isThroptSource ? 'Model selected successfully!' : 'Selection updated successfully!'}
          </Alert>
        )}

        {/* Current File Info */}
        <Typography 
          sx={{ 
            fontSize: '12px', 
            color: '#666',
            fontFamily: 'Century Gothic, sans-serif',
            fontStyle: 'italic'
          }}
        >
          {isFileSource ? 'Current file: ' : isThroptSource ? 'Current model: ' : 'Current selection: '}{currentFile || 'None selected'}
        </Typography>
      </DialogContent>

      <DialogActions sx={{ p: 3, pt: 1 }}>
        <Button
          onClick={handleClose}
          disabled={isSubmitting}
          sx={{
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            textTransform: 'none',
            color: '#666'
          }}
        >
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!selectedFile || isSubmitting || selectedFile === currentFile}
          variant="contained"
          sx={{
            fontFamily: 'Century Gothic, sans-serif',
            fontSize: '13px',
            textTransform: 'none',
            backgroundColor: '#3e3d45',
            '&:hover': {
              backgroundColor: '#2d2c33'
            }
          }}
        >
          {isSubmitting ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1, color: 'white' }} />
              Changing...
            </>
          ) : (
            'Submit'
          )}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ChangeFileModal;
