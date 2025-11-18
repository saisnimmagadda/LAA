import { useState, useCallback } from 'react';
import type { YAxisGroup } from '../SplitAxisModal/SplitAxisModal';
import type { PlotTrace } from './types';

export function useYAxisGroups({
  traces,
  currentTab,
  setTabs,
  chartId,
  customizationSettings,
  baseLayout
}: {
  traces: PlotTrace[];
  currentTab: number;
  setTabs: React.Dispatch<React.SetStateAction<any[]>>;
  chartId: 'primary' | 'secondary' | 'tertiary' | 'quaternary';
  customizationSettings: any;
  baseLayout: Partial<Plotly.Layout>;
}) {
  const [yAxisGroups, setYAxisGroups] = useState<YAxisGroup[]>([
    { id: 'Values', traces: traces.map(t => t.name || ''), position: 'left' },
  ]);

  const applySplitAxis = useCallback((groups: YAxisGroup[]) => {
    setYAxisGroups(groups);
    setTabs(prevTabs =>
      prevTabs.map((tab, index) => {
        if (index !== currentTab) return tab;
        const newLayout =
          chartId === 'primary'
            ? { ...tab.layout }
            : chartId === 'secondary'
            ? { ...tab.secondaryLayout }
            : chartId === 'tertiary'
            ? { ...tab.tertiaryLayout }
            : { ...tab.quaternaryLayout };

        const currentTraces =
          (chartId === 'primary'
            ? tab.traces
            : chartId === 'secondary'
            ? tab.secondaryTraces
            : chartId === 'tertiary'
            ? tab.tertiaryTraces
            : tab.quaternaryTraces) || [];

        const newTraces = [...currentTraces];
        newTraces.forEach(trace => delete trace.yaxis);

        groups.forEach((group, idx) => {
          const yAxisKey = idx === 0 ? 'yaxis' : `yaxis${idx + 1}`;
          (newLayout as any)[yAxisKey] = {
            ...baseLayout.yaxis,
            title: {
              text: group.id,
              font: {
                family: customizationSettings.fontFamily,
                size: customizationSettings.fontSize,
                color: customizationSettings.deskForegroundMode === 'gradient' 
                  ? customizationSettings.deskForegroundGradient?.start || customizationSettings.deskForeground
                  : customizationSettings.deskForeground,
              },
              standoff: 10,
            },
            side: group.position,
            overlaying: idx > 0 ? 'y' : undefined,
            position: group.position === 'left' ? 0 : 1,
            gridcolor: customizationSettings.graphForegroundMode === 'gradient'
              ? customizationSettings.graphForegroundGradient?.start || customizationSettings.graphForeground
              : customizationSettings.graphForeground,
            tickfont: {
              family: customizationSettings.fontFamily,
              size: customizationSettings.fontSize,
              color: customizationSettings.deskForegroundMode === 'gradient' 
                ? customizationSettings.deskForegroundGradient?.start || customizationSettings.deskForeground
                : customizationSettings.deskForeground,
            },
          };
          group.traces.forEach((traceName: string) => {
            const foundTrace = newTraces.find(t => t.name === traceName);
            if (foundTrace) foundTrace.yaxis = yAxisKey.replace('yaxis', 'y');
          });
        });

        const unassignedTraces = newTraces.filter(t => !t.yaxis);
        if (unassignedTraces.length > 0) {
          unassignedTraces.forEach(trace => (trace.yaxis = 'y'));
        }

        return chartId === 'primary'
          ? { ...tab, layout: newLayout, traces: newTraces }
          : chartId === 'secondary'
          ? { ...tab, secondaryLayout: newLayout, secondaryTraces: newTraces }
          : chartId === 'tertiary'
          ? { ...tab, tertiaryLayout: newLayout, tertiaryTraces: newTraces }
          : { ...tab, quaternaryLayout: newLayout, quaternaryTraces: newTraces };
      })
    );
  }, [setTabs, currentTab, chartId, customizationSettings, baseLayout]);

  return { yAxisGroups, setYAxisGroups, applySplitAxis };
}
