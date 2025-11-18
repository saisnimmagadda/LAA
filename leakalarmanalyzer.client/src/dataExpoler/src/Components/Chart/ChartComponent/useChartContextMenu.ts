import { useState, useCallback } from 'react';
export interface ContextMenuState {
  isOpen: boolean;
  x: number;
  y: number;
}

export function useChartContextMenu({
  currentTab,
  setTabs,
  chartId,
  customizationSettings,
  setCustomizationSettings,
  baseLayout,
  handleShowMarkers,
  handleHideMarkers,
  onOptionSelect,
  handleApplyCustomization,
  modalsRef,
  setIsTableOpen,
  setIsCustomizationOpen,
  traces,
  showOverview,
  setShowOverview
}: any) {
  // Helper function to get color based on mode (solid or gradient)
  const getColorByMode = (colorKey: string): string => {
    const mode = customizationSettings[`${colorKey}Mode`];
    if (mode === 'gradient') {
      const gradient = customizationSettings[`${colorKey}Gradient`];
      if (gradient && gradient.start && gradient.end) {
        return gradient.start;
      }
    }
    return customizationSettings[colorKey] || '#000000';
  };

  const getDeskForegroundColor = () => getColorByMode('deskForeground');
  const getGraphForegroundColor = () => getColorByMode('graphForeground');
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    isOpen: false,
    x: 0,
    y: 0,
  });

  const handleContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setContextMenu({ isOpen: true, x: e.clientX, y: e.clientY });
  }, []);

  const handleContextMenuSelect = useCallback(
    (option: string, ...args: any[]) => {
      switch (option) {
        case 'overview':
          setShowOverview((prev: boolean) => !prev);
          setTabs((prevTabs: any) =>
            prevTabs.map((tab: any, index: number) =>
              index === currentTab
                ? chartId === 'primary'
                  ? {
                      ...tab,
                      layout: {
                        ...tab.layout,
                        margin: { l: 80, r: 60, t: 60, b: 40 },
                        legend: {
                          ...baseLayout.legend,
                          y: -0.2,
                          yanchor: 'top',
                          font: {
                            family: customizationSettings.fontFamily,
                            size: customizationSettings.fontSize,
                            color: getDeskForegroundColor(),
                          },
                        },
                      },
                    }
                  : chartId === 'secondary'
                  ? {
                      ...tab,
                      secondaryLayout: {
                        ...tab.secondaryLayout,
                        margin: { l: 80, r: 60, t: 60, b: 40 },
                        legend: {
                          ...baseLayout.legend,
                          y: -0.2,
                          yanchor: 'top',
                          font: {
                            family: customizationSettings.fontFamily,
                            size: customizationSettings.fontSize,
                            color: getDeskForegroundColor(),
                          },
                        },
                      },
                    }
                  : chartId === 'tertiary'
                  ? {
                      ...tab,
                      tertiaryLayout: {
                        ...tab.tertiaryLayout,
                        margin: { l: 80, r: 60, t: 60, b: 40 },
                        legend: {
                          ...baseLayout.legend,
                          y: -0.2,
                          yanchor: 'top',
                          font: {
                            family: customizationSettings.fontFamily,
                            size: customizationSettings.fontSize,
                            color: getDeskForegroundColor(),
                          },
                        },
                      },
                    }
                  : {
                      ...tab,
                      quaternaryLayout: {
                        ...tab.quaternaryLayout,
                        margin: { l: 80, r: 60, t: 60, b: 40 },
                        legend: {
                          ...baseLayout.legend,
                          y: -0.2,
                          yanchor: 'top',
                          font: {
                            family: customizationSettings.fontFamily,
                            size: customizationSettings.fontSize,
                            color: getDeskForegroundColor(),
                          },
                        },
                      },
                    }
                : tab
            )
          );
          break;
          case 'fontSize': {
            const selectedSize = args[0] as 'small' | 'medium' | 'large';
            const sizeMap: Record<'small' | 'medium' | 'large', number> = {
                small: 10,
                medium: 12,
                large: 16
            };
            const fontSize = sizeMap[selectedSize] || 12;
            const updatedSettings = {
                ...customizationSettings,
                fontSize,
                fontStyle: selectedSize,
            };
            handleApplyCustomization(updatedSettings);
            break;
        }
        case 'grid': {
            const gridOption = args[0];
            const newGridLines = gridOption !== 'hide';
            let newGridDash: string | undefined = undefined;
            let newGridWidth = 1;
            if (gridOption === 'thick') newGridWidth = 2;
            else if (gridOption === 'dotted') newGridDash = 'dot';
            else if (gridOption === 'dashed') newGridDash = 'dash';
            else if (gridOption === 'onepixel') newGridDash = undefined;

            setCustomizationSettings((prev: any) => ({
                ...prev,
                gridLines: newGridLines ? 'both' : 'none',
                gridDash: newGridDash,
                gridWidth: newGridWidth,
            }));

            setTabs((prevTabs: any[]) =>
                prevTabs.map((tab: any, index: number) => {
                    if (index !== currentTab) return tab;
                    const updateAxis = (axis: any) => ({
                        ...axis,
                        showgrid: newGridLines,
                        gridcolor: getGraphForegroundColor(),
                        gridwidth: newGridWidth,
                        griddash: newGridDash,
                    });

                    if (chartId === 'primary') {
                        return {
                            ...tab,
                            layout: {
                                ...tab.layout,
                                xaxis: updateAxis(tab.layout.xaxis || {}),
                                yaxis: updateAxis(tab.layout.yaxis || {}),
                            },
                        };
                    } else if (chartId === 'secondary') {
                        return {
                            ...tab,
                            secondaryLayout: {
                                ...tab.secondaryLayout,
                                xaxis: updateAxis(tab.secondaryLayout?.xaxis || {}),
                                yaxis: updateAxis(tab.secondaryLayout?.yaxis || {}),
                            },
                        };
                    } else if (chartId === 'tertiary') {
                        return {
                            ...tab,
                            tertiaryLayout: {
                                ...tab.tertiaryLayout,
                                xaxis: updateAxis(tab.tertiaryLayout?.xaxis || {}),
                                yaxis: updateAxis(tab.tertiaryLayout?.yaxis || {}),
                            },
                        };
                    } else {
                        return {
                            ...tab,
                            quaternaryLayout: {
                                ...tab.quaternaryLayout,
                                xaxis: updateAxis(tab.quaternaryLayout?.xaxis || {}),
                                yaxis: updateAxis(tab.quaternaryLayout?.yaxis || {}),
                            },
                        };
                    }
                })
            );
            break;
        }
        case 'showMarkers':
          handleShowMarkers();
          break;
        case 'hideMarkers':
          handleHideMarkers();
          break;
        case 'window':
          onOptionSelect?.('window', args[0]);
          break;
        case 'dataTable':
          setIsTableOpen(true);
          break;
        case 'customization':
          setIsCustomizationOpen(true);
          break;
        case 'addSeries':
          modalsRef.current?.openAddSeries();
          break;
        case 'manageSeries':
          modalsRef.current?.openManageSeries();
          break;
        case 'formatSeries':
          modalsRef.current?.openFormatSeries(args[0]);
          break;
        case 'splitAxis':
          modalsRef.current?.openSplitAxis();
          break;
        case 'saveChart':
          modalsRef.current?.openSaveChart();
          break;
        case 'dateRange':
          modalsRef.current?.openDateRange();
          break;
        default:
          break;
      }
      setContextMenu((prev: ContextMenuState) => ({ ...prev, isOpen: false }));
    }, [
      currentTab,
      setTabs,
      chartId,
      customizationSettings,
      setCustomizationSettings,
      baseLayout,
      handleShowMarkers,
      handleHideMarkers,
      onOptionSelect,
      handleApplyCustomization,
      modalsRef,
      setIsTableOpen,
      setIsCustomizationOpen,
      traces,
      showOverview,
      setShowOverview
    ]);

  return {
    contextMenu,
    setContextMenu,
    handleContextMenu,
    handleContextMenuSelect,
  };
}
