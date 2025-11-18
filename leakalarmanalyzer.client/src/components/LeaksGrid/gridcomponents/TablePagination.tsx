import React from 'react';
import { Box, Button, Typography } from '@mui/material';
import type { PaginationConfig } from '../types';

interface TablePaginationProps extends PaginationConfig {
    totalItems: number;
    onPageChange: (newPage: number) => void;
}

const TablePagination: React.FC<TablePaginationProps> = ({
    page,
    rowsPerPage,
    totalItems,
    onPageChange
}) => {
    return (
        <Box
            sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                px: 2,
                py: 1,
                position: 'relative',
                zIndex: 1,
                width: '100%',
                backgroundColor: '#fff',
                borderTop: '1px solid rgb(224, 224, 224)',
                mx: 2,
                mt: 0,
                flexShrink: 0,
                height: '50px'
            }}
        >
            <Typography
                variant="body2"
                sx={{
                    fontSize: '13px',
                    color: '#333',
                    fontFamily: 'Century Gothic'
                }}
            >
                Showing {page * rowsPerPage + 1} to {Math.min((page + 1) * rowsPerPage, totalItems)} of {totalItems} entries
            </Typography>

            <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Button
                    disabled={page === 0}
                    onClick={() => onPageChange(page - 1)}
                    sx={{
                        minWidth: 'auto',
                        textTransform: 'none',
                        fontFamily: 'Century Gothic',
                        fontSize: '11px',
                        color: page === 0 ? 'text.disabled' : 'black',
                        mr: 1,
                        '&:hover': {
                            backgroundColor: '#3e3d45',
                            color: 'white'
                        }
                    }}
                >
                    Previous
                </Button>

                {(() => {
                    const totalPages = Math.ceil(totalItems / rowsPerPage);
                    const pageButtons = [];

                    for (let i = 0; i < totalPages && i < 5; i++) {
                        pageButtons.push(
                            <Button
                                key={i}
                                onClick={() => onPageChange(i)}
                                sx={{
                                    minWidth: '30px',
                                    height: '30px',
                                    mx: 0.5,
                                    fontFamily: 'Century Gothic',
                                    fontSize: '11px',
                                    bgcolor: page === i ? '#3e3d45' : 'transparent',
                                    color: page === i ? 'white' : 'black',
                                    border: 'none',
                                    '&:hover': {
                                        backgroundColor: '#3e3d45',
                                        color: 'white'
                                    }
                                }}
                            >
                                {i + 1}
                            </Button>
                        );
                    }

                    return pageButtons;
                })()}

                <Button
                    disabled={page >= Math.ceil(totalItems / rowsPerPage) - 1}
                    onClick={() => onPageChange(page + 1)}
                    sx={{
                        minWidth: 'auto',
                        textTransform: 'none',
                        fontFamily: 'Century Gothic',
                        fontSize: '11px',
                        color: page >= Math.ceil(totalItems / rowsPerPage) - 1 ? 'text.disabled' : 'black',
                        ml: 1,
                        '&:hover': {
                            backgroundColor: '#3e3d45',
                            color: 'white'
                        }
                    }}
                >
                    Next
                </Button>
            </Box>
        </Box>
    );
};

export default TablePagination; 