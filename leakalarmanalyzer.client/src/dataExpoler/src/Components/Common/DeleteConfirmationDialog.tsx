import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Typography,
  Divider,
  DialogContentText,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

interface DeleteConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  itemName?: string;
}

const DeleteConfirmationDialog: React.FC<DeleteConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  itemName,
}) => {
  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            borderRadius: '8px',
            maxWidth: '400px'
          }
        }
      }}
    >
      <DialogTitle
        sx={{
          m: 0,
          p: 2,
          backgroundColor: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          color: '#333333'
        }}
      >
        <Typography
          variant="h6"
          component="div"
          sx={{
            fontSize: '1.1rem',
            fontWeight: 500,
            fontFamily: '"Century Gothic", sans-serif'
          }}
        >
          {title}
        </Typography>
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{
            color: '#666666',
            '&:hover': {
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <Divider />
      <DialogContent sx={{ mt: 2 }}>
        <DialogContentText sx={{ fontFamily: '"Century Gothic", sans-serif' }}>
          {message}
          {itemName && (
            <Typography
              component="span"
              sx={{
                fontFamily: '"Century Gothic", sans-serif',
                fontWeight: 600,
                color: '#333333'
              }}
            >
              {' '}"{itemName}"?
            </Typography>
          )}
        </DialogContentText>
      </DialogContent>
      <Divider />
      <DialogActions sx={{ p: 2, justifyContent: 'flex-end' }}>
        <Button
          onClick={onClose}
          sx={{
            color: '#666666',
            borderColor: '#E3E7EA',
            textTransform: 'none',
            fontFamily: '"Century Gothic", sans-serif',
            '&:hover': {
              borderColor: '#666666',
              backgroundColor: 'rgba(0, 0, 0, 0.04)',
            },
          }}
          variant="outlined"
        >
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          sx={{
            backgroundColor: '#dc3545',
            color: 'white',
            textTransform: 'none',
            fontFamily: '"Century Gothic", sans-serif',
            '&:hover': {
              backgroundColor: '#c82333',
            },
          }}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DeleteConfirmationDialog; 