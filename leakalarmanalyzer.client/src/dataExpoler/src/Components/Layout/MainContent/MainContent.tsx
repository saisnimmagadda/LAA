import React, { useEffect, useRef} from 'react';
import { Box } from '@mui/material';
import './MainContent.css';
import TabComponent from '../../Tab/TabComponent';
import type { TabComponentHandle } from '../../Tab/TabComponent';
import type { MainContentProps } from './types';

/**
 * MainContent component - Main content area with TabComponent
 * 
 * Simplified component that focuses on displaying the TabComponent.
 * Form handling has been moved to auto-initialization in App.tsx.
 * 
 * @param props - MainContent component props
 * @returns JSX.Element
 */
const MainContent: React.FC<MainContentProps> = React.memo(({ open, setOpenTableInTabRef, setTabComponentRef, model = '', dataSource = 'parquet', trendsData }) => {
    const tabComponentRef = useRef<TabComponentHandle>(null);

    /**
     * Exposes the tabComponentRef to the parent component
     */
    useEffect(() => {
        if (setTabComponentRef) {
            setTabComponentRef(tabComponentRef);
        }
    }, [setTabComponentRef]);

    /**
     * Exposes the openTableInTab function to the parent component
     */
    useEffect(() => {
        if (setOpenTableInTabRef && tabComponentRef.current?.openTableInTab) {
            setOpenTableInTabRef(tabComponentRef.current.openTableInTab);
        }
    }, [setOpenTableInTabRef]);

    return (
        <Box className={`main-content ${open ? 'open' : 'closed'}`} p={3}>
            {/* Tab Component - Now the main focus of the page */}
            <Box className="content-box">
                <TabComponent
                    model={model}
                    dataSource={dataSource}
                    ref={tabComponentRef}
                    sidebarOpen={open}
                    chartHeaderData={trendsData ? {
                        model: trendsData.model || model,
                        vbs: trendsData.vbs || '',
                        avgPeriod: trendsData.vbsAvgPeriod || '',
                        startTime: trendsData.startTime || new Date().toISOString(),
                        endTime: trendsData.endTime || new Date().toISOString()
                    } : undefined}
                />
            </Box>           
        </Box>
    );
});

export default MainContent;
