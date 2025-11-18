import React from 'react';
import { Backdrop, CircularProgress } from '@mui/material';

interface LoadingOverlayProps {
    isOpen: boolean;
    message?: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ 
    isOpen, 
    message = 'Loading...'
}) => {
    return (
        <Backdrop
            open={isOpen}
            sx={{
                color: '#66D676',
                zIndex: (theme) => theme.zIndex.drawer + 1,
                backgroundColor: 'transparent',
                display: 'flex',
                flexDirection: 'column',
                gap: 2
            }}
        >
            <CircularProgress
                color="inherit"
                size={40}
                thickness={4}
            />
            <div style={{
                fontFamily: 'Century Gothic, sans-serif',
                fontSize: '14px',
                color: '#3e3d45',
                backgroundColor: 'white',
                padding: '8px 16px',
                borderRadius: '4px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
            }}>
                {message}
            </div>
        </Backdrop>
    );
};

export default LoadingOverlay;