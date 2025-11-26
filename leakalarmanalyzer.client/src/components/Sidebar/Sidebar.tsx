import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Drawer, Divider, Box } from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import './Sidebar.css'
 
interface SidebarProps {
  open: boolean;
  toggleSidebar: () => void;
  onResize: (newWidth: number) => void;
}
 
const Sidebar: React.FC<SidebarProps> = ({ open, toggleSidebar, onResize }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(324);
  const minWidth = 324;
  const maxWidth = 700;
 
  // State to manage the collapse of the sub-menu
  const [isSubMenuOpen, setSubMenuOpen] = useState<boolean>(true); // Set to true by default
 
  // Set submenu open when on grid page
  useEffect(() => {
    if (location.pathname === '/grid') {
      setSubMenuOpen(true);
    }
  }, [location.pathname]);
 
  // Sync sidebar width with open state
  useEffect(() => {
    if (sidebarRef.current) {
      sidebarRef.current.style.width = open ? `${width}px` : '80px';
      // Don't set CSS variable here - let Layout component handle it
    }
  }, [open, width]);
 
  // Resize handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!open || !sidebarRef.current) return;
 
    e.preventDefault();
    e.stopPropagation();
    document.body.classList.add('resizing');
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };
 
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!sidebarRef.current) return;
 
      const sidebarRect = sidebarRef.current.getBoundingClientRect();
      const newWidth = Math.max(minWidth, Math.min(maxWidth, e.clientX - sidebarRect.left));
      setWidth(newWidth);
      onResize(newWidth);
    },
    [minWidth, maxWidth, onResize]
  );
 
  const handleMouseUp = useCallback(() => {
    document.body.classList.remove('resizing');
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseMove]);
 
  // Toggle sidebar
  const handleToggleSidebar = useCallback(() => {
    if (sidebarRef.current) {
      sidebarRef.current.style.transition = 'width 0.3s ease-in-out';
    }
    toggleSidebar();
    setTimeout(() => {
      if (sidebarRef.current) {
        sidebarRef.current.style.transition = '';
      }
    }, 300);
  }, [toggleSidebar]);
 
  // Toggle sub-menu
  const toggleSubMenu = () => {
    setSubMenuOpen(!isSubMenuOpen);
  };
 
  // Handle navigation
  const handleNavigation = (path: string, title?: string) => {
    if (title) {
      // let header pick this up from location state
      navigate(path, { state: { title } });
    } else {
      navigate(path);
    }
  };
 
  return (
    <Drawer
      variant="permanent"
      className={`sidebar-drawer ${open ? 'expanded' : 'collapsed'}`}
      sx={{ '& .MuiDrawer-paper': { border: 'none', overflow: 'visible' } }}
    >
      <Box
        ref={sidebarRef}
        className={`sidebar-container ${!open ? 'collapsed' : ''}`}
      >
        {/* Header Section - Same as data explorer sidebar */}
        <Box className="logo-section">
          <svg
            className="menu-icon"
            onClick={handleToggleSidebar}
            style={{ cursor: 'pointer', width: '36px', height: '36px' }}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M3 10H21M3 14H21M3 18H21"
              stroke="#1e2d65"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <img
            src={open ? "/Midstream AI _ Logo.svg" : "/Midstream AI _ Logo Icon.svg"}
            alt="Midstream AI Logo"
            className="logo"
            style={{
              backgroundColor: 'none',
              padding: '10px',
              borderRadius: '8px'
            }}
          />
        </Box>
 
        <Divider className="divider" />
 
        {/* Navigation Section - Same styling as data explorer sidebar */}
        <Box className="sidebar-content">
          <ul className="sidebar-nav nav flex-column">
            <li className="nav-item">
              <a className="nav-link d-flex align-items-center ms-0 gap-2" onClick={toggleSubMenu}>
                <img width="20" height="20" src="/icons8-electrical-threshold-50.png" className="Iconss" alt="Icon" />
                <span className="texticon flex-grow-1">Leak Alarms Analyzer</span>
                <i className={`bi bi-chevron-${isSubMenuOpen ? 'up' : 'down'}`} style={{ color: 'green' }}></i>
              </a>
 
              {isSubMenuOpen && (
                <ul className="nav-content">
                  <li>
                    <a
                      className={`nav-link ms-1 ${location.pathname === '/grid' ? 'active' : ''}`}
                      href="#"
                      onClick={() => handleNavigation('/grid', 'Leak Alarms Analysis')}
                    >
                      <i className="bi bi-circle"></i> Leak Alarms Analysis
                    </a>
                  </li>
                </ul>
              )}
            </li>
          </ul>
        </Box>
 
        {/* Resize Handle - Same as data explorer sidebar */}
        {open && <div className="resize-handle" onMouseDown={handleMouseDown} />}
      </Box>
    </Drawer>
 
  );
};
 
export default Sidebar;