import React, { memo } from 'react';
import { Button } from '@mui/material';
import type { SubmissionHandlerProps } from './types';

/**
 * SubmissionHandler component for handling form submission
 * 
 * This component provides a submission button with proper loading states,
 * disabled states, and accessibility features. It handles the final form
 * submission logic for the MainContent form.
 * 
 * @param props - SubmissionHandler component props
 * @returns JSX.Element
 */
const SubmissionHandler: React.FC<SubmissionHandlerProps> = memo(({
  onSubmit,
  disabled,
  isLoading,
  buttonText = 'Submit'
}) => {
  /**
   * Handles button click event
   */
  const handleClick = async (): Promise<void> => {
    if (!disabled && !isLoading) {
      await onSubmit();
    }
  };

  /**
   * Gets the display text for the button based on loading state
   * @returns string - Button text to display
   */
  const getButtonText = (): string => {
    if (isLoading) {
      return 'Processing...';
    }
    return buttonText;
  };

  /**
   * Determines if the button should be disabled
   * @returns boolean - Whether button should be disabled
   */
  const isButtonDisabled = (): boolean => {
    return disabled || isLoading;
  };

  return (
    <div style={{ 
      flex: '1 1 260px', 
      padding: '12px', 
      minWidth: '260px', 
      display: 'flex', 
      justifyContent: 'flex-end', 
      alignItems: 'flex-end' 
    }}>
      <Button
        variant="contained"
        className={`submit-button ${isLoading ? 'loading' : ''}`}
        onClick={handleClick}
        disabled={isButtonDisabled()}
        disableElevation
        disableRipple
        disableFocusRipple={false}
        focusVisibleClassName="Mui-focused"
        aria-label={`${getButtonText()}${disabled ? ' (disabled)' : ''}`}
        sx={{
          // Custom styles can be added here if needed
          '&:focus-visible': {
            outline: '2px solid #3e3d45',
            outlineOffset: '2px'
          }
        }}
      >
        {getButtonText()}
      </Button>
    </div>
  );
});

SubmissionHandler.displayName = 'SubmissionHandler';

export default SubmissionHandler; 