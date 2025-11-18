/**
 * Constants for Sidebar component configuration and styling
 */

// Sidebar dimensions
export const SIDEBAR_DIMENSIONS = {
  MIN_WIDTH: 324,
  MAX_WIDTH: 630,
  COLLAPSED_WIDTH: 80,
  MARGIN_OFFSET: 25,
} as const;

// Animation timings
export const ANIMATION_TIMINGS = {
  SIDEBAR_TRANSITION: 300,
  TREE_LABEL_DELAY: 500,
} as const;

// Spacing values
export const SPACING = {
  LOGO_PADDING: '15px',
  LOGO_PADDING_COLLAPSED: '5px',
  LOGO_GAP: '15px',
  DIVIDER_MARGIN: '0 15px 20px',
  DIVIDER_HEIGHT: '2px',
} as const;

// Logo dimensions
export const LOGO_DIMENSIONS = {
  MENU_ICON: { width: '28px', height: '28px' },
  LOGO_EXPANDED: { width: '150px', height: '70px' },
  LOGO_COLLAPSED: { width: '45px', height: '45px' },
  PROFILE_ICON: { width: '28px', height: '28px' },
} as const;

// API endpoints
export const API_ENDPOINTS = {
  FORMULAS: '/api/Formula/get-formulas',
  DELETE_FORMULA: '/api/Formula/delete-formula',
  DB_TABLE_DATA: '/api/DataTable/data',
} as const;

// Event names
export const EVENTS = {
  FILE_UPLOAD_SUCCESS: 'fileUploadSuccess',
} as const;

// Menu labels
export const MENU_LABELS = {
  ADMIN: 'Admin',
  SIGN_OUT: 'Sign Out',
  VIEW_TABLE: 'View Table',
  CREATE_FORMULA: 'Create Formula',
  EDIT_FORMULA: 'Edit Formula',
  DELETE_FORMULA: 'Delete Formula',
} as const;

// Tree node names
export const TREE_NODES = {
  CALCULATED_DATA: '',
  SAVED_CHART: '',
  TANK_FARM_BALANCE: 'Tank Farm Balance',
  TANKS_BALANCE: 'Tanks Balance',
} as const;

// THROPT scenario nodes that should have context menu
export const THROPT_SCENARIO_NODES = [
  'Baseline',
  'Optimized', 
  'RawThresholdData',
  'What-If'
] as const;

// Component CSS classes
export const CSS_CLASSES = {
  SIDEBAR_DRAWER: 'sidebar-drawer',
  EXPANDED: 'expanded',
  COLLAPSED: 'collapsed',
  SIDEBAR_CONTAINER: 'sidebar-container',
  LOGO_SECTION: 'logo-section',
  TREE_SECTION: 'tree-section',
  RESIZE_HANDLE: 'resize-handle',
  RESIZING: 'resizing',
  DROPDOWN_MENU: 'dropdown-menu',
  MENU_HEADER: 'menu-header',
  MENU_TITLE: 'menu-title',
  MENU_DIVIDER: 'menu-divider',
  MENU_ITEM: 'menu-item',
  MENU_CONTENT: 'menu-content',
  MENU_TEXT_NAVBAR: 'menu-text-navbar',
} as const;

// Asset paths
export const ASSETS = {
  MENU_ICON: '/menu.png',
  LOGO: '/Midstream AI _ Logo.svg',
  PROFILE_IMAGE: '/png-transparent-user-profile.png',
} as const;

// Data types
export const DATA_TYPES = {
  TANK_FARM_BALANCE: 'tankFarmBalance',
  SENSORS: 'sensors',
} as const;

// Drag and drop types
export const DND_TYPES = {
  TREE_ITEM: 'tree-item',
} as const;

// Icon sizes
export const ICON_SIZES = {
  SMALL: 'small' as const,
  MEDIUM: 20,
} as const;

// Dialog dimensions
export const DIALOG_DIMENSIONS = {
  MAX_WIDTH: 'md' as const,
  TABLE_HEIGHT: '80vh',
} as const; 