import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  IconButton,
  Typography,
  Box,
  Divider,
  List,
  ListItem,
  ListItemText,
  DialogContentText,
  ListItemButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import DeleteIcon from '@mui/icons-material/Delete';
import FormatPaintIcon from '@mui/icons-material/FormatPaint';

interface Series {
  name: string;
  visible: boolean;
  // You can add additional properties as needed
}

interface ManageSeriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  series: Series[];
  onDelete: (index: number) => void;
  onHide: (index: number) => void;
  onFormat: (index: number) => void;
}

const ManageSeriesModal: React.FC<ManageSeriesModalProps> = ({
  isOpen,
  onClose,
  series,
  onDelete,
  onHide,
  onFormat,
}) => {
  const [selectedSeries, setSelectedSeries] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);

  const handleDelete = () => {
    if (selectedSeries !== null) {
      onDelete(selectedSeries);
      setSelectedSeries(null);
      setShowDeleteConfirm(false);
    }
  };

  const handleHide = () => {
    if (selectedSeries !== null) {
      onHide(selectedSeries);
    }
  };

  return (
    <>
      <Dialog
        open={isOpen}
        onClose={onClose}
        maxWidth="sm"
        fullWidth
              slotProps={{
                  paper: {
                      sx: {
                          borderRadius: '8px',
                          maxWidth: '500px'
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
            Manage Series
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
        <DialogContent
          sx={{
            p: 0,
            maxHeight: '60vh',
            overflowY: 'auto',
            '&::-webkit-scrollbar': {
              width: '8px',
              backgroundColor: '#f5f5f5',
            },
            '&::-webkit-scrollbar-thumb': {
              backgroundColor: '#cccccc',
              borderRadius: '4px',
              '&:hover': {
                backgroundColor: '#999999',
              },
            },
            '&::-webkit-scrollbar-track': {
              backgroundColor: '#f5f5f5',
              borderRadius: '4px',
            },
          }}
        >
          <List sx={{
            width: '100%',
            bgcolor: 'background.paper',
          }}>
            {series.length > 0 ? (
              series.map((item, index) => (
                <React.Fragment key={index}>
                  <ListItemButton
                    component="li"
                    selected={selectedSeries === index}
                    onClick={() => setSelectedSeries(index)}
                    sx={{
                      cursor: 'pointer',
                      '&:hover': {
                        backgroundColor: 'rgba(0, 0, 0, 0.04)',
                      },
                      '&.Mui-selected': {
                        backgroundColor: 'rgba(0, 0, 0, 0.08)',
                        '&:hover': {
                          backgroundColor: 'rgba(0, 0, 0, 0.12)',
                        },
                      },
                      py: 1,
                    }}
                  >
                    <ListItemText
                      primary={
                        <Typography
                          sx={{
                            fontFamily: '"Century Gothic", sans-serif',
                            fontSize: '14px',
                            color: '#333333',
                          }}
                        >
                          {item.name}
                        </Typography>
                      }
                      secondary={
                        <Typography
                          sx={{
                            fontFamily: '"Century Gothic", sans-serif',
                            fontSize: '12px',
                            color: '#666666',
                          }}
                        >
                          {item.visible ? 'Visible' : 'Hidden'}
                        </Typography>
                      }
                    />
                  </ListItemButton>
                  <Divider />
                </React.Fragment>
              ))
            ) : (
              <ListItem>
                <ListItemText
                  primary={
                    <Typography
                      sx={{
                        fontFamily: '"Century Gothic", sans-serif',
                        fontSize: '14px',
                        color: '#666666',
                        textAlign: 'center',
                      }}
                    >
                      No series available
                    </Typography>
                  }
                />
              </ListItem>
            )}
          </List>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2, justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              onClick={() => selectedSeries !== null && setShowDeleteConfirm(true)}
              disabled={selectedSeries === null}
              startIcon={<DeleteIcon />}
              sx={{
                color: '#dc3545',
                borderColor: '#dc3545',
                textTransform: 'none',
                fontFamily: '"Century Gothic", sans-serif',
                '&:hover': {
                  backgroundColor: 'rgba(220, 53, 69, 0.04)',
                  borderColor: '#dc3545',
                },
              }}
              variant="outlined"
            >
              Delete
            </Button>
            <Button
              onClick={handleHide}
              disabled={selectedSeries === null}
              startIcon={selectedSeries !== null && series[selectedSeries].visible ? <VisibilityOffIcon /> : <VisibilityIcon />}
              sx={{
                color: 'var(--color-background-accent)',
                borderColor: '#E3E7EA',
                textTransform: 'none',
                fontFamily: '"Century Gothic", sans-serif',
                '&:hover': {
                  borderColor: 'var(--color-background-accent)',
                  backgroundColor: 'rgba(0, 0, 0, 0.04)',
                },
              }}
              variant="outlined"
            >
              {selectedSeries !== null && series[selectedSeries].visible ? 'Hide' : 'Show'}
            </Button>
          </Box>
          <Button
            onClick={() => selectedSeries !== null && onFormat(selectedSeries)}
            disabled={selectedSeries === null}
            startIcon={<FormatPaintIcon />}
            sx={{
              backgroundColor: 'var(--color-background-accent)',
              color: 'white',
              textTransform: 'none',
              fontFamily: '"Century Gothic", sans-serif',
              '&:hover': {
                backgroundColor: 'var(--color-background-accent)',
              },
            }}
            variant="contained"
          >
            Format
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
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
            Delete Series
          </Typography>
          <IconButton
            aria-label="close"
            onClick={() => setShowDeleteConfirm(false)}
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
            Are you sure you want to delete this series?
          </DialogContentText>
        </DialogContent>
        <Divider />
        <DialogActions sx={{ p: 2, justifyContent: 'flex-end' }}>
          <Button
            onClick={() => setShowDeleteConfirm(false)}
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
            onClick={handleDelete}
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
    </>
  );
};

export default ManageSeriesModal;
