import { useState, useEffect, useRef } from 'react';
import type { LeakIncident } from '../types';

export const useTableState = () => {
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(6);
    const [order, setOrder] = useState<'asc' | 'desc'>('asc');
    const [orderBy, setOrderBy] = useState<keyof LeakIncident>('Id');
    const tableContainerRef = useRef<HTMLDivElement>(null);
    const paginationRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const calculateRows = () => {
            if (!tableContainerRef.current) return;

            // Get zoom level
            const zoomLevel = Math.round((window.outerWidth / window.innerWidth) * 100) / 100;
            
            // Base heights adjusted for zoom
            const toolbarHeight = 60;
            const headerHeight = 120;
            const tableHeaderHeight = 48;
            const paginationHeight = 50;
            const margins = 40;

            // Calculate available height considering zoom
            const totalHeight = window.innerHeight;
            const usedSpace = (toolbarHeight + headerHeight + tableHeaderHeight + paginationHeight + margins);
            const availableHeight = Math.max(300, totalHeight - usedSpace);

            // Minimum row height adjusted for zoom
            const minRowHeight = Math.max(40, 53 * zoomLevel);

            // Get actual row height if available
                const firstRow = tableContainerRef.current.querySelector('tbody tr');
            const actualRowHeight = firstRow ? 
                firstRow.getBoundingClientRect().height : 
                minRowHeight;

            // Calculate rows with adjusted minimum
            const calculatedRows = Math.floor(availableHeight / actualRowHeight);
            const newRowsPerPage = Math.min(
                Math.max(3, calculatedRows),
                15 // Reduced maximum rows for better visibility
            );

            if (newRowsPerPage !== rowsPerPage) {
                setRowsPerPage(newRowsPerPage);
                setPage(0);
            }
        };

        // Debounced calculation with longer delay for zoom
        const debouncedCalculate = () => {
            requestAnimationFrame(() => {
                setTimeout(calculateRows, 150);
            });
        };

        const resizeObserver = new ResizeObserver(debouncedCalculate);

        if (tableContainerRef.current) {
            resizeObserver.observe(tableContainerRef.current);
        }

        window.addEventListener('resize', debouncedCalculate);

        // Initial calculation
        calculateRows();

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener('resize', debouncedCalculate);
        };
    }, [rowsPerPage]);

    const handleRequestSort = (property: string | number | symbol) => {
        const isAsc = orderBy === property && order === 'asc';
        setOrder(isAsc ? 'desc' : 'asc');
        setOrderBy(property as keyof LeakIncident);
    };

    const handleChangePage = (newPage: number) => {
        setPage(newPage);
    };

    return {
        page,
        rowsPerPage,
        order,
        orderBy,
        tableContainerRef,
        paginationRef,
        handleRequestSort,
        handleChangePage
    };
}; 