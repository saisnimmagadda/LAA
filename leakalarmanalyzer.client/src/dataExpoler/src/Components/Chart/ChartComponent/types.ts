import type { ScatterLine, Dash } from 'plotly.js';

export interface PlotTrace extends Partial<Plotly.PlotData> {
  x: (Date | string)[];
  y: number[];
  name?: string;
  visible?: boolean | 'legendonly';
  originalName: string;
  type?: 'scatter' | 'scattergl';
  line?: Partial<ScatterLine> & {
    color?: string;
    dash?: Dash;
  };
  marker?: {
    symbol?: string;
    size?: number;
    color?: string;
  };
  metadata?: {
    source?: string;
    modelName?: string;
    treePath?: string;
    columnName?: string;
    downsamplingApplied?: boolean;
    originalDataCount?: number;
    timeRange?: {
      startTime: string;
      endTime: string;
    };
    // Database formula properties
    formulaId?: number | string;
    formulaName?: string;
    expression?: string;
    // Database request properties
    dbRequest?: any;
  };
  // Saved chart properties for zoomed data fetching
  originalFileName?: string;
  originalDataSourceType?: string;
  originalSheetNames?: string[];
}
