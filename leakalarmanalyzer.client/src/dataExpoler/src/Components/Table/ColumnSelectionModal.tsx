import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  Box,
  Typography,
  Paper,
  IconButton,
  TextField,
  Button,
  List,
  ListItem,
  ListItemText,
  Chip
} from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';

interface Property {
  name: string;
  type: 'Value' | 'Filtered';
}

interface ColumnSelectionModalProps {
  open: boolean;
  onClose: () => void;
  availableProperties: Property[];
  selectedProperties: Property[];
  onSave: (selectedProperties: Property[]) => void;
  dataType: 'sensors' | 'tankFarmBalance';
}

const ColumnSelectionModal: React.FC<ColumnSelectionModalProps> = ({
  open,
  onClose,
  availableProperties,
  selectedProperties: initialSelectedProperties,
  onSave,
  dataType
}) => {
  const [selectedProperties, setSelectedProperties] = useState<Property[]>([]);
  const [availableProps, setAvailableProps] = useState<Property[]>([]);
  const [searchValue, setSearchValue] = useState('');

  useEffect(() => {
    // Filter out any properties with missing or invalid names
    const validAvailableProperties = availableProperties.filter(prop => prop?.name && typeof prop.name === 'string');
    const validInitialSelected = initialSelectedProperties.filter(prop => prop?.name && typeof prop.name === 'string');

    const filteredAvailableProperties = dataType === 'tankFarmBalance'
      ? validAvailableProperties.filter(prop => prop.type === 'Value')
      : validAvailableProperties;

    const filteredInitialSelected = dataType === 'tankFarmBalance'
      ? validInitialSelected.filter(prop => prop.type === 'Value')
      : validInitialSelected;

    const uniqueFilteredSelected = filteredInitialSelected.filter((item, index, self) =>
      index === self.findIndex((t) => t.name === item.name && t.type === item.type)
    );

    setSelectedProperties(uniqueFilteredSelected);
    setAvailableProps(
      filteredAvailableProperties.filter(prop => 
        !uniqueFilteredSelected.some(selected => selected.name === prop.name)
      )
    );
  }, [open, availableProperties, initialSelectedProperties, dataType]);

  const handleMoveToSelected = (property: Property) => {
    setSelectedProperties([...selectedProperties, property]);
    setAvailableProps(availableProps.filter(p => p.name !== property.name));
  };

  const handleRemoveFromSelected = (property: Property) => {
    setAvailableProps([...availableProps, property]);
    setSelectedProperties(selectedProperties.filter(p => p.name !== property.name));
  };

  const handleSave = () => {
    onSave(selectedProperties);
    onClose();
  };

  const filteredProps = availableProps.filter(prop => 
    prop?.name && prop.name.toLowerCase().includes(searchValue.toLowerCase())
  );

  const getChipStyles = (type: 'Value' | 'Filtered') => ({
    height: 20,
    backgroundColor: '#E4D7FF', // Changed Value chip background to white
    color:'#7B3FE4',
    fontSize: '0.75rem',
    border: type === 'Value' ? '1px solid #E0E0E0' : 'none', // Added border for Value chip to make it visible on white background
    borderRadius: '10px' // Updated border radius here
  });

  return (
    <Dialog 
      open={open} 
      onClose={onClose}
      maxWidth={false}
      fullWidth
      PaperProps={{
        sx: {
          width: { xs: '90%', sm: '85%', md: '75%', lg: '65%' },
          maxWidth: '900px',
          margin: { xs: '16px', sm: '24px', md: '32px' },
          borderRadius: '12px',
          overflow: 'hidden',
          maxHeight: '90vh',
          fontFamily: '"Century Gothic", sans-serif',
          fontSize: '13px'
        }
      }}
    >
      <DialogTitle 
        sx={{ 
          borderBottom: '1px solid #e0e0e0',
          padding: { xs: '12px', sm: '16px 24px' },
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <Typography 
          component="div"
          sx={{ 
            fontFamily: '"Century Gothic", sans-serif',
            fontSize: '13px',
            fontWeight: 600
          }}
        >
          Column Selection
        </Typography>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>

      <Box sx={{ 
        p: { xs: 2, sm: 2, md: 3 },
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        maxHeight: 'calc(90vh - 120px)',
        overflow: 'hidden'
      }}>
        <TextField
          placeholder="Search properties..."
          size="small"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          sx={{ 
            mb: 3,
            width: { xs: '100%', md: '48%' },
            '& .MuiInputBase-root': {
              fontFamily: '"Century Gothic", sans-serif',
              fontSize: '13px'
            }
          }}
          InputProps={{
            startAdornment: <SearchIcon sx={{ color: 'text.secondary', mr: 1 }} />,
          }}
        />

        <Box 
          display="flex" 
          gap={2} 
          sx={{ 
            flexDirection: { xs: 'column', md: 'row' },
            flex: 1,
            overflow: 'hidden'
          }}
        >
          {/* Available Properties */}
          <Box sx={{ flex: 1, width: '100%', minHeight: 0 }}>
            <Typography 
              variant="subtitle2" 
              sx={{ 
                mb: 1,                 
                fontFamily: '"Century Gothic", sans-serif',
                fontSize: '13px',
                textAlign: 'center'
              }}
            >
              Available Properties
            </Typography>
            <Paper 
              variant="outlined" 
              sx={{ 
                height: { xs: '250px', sm: '280px', md: '320px' },
                overflow: 'auto',
                borderRadius: '12px',
                backgroundColor: '#F8F9FA',
                borderColor: '#E0E0E0',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                fontFamily: '"Century Gothic", sans-serif',
                fontSize: '13px',
                '& .MuiList-root': {
                  padding: '12px',
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(auto-fill, minmax(250px, 1fr))'
                  },
                  gap: '12px',
                  alignItems: 'start'
                },
                '& .MuiListItem-root': {
                  borderBottom: 'none',
                  backgroundColor: '#FFFFFF',
                  borderRadius: '8px',
                  boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.04)',
                  margin: 0,
                  height: '100%',
                  transition: 'all 0.2s ease',
                  fontFamily: '"Century Gothic", sans-serif',
                  fontSize: '13px',
                  '&:hover': {
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                  }
                },
                '& .MuiTypography-root': {
                  fontFamily: '"Century Gothic", sans-serif',
                  fontSize: '13px'
                }
              }}
            >
              <List disablePadding>
                {filteredProps.map((property) => (
                  <ListItem
                    key={property.name}
                    secondaryAction={
                      <IconButton 
                        edge="end" 
                        onClick={() => handleMoveToSelected(property)}
                        size="small"
                        sx={{
                          mr: 1,
                          backgroundColor: 'transparent',
                          '&:hover': {
                            backgroundColor: 'rgba(0, 0, 0, 0.04)'
                          }
                        }}
                      >
                        <ArrowForwardIcon />
                      </IconButton>
                    }
                    sx={{ 
                      py: 0,
                      px: 2,
                      display: 'flex',
                      alignItems: 'center',
                      '&.MuiListItem-root': {
                        paddingTop: 0,
                        paddingBottom: 0
                      }
                    }}
                  >
                    <ListItemText 
                      primary={
                        <Typography sx={{ 
                          fontWeight: 500,
                          fontFamily: '"Century Gothic", sans-serif',
                          fontSize: '13px'
                        }}>
                          {property.name}
                        </Typography>
                      }
                      secondary={
                        <Typography 
                          component="span" 
                          variant="body2"
                          sx={{ display: 'block' }}
                        >
                          <Chip 
                            label={property.type} 
                            size="small"
                            sx={{
                              ...getChipStyles(property.type),
                              mt: 0.5,
                              borderRadius: '10px', // Updated border radius here
                              padding: '4px 8px',
                              fontFamily: '"Century Gothic", sans-serif',
                              fontSize: '13px'
                            }}
                          />
                        </Typography>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            </Paper>
          </Box>

          {/* Selected Properties */}
          <Box sx={{ flex: 1, width: '100%', minHeight: 0 }}>
            <Typography 
              variant="subtitle2" 
              sx={{ 
                mb: 1,                
                fontFamily: '"Century Gothic", sans-serif',
                fontSize: '13px',
                textAlign: 'center'
              }}
            >
              Selected Properties
            </Typography>
            <Paper 
              variant="outlined" 
              sx={{ 
                height: { xs: '250px', sm: '280px', md: '320px' },
                overflow: 'auto',
                borderRadius: '12px',
                backgroundColor: '#F8F9FA',
                borderColor: '#E0E0E0',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                fontFamily: '"Century Gothic", sans-serif',
                fontSize: '13px',
                '& .MuiList-root': {
                  padding: '12px',
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(auto-fill, minmax(250px, 1fr))'
                  },
                  gap: '12px',
                  alignItems: 'start'
                },
                '& .MuiListItem-root': {
                  borderBottom: 'none',
                  backgroundColor: '#FFFFFF',
                  borderRadius: '8px',
                  boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.04)',
                  margin: 0,
                  height: '100%',
                  transition: 'all 0.2s ease',
                  fontFamily: '"Century Gothic", sans-serif',
                  fontSize: '13px',
                  '&:hover': {
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                  }
                },
                '& .MuiTypography-root': {
                  fontFamily: '"Century Gothic", sans-serif',
                  fontSize: '13px'
                }
              }}
            >
              <List disablePadding>
                {selectedProperties.map((property) => (
                  <ListItem
                    key={property.name}
                    secondaryAction={
                      <IconButton 
                        edge="end" 
                        onClick={() => handleRemoveFromSelected(property)}
                        size="small"
                        sx={{
                          mr: 1,
                          backgroundColor: 'transparent',
                          '&:hover': {
                            backgroundColor: 'rgba(0, 0, 0, 0.04)'
                          }
                        }}
                      >
                        <ArrowBackIcon />
                      </IconButton>
                    }
                    sx={{ 
                      py: 0,
                      px: 2,
                      display: 'flex',
                      alignItems: 'center',
                      '&.MuiListItem-root': {
                        paddingTop: 0,
                        paddingBottom: 0
                      }
                    }}
                  >
                    <ListItemText 
                      primary={
                        <Typography sx={{ 
                          fontWeight: 500,
                          fontFamily: '"Century Gothic", sans-serif',
                          fontSize: '13px'
                        }}>
                          {property.name}
                        </Typography>
                      }
                      secondary={
                        <Typography 
                          component="span" 
                          variant="body2"
                          sx={{ display: 'block' }}
                        >
                          <Chip 
                            label={property.type} 
                            size="small"
                            sx={{
                              ...getChipStyles(property.type),
                              mt: 0.5,
                              borderRadius: '10px', // Updated border radius here
                              padding: '4px 8px',
                              fontFamily: '"Century Gothic", sans-serif',
                              fontSize: '13px'
                            }}
                          />
                        </Typography>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            </Paper>
          </Box>
        </Box>

        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'flex-end', 
          gap: 1, 
          mt: 2,
          position: 'sticky',
          bottom: 0,
          backgroundColor: '#fff',
          pt: 2,
          borderTop: '1px solid #e0e0e0',
          zIndex: 1
        }}>
          <Button 
            onClick={onClose} 
            variant="outlined"
            sx={{
              borderColor: '#E0E0E0',
              color: '#666666',
              minWidth: { xs: '80px', sm: '100px' },
              fontFamily: '"Century Gothic", sans-serif',
              fontSize: '13px',
              textTransform: 'none',
              '&:hover': {
                borderColor: '#666666',
                backgroundColor: 'rgba(0,0,0,0.04)'
              }
            }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            variant="contained" 
            color="primary"
            sx={{
              minWidth: { xs: '120px', sm: '140px' },
              boxShadow: '0 2px 4px rgba(25,118,210,0.2)',
              fontFamily: '"Century Gothic", sans-serif',
              fontSize: '13px',
              textTransform: 'none',
              '&:hover': {
                boxShadow: '0 4px 8px rgba(25,118,210,0.3)'
              }
            }}
          >
            Apply
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
};

export default ColumnSelectionModal;