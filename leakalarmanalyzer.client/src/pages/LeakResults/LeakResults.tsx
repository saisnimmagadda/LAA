import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './LeakResults.css';
import type { LeakResponse } from '../../components/LeaksGrid/types';
const columnOrder = ['OperationId', 'EventType', 'EventMilePost', 'Overlap','Normalize','CausalityScore','WaveSpeed','Lk','Propagation (sec)','Memory Time (sec)','DialatedWindowStartTime','DialatedWindowEndTime','ImpactEndTime','Magnitude'];
const LeakResults: React.FC = () => {
    console.log('LeakResults component rendered');
    const location = useLocation();
    const navigate = useNavigate();
    const [analysisData, setAnalysisData] = useState<LeakResponse | null>(null);

    useEffect(() => {
        console.log('Location state:', location.state);
        if (location.state?.analysisData) {
            setAnalysisData(location.state.analysisData);
        } else {
            // If no data, redirect back to grid
            navigate('/grid');
        }
    }, [location.state, navigate]);

    if (!analysisData) {
        return <div>Loading...</div>;
    }

    return (
        <div className="analysis-results">
            <div className="header">
                <h1>Analysis Results</h1>
                <button 
                    className="back-button"
                    onClick={() => navigate('/grid')}
                >
                    ← Back to Grid
                </button>
            </div>

            <div className="results-container">
                {/* Leak Info Section */}
                <div className="result-section">
                    <h2>Leak Information</h2>
                    <div className="content-box">
                        <pre className="leak-info-text">{analysisData.leakInfo}</pre>
                    </div>
                </div>

                {/* Leak Result Section */}
                <div className="result-section">
                    <h2>Leak Analysis Result</h2>
                    <div className="content-box">
                        <pre className="leak-result-text">{analysisData.leakResult}</pre>
                    </div>
                </div>

                {/* Causality Table Section */}
                <div className="result-section">
                    <h2>Causality Analysis Table</h2>
                    <div className="content-box">
                        {analysisData.causalityTable && analysisData.causalityTable.length > 0 ? (
                            <div className="table-container">
                                <table className="causality-table">
                                    {/* <thead>
                                        <tr>
                                            {Object.keys(analysisData.causalityTable[0]).map((header) => (
                                                <th key={header}>{header}</th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {analysisData.causalityTable.map((row, index) => (
                                            <tr key={index}>
                                                {Object.values(row).map((value, cellIndex) => (
                                                    <td key={cellIndex}>{String(value)}</td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody> */}
                                    <thead>
                                        <tr>
                                        {columnOrder.map((header) => (
                                            <th key={header}>{header}</th>
                                        ))}
                                        </tr>
                                    </thead>

                                    <tbody>
                                    {analysisData.causalityTable.map((row, index) => (
                                        <tr key={index}>
                                            {columnOrder.map((header) => (
                                                 <td key={header}>{String(row[header] || '')}</td>
                                            ))}
                                        </tr>
                                    ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p>No causality data available</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default LeakResults;