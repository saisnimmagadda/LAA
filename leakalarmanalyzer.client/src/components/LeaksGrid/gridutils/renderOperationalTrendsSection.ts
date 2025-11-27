import type { BackendReportResponse, OperationalTrend } from '../types';

const FIVE_MINUTES_MS = 5 * 60 * 1000;

interface ProcessedTrend {
  name: string;
  start: number;
  end: number;
  instruments: string[];
}

const sanitizeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const toMilliseconds = (input?: string | Date | null): number | null => {
  if (!input) return null;
  const parsed = new Date(input).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

function normalizeTrends(trends?: OperationalTrend[] | null): ProcessedTrend[] {
  if (!Array.isArray(trends)) return [];

  return trends
    .map((trend) => {
      const name = trend.OperationName || trend.operationName || 'Operation';
      const start = toMilliseconds(trend.StartTime ?? trend.startTime);
      let end = toMilliseconds(trend.EndTime ?? trend.endTime);

      if (start != null && end != null && end < start) {
        end = start;
      }

      if (start != null && end == null) {
        end = start + FIVE_MINUTES_MS;
      }

      const instruments =
        trend.InstrumentsInvolved ||
        trend.instrumentsInvolved ||
        [];

      if (start == null || end == null) return null;

      return {
        name,
        start,
        end,
        instruments: instruments.filter(Boolean),
      } as ProcessedTrend;
    })
    .filter((item): item is ProcessedTrend => Boolean(item))
    .sort((a, b) => a.start - b.start);
}

// Operation type levels (y-axis positions) from bottom to top
const OPERATION_LEVELS: Record<string, number> = {
  'Steady': 0,
  'ROCEvent': 1,
  'ConnectionDisconnection': 2,
  'MeterSwitchOver': 3,
  'VBSStartUp': 4,
  'VBSShutDown': 5,
};

// Available colors for operations (excluding gray which is used for vertical lines and steady state)
const AVAILABLE_OPERATION_COLORS = [
  '#1f77b4', // blue
  '#ff7f0e', // orange
  '#2ca02c', // green
  '#d62728', // red
  '#9467bd', // purple
  '#8c564b', // brown
  '#e377c2', // pink
  '#7f7f7f', // dark gray (not the same as vertical line gray #808080)
  '#bcbd22', // olive
  '#17becf', // cyan
  '#aec7e8', // light blue
  '#ffbb78', // light orange
  '#98df8a', // light green
  '#ff9896', // light red
  '#c5b0d5', // light purple
];

const STEADY_COLOR = '#808080'; // Gray for steady state and vertical lines

function getOperationLevel(operationName: string): number {
  // Normalize operation name to match our levels
  const normalized = operationName.trim();
  return OPERATION_LEVELS[normalized] ?? OPERATION_LEVELS['Steady'];
}

// Assign colors dynamically to operation types
function assignOperationColors(operationTypes: string[]): Map<string, string> {
  const colorMap = new Map<string, string>();
  let colorIndex = 0;
  
  operationTypes.forEach(type => {
    const normalized = type.trim();
    // Steady always gets gray
    if (normalized === 'Steady' || normalized.toLowerCase() === 'steady') {
      colorMap.set(normalized, STEADY_COLOR);
    } else if (!colorMap.has(normalized)) {
      // Assign next available color (excluding gray)
      const color = AVAILABLE_OPERATION_COLORS[colorIndex % AVAILABLE_OPERATION_COLORS.length];
      colorMap.set(normalized, color);
      colorIndex++;
    }
  });
  
  return colorMap;
}

interface TimelinePoint {
  time: string;
  value: number; // y-axis level
  activeOperations: ProcessedTrend[]; // operations active at this time
  isSteady: boolean;
  primaryOperationType?: string; // the primary operation type for coloring
}

interface OperationSegment {
  operation: ProcessedTrend;
  color: string;
  level: number;
}

interface TimelineData {
  range: [string, string];
  operationSegments: OperationSegment[];
  startDots: Array<{ x: string; y: number; color: string; hoverText: string }>;
  endDots: Array<{ x: string; y: number; color: string; hoverText: string }>;
  steadySegments: Array<{ x: string[]; y: number[]; color: string }>;
}

interface MergedOperationSegment {
  operations: ProcessedTrend[]; // All operations in this continuous segment
  type: string;
  level: number;
  color: string;
  startTime: number;
  endTime: number;
}

function buildTimelinePoints(operations: ProcessedTrend[]): TimelineData | null {
  if (!operations.length) return null;

  const firstStart = operations[0].start;
  const lastEnd = operations.reduce((max, op) => Math.max(max, op.end), operations[0].end);
  const chartStart = firstStart - FIVE_MINUTES_MS;
  const chartEnd = lastEnd + FIVE_MINUTES_MS;

  // Sort operations by start time
  const sortedOps = [...operations].sort((a, b) => a.start - b.start);

  // Group operations by type and merge consecutive ones
  const mergedSegments: MergedOperationSegment[] = [];
  let currentSegment: MergedOperationSegment | null = null;

  sortedOps.forEach(op => {
    const type = op.name.trim();
    const level = getOperationLevel(type);
    // Color will be assigned dynamically later, not needed here

    if (!currentSegment || currentSegment.type !== type || currentSegment.endTime < op.start) {
      // Start a new segment
      if (currentSegment) {
        mergedSegments.push(currentSegment);
      }
      currentSegment = {
        operations: [op],
        type,
        level,
        color: STEADY_COLOR, // Will be assigned dynamically later
        startTime: op.start,
        endTime: op.end,
      };
    } else {
      // Merge into current segment (same type and consecutive or overlapping)
      currentSegment.operations.push(op);
      currentSegment.endTime = Math.max(currentSegment.endTime, op.end);
    }
  });

  // Add the last segment
  if (currentSegment) {
    mergedSegments.push(currentSegment);
  }

  // Convert merged segments to operation segments format
  const operationSegments: OperationSegment[] = [];
  mergedSegments.forEach(merged => {
    merged.operations.forEach(op => {
      operationSegments.push({
        operation: op,
        color: merged.color,
        level: merged.level,
      });
    });
  });

  // Build start dots (with full operation info) - one for each individual operation
  const startDots = operationSegments.map(seg => {
    const op = seg.operation;
    const startTimeStr = new Date(op.start).toLocaleString();
    const endTimeStr = new Date(op.end).toLocaleString();
    const instrumentsList = op.instruments.length > 0 
      ? op.instruments.map(inst => sanitizeHtml(inst)).join(', ')
      : 'No instruments';
    
    const hoverText = 
      `Operation: ${sanitizeHtml(op.name)}<br>` +
      `StartTime: ${startTimeStr}<br>` +
      `EndTime: ${endTimeStr}<br>` +
      `Instruments: ${instrumentsList}`;
    
    return {
      x: new Date(op.start).toISOString(),
      y: seg.level,
      color: seg.color,
      hoverText,
    };
  });

  // Build end dots (with just timestamp) - one for each individual operation
  const endDots = operationSegments.map(seg => {
    const op = seg.operation;
    const endTimeStr = new Date(op.end).toLocaleString();
    
    return {
      x: new Date(op.end).toISOString(),
      y: seg.level,
      color: seg.color,
      hoverText: `EndTime: ${endTimeStr}`,
    };
  });

  // Build steady segments (before first operation and between/after operations)
  const steadySegments: Array<{ x: string[]; y: number[]; color: string }> = [];
  
  // Initial steady segment (from chart start to first operation)
  if (mergedSegments.length > 0) {
    steadySegments.push({
      x: [
        new Date(chartStart).toISOString(),
        new Date(mergedSegments[0].startTime).toISOString()
      ],
      y: [OPERATION_LEVELS['Steady'], OPERATION_LEVELS['Steady']],
      color: STEADY_COLOR,
    });
  }

  // Steady segments between merged segments and after last segment
  for (let i = 0; i < mergedSegments.length; i++) {
    const currentMerged = mergedSegments[i];
    const nextMerged = mergedSegments[i + 1];
    
    if (nextMerged) {
      // Steady segment between current and next merged segment
      if (currentMerged.endTime < nextMerged.startTime) {
        steadySegments.push({
          x: [
            new Date(currentMerged.endTime).toISOString(),
            new Date(nextMerged.startTime).toISOString()
          ],
          y: [OPERATION_LEVELS['Steady'], OPERATION_LEVELS['Steady']],
          color: STEADY_COLOR, // Always use steady color (gray)
        });
      }
    } else {
      // Final steady segment (after last merged segment to chart end)
      steadySegments.push({
        x: [
          new Date(currentMerged.endTime).toISOString(),
          new Date(chartEnd).toISOString()
        ],
        y: [OPERATION_LEVELS['Steady'], OPERATION_LEVELS['Steady']],
        color: STEADY_COLOR, // Always use steady color (gray)
      });
    }
  }

  // Update operationSegments to use merged segments for rendering
  const finalOperationSegments: OperationSegment[] = mergedSegments.map(merged => ({
    operation: {
      name: merged.type,
      start: merged.startTime,
      end: merged.endTime,
      instruments: [],
    } as ProcessedTrend,
    color: merged.color,
    level: merged.level,
  }));

  return {
    range: [
      new Date(chartStart).toISOString(),
      new Date(chartEnd).toISOString(),
    ],
    operationSegments: finalOperationSegments,
    startDots,
    endDots,
    steadySegments,
  };
}

function buildOperationTypeChart(operationType: string, operations: ProcessedTrend[], axisRange: [string, string], chartIndex: number): string {
  const chartId = `operation_type_chart_${chartIndex}`;
  const colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f'];
  
  const chartStartTime = new Date(axisRange[0]).getTime();
  const chartEndTime = new Date(axisRange[1]).getTime();
  
  const traces = operations.map((op, idx) => {
    const boundaryTimes = [chartStartTime, op.start, op.end, op.end + 1, chartEndTime];
    const sortedTimes = Array.from(new Set(boundaryTimes)).sort((a, b) => a - b);
    
    const x = sortedTimes.map(t => new Date(t).toISOString());
    const y = sortedTimes.map(t => {
      if (t >= op.start && t < op.end) return 1;
      return 0;
    });
    
    const startTimeStr = new Date(op.start).toLocaleString();
    const endTimeStr = new Date(op.end).toLocaleString();
    const instrumentsList = op.instruments.length > 0 
      ? op.instruments.map(inst => sanitizeHtml(inst)).join(', ')
      : 'No instruments';
    
    const hoverText = `StartTime: ${startTimeStr}<br>EndTime: ${endTimeStr}<br>Instruments: ${instrumentsList}`;
    
    const hoverTexts = sortedTimes.map(t => {
      const isActive = t >= op.start && t < op.end;
      return isActive ? hoverText : '';
    });
    
    return {
      x,
      y,
      hovertext: hoverTexts,
      hoverinfo: 'text',
      mode: 'lines+markers',
      line: {
        shape: 'hv',
        color: colors[idx % colors.length],
        width: 2
      },
      marker: {
        size: 4,
        color: colors[idx % colors.length]
      }
    };
  });
  
  const serializedTraces = JSON.stringify(traces);
  const serializedRange = JSON.stringify(axisRange);
  
  return `
  <div class="section operation-type-chart">
    <h3 class="subheading light">${sanitizeHtml(operationType)} Operations</h3>
    <div class="canvas-wrap">
      <div id="${chartId}" class="plotly-chart"></div>
    </div>
  </div>
  <script>
    (function() {
      const chartId = '${chartId}';
      const traces = ${serializedTraces};
      const axisRange = ${serializedRange};
      
      function renderOperationTypeChart() {
        const target = document.getElementById(chartId);
        if (!target || !window.Plotly) return;

        const layout = {
          xaxis: {
            type: 'date',
            range: axisRange,
            showgrid: false,
            showticklabels: false,
            zeroline: false
          },
          yaxis: {
            title: 'Active State',
            range: [-0.1, 1.1],
            tickvals: [0, 1],
            ticktext: ['Idle', 'Active'],
            showgrid: false
          },
          margin: { t: 40, r: 30, b: 80, l: 60 },
          hovermode: 'closest',
          height: 350,
          showlegend: false
        };

        const config = {
          responsive: true,
          displaylogo: false,
          modeBarButtonsToRemove: ['lasso2d', 'select2d']
        };

        window.Plotly.newPlot(target, traces, layout, config);
      }

      if (document.readyState === 'complete') {
        renderOperationTypeChart();
      } else {
        window.addEventListener('load', renderOperationTypeChart);
      }
    })();
  </script>
  `;
}

// Get display name for operation type (handles ROC naming convention)
function getOperationTypeDisplayName(operationType: string): string {
  const normalizedType = operationType.trim();
  
  // Check if operation type contains "Pressure Transient/s"
  if (normalizedType.includes('Pressure Transient/s')) {
    return 'ROC in Pressure';
  }
  
  // Check if operation type contains "Temperature Transient/s"
  if (normalizedType.includes('Temperature Transient/s')) {
    return 'ROC in Temperature';
  }
  
  // Check if operation type contains "ROCEvent"
  if (normalizedType.includes('ROCEvent')) {
    return 'ROC in Flow';
  }
  
  // Return original operation type if no matches
  return operationType;
}

export function renderOperationalTrendsSection(reportData: BackendReportResponse): string {
  const trends =
    reportData.operationalTrends ??
    (reportData as unknown as Record<string, unknown>).OperationalTrends ??
    null;

  const operations = normalizeTrends(trends as OperationalTrend[] | null);
  if (!operations.length) return '';

  // Calculate x-axis range: 5 min before first operation, 5 min after last operation
  const firstStart = operations[0].start;
  const lastEnd = operations.reduce((max, op) => Math.max(max, op.end), operations[0].end);
  const chartStart = firstStart - FIVE_MINUTES_MS;
  const chartEnd = lastEnd + FIVE_MINUTES_MS;

  // Group operations by exact type name (case-sensitive, exact match)
  const operationsByType = new Map<string, ProcessedTrend[]>();
  operations.forEach(op => {
    // Use exact operation name as the type key
    const type = op.name.trim();
    if (!operationsByType.has(type)) {
      operationsByType.set(type, []);
    }
    operationsByType.get(type)!.push(op);
  });

  // Debug: Log all unique operation types found
  console.log('Operational Trends - Unique operation types:', Array.from(operationsByType.keys()));
  console.log('Operational Trends - Operations count per type:', 
    Array.from(operationsByType.entries()).map(([type, ops]) => `${type}: ${ops.length}`));

  // Assign colors dynamically to each unique operation type
  const uniqueTypes = Array.from(operationsByType.keys());
  const operationColorMap = assignOperationColors(uniqueTypes);

  // Prepare data for each subplot - one subplot per unique operation type
  const subplotData: Array<{
    type: string;
    displayName: string;
    operations: ProcessedTrend[];
    color: string;
  }> = [];

  // Create one subplot for each unique operation type
  operationsByType.forEach((ops, type) => {
    // Verify all operations in this group are the same type
    const allSameType = ops.every(op => op.name.trim() === type);
    if (!allSameType) {
      console.error('Error: Operations of different types grouped together:', type, ops.map(o => o.name));
    }
    
    const displayName = getOperationTypeDisplayName(type);
    const color = operationColorMap.get(type) || AVAILABLE_OPERATION_COLORS[0]; // Fallback to first color
    console.log('Operation type:', type, 'assigned color:', color);
    subplotData.push({
      type,
      displayName,
      operations: ops, // Only operations of this exact type
      color,
    });
  });

  const chartId = 'operational_trends_chart';
  const numSubplots = subplotData.length;
  
  // Serialize operation colors map for use in template string (convert Map to object)
  const operationColorsMapObj: Record<string, string> = {};
  operationColorMap.forEach((color, type) => {
    operationColorsMapObj[type] = color;
  });
  const operationColorsMap = JSON.stringify(operationColorsMapObj);
  
  // Ensure all subplot colors are not gray (except for Steady)
  subplotData.forEach(subplot => {
    if (subplot.color === STEADY_COLOR && subplot.type !== 'Steady') {
      // Recalculate color - should not be gray for non-Steady operations
      const newColor = operationColorMap.get(subplot.type) || AVAILABLE_OPERATION_COLORS[0];
      subplot.color = newColor;
      console.log('Fixed gray color for subplot:', subplot.type, 'new color:', subplot.color);
    }
  });
  
  const subplotDataSerialized = JSON.stringify(subplotData);
  const chartStartTime = chartStart;
  const chartEndTime = chartEnd;

  return `
  <style>
    /* Force x-axis labels to appear only on the bottom subplot */
    /* Hide all x-axis labels except the bottom one */
    #${chartId} .xaxislayer-above .x1tick text,
    #${chartId} .xaxislayer-above .x2tick text {
      display: none !important;
      visibility: hidden !important;
      opacity: 0 !important;
    }
    /* Ensure only the bottom x-axis (x${numSubplots}) labels are visible */
    #${chartId} .xaxislayer-above .x${numSubplots}tick text {
      display: block !important;
      visibility: visible !important;
      opacity: 1 !important;
    }
    /* Also hide x-axis lines for non-bottom subplots */
    #${chartId} .xaxislayer-above .x1tick,
    #${chartId} .xaxislayer-above .x2tick {
      display: none !important;
    }
    /* Ensure bottom x-axis is visible */
    #${chartId} .xaxislayer-above .x${numSubplots}tick {
      display: block !important;
    }
    #${chartId} .xaxislayer-above .x${numSubplots}tick text {
      display: block !important;
      visibility: visible !important;
    }
    /* Make the operations-trends section height dynamic based on number of subplots */
    .operations-trends .canvas-wrap {
      min-height: auto !important;
      height: auto !important;
    }
    #${chartId} {
      height: auto !important;
      min-height: auto !important;
    }
  </style>
  <div class="section operations-trends">
    <div class="canvas-wrap">
      <div id="${chartId}" class="plotly-chart"></div>
    </div>
  </div>
  <script>
    (function() {
      const chartId = '${chartId}';
      const subplotData = ${subplotDataSerialized};
      const numSubplots = ${numSubplots};
      const chartStartTime = ${chartStartTime};
      const chartEndTime = ${chartEndTime};
      const operationColors = ${operationColorsMap};

      function renderOperationsChart() {
        const target = document.getElementById(chartId);
        if (!target || !window.Plotly) return;

        if (numSubplots === 0) return;

        // Create domain-based subplots - one per operation type, sharing x-axis
        const traces = [];
        
        // Calculate domain for each subplot (vertical positioning)
        // We'll stack them from bottom to top with small gap
        const verticalSpacing = 0.08; // Small gap between subcharts (8% of chart height)
        const subplotHeight = (1 - (verticalSpacing * (numSubplots - 1))) / numSubplots;
        
        // First, set up all axes in the layout
        const layout = {
          showlegend: false,
          height: 120 * numSubplots, // Much smaller height to reduce gap between Active and Idle
          margin: { t: 5, r: 30, b: 60, l: 40 }, // Reduced left margin since we removed y-axis labels
          annotations: [], // Will add annotations for operation type names
          plot_bgcolor: 'white',
          paper_bgcolor: '#f8f9fa'
        };
        
        // Calculate shared x-axis range
        const xAxisRange = [new Date(chartStartTime).toISOString(), new Date(chartEndTime).toISOString()];
        
        // Generate evenly spaced time ticks (every 5 minutes)
        const FIVE_MINUTES_MS = 5 * 60 * 1000;
        const startDate = new Date(chartStartTime);
        const endDate = new Date(chartEndTime);
        
        // Round start time down to nearest 5 minutes
        const startMinutes = startDate.getMinutes();
        const roundedStartMinutes = Math.floor(startMinutes / 5) * 5;
        const roundedStart = new Date(startDate);
        roundedStart.setMinutes(roundedStartMinutes, 0, 0);
        
        // Generate ticks every 5 minutes
        const xAxisTickVals = [];
        const xAxisTickTexts = [];
        let currentTime = roundedStart.getTime();
        
        while (currentTime <= endDate.getTime()) {
          xAxisTickVals.push(new Date(currentTime).toISOString());
          const date = new Date(currentTime);
          const hours = String(date.getHours()).padStart(2, '0');
          const minutes = String(date.getMinutes()).padStart(2, '0');
          xAxisTickTexts.push(hours + ':' + minutes);
          currentTime += FIVE_MINUTES_MS;
        }
        
        // Store these for use in relayout
        const bottomXAxisTickVals = xAxisTickVals;
        const bottomXAxisTickTexts = xAxisTickTexts;

        // Configure all axes FIRST before creating traces
        subplotData.forEach((subplot, subplotIndex) => {
          const row = subplotIndex + 1;
          // Calculate domain from bottom (0) to top (1)
          // In Plotly, domain [0, 0.3] is at bottom, domain [0.7, 1.0] is at top
          // Row 1 gets highest domain (top visually), last row (numSubplots) gets lowest domain (bottom visually)
          // So row numSubplots is the bottom subplot where x-axis should be shown
          const bottom = (numSubplots - row) * (subplotHeight + verticalSpacing);
          const top = bottom + subplotHeight;
          
          console.log('Subplot row ' + row + ' (' + subplot.displayName + '): domain=[' + bottom.toFixed(3) + ', ' + top.toFixed(3) + '], isBottom=' + (row === numSubplots));
          
          // Plotly axis naming: row 1 uses 'xaxis'/'yaxis', row 2+ uses 'xaxis2'/'yaxis2', etc.
          // IMPORTANT: Use string format that Plotly expects
          const xaxisKey = row === 1 ? 'x' : 'x' + row;
          const yaxisKey = row === 1 ? 'y' : 'y' + row;
          const xaxisLayoutKey = row === 1 ? 'xaxis' : 'xaxis' + row;
          const yaxisLayoutKey = row === 1 ? 'yaxis' : 'yaxis' + row;
          
          console.log('Setting up subplot ' + row + ' (' + subplot.displayName + '): yaxis=' + yaxisLayoutKey + ', domain=[' + bottom.toFixed(3) + ', ' + top.toFixed(3) + ']');
          
          // Configure y-axis FIRST with domain - this creates the separate subplot
          // The domain property is what creates separate subplots in Plotly
          layout[yaxisLayoutKey] = {
            range: [0, 1.1], // Small padding to prevent lines from being cut off
            domain: [bottom, top], // Vertical position - THIS creates the separate subplot
            tickvals: [],
            ticktext: [],
            showticklabels: false, // Hide y-axis labels to save space
            showgrid: true,
            gridcolor: '#e0e0e0',
            title: '', // Remove title - we'll add it as annotation
            side: 'left',
            fixedrange: false // Allow zoom but keep default range tight
          };
          
          // Add annotation for operation type name horizontally between Active and Idle
          // Position it at the middle of the y-axis range (0.5) and left side of the chart
          const annotationX = 0.02; // Left side of chart (2% from left)
          const annotationY = (bottom + top) / 2; // Middle of this subplot's domain
          const annotationYRef = 'paper'; // Use paper coordinates for y
          
          layout.annotations.push({
            text: subplot.displayName,
            x: annotationX,
            y: annotationY,
            xref: 'paper',
            yref: 'paper',
            xanchor: 'left',
            yanchor: 'middle',
            showarrow: false,
            font: { size: 12, color: '#333' },
            bgcolor: 'rgba(255, 255, 255, 0.8)',
            bordercolor: 'rgba(255, 255, 255, 0.8)',
            borderwidth: 1
          });

          // Configure x-axis - anchor to y-axis
          // Create separate x-axes for each subplot, but only show labels on bottom one
          // All x-axes will share the same range and be positioned at bottom of their subplot
          const isBottom = row === numSubplots;
          
          layout[xaxisLayoutKey] = {
            type: 'date',
            range: xAxisRange,
            domain: [0, 1],
            anchor: yaxisLayoutKey,
            showgrid: false,
            showticklabels: isBottom, // Only show labels on bottom subplot
            zeroline: false,
            side: 'bottom',
            position: bottom // Position at bottom of this subplot's domain
          };
          
          // Only configure ticks for bottom subplot
          if (isBottom) {
            layout[xaxisLayoutKey].tickmode = 'array';
            layout[xaxisLayoutKey].tickvals = bottomXAxisTickVals;
            layout[xaxisLayoutKey].ticktext = bottomXAxisTickTexts;
            layout[xaxisLayoutKey].tickangle = -45;
            layout[xaxisLayoutKey].title = 'Time';
          } else {
            // Explicitly hide everything for non-bottom subplots
            layout[xaxisLayoutKey].tickmode = 'array';
            layout[xaxisLayoutKey].tickvals = [];
            layout[xaxisLayoutKey].ticktext = [];
            layout[xaxisLayoutKey].showline = false;
            layout[xaxisLayoutKey].visible = false; // Completely hide non-bottom x-axes
          }
          
          // Ensure bottom x-axis is visible
          if (isBottom) {
            layout[xaxisLayoutKey].visible = true;
            layout[xaxisLayoutKey].showline = true;
          }
        });

        // NOW create traces for each subplot
        subplotData.forEach((subplot, subplotIndex) => {
          const row = subplotIndex + 1;
          // Use 'x'/'y' for trace references, 'xaxis'/'yaxis' for layout
          // Each trace uses its own xaxis/yaxis pair (for proper positioning)
          // But only the bottom x-axis will show labels
          const xaxisKey = row === 1 ? 'x' : 'x' + row;
          const yaxisKey = row === 1 ? 'y' : 'y' + row;

          // Sort operations by start time for this subplot
          const sortedOps = [...subplot.operations].sort((a, b) => a.start - b.start);

          // Initial steady segment (from chart start to first operation)
          if (sortedOps.length > 0) {
            const steadyTrace = {
              x: [new Date(chartStartTime).toISOString(), new Date(sortedOps[0].start).toISOString()],
              y: [0, 0],
              mode: 'lines',
              line: { shape: 'hv', color: '#808080', width: 2 },
              hoverinfo: 'skip',
              showlegend: false,
              xaxis: xaxisKey,
              yaxis: yaxisKey
            };
            console.log('Adding steady trace to ' + yaxisKey + ' for subplot ' + row);
            traces.push(steadyTrace);
          }

          // Group consecutive or overlapping operations into continuous sequences
          // For each sequence, we'll only show vertical lines at the start of first and end of last
          const continuousSequences = [];
          let currentSequence = [];
          
          sortedOps.forEach((op, opIndex) => {
            // Ensure this operation matches the subplot type
            if (op.name.trim() !== subplot.type) {
              console.error('Error: Operation type mismatch in subplot:', subplot.type, 'Operation:', op.name);
              return; // Skip this operation if it doesn't match
            }
            
            if (currentSequence.length === 0) {
              // Start a new sequence
              currentSequence.push(op);
            } else {
              const lastOpInSequence = currentSequence[currentSequence.length - 1];
              // Check if this operation is consecutive or overlapping with the last one in sequence
              if (op.start <= lastOpInSequence.end) {
                // Consecutive or overlapping - add to current sequence
                currentSequence.push(op);
              } else {
                // Gap detected - finish current sequence and start a new one
                continuousSequences.push([...currentSequence]);
                currentSequence = [op];
              }
            }
          });
          
          // Add the last sequence
          if (currentSequence.length > 0) {
            continuousSequences.push(currentSequence);
          }
          
          // Now create traces for each continuous sequence
          continuousSequences.forEach((sequence, seqIndex) => {
            const firstOp = sequence[0];
            // Find the maximum end time among all operations in this sequence (for continuous/overlapping ops)
            const lastOp = sequence.reduce((latest, op) => op.end > latest.end ? op : latest, sequence[0]);
            // Get operation color - ensure it's not gray (gray is only for steady state and vertical lines)
            let opColor = subplot.color;
            const steadyColor = '#808080';
            // Double-check: if color is gray and this is not a Steady operation, fix it
            if (opColor === steadyColor && subplot.type !== 'Steady') {
              // Use operation colors map to get correct color
              const normalizedType = subplot.type.trim();
              if (operationColors[normalizedType] && operationColors[normalizedType] !== steadyColor) {
                opColor = operationColors[normalizedType];
                console.log('Fixed gray color for subplot type:', subplot.type, 'new color:', opColor);
              } else {
                // Fallback to blue if still not found
                opColor = '#1f77b4';
                console.warn('Warning: Operation type', subplot.type, 'not in color map, using blue');
              }
            }
            
            // Check if there's a gap before this sequence
            const prevSequence = seqIndex > 0 ? continuousSequences[seqIndex - 1] : null;
            const prevSequenceLastEnd = prevSequence ? prevSequence.reduce((latest, op) => op.end > latest.end ? op : latest, prevSequence[0]).end : 0;
            const hasGapBefore = !prevSequence || prevSequenceLastEnd < firstOp.start;
            
            // Check if there's a gap after this sequence
            const nextSequence = seqIndex < continuousSequences.length - 1 ? continuousSequences[seqIndex + 1] : null;
            const sequenceLastEnd = lastOp.end; // Maximum end time in this sequence
            const hasGapAfter = !nextSequence || sequenceLastEnd < nextSequence[0].start;
            
            // Create operation lines for all operations in this sequence
            sequence.forEach((op, opIndex) => {
              // Operation line (horizontal at Active level) - uses operation-specific color, NOT gray
              // Ensure color is not gray (gray is only for vertical lines and steady segments)
              const steadyColor = '#808080';
              let finalOpColor = opColor;
              if (finalOpColor === steadyColor) {
                // Fallback: get color directly from operation colors map
                const normalizedOpName = op.name.trim();
                if (operationColors[normalizedOpName] && operationColors[normalizedOpName] !== steadyColor) {
                  finalOpColor = operationColors[normalizedOpName];
                  console.log('Fixed gray color for operation:', op.name, 'new color:', finalOpColor);
                } else {
                  // Use first available color as last resort
                  finalOpColor = '#1f77b4';
                  console.warn('Warning: Operation', op.name, 'not in color map, using default blue');
                }
              }
              
              const opTrace = {
                x: [new Date(op.start).toISOString(), new Date(op.end).toISOString()],
                y: [1, 1],
                mode: 'lines',
                line: { shape: 'hv', color: finalOpColor, width: 3 }, // Must be operation-specific color, NOT gray
                hoverinfo: 'skip',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              };
              if (seqIndex === 0 && opIndex === 0) {
                console.log('First operation trace for ' + subplot.displayName + ' assigned to ' + yaxisKey);
              }
              traces.push(opTrace);
              
              // Start dot with full info (for all operations)
              const startTimeStr = new Date(op.start).toLocaleString();
              const endTimeStr = new Date(op.end).toLocaleString();
              const instrumentsList = op.instruments.length > 0 
                ? op.instruments.map(inst => inst.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join(', ')
                : 'No instruments';
              const startHoverText = 
                'Operation: ' + op.name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '<br>' +
                'StartTime: ' + startTimeStr + '<br>' +
                'EndTime: ' + endTimeStr + '<br>' +
                'Instruments: ' + instrumentsList;

              traces.push({
                x: [new Date(op.start).toISOString()],
                y: [1],
                mode: 'markers',
                marker: { size: 10, color: opColor, symbol: 'circle', line: { color: opColor, width: 2 } },
                hovertext: [startHoverText],
                hoverinfo: 'text',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              });

              // End dot with timestamp (for all operations)
              const endHoverText = 'EndTime: ' + endTimeStr;
              traces.push({
                x: [new Date(op.end).toISOString()],
                y: [1],
                mode: 'markers',
                marker: { size: 10, color: opColor, symbol: 'circle', line: { color: opColor, width: 2 } },
                hovertext: [endHoverText],
                hoverinfo: 'text',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              });
            });
            
            // Vertical transition at start of sequence - only if there's a gap before
            if (hasGapBefore) {
              traces.push({
                x: [new Date(firstOp.start).toISOString(), new Date(firstOp.start).toISOString()],
                y: [0, 1],
                mode: 'lines',
                line: { shape: 'linear', color: '#808080', width: 2 },
                hoverinfo: 'skip',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              });
            }

            // Vertical transition at end of sequence - only at the last end date point
            if (hasGapAfter) {
              traces.push({
                x: [new Date(lastOp.end).toISOString(), new Date(lastOp.end).toISOString()],
                y: [1, 0],
                mode: 'lines',
                line: { shape: 'linear', color: '#808080', width: 2 },
                hoverinfo: 'skip',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              });
            }
            
            // Steady segment after this sequence (if there's a gap before next sequence)
            if (nextSequence) {
              // Gap between sequences - show steady segment
              traces.push({
                x: [new Date(lastOp.end).toISOString(), new Date(nextSequence[0].start).toISOString()],
                y: [0, 0],
                mode: 'lines',
                line: { shape: 'hv', color: '#808080', width: 2 },
                hoverinfo: 'skip',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              });
            } else if (hasGapAfter) {
              // Last sequence - steady segment to chart end (only if there's a gap after)
              traces.push({
                x: [new Date(lastOp.end).toISOString(), new Date(chartEndTime).toISOString()],
                y: [0, 0],
                mode: 'lines',
                line: { shape: 'hv', color: '#808080', width: 2 },
                hoverinfo: 'skip',
                showlegend: false,
                xaxis: xaxisKey,
                yaxis: yaxisKey
              });
            }
          });
        });
        
        console.log('Total traces created: ' + traces.length);
        const traceYaxisCounts = {};
        traces.forEach(t => {
          const yax = t.yaxis || 'none';
          traceYaxisCounts[yax] = (traceYaxisCounts[yax] || 0) + 1;
        });
        console.log('Trace distribution by yaxis:', traceYaxisCounts);
        console.log('Layout yaxes:', Object.keys(layout).filter(k => k.startsWith('yaxis')));
        console.log('Layout xaxes:', Object.keys(layout).filter(k => k.startsWith('xaxis')));
        
        // Verify a few sample traces
        console.log('Sample trace 0 yaxis:', traces[0]?.yaxis, 'xaxis:', traces[0]?.xaxis);
        console.log('Sample trace 10 yaxis:', traces[10]?.yaxis, 'xaxis:', traces[10]?.xaxis);
        console.log('Sample trace 20 yaxis:', traces[20]?.yaxis, 'xaxis:', traces[20]?.xaxis);
        
        // Log the actual yaxis domains from layout
        Object.keys(layout).filter(k => k.startsWith('yaxis')).forEach(key => {
          console.log('Layout ' + key + ' domain:', layout[key].domain);
        });

        const config = {
          responsive: true,
          displayModeBar: false, // Hide the entire toolbar/panel
          displaylogo: false,
          modeBarButtonsToRemove: ['lasso2d', 'select2d']
        };

        console.log('Rendering Plotly chart with', traces.length, 'traces and', Object.keys(layout).filter(k => k.startsWith('yaxis')).length, 'yaxes');
        console.log('Layout keys:', Object.keys(layout));
        console.log('Sample trace:', traces[0]);
        
        // Double-check: verify all traces have correct axis references
        traces.forEach((trace, idx) => {
          if (!trace.xaxis || !trace.yaxis) {
            console.error('Trace', idx, 'missing axis references:', trace);
          }
        });
        
        // Try rendering - if it fails, Plotly will show errors
        try {
          console.log('Attempting to render Plotly chart...');
          window.Plotly.newPlot(target, traces, layout, config).then(() => {
            console.log('Plotly chart rendered successfully');
            // Verify x-axis visibility after rendering
            const finalLayout = target.layout;
            console.log('=== X-AXIS CONFIGURATION CHECK ===');
            for (let i = 1; i <= numSubplots; i++) {
              const xaxisKey = i === 1 ? 'xaxis' : 'xaxis' + i;
              const xaxis = finalLayout[xaxisKey];
              console.log('X-axis ' + xaxisKey + ':', {
                visible: xaxis?.visible,
                showticklabels: xaxis?.showticklabels,
                overlaying: xaxis?.overlaying,
                tickvals: xaxis?.tickvals?.length || 0,
                ticktext: xaxis?.ticktext?.length || 0
              });
            }
            
            // Force hide labels on non-bottom x-axes using DOM manipulation
            setTimeout(() => {
              const plotDiv = target.querySelector('.plotly');
              if (plotDiv) {
                // Hide labels on all x-axes except the bottom one
                for (let i = 1; i <= numSubplots; i++) {
                  if (i !== numSubplots) {
                    const axisClass = i === 1 ? 'x1tick' : 'x' + i + 'tick';
                    const wrongAxisLabels = plotDiv.querySelectorAll('.' + axisClass + ' text');
                    wrongAxisLabels.forEach(label => {
                      label.style.display = 'none';
                      label.style.visibility = 'hidden';
                    });
                    console.log('Hiding labels on xaxis' + i + ' (' + wrongAxisLabels.length + ' labels)');
                  }
                }
                
                // Ensure bottom x-axis labels are visible
                const bottomAxisClass = numSubplots === 1 ? 'x1tick' : 'x' + numSubplots + 'tick';
                const bottomAxisLabels = plotDiv.querySelectorAll('.' + bottomAxisClass + ' text');
                bottomAxisLabels.forEach(label => {
                  label.style.display = 'block';
                  label.style.visibility = 'visible';
                });
                console.log('Showing labels on xaxis' + numSubplots + ' (' + bottomAxisLabels.length + ' labels)');
              }
            }, 100);
          }).catch(err => {
            console.error('Plotly rendering error:', err);
          });
        } catch (error) {
          console.error('Error rendering Plotly chart:', error);
        }
      }

      if (document.readyState === 'complete') {
        renderOperationsChart();
      } else {
        window.addEventListener('load', renderOperationsChart);
      }
    })();
  </script>
  `;
}

