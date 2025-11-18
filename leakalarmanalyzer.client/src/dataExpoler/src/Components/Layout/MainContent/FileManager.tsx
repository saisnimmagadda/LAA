import React, { memo, useRef, useCallback, ChangeEvent } from 'react';
import { FormControl, Select, MenuItem, Typography, Box } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import type { FileManagerProps } from './types';
import './MainContent.css';

/**
 * FileManager component for handling file uploads and selection
 * 
 * This component manages file operations including:
 * - File upload functionality (CSV/Excel files are automatically converted to Parquet)
 * - File selection from existing files
 * - Upload option integrated into dropdown menu
 * - Original UI design preserved
 * 
 * @param props - FileManager component props
 * @returns JSX.Element
 */
const FileManager: React.FC<FileManagerProps> = memo(({
  selectedSourceKey,
  files,
  selectedFile,
  onFileChange,
  onFileUpload,
  isUploading,
  disabled = false
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  /**
   * Determines if the current source is a file source
   */
  const isFileSource = selectedSourceKey?.toLowerCase().includes('file') ?? false;

  /**
   * Gets the appropriate file accept type for uploads
   * @returns string - File accept type for input element
   */
  const getFileAcceptType = useCallback((): string => {
    // Accept CSV and Excel files for upload (they will be converted to Parquet)
    return '.csv,.xlsx,.xls';
  }, []);

  /**
   * Gets the appropriate file options for selection
   * @returns string[] - Available files for the current source
   */
  const getFileOptions = useCallback((): string[] => {
    if (isFileSource) return files;
    return [];
  }, [isFileSource, files]);

  /**
   * Gets the currently selected file
   * @returns string - Currently selected file name
   */
  const getSelectedFile = useCallback((): string => {
    if (isFileSource) return selectedFile;
    return '';
  }, [isFileSource, selectedFile]);

  /**
   * Handles file selection change from dropdown
   * @param value - Selected file name or "upload_new"
   */
  const handleFileSelectionChange = useCallback((value: string): void => {
    // Don't set the file selection if "upload_new" is selected
    if (value === "upload_new") {
      return;
    }
    
    if (isFileSource) {
      onFileChange(value);
    }
  }, [isFileSource, onFileChange]);

  /**
   * Handles file upload button click
   */
  const handleUploadClick = useCallback((): void => {
    if (!disabled && !isUploading && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [disabled, isUploading]);

  /**
   * Handles file input change
   * @param event - File input change event
   */
  const handleFileChange = useCallback(async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      await onFileUpload(file);
    } catch (error) {
      console.error('Error uploading file:', error);
    } finally {
      // Reset the input value to allow re-uploading the same file
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [onFileUpload]);

  /**
   * Gets the display label for the file selector
   * @returns string - Label text for the form control
   */
  const getLabel = useCallback((): string => {
    if (isFileSource) return 'Select File';
    return 'Select Model';
  }, [isFileSource]);

  /**
   * Gets placeholder text for file selection
   * @returns string - Placeholder text
   */
  const getPlaceholder = useCallback((): string => {
    if (isFileSource) return 'Select a file';
    return 'Select a model';
  }, [isFileSource]);

  // Don't render if not a file source
  if (!isFileSource) {
    return null;
  }

  const currentFiles = getFileOptions();
  const currentSelectedFile = getSelectedFile();

  return (
    <>
      <FormControl fullWidth className="form-control-container">
        <Typography className="label">{getLabel()}</Typography>
        <Select
          value={currentSelectedFile}
          onChange={(e) => handleFileSelectionChange(e.target.value)}
          displayEmpty
          disabled={disabled || isUploading}
          className="dropdown"
          IconComponent={KeyboardArrowDownIcon}
          renderValue={(value) => {
            if (!value || value === "upload_new") {
              return (
                <span style={{ 
                  color: '#999', 
                  fontSize: '13px', 
                  fontFamily: '"Century Gothic", sans-serif' 
                }}>
                  {getPlaceholder()}
                </span>
              );
            }
            return value;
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
                },
                '& .upload-divider': {
                  borderBottom: '1px solid #E0E0E0',
                  marginBottom: '4px',
                  paddingBottom: '4px'
                },
                '& .no-files-text': {
                  fontSize: '13px',
                  fontFamily: '"Century Gothic", sans-serif',
                  color: '#999',
                  fontStyle: 'italic',
                  cursor: 'default',
                  '&:hover': {
                    backgroundColor: '#FFFFFF !important',
                    color: '#999 !important'
                  }
                }
              }
            }
          }}
          sx={{ 
            '& .MuiSelect-select': {
              padding: '6px 32px 6px 12px',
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
          aria-label={`${getLabel()} dropdown`}
        >
          <MenuItem 
            value="upload_new" 
            onClick={handleUploadClick}
            className="upload-divider"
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
          
          {currentFiles.length === 0 ? (
            <MenuItem 
              disabled 
              className="no-files-text"
              sx={{ 
                cursor: 'default !important',
                '&.Mui-disabled': {
                  opacity: '1 !important',
                  color: '#999 !important'
                }
              }}
            >
              No files available
            </MenuItem>
          ) : (
            currentFiles.map((file) => (
              <MenuItem key={file} value={file}>
                {file}
              </MenuItem>
            ))
          )}
        </Select>
      </FormControl>

      {/* Hidden file input outside FormControl */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        accept={getFileAcceptType()}
        style={{ display: 'none' }}
        aria-label="Upload file"
      />
    </>
  );
});

FileManager.displayName = 'FileManager';

export default FileManager; 