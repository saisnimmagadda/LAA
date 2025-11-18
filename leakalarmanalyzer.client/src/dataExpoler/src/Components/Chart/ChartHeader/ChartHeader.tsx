import React from 'react';
import './ChartHeader.css';

interface ChartHeaderProps {
  model: string;
  vbs: string;
  avgPeriod: string;
  startTime: string;
  endTime: string;
}

const ChartHeader: React.FC<ChartHeaderProps> = ({
  model,
  vbs,
  avgPeriod,
  startTime,
  endTime,
}) => {
  const formatDateTime = (dateTimeStr: string) => {
    try {
      const date = new Date(dateTimeStr);
      return date.toLocaleString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch (error) {
      return dateTimeStr;
    }
  };

  return (
    <div className="chart-header-container">
      <div className="chart-header-inline-info">
        <span className="info-text">
          {model || 'N/A'} | {vbs || 'N/A'} | {avgPeriod || 'N/A'} | {startTime ? formatDateTime(startTime) : 'N/A'} | {endTime ? formatDateTime(endTime) : 'N/A'}
        </span>
      </div>
    </div>
  );
};

export default ChartHeader;
