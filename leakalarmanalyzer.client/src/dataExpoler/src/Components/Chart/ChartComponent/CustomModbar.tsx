import React from 'react';
import './CustomModbar.css';

interface CustomModbarProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onPan: () => void;
  onReset: () => void;
  onFullscreen: () => void;
  onSetZoomMode: () => void;
  activeMode?: 'zoom' | 'pan' | 'fullscreen' | null;
  isFullScreen?: boolean; // New prop to determine if we're in full screen mode
}

const CustomModbar: React.FC<CustomModbarProps> = ({
  onZoomIn,
  onZoomOut,
  onPan,
  onReset,
  onFullscreen,
  onSetZoomMode,
  activeMode = null,
  isFullScreen = false, // Default to false
}) => {
  return (
    <div className="custom-modbar">
      {/* Magnifying Glass Icon - Set Zoom Mode */}
      <button
        className={`modbar-button ${activeMode === 'zoom' ? 'active' : ''}`}
        onClick={onSetZoomMode}
        data-tooltip="Zoom Mode"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.35-4.35"></path>
        </svg>
      </button>
      
      <div className="modbar-divider"></div>
      
      {/* Target/Crosshair Icon - Pan */}
      <button
        className={`modbar-button ${activeMode === 'pan' ? 'active' : ''}`}
        onClick={onPan}
        data-tooltip="Pan Mode"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10"></circle>
          <circle cx="12" cy="12" r="6"></circle>
          <circle cx="12" cy="12" r="2"></circle>
        </svg>
      </button>
      
      <div className="modbar-divider"></div>
      
      {/* Plus Sign Icon - Zoom In */}
      <button
        className="modbar-button"
        onClick={onZoomIn}
        data-tooltip="Zoom In"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      </button>
      
      <div className="modbar-divider"></div>
      
      {/* Minus Sign Icon - Zoom Out */}
      <button
        className="modbar-button"
        onClick={onZoomOut}
        data-tooltip="Zoom Out"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
      </button>
      
      <div className="modbar-divider"></div>
      
      {/* Four-Directional Arrow Icon - Reset */}
      <button
        className="modbar-button"
        onClick={onReset}
        data-tooltip="Reset View"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path>
          <path d="M21 3v5h-5"></path>
          <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path>
          <path d="M3 21v-5h5"></path>
        </svg>
      </button>
      
      {/* Only show full screen button when NOT in full screen mode */}
      {!isFullScreen && (
        <>
          <div className="modbar-divider"></div>
          
          {/* Expand/Fullscreen Icon - Fullscreen */}
          <button
            className={`modbar-button ${activeMode === 'fullscreen' ? 'active' : ''}`}
            onClick={onFullscreen}
            data-tooltip="Fullscreen View"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M8 3H5a2 2 0 0 0-2 2v3"></path>
              <path d="M21 8V5a2 2 0 0 0-2-2h-3"></path>
              <path d="M3 16v3a2 2 0 0 0 2 2h3"></path>
              <path d="M16 21h3a2 2 0 0 0 2-2v-3"></path>
            </svg>
          </button>
        </>
      )}
    </div>
  );
};

export default CustomModbar; 