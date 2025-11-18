import React from 'react';
import { Box, Typography } from '@mui/material';
import './Footer.css';

interface FooterProps {
    open: boolean;
}

const Footer: React.FC<FooterProps> = ({ open }) => {
    const currentYear = new Date().getFullYear(); // Dynamic year

    return (
        <Box
            component="footer"
            sx={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                height: 44,                
                zIndex: 1000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                px: 3, // Material-UI padding shorthand (24px)
            }}
            className={`footer ${open ? 'expanded' : 'collapsed'}`}
        >
            <Typography
                variant="body2"
                sx={{
                    fontSize: '13px',
                    fontFamily: "'Century Gothic', sans-serif",
                    color: '#212529',
                }}
            >
                Copyright © {currentYear} MidstreamAI LLC. All rights reserved <img
                    src="/usa.png"
                    alt="MidstreamAI Logo"
                    style={{ height: 16, verticalAlign: 'middle' }}
                /> United States
            </Typography>
        </Box>
    );
};

export default Footer;