import React from 'react';
import './GridPage.css';
import LeaksGrid from '../../components/LeaksGrid/Ag_grid';


const GridPage: React.FC = () => {
    return (
        <div className="grid-page-container">
            <LeaksGrid />
        </div>
    );
};

export default GridPage;