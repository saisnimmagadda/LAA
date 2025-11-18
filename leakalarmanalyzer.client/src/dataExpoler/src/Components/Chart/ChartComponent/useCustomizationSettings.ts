import { useState } from 'react';
import type { PlotTrace } from './types';

export function useCustomizationSettings(
    layout: Partial<Plotly.Layout>,
    traces: PlotTrace[],
    showMarkers: boolean,
    rangeSliderVisible: boolean
) {
    const [customizationSettings, setCustomizationSettings] = useState({
        mainTitle:
            typeof layout.title === 'string' ? layout.title : layout.title?.text || '',
        subTitle: '',
        viewingStyle: 'color' as 'color' | 'monochrome',
        gridLines: 'both' as 'both' | 'x' | 'y' | 'none',
        fontStyle: 'medium' as 'small' | 'medium' | 'large',
        backgroundColor: String(layout.paper_bgcolor || '#ffffff'),
        fontFamily: layout.font?.family || 'Century Gothic',
        fontSize: layout.font?.size || 12,
        enableMarkers: showMarkers,
        lineWidth: traces[0]?.line?.width || 2,
        showRangeSlider: rangeSliderVisible,
        deskForeground: String(layout.font?.color || '#000000'),
        graphForeground: String(layout.xaxis?.gridcolor || '#e5ecf6'),
        graphBackground: String(layout.plot_bgcolor || '#ffffff'),
        deskForegroundGradient: { start: '#000000', end: '#ffffff' },
        graphForegroundGradient: { start: '#000000', end: '#666666' },
        graphBackgroundGradient: { start: '#ffffff', end: '#f5f5f5' },
        deskForegroundMode: 'solid' as 'solid' | 'gradient',
        graphForegroundMode: 'solid' as 'solid' | 'gradient',
        graphBackgroundMode: 'solid' as 'solid' | 'gradient',
        quickStyle: 'light' as 'light' | 'medium' | 'dark',
        quickStyleOption: 'inset' as 'inset' | 'line' | 'noBorder',
        plotStyles: traces.reduce((acc: { [traceName: string]: string }, trace: PlotTrace) => {
            acc[trace.name || `Trace_${Object.keys(acc).length + 1}`] = 'Line';
            return acc;
        }, {}),
        lineTypes: traces.reduce((acc: { [traceName: string]: string }, trace: PlotTrace) => {
            acc[trace.name || `Trace_${Object.keys(acc).length + 1}`] = 'solid';
            return acc;
        }, {}),
        pointTypes: traces.reduce((acc: { [traceName: string]: string }, trace: PlotTrace) => {
            acc[trace.name || `Trace_${Object.keys(acc).length + 1}`] = 'circle';
            return acc;
        }, {}),
        isBold: false,
        isItalic: false,
        isUnderline: false,
    });
    return [customizationSettings, setCustomizationSettings] as const;
}
