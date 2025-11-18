/**
 * Barrel export file for Sidebar component and related utilities
 */

// Main component
export { default as Sidebar } from './Sidebar';

// Sub-components
export { default as SidebarHeader } from './components/SidebarHeader';
export { default as ProfileMenu } from './components/ProfileMenu';
export { default as TreeManager } from './components/TreeManager';
export { default as ContextMenuManager } from './components/ContextMenuManager';

// Hooks
export { useResizeHandler } from './hooks/useResizeHandler';
export { useSidebarState } from './hooks/useSidebarState';

// Types
export type * from './types';

// Constants
export * from './SidebarConstants'; 