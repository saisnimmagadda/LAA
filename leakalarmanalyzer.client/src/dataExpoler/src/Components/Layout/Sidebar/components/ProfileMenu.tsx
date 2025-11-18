import React from 'react';
import { Menu, MenuItem, Typography, Divider, Box } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import type { ProfileMenuProps } from '../types';
import { MENU_LABELS, CSS_CLASSES } from '../SidebarConstants';

/**
 * ProfileMenu component handles the profile dropdown menu
 * 
 * Shows user profile options and actions like sign out.
 * Positioned relative to the profile icon in the header.
 * 
 * @param props - Component props
 * @returns JSX element
 */
const ProfileMenu: React.FC<ProfileMenuProps> = React.memo(({ 
  anchorEl, 
  open, 
  onClose 
}) => {
  return (
    <Menu
      anchorEl={anchorEl}
      open={open}
      onClose={onClose}
      MenuListProps={{
        sx: {
          padding: 0,
          width: 'auto'
        }
      }}
      slotProps={{
        paper: {
          elevation: 3,
          className: CSS_CLASSES.DROPDOWN_MENU
        }
      }}
      anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      transformOrigin={{ horizontal: 'left', vertical: 'top' }}
    >
      {/* Menu Header */}
      <MenuItem className={CSS_CLASSES.MENU_HEADER}>
        <Typography className={CSS_CLASSES.MENU_TITLE}>
          {MENU_LABELS.ADMIN}
        </Typography>
      </MenuItem>
      
      {/* Divider */}
      <Divider className={CSS_CLASSES.MENU_DIVIDER} />
      
      {/* Sign Out Option */}
      <MenuItem className={CSS_CLASSES.MENU_ITEM}>
        <Box className={CSS_CLASSES.MENU_CONTENT}>
          <LogoutIcon />
          <Typography className={CSS_CLASSES.MENU_TEXT_NAVBAR}>
            {MENU_LABELS.SIGN_OUT}
          </Typography>
        </Box>
      </MenuItem>
    </Menu>
  );
});

ProfileMenu.displayName = 'ProfileMenu';

export default ProfileMenu; 