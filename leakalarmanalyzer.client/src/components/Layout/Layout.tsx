import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Header from '../Header/Header';
import Footer from '../Footer/Footer';
import './Layout.css';
import SupportBot from '../SupportBot/SupportBot';
import Sidebar from '../Sidebar/Sidebar';

const Layout: React.FC = () => {
    const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
    const [sidebarWidth, setSidebarWidth] = useState<number>(324);

    // Layout constants (keep in sync with Sidebar.css margins)
    const SIDEBAR_MARGIN_LEFT = 10;   // .sidebar-container left margin
    const SIDEBAR_MARGIN_RIGHT = 10;  // .sidebar-container right margin
    const MAIN_GAP = 10;              // desired gap between sidebar and main content
    const COLLAPSED_WIDTH = 80;       // collapsed sidebar width from CSS

    const toggleSidebar = () => {
        const newSidebarOpen = !sidebarOpen;
        setSidebarOpen(newSidebarOpen);
        
        // When opening sidebar, use the current width if it's valid, otherwise use default
        if (newSidebarOpen) {
            if (sidebarWidth < 324) {
                setSidebarWidth(324); // Reset to minimum width if too small
            }
            // Keep current width if it's within valid range
        } else {
            // When closing, keep the current width for when it reopens
            // Don't change sidebarWidth here
        }
    };

    const handleSidebarResize = (newWidth: number) => {
        // Always update the width when resizing, regardless of sidebar state
        // This ensures the width is preserved when toggling
        if (newWidth >= 324 && newWidth <= 700) {
            setSidebarWidth(newWidth);
        }
    };

    // Set CSS variables for dynamic width calculation
    React.useEffect(() => {
        const visibleSidebarWidth = sidebarOpen ? sidebarWidth : COLLAPSED_WIDTH;
        const leftOffset = visibleSidebarWidth + SIDEBAR_MARGIN_LEFT + SIDEBAR_MARGIN_RIGHT + MAIN_GAP;
        document.documentElement.style.setProperty('--sidebar-width', `${leftOffset}px`);
    }, [sidebarOpen, sidebarWidth]);

    // Initialize sidebar width on mount
    React.useEffect(() => {
        if (sidebarWidth < 324) {
            setSidebarWidth(324);
        }
    }, []);

    return (
        <div className="layout-container">
            <div className="layout-content-wrapper">
                <Sidebar
                    open={sidebarOpen}
                    toggleSidebar={toggleSidebar}
                    onResize={handleSidebarResize}
                />
                {(() => {
                    const visibleSidebarWidth = sidebarOpen ? sidebarWidth : COLLAPSED_WIDTH;
                    const leftOffset = visibleSidebarWidth + SIDEBAR_MARGIN_LEFT + SIDEBAR_MARGIN_RIGHT + MAIN_GAP;
                    return (
                        <div style={{
                            marginLeft: `${leftOffset}px`,
                            width: `calc(100vw - ${leftOffset}px)`,
                            transition: 'margin-left 0.3s ease-in-out, width 0.3s ease-in-out',
                            display: 'flex',
                            flexDirection: 'column',
                            minHeight: '100vh'
                        }}>
                            <Header />
                            <main className="layout-main-content" style={{ flex: 1 }}>
                                <Outlet />
                            </main>
                            <SupportBot />
                        </div>
                    );
                })()}
            </div>
            <Footer open={sidebarOpen} />
        </div>
    );
};

export default Layout;