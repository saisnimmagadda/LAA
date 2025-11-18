// // // import React, { useState, forwardRef, useImperativeHandle } from 'react';
// // // import AddSeriesModal from '../AddSeriesModal/AddSeriesModal';
// // // import ManageSeriesModal from '../ManageSeriesModal/ManageSeriesModal';
// // // import FormatSeriesModal from '../FormatSeriesModal/FormatSeriesModal';
// // // import SplitAxisModal, { YAxisGroup } from '../SplitAxisModal/SplitAxisModal';
// // // import DateRangeModal from '../DateRangeModal/DateRangeModal';
// // // import SaveChartModal from '../SaveChartModal/SaveChartModal';

// // // export interface ChartModalsHandle {
// // //   openAddSeries: () => void;
// // //   openManageSeries: () => void;
// // //   openDateRange: (initialRange?: [string, string]) => void;
// // //   openSplitAxis: () => void;
// // //   openSaveChart: () => void;
// // // }

// // // interface PlotTrace {
// // //   name?: string;
// // //   visible?: boolean | 'legendonly';
// // //   x: (Date | string)[];
// // //   y: number[];
// // //   line?: { color?: string; dash?: string };
// // //   marker?: { symbol?: string };
// // //   mode?: string;
// // // }

// // // interface FormatConfig {
// // //   color: string;
// // //   curveType: string;
// // //   lineType: string;
// // //   pointType: string;
// // // }

// // // interface ChartModalsProps {
// // //   onApplyDateRange: (range: { startDate: string; endDate: string }) => void;
// // //   traces: PlotTrace[];
// // //   yAxisGroups: YAxisGroup[];
// // //   setYAxisGroups: (groups: YAxisGroup[]) => void;
// // //   onApplySplitAxis: (groups: YAxisGroup[]) => void;
// // //   onDeleteSeries: (index: number) => void;
// // //   onToggleSeriesVisibility: (index: number) => void;
// // //   onFormatSeries: (index: number, config: FormatConfig) => void;
// // //   onSaveChart: (name: string) => void; 
// // //   childNodeNames: string[];
// // //   model: string;

// // // }

// // // const ChartModals = forwardRef<ChartModalsHandle, ChartModalsProps>((props, ref) => {
// // //   const {
// // //     onApplyDateRange,
// // //     traces,
// // //     yAxisGroups,
// // //     setYAxisGroups,
// // //     onApplySplitAxis,
// // //     onDeleteSeries,
// // //     onToggleSeriesVisibility,
// // //     onFormatSeries,
// // //     model,
// // //   } = props;

// // //   const [showAddSeries, setShowAddSeries] = useState<boolean>(false);
// // //   const [showManageSeries, setShowManageSeries] = useState<boolean>(false);
// // //   const [showDateRangeModal, setShowDateRangeModal] = useState<boolean>(false);
// // //   const [showSplitAxisModal, setShowSplitAxisModal] = useState<boolean>(false);
// // //   const [showFormatSeriesModal, setShowFormatSeriesModal] = useState<boolean>(false);
// // //   const [showSaveChartModal, setShowSaveChartModal] = useState<boolean>(false);
// // //   const [selectedSeriesIndex, setSelectedSeriesIndex] = useState<number | null>(null);
// // //   const [initialStartDate, setInitialStartDate] = useState<string>('');
// // //   const [initialEndDate, setInitialEndDate] = useState<string>('');

// // //   const series = traces.map(trace => ({
// // //     name: trace.name || 'Unnamed Series',
// // //     visible: trace.visible !== 'legendonly' && trace.visible !== false,
// // //   }));

// // //   const getInitialFormatConfig = (index: number): FormatConfig => {
// // //     const trace = traces[index];
// // //     return {
// // //       color: trace.line?.color || '#8884d8',
// // //       curveType: trace.mode === 'lines' ? 'linear' : 'spline',
// // //       lineType: trace.line?.dash || 'solid',
// // //       pointType: trace.marker?.symbol || 'circle',
// // //     };
// // //   };

// // //   useImperativeHandle(ref, () => ({
// // //     openAddSeries: () => setShowAddSeries(true),
// // //     openManageSeries: () => setShowManageSeries(true),
// // //     openDateRange: (initialRange?: [string, string]) => {
// // //       setShowDateRangeModal(true);
// // //       if (initialRange && initialRange.length >= 2) {
// // //         setInitialStartDate(initialRange[0]);
// // //         setInitialEndDate(initialRange[1]);
// // //       } else {
// // //         setInitialStartDate('');
// // //         setInitialEndDate('');
// // //       }
// // //     },
// // //     openSplitAxis: () => setShowSplitAxisModal(true),
// // //     openSaveChart: () => setShowSaveChartModal(true),
// // //   }));



// // //   return (
// // //     <>
// // //       <AddSeriesModal
// // //         isOpen={showAddSeries}
// // //         onClose={() => setShowAddSeries(false)}
// // //         onAdd={() => {
// // //           setShowAddSeries(false);
// // //         }}
// // //       />

// // //       <ManageSeriesModal
// // //         isOpen={showManageSeries}
// // //         onClose={() => setShowManageSeries(false)}
// // //         series={series}
// // //         onDelete={onDeleteSeries}
// // //         onHide={onToggleSeriesVisibility}
// // //         onFormat={(index: number) => {
// // //           setSelectedSeriesIndex(index);
// // //           setShowFormatSeriesModal(true);
// // //         }}
// // //       />

// // //       <FormatSeriesModal
// // //         isOpen={showFormatSeriesModal}
// // //         onClose={() => {
// // //           setShowFormatSeriesModal(false);
// // //           setSelectedSeriesIndex(null);
// // //         }}
// // //         series={selectedSeriesIndex !== null ? getInitialFormatConfig(selectedSeriesIndex) : null}
// // //         onApply={(config: FormatConfig) => {
// // //           if (selectedSeriesIndex !== null) {
// // //             onFormatSeries(selectedSeriesIndex, config);
// // //           }
// // //           setShowFormatSeriesModal(false);
// // //           setSelectedSeriesIndex(null);
// // //         }}
// // //       />

// // //       <DateRangeModal
// // //         isOpen={showDateRangeModal}
// // //         onClose={() => setShowDateRangeModal(false)}
// // //         onApply={(range: { startDate: string; endDate: string }) => {
// // //           onApplyDateRange({ startDate: range.startDate, endDate: range.endDate });
// // //           setShowDateRangeModal(false);
// // //         }}
// // //         initialStartDate={initialStartDate}
// // //         initialEndDate={initialEndDate}
// // //       />

// // //       <SplitAxisModal
// // //         isOpen={showSplitAxisModal}
// // //         onClose={() => setShowSplitAxisModal(false)}
// // //         traces={traces.map(t => t.name || '')}
// // //         yAxisGroups={yAxisGroups}
// // //         setYAxisGroups={setYAxisGroups}
// // //         onApply={(groups: YAxisGroup[]) => {
// // //           setYAxisGroups(groups);
// // //           onApplySplitAxis(groups);
// // //           setShowSplitAxisModal(false);
// // //         }}
// // //       />

// // //       <SaveChartModal
// // //         isOpen={showSaveChartModal}
// // //         onClose={() => setShowSaveChartModal(false)}
// // //         childNodeNames={traces.map(t => t.name || '')}
// // //         model={model}
// // //       />
// // //     </>
// // //   );
// // // });

// // // export default React.memo(ChartModals);


// // import React, { useState, forwardRef, useImperativeHandle } from 'react';
// // import AddSeriesModal from '../AddSeriesModal/AddSeriesModal';
// // import ManageSeriesModal from '../ManageSeriesModal/ManageSeriesModal';
// // import FormatSeriesModal from '../FormatSeriesModal/FormatSeriesModal';
// // import SplitAxisModal, { YAxisGroup } from '../SplitAxisModal/SplitAxisModal';
// // import DateRangeModal from '../DateRangeModal/DateRangeModal';
// // import SaveChartModal from '../SaveChartModal/SaveChartModal';

// // export interface ChartModalsHandle {
// //   openAddSeries: () => void;
// //   openManageSeries: () => void;
// //   openDateRange: (initialRange?: [string, string]) => void;
// //   openSplitAxis: () => void;
// //   openSaveChart: () => void;
// // }

// // interface PlotTrace {
// //   name?: string;
// //   visible?: boolean | 'legendonly';
// //   x: (Date | string)[];
// //   y: number[];
// //   line?: { color?: string; dash?: string };
// //   marker?: { symbol?: string };
// //   mode?: string;
// // }

// // interface FormatConfig {
// //   color: string;
// //   curveType: string;
// //   lineType: string;
// //   pointType: string;
// // }

// // interface ChartModalsProps {
// //   onApplyDateRange: (range: { startDate: string; endDate: string }) => void;
// //   traces: PlotTrace[];
// //   yAxisGroups: YAxisGroup[];
// //   setYAxisGroups: (groups: YAxisGroup[]) => void;
// //   onApplySplitAxis: (groups: YAxisGroup[]) => void;
// //   onDeleteSeries: (index: number) => void;
// //   onToggleSeriesVisibility: (index: number) => void;
// //   onFormatSeries: (index: number, config: FormatConfig) => void;
// //   onSaveChart: (name: string) => void; 
// //   childNodeNames: string[];
// //   model: string;

// // }

// // const ChartModals = forwardRef<ChartModalsHandle, ChartModalsProps>((props, ref) => {
// //   const {
// //     onApplyDateRange,
// //     traces,
// //     yAxisGroups,
// //     setYAxisGroups,
// //     onApplySplitAxis,
// //     onDeleteSeries,
// //     onToggleSeriesVisibility,
// //     onFormatSeries,
// //     model,
// //   } = props;

// //   const [showAddSeries, setShowAddSeries] = useState<boolean>(false);
// //   const [showManageSeries, setShowManageSeries] = useState<boolean>(false);
// //   const [showDateRangeModal, setShowDateRangeModal] = useState<boolean>(false);
// //   const [showSplitAxisModal, setShowSplitAxisModal] = useState<boolean>(false);
// //   const [showFormatSeriesModal, setShowFormatSeriesModal] = useState<boolean>(false);
// //   const [showSaveChartModal, setShowSaveChartModal] = useState<boolean>(false);
// //   const [selectedSeriesIndex, setSelectedSeriesIndex] = useState<number | null>(null);
// //   const [initialStartDate, setInitialStartDate] = useState<string>('');
// //   const [initialEndDate, setInitialEndDate] = useState<string>('');

// //   const series = traces.map(trace => ({
// //     name: trace.name || 'Unnamed Series',
// //     visible: trace.visible !== 'legendonly' && trace.visible !== false,
// //   }));

// //   const getInitialFormatConfig = (index: number): FormatConfig => {
// //     const trace = traces[index];
// //     return {
// //       color: trace.line?.color || '#8884d8',
// //       curveType: trace.mode === 'lines' ? 'linear' : 'spline',
// //       lineType: trace.line?.dash || 'solid',
// //       pointType: trace.marker?.symbol || 'circle',
// //     };
// //   };

// //   useImperativeHandle(ref, () => ({
// //     openAddSeries: () => setShowAddSeries(true),
// //     openManageSeries: () => setShowManageSeries(true),
// //     openDateRange: (initialRange?: [string, string]) => {
// //       setShowDateRangeModal(true);
// //       if (initialRange && initialRange.length >= 2) {
// //         setInitialStartDate(initialRange[0]);
// //         setInitialEndDate(initialRange[1]);
// //       } else {
// //         setInitialStartDate('');
// //         setInitialEndDate('');
// //       }
// //     },
// //     openSplitAxis: () => setShowSplitAxisModal(true),
// //     openSaveChart: () => setShowSaveChartModal(true),
// //   }));



// //   return (
// //     <>
// //       <AddSeriesModal
// //         isOpen={showAddSeries}
// //         onClose={() => setShowAddSeries(false)}
// //         onAdd={() => {
// //           setShowAddSeries(false);
// //         }}
// //       />

// //       <ManageSeriesModal
// //         isOpen={showManageSeries}
// //         onClose={() => setShowManageSeries(false)}
// //         series={series}
// //         onDelete={onDeleteSeries}
// //         onHide={onToggleSeriesVisibility}
// //         onFormat={(index: number) => {
// //           setSelectedSeriesIndex(index);
// //           setShowFormatSeriesModal(true);
// //         }}
// //       />

// //       <FormatSeriesModal
// //         isOpen={showFormatSeriesModal}
// //         onClose={() => {
// //           setShowFormatSeriesModal(false);
// //           setSelectedSeriesIndex(null);
// //         }}
// //         series={selectedSeriesIndex !== null ? getInitialFormatConfig(selectedSeriesIndex) : null}
// //         onApply={(config: FormatConfig) => {
// //           if (selectedSeriesIndex !== null) {
// //             onFormatSeries(selectedSeriesIndex, config);
// //           }
// //           setShowFormatSeriesModal(false);
// //           setSelectedSeriesIndex(null);
// //         }}
// //       />

// //       <DateRangeModal
// //         isOpen={showDateRangeModal}
// //         onClose={() => setShowDateRangeModal(false)}
// //         onApply={(range: { startDate: string; endDate: string }) => {
// //           onApplyDateRange({ startDate: range.startDate, endDate: range.endDate });
// //           setShowDateRangeModal(false);
// //         }}
// //         initialStartDate={initialStartDate}
// //         initialEndDate={initialEndDate}
// //       />

// //       <SplitAxisModal
// //         isOpen={showSplitAxisModal}
// //         onClose={() => setShowSplitAxisModal(false)}
// //         traces={traces.map(t => t.name || '')}
// //         yAxisGroups={yAxisGroups}
// //         setYAxisGroups={setYAxisGroups}
// //         onApply={(groups: YAxisGroup[]) => {
// //           setYAxisGroups(groups);
// //           onApplySplitAxis(groups);
// //           setShowSplitAxisModal(false);
// //         }}
// //       />

// //       <SaveChartModal
// //         isOpen={showSaveChartModal}
// //         onClose={() => setShowSaveChartModal(false)}
// //         childNodeNames={traces.map(t => t.name || '')}
// //         model={model}
// //       />
// //     </>
// //   );
// // });

// // export default React.memo(ChartModals);

// import React, { useState, forwardRef, useImperativeHandle } from 'react';
// import AddSeriesModal from '../AddSeriesModal/AddSeriesModal';
// import ManageSeriesModal from '../ManageSeriesModal/ManageSeriesModal';
// import FormatSeriesModal from '../FormatSeriesModal/FormatSeriesModal';
// import SplitAxisModal, { YAxisGroup } from '../SplitAxisModal/SplitAxisModal';
// import DateRangeModal from '../DateRangeModal/DateRangeModal';
// import SaveChartModal from '../SaveChartModal/SaveChartModal';

// export interface ChartModalsHandle {
//   openAddSeries: () => void;
//   openManageSeries: () => void;
//   openDateRange: (initialRange?: [string, string]) => void;
//   openSplitAxis: () => void;
//   openSaveChart: () => void;
// }

// interface PlotTrace {
//   name?: string;
//   visible?: boolean | 'legendonly';
//   x: (Date | string)[];
//   y: number[];
//   line?: { color?: string; dash?: string };
//   marker?: { symbol?: string };
//   mode?: string;
// }

// interface FormatConfig {
//   color: string;
//   curveType: string;
//   lineType: string;
//   pointType: string;
// }

// interface ChartModalsProps {
//   onApplyDateRange: (range: { startDate: string; endDate: string }) => void;
//   traces: PlotTrace[];
//   yAxisGroups: YAxisGroup[];
//   setYAxisGroups: (groups: YAxisGroup[]) => void;
//   onApplySplitAxis: (groups: YAxisGroup[]) => void;
//   onDeleteSeries: (index: number) => void;
//   onToggleSeriesVisibility: (index: number) => void;
//   onFormatSeries: (index: number, config: FormatConfig) => void;
//   onSaveChart: (name: string) => void;
//   childNodeNames: string[];
//   model: string;
// }

// const ChartModals = forwardRef<ChartModalsHandle, ChartModalsProps>((props, ref) => {
//   const {
//     onApplyDateRange,
//     traces,
//     yAxisGroups,
//     setYAxisGroups,
//     onApplySplitAxis,
//     onDeleteSeries,
//     onToggleSeriesVisibility,
//     onFormatSeries,
//     model,
//   } = props;

//   const [showAddSeries, setShowAddSeries] = useState<boolean>(false);
//   const [showManageSeries, setShowManageSeries] = useState<boolean>(false);
//   const [showDateRangeModal, setShowDateRangeModal] = useState<boolean>(false);
//   const [showSplitAxisModal, setShowSplitAxisModal] = useState<boolean>(false);
//   const [showFormatSeriesModal, setShowFormatSeriesModal] = useState<boolean>(false);
//   const [showSaveChartModal, setShowSaveChartModal] = useState<boolean>(false);
//   const [selectedSeriesIndex, setSelectedSeriesIndex] = useState<number | null>(null);
//   const [initialStartDate, setInitialStartDate] = useState<string>('');
//   const [initialEndDate, setInitialEndDate] = useState<string>('');

//   const series = traces.map((trace) => ({
//     name: trace.name || 'Unnamed Series',
//     visible: trace.visible !== 'legendonly' && trace.visible !== false,
//   }));

//   const getInitialFormatConfig = (index: number): FormatConfig => {
//     const trace = traces[index];
//     return {
//       color: trace.line?.color || '#8884d8',
//       curveType: trace.mode === 'lines' ? 'linear' : 'spline',
//       lineType: trace.line?.dash || 'solid',
//       pointType: trace.marker?.symbol || 'circle',
//     };
//   };

//   useImperativeHandle(ref, () => ({
//     openAddSeries: () => setShowAddSeries(true),
//     openManageSeries: () => setShowManageSeries(true),
//     openDateRange: (initialRange?: [string, string]) => {
//       setShowDateRangeModal(true);
//       if (initialRange && initialRange.length >= 2) {
//         setInitialStartDate(initialRange[0]);
//         setInitialEndDate(initialRange[1]);
//       } else {
//         setInitialStartDate('');
//         setInitialEndDate('');
//       }
//     },
//     openSplitAxis: () => setShowSplitAxisModal(true),
//     openSaveChart: () => setShowSaveChartModal(true),
//   }));

//   return (
//     <>
//       <AddSeriesModal
//         isOpen={showAddSeries}
//         onClose={() => setShowAddSeries(false)}
//         onAdd={() => {
//           setShowAddSeries(false);
//         }}
//       />

//       <ManageSeriesModal
//         isOpen={showManageSeries}
//         onClose={() => setShowManageSeries(false)}
//         series={series}
//         onDelete={onDeleteSeries}
//         onHide={onToggleSeriesVisibility}
//         onFormat={(index: number) => {
//           setSelectedSeriesIndex(index);
//           setShowFormatSeriesModal(true);
//         }}
//       />

//       <FormatSeriesModal
//         isOpen={showFormatSeriesModal}
//         onClose={() => {
//           setShowFormatSeriesModal(false);
//           setSelectedSeriesIndex(null);
//         }}
//         series={selectedSeriesIndex !== null ? getInitialFormatConfig(selectedSeriesIndex) : null}
//         onApply={(config: FormatConfig) => {
//           if (selectedSeriesIndex !== null) {
//             onFormatSeries(selectedSeriesIndex, config);
//           }
//           setShowFormatSeriesModal(false);
//           setSelectedSeriesIndex(null);
//         }}
//       />

//       <DateRangeModal
//         isOpen={showDateRangeModal}
//         onClose={() => setShowDateRangeModal(false)}
//         onApply={(range: { startDate: string; endDate: string }) => {
//           onApplyDateRange({ startDate: range.startDate, endDate: range.endDate });
//           setShowDateRangeModal(false);
//         }}
//         initialStartDate={initialStartDate}
//         initialEndDate={initialEndDate}
//       />

//       <SplitAxisModal
//         isOpen={showSplitAxisModal}
//         onClose={() => setShowSplitAxisModal(false)}
//         traces={traces.map((t) => t.name || '')}
//         yAxisGroups={yAxisGroups}
//         setYAxisGroups={setYAxisGroups}
//         onApply={(groups: YAxisGroup[]) => {
//           setYAxisGroups(groups);
//           onApplySplitAxis(groups);
//           setShowSplitAxisModal(false);
//         }}
//       />

//       <SaveChartModal
//         isOpen={showSaveChartModal}
//         onClose={() => setShowSaveChartModal(false)}
//         childNodeNames={traces.map((t) => t.name || '')}
//         model={model}
//       />
//     </>
//   );
// });

// export default React.memo(ChartModals);

import React, { useState, forwardRef, useImperativeHandle } from 'react';
import AddSeriesModal from '../AddSeriesModal/AddSeriesModal';
import ManageSeriesModal from '../ManageSeriesModal/ManageSeriesModal';
import FormatSeriesModal from '../FormatSeriesModal/FormatSeriesModal';
import SplitAxisModal from '../SplitAxisModal/SplitAxisModal';
import type { YAxisGroup } from '../SplitAxisModal/SplitAxisModal';
import DateRangeModal from '../DateRangeModal/DateRangeModal';
import SaveChartModal from '../SaveChartModal/SaveChartModal';

export interface ChartModalsHandle {
  openAddSeries: () => void;
  openManageSeries: () => void;
  openDateRange: (initialRange?: [string, string]) => void;
  openSplitAxis: () => void;
  openSaveChart: () => void;
}

interface PlotTrace {
  name?: string;
  visible?: boolean | 'legendonly';
  x: (Date | string)[];
  y: number[];
  line?: { color?: string; dash?: string };
  marker?: { symbol?: string };
  mode?: string;
}

interface FormatConfig {
  color: string;
  curveType: string;
  lineType: string;
  pointType: string;
}

interface ChartModalsProps {
  onApplyDateRange: (range: { startDate: string; endDate: string }) => void;
  traces: PlotTrace[];
  yAxisGroups: YAxisGroup[];
  setYAxisGroups: (groups: YAxisGroup[]) => void;
  onApplySplitAxis: (groups: YAxisGroup[]) => void;
  onDeleteSeries: (index: number) => void;
  onToggleSeriesVisibility: (index: number) => void;
  onFormatSeries: (index: number, config: FormatConfig) => void;
  onSaveChart: (name: string) => void;
  childNodeNames: string[];
  model: string;
  dataSource: string;
}

const ChartModals = forwardRef<ChartModalsHandle, ChartModalsProps>((props, ref) => {
  const {
    onApplyDateRange,
    traces,
    yAxisGroups,
    setYAxisGroups,
    onApplySplitAxis,
    onDeleteSeries,
    onToggleSeriesVisibility,
    onFormatSeries,
    model,
    dataSource,
  } = props;

  const [showAddSeries, setShowAddSeries] = useState<boolean>(false);
  const [showManageSeries, setShowManageSeries] = useState<boolean>(false);
  const [showDateRangeModal, setShowDateRangeModal] = useState<boolean>(false);
  const [showSplitAxisModal, setShowSplitAxisModal] = useState<boolean>(false);
  const [showFormatSeriesModal, setShowFormatSeriesModal] = useState<boolean>(false);
  const [showSaveChartModal, setShowSaveChartModal] = useState<boolean>(false);
  const [selectedSeriesIndex, setSelectedSeriesIndex] = useState<number | null>(null);
  const [initialStartDate, setInitialStartDate] = useState<string>('');
  const [initialEndDate, setInitialEndDate] = useState<string>('');

  const series = traces.map((trace) => ({
    name: trace.name || 'Unnamed Series',
    visible: trace.visible !== 'legendonly' && trace.visible !== false,
  }));

  const getInitialFormatConfig = (index: number): FormatConfig => {
    const trace = traces[index];
    return {
      color: trace.line?.color || '#8884d8',
      curveType: trace.mode === 'lines' ? 'linear' : 'spline',
      lineType: trace.line?.dash || 'solid',
      pointType: trace.marker?.symbol || 'circle',
    };
  };

  // Format date to datetime-local compatible string
  const formatDateForInput = (dateStr: string | Date): string => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return '';
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch {
      return '';
    }
  };

  useImperativeHandle(ref, () => ({
    openAddSeries: () => setShowAddSeries(true),
    openManageSeries: () => setShowManageSeries(true),
    openDateRange: (initialRange?: [string, string]) => {
      // Set dates before opening modal to ensure they are available
      if (initialRange && initialRange.length >= 2) {
        setInitialStartDate(formatDateForInput(initialRange[0]));
        setInitialEndDate(formatDateForInput(initialRange[1]));
      } else {
        // Fallback to default range (e.g., last 30 days)
        const end = new Date();
        const start = new Date(end);
        start.setDate(end.getDate() - 30);
        setInitialStartDate(formatDateForInput(start));
        setInitialEndDate(formatDateForInput(end));
      }
      setShowDateRangeModal(true);
    },
    openSplitAxis: () => setShowSplitAxisModal(true),
    openSaveChart: () => setShowSaveChartModal(true),
  }));

  return (
    <>
      <AddSeriesModal
        isOpen={showAddSeries}
        onClose={() => setShowAddSeries(false)}
        onAdd={() => {
          setShowAddSeries(false);
        }}
      />

      <ManageSeriesModal
        isOpen={showManageSeries}
        onClose={() => setShowManageSeries(false)}
        series={series}
        onDelete={onDeleteSeries}
        onHide={onToggleSeriesVisibility}
        onFormat={(index: number) => {
          setSelectedSeriesIndex(index);
          setShowFormatSeriesModal(true);
        }}
      />

      <FormatSeriesModal
        isOpen={showFormatSeriesModal}
        onClose={() => {
          setShowFormatSeriesModal(false);
          setSelectedSeriesIndex(null);
        }}
        series={selectedSeriesIndex !== null ? getInitialFormatConfig(selectedSeriesIndex) : null}
        onApply={(config: FormatConfig) => {
          if (selectedSeriesIndex !== null) {
            onFormatSeries(selectedSeriesIndex, config);
          }
          setShowFormatSeriesModal(false);
          setSelectedSeriesIndex(null);
        }}
      />

      <DateRangeModal
        isOpen={showDateRangeModal}
        onClose={() => {
          setShowDateRangeModal(false);
          setInitialStartDate('');
          setInitialEndDate('');
        }}
        onApply={(range: { startDate: string; endDate: string }) => {
          onApplyDateRange({ startDate: range.startDate, endDate: range.endDate });
          setShowDateRangeModal(false);
          setInitialStartDate('');
          setInitialEndDate('');
        }}
        initialStartDate={initialStartDate}
        initialEndDate={initialEndDate}
      />

      <SplitAxisModal
        isOpen={showSplitAxisModal}
        onClose={() => setShowSplitAxisModal(false)}
        traces={traces.map((t) => t.name || '')}
        yAxisGroups={yAxisGroups}
        setYAxisGroups={setYAxisGroups}
        onApply={(groups: YAxisGroup[]) => {
          setYAxisGroups(groups);
          onApplySplitAxis(groups);
          setShowSplitAxisModal(false);
        }}
      />

      <SaveChartModal
        isOpen={showSaveChartModal}
        onClose={() => setShowSaveChartModal(false)}
        childNodeNames={traces.map((t) => t.name || '')}
        traces={traces}
        model={model}
        dataSource={dataSource}
      />
    </>
  );
});

export default React.memo(ChartModals);