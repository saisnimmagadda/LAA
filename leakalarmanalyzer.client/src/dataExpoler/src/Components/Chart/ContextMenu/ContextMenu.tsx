import React, { useRef, useEffect, useState, JSX } from 'react';
import './ContextMenu.css';

interface ContextMenuProps {
  x: number;
  y: number;
  isOpen: boolean;
  onClose: () => void;
  onOptionSelect: (action: string, ...args: any[]) => void;
  showOverview: boolean;
  rangeSliderVisible: boolean;
  showMarkers: boolean;
  windowLayout?: 'single' | 'dualVertical' | 'dualHorizontal' | 'quadrants';
  onSaveChart?: () => void;
}

interface SeparatorItem {
  type: 'separator';
}

interface ActionItem {
  label: string;
  action: (...args: any[]) => void;
  checkable?: boolean;
  checked?: boolean;
  submenu?: MenuItem[];
}

type MenuItem = SeparatorItem | ActionItem;

const ContextMenu: React.FC<ContextMenuProps> = ({
  x,
  y,
  isOpen,
  onClose,
  onOptionSelect,
  showOverview,
  showMarkers,
  windowLayout = 'single',
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjustedPosition, setAdjustedPosition] = useState({ x, y });
  const [isVisible, setIsVisible] = useState(false);

  // Function to calculate if a submenu should appear above its parent
  const calculateSubmenuPosition = (itemRect: DOMRect) => {
    const viewportHeight = window.innerHeight;
    const submenuHeight = 200; // Approximate height of the submenu
    const spaceBelow = viewportHeight - itemRect.bottom;
    const spaceAbove = itemRect.top;

    return spaceBelow >= submenuHeight 
      ? { top: '0', bottom: 'auto' }
      : spaceAbove > spaceBelow 
        ? { bottom: '0', top: 'auto' }
        : { top: '0', bottom: 'auto' };
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const adjustMenuPosition = () => {
      if (!menuRef.current) return;

      const menu = menuRef.current;
      const menuRect = menu.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let newX = x;
      let newY = y;

      // Keep menu within viewport bounds
      if (x + menuRect.width > viewportWidth) {
        newX = Math.max(10, viewportWidth - menuRect.width - 10);
      }
      if (y + menuRect.height > viewportHeight) {
        newY = Math.max(10, viewportHeight - menuRect.height - 10);
      }

      newX = Math.max(10, Math.min(newX, viewportWidth - menuRect.width - 10));
      newY = Math.max(10, Math.min(newY, viewportHeight - menuRect.height - 10));

      setAdjustedPosition({ x: newX, y: newY });
      // Show menu only after position is calculated
      setIsVisible(true);
    };

    if (isOpen) {
      setIsVisible(false); // Hide menu during calculations
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', adjustMenuPosition);
      // Use RAF to ensure DOM is ready
      requestAnimationFrame(() => {
        requestAnimationFrame(adjustMenuPosition);
      });
    } else {
      setIsVisible(false);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', adjustMenuPosition);
    };
  }, [isOpen, onClose, x, y]);

  if (!isOpen) return null;

  const renderMenuItem = (item: MenuItem): JSX.Element => {
    if ('type' in item && item.type === 'separator') {
      return <div key={crypto.randomUUID()} className="context-menu-separator" />;
    }
  
    const hasSubmenu = 'submenu' in item && Array.isArray(item.submenu) && item.submenu.length > 0;
    const label = 'label' in item ? item.label : '';
  
    return (
      <div
        key={label}
        className={`context-menu-item ${hasSubmenu ? 'has-submenu' : ''} `}
        onClick={() => {
          if (!hasSubmenu && 'action' in item && typeof item.action === 'function') {
            item.action();
            onClose();
          }
        }}
        onMouseEnter={(e) => {
          if (hasSubmenu) {
            const itemRect = e.currentTarget.getBoundingClientRect();
            const submenuPosition = calculateSubmenuPosition(itemRect);
            e.currentTarget.querySelector('.submenu')?.setAttribute(
              'style',
              `
                ${submenuPosition.top !== 'auto' ? `top: ${submenuPosition.top};` : ''}
                ${submenuPosition.bottom !== 'auto' ? `bottom: ${submenuPosition.bottom};` : ''}
                left: ${adjustedPosition.x + (menuRef.current?.offsetWidth || 0) > window.innerWidth ? 'auto' : '100%'};
                right: ${adjustedPosition.x + (menuRef.current?.offsetWidth || 0) > window.innerWidth ? '100%' : 'auto'};
              `
            );
          }
        }}
      >
        <div className="menu-item-content">
          <span>{label}</span>
          {hasSubmenu && <span className="submenu-arrow">▶</span>}
        </div>
        {hasSubmenu && (
          <div className="submenu">
            {item.submenu!.map((subItem, index) => (
              <React.Fragment key={index}>{renderMenuItem(subItem)}</React.Fragment>
            ))}
          </div>
        )}
      </div>
    );
  };

  const menuItems: MenuItem[] = [
    { label: 'Show Overview', action: () => onOptionSelect('overview'), checkable: true, checked: showOverview },
    { label: 'Add Series...', action: () => onOptionSelect('addSeries') },
    { label: 'Manage Series...', action: () => onOptionSelect('manageSeries') },
    { label: 'Customization...', action: () => onOptionSelect('customization') },
    { type: 'separator' },
    { label: 'Save Chart...', action: () => onOptionSelect('saveChart') },
    { type: 'separator' },
    {
      label: 'Window',
      action: () => { },
      submenu: [
        { label: 'Single Window', action: () => onOptionSelect('window', 'single'), checkable: true, checked: windowLayout === 'single' },
        { label: 'Dual Vertical', action: () => onOptionSelect('window', 'dualVertical'), checkable: true, checked: windowLayout === 'dualVertical' },
        { label: 'Dual Horizontal', action: () => onOptionSelect('window', 'dualHorizontal'), checkable: true, checked: windowLayout === 'dualHorizontal' },
        { label: 'Quadrants', action: () => onOptionSelect('window', 'quadrants'), checkable: true, checked: windowLayout === 'quadrants' },
      ],
    },
    // {
    //   label: 'Time Span',
    //   action: () => {},
    //   submenu: [
    //     { label: '1 Hour', action: () => onOptionSelect('timeSpan', '1h') },
    //     { label: '4 Hours', action: () => onOptionSelect('timeSpan', '4h') },
    //     { label: '8 Hours', action: () => onOptionSelect('timeSpan', '8h') },
    //     { label: '24 Hours', action: () => onOptionSelect('timeSpan', '24h') },
    //   ],
    // },
    { type: 'separator' },
    // {
    //   label: 'Viewing Style',
    //   action: () => {},
    //   submenu: [
    //     { label: 'Single', action: () => onOptionSelect('viewStyle', 'single') },
    //     { label: 'Dual Vertical', action: () => onOptionSelect('viewStyle', 'dualVertical') },
    //     { label: 'Dual Horizontal', action: () => onOptionSelect('viewStyle', 'dualHorizontal') },
    //     { label: 'Quadrants', action: () => onOptionSelect('viewStyle', 'quadrants') },
    //   ],
    // },
    {
      label: 'Font Size',
      action: () => { }, // Fixed syntax error here
      submenu: [
        { label: 'Small', action: () => onOptionSelect('fontSize', 'small') },
        { label: 'Medium', action: () => onOptionSelect('fontSize', 'medium') },
        { label: 'Large', action: () => onOptionSelect('fontSize', 'large') },
      ],
    },
    {
      label: 'Grid Options',
      action: () => { },
      submenu: [
        { label: 'Hide Grid Lines', action: () => onOptionSelect('grid', 'hide'), checkable: true },
        { label: 'Thin Grid Lines', action: () => onOptionSelect('grid', 'thin'), checkable: true },
        { label: 'Thick Grid Lines', action: () => onOptionSelect('grid', 'thick'), checkable: true },
        { label: 'Dotted Grid Lines', action: () => onOptionSelect('grid', 'dotted'), checkable: true },
        { label: 'Dashed Grid Lines', action: () => onOptionSelect('grid', 'dashed'), checkable: true },
        { label: 'One Pixel Grid Lines', action: () => onOptionSelect('grid', 'onepixel'), checkable: true },
      ],
    },
    { type: 'separator' },
    { label: 'Data Table', action: () => onOptionSelect('dataTable') },
    { label: 'Split Axis', action: () => onOptionSelect('splitAxis') },
    {
      label: showMarkers ? 'Hide Markers' : 'Show Markers',
      action: () => onOptionSelect(showMarkers ? 'hideMarkers' : 'showMarkers'),
    },
    { type: 'separator' },
    {
      label: 'Export',
      action: () => { },
      submenu: [
        { label: 'Save as PNG', action: () => onOptionSelect('export', 'png') },
        { label: 'Save as JPEG', action: () => onOptionSelect('export', 'jpeg') },
        { label: 'Save as PDF', action: () => onOptionSelect('export', 'pdf') },
        { label: 'Export to Excel', action: () => onOptionSelect('export', 'excel') },
        { label: 'Export to CSV', action: () => onOptionSelect('export', 'csv') },
      ],
    },
  ];

  return (
    <div
      ref={menuRef}
      className={`context-menu ${isVisible ? 'visible' : ''}`}
      style={{ 
        position: 'fixed', 
        top: adjustedPosition.y, 
        left: adjustedPosition.x,
      }}
    >
      {menuItems.map((item, index) => (
        <React.Fragment key={index}>{renderMenuItem(item)}</React.Fragment>
      ))}
    </div>
  );
};

export default ContextMenu;