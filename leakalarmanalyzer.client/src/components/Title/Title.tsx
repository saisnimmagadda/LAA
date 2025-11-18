import React from 'react';
import { Typography } from '@mui/material';
import './Title.css'; // Import the CSS file

const TitleComponent: React.FC = () => {
  return (
    <div className="titles-container">
       <Typography  className="title-text">
        Leak Alarms Analysis
      </Typography> 
      
    </div>
  );
};

export default TitleComponent; 