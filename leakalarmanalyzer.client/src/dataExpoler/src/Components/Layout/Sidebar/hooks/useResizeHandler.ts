import { useState, useRef, useCallback, useEffect } from 'react';
import type { UseResizeHandlerReturn } from '../types';
import { SIDEBAR_DIMENSIONS, CSS_CLASSES } from '../SidebarConstants';

/**
 * Custom hook for handling sidebar resize functionality
 * 
 * Manages sidebar width state, mouse events for resizing, and cleanup.
 * Includes bounds checking to ensure width stays within min/max limits.
 * 
 * @param open - Whether the sidebar is currently open
 * @returns Object containing resize handler, current width, and sidebar ref
 */
export const useResizeHandler = (open: boolean): UseResizeHandlerReturn => {
  const [width, setWidth] = useState<number>(SIDEBAR_DIMENSIONS.MIN_WIDTH);
  const sidebarRef = useRef<HTMLDivElement | null>(null);

  /**
   * Handles mouse movement during resize operation
   */
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!sidebarRef.current) return;

      const sidebarRect = sidebarRef.current.getBoundingClientRect();
      const newWidth = Math.max(
        SIDEBAR_DIMENSIONS.MIN_WIDTH, 
        Math.min(SIDEBAR_DIMENSIONS.MAX_WIDTH, e.clientX - sidebarRect.left)
      );
      setWidth(newWidth);
    },
    []
  );

  /**
   * Handles mouse up event to complete resize operation
   */
  const handleMouseUp = useCallback(() => {
    document.body.classList.remove(CSS_CLASSES.RESIZING);
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);

  /**
   * Handles mouse down event to start resize operation
   */
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!open || !sidebarRef.current) return;

      e.preventDefault();
      e.stopPropagation();
      
      document.body.classList.add(CSS_CLASSES.RESIZING);
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    },
    [open, handleMouseMove, handleMouseUp]
  );

  /**
   * Update sidebar width in CSS variables and DOM
   */
  useEffect(() => {
    if (sidebarRef.current) {
      const effectiveWidth = open ? width : SIDEBAR_DIMENSIONS.COLLAPSED_WIDTH;
      sidebarRef.current.style.width = `${effectiveWidth}px`;
      
      // Update CSS variable for other components that depend on sidebar width
      document.documentElement.style.setProperty(
        '--sidebar-width', 
        `${effectiveWidth + SIDEBAR_DIMENSIONS.MARGIN_OFFSET}px`
      );
    }
  }, [open, width]);

  /**
   * Cleanup event listeners on unmount
   */
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.classList.remove(CSS_CLASSES.RESIZING);
    };
  }, [handleMouseMove, handleMouseUp]);

  return {
    handleMouseDown,
    width,
    sidebarRef,
  };
}; 