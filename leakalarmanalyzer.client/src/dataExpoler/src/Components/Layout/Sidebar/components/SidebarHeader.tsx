import React from 'react';
import { Box, IconButton, Tooltip } from '@mui/material';
import KeyboardReturnIcon from '@mui/icons-material/KeyboardReturn';
import type { SidebarHeaderProps } from '../types';
import { ASSETS, LOGO_DIMENSIONS, SPACING } from '../SidebarConstants';

/**
 * SidebarHeader component handles the top section of the sidebar
 * 
 * Contains the menu toggle button, logo, and profile icon.
 * Adapts layout based on whether sidebar is expanded or collapsed.
 * 
 * @param props - Component props
 * @returns JSX element
 */
const SidebarHeader: React.FC<SidebarHeaderProps> = React.memo(({ 
  open, 
  onToggle, 
  onProfileClick,
  onBackToGrid 
}) => {
  return (
    <Box className="logo-section">
      <Box 
        sx={{
          display: 'flex',
          alignItems: 'center',
          width: '100%',
          padding: open 
            ? `${SPACING.LOGO_PADDING} ${SPACING.LOGO_PADDING} ${SPACING.LOGO_PADDING_COLLAPSED} ${SPACING.LOGO_PADDING}` 
            : `${SPACING.LOGO_PADDING} ${SPACING.LOGO_PADDING_COLLAPSED}`,
          gap: open ? SPACING.LOGO_GAP : '0',
          flexDirection: open ? 'row' : 'column'
        }}
      >
        {/* Menu Toggle Button */}
        <img
          src={ASSETS.MENU_ICON}
          alt="Toggle sidebar menu"
          onClick={onToggle}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggle();
            }
          }}
          aria-label="Toggle sidebar menu"
          style={{ 
            cursor: 'pointer',
            width: LOGO_DIMENSIONS.MENU_ICON.width,
            height: LOGO_DIMENSIONS.MENU_ICON.height
          }}
        />
        
        {/* Logo */}
        <Box sx={{ 
          flex: 1, 
          display: 'flex', 
          justifyContent: 'center',
          transition: 'all 0.3s ease-in-out',
          margin: open ? '0' : '15px 0'
        }}>
          <img 
            src={ASSETS.LOGO} 
            alt="Midstream AI Logo" 
            style={{ 
              width: open ? LOGO_DIMENSIONS.LOGO_EXPANDED.width : LOGO_DIMENSIONS.LOGO_COLLAPSED.width,
              height: open ? LOGO_DIMENSIONS.LOGO_EXPANDED.height : LOGO_DIMENSIONS.LOGO_COLLAPSED.height,
              transition: 'all 0.3s ease-in-out'
            }}
          />
        </Box>

        {/* Back to Grid Button */}
        {onBackToGrid && (
          <Tooltip title="Back to Grid" placement="bottom">
            <IconButton
              onClick={onBackToGrid}
              size="small"
              sx={{
                color: '#1e2d65',
                opacity: 0.7,
                transition: 'all 0.2s ease-in-out',
                marginLeft: open ? '8px' : '0',
                '&:hover': {
                  opacity: 1,
                  color: '#2d3a7c',
                  backgroundColor: '#D6E4FF',
                  transform: 'scale(1.1)'
                }
              }}
            >
              <KeyboardReturnIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}

      </Box>
    </Box>
  );
});

SidebarHeader.displayName = 'SidebarHeader';

export default SidebarHeader; 