import type { BackendReportResponse, OperationsInstruments } from '../types';

type SectionConfig = { title: string; keys: string[] }[];

/**
 * Creates chart sections for each operation ID based on OperationsEffectedInstruments
 * Groups instruments by their chart type (External Flow, Pressure, Other, Quality)
 */
export function createOperationsEffectedInstrumentsCharts(reportData: BackendReportResponse): SectionConfig {
  const sections: SectionConfig = [];
  
  // Get OperationsEffectedInstruments from report data
  const operationsEffectedInstruments =
    reportData.operationsEffectedInstruments ??
    (reportData as unknown as Record<string, unknown>).OperationsEffectedInstruments ??
    null;

  if (!operationsEffectedInstruments || !Array.isArray(operationsEffectedInstruments) || operationsEffectedInstruments.length === 0) {
    return sections;
  }

  // Create maps of all available instruments by series type for quick lookup
  const externalSeriesMap = new Map<string, string>();
  const pressureSeriesMap = new Map<string, string>();
  const otherSeriesMap = new Map<string, string>();
  const qualitySeriesMap = new Map<string, string>();

  // Populate maps with instrument names (using both instrumentedName and name as keys)
  if (reportData.externalSeries && Array.isArray(reportData.externalSeries)) {
    reportData.externalSeries.forEach((s: any) => {
      const key = s.instrumentedName || s.name;
      if (key) {
        externalSeriesMap.set(key, key);
        // Also add name as key if different
        if (s.name && s.name !== key) {
          externalSeriesMap.set(s.name, key);
        }
      }
    });
  }

  if (reportData.pressureSeries && Array.isArray(reportData.pressureSeries)) {
    reportData.pressureSeries.forEach((s: any) => {
      const key = s.instrumentedName || s.name;
      if (key) {
        pressureSeriesMap.set(key, key);
        if (s.name && s.name !== key) {
          pressureSeriesMap.set(s.name, key);
        }
      }
    });
  }

  if (reportData.otherSeries && Array.isArray(reportData.otherSeries)) {
    reportData.otherSeries.forEach((s: any) => {
      const key = s.instrumentedName || s.name;
      if (key) {
        otherSeriesMap.set(key, key);
        if (s.name && s.name !== key) {
          otherSeriesMap.set(s.name, key);
        }
      }
    });
  }

  if (reportData.effectedQualitySeries && Array.isArray(reportData.effectedQualitySeries)) {
    reportData.effectedQualitySeries.forEach((s: any) => {
      const key = s.instrumentedName || s.name;
      if (key) {
        qualitySeriesMap.set(key, key);
        if (s.name && s.name !== key) {
          qualitySeriesMap.set(s.name, key);
        }
      }
    });
  }

  // Process each operation
  operationsEffectedInstruments.forEach((opInstruments: OperationsInstruments) => {
    const operationId = opInstruments.Id ?? opInstruments.id ?? 0;
    const instruments = opInstruments.Instruments ?? opInstruments.instruments ?? [];

    if (instruments.length === 0) {
      return;
    }

    // Group instruments by chart type
    const externalInstruments: string[] = [];
    const pressureInstruments: string[] = [];
    const otherInstruments: string[] = [];
    const qualityInstruments: string[] = [];

    instruments.forEach((instrument: string) => {
      // Check each map (case-insensitive matching)
      // An instrument can appear in multiple series, so check all of them
      const instrumentLower = instrument.toLowerCase().trim();
      
      // Check external series (Effected External Flow Instruments)
      for (const [key, value] of externalSeriesMap.entries()) {
        if (key.toLowerCase() === instrumentLower) {
          externalInstruments.push(value);
          break;
        }
      }

      // Check pressure series (Effected Pressure Instruments)
      for (const [key, value] of pressureSeriesMap.entries()) {
        if (key.toLowerCase() === instrumentLower) {
          pressureInstruments.push(value);
          break;
        }
      }

      // Check other series (Effected Valves/Pumps/Pigs)
      for (const [key, value] of otherSeriesMap.entries()) {
        if (key.toLowerCase() === instrumentLower) {
          otherInstruments.push(value);
          break;
        }
      }

      // Check quality series (Effected Qualities)
      for (const [key, value] of qualitySeriesMap.entries()) {
        if (key.toLowerCase() === instrumentLower) {
          qualityInstruments.push(value);
          break;
        }
      }
    });

    // Count total charts for this operation
    const chartCount = 
      (externalInstruments.length > 0 ? 1 : 0) +
      (pressureInstruments.length > 0 ? 1 : 0) +
      (otherInstruments.length > 0 ? 1 : 0) +
      (qualityInstruments.length > 0 ? 1 : 0);

    // Add subtitle section (using special marker that will be rendered as subtitle)
    if (chartCount > 0) {
      sections.push({
        title: `__OPERATION_SUBTITLE__:Operation ID (${operationId}) Charts:`,
        keys: [] // Empty keys means this is a subtitle, not a chart
      });
    }

    // Create sections for each chart type that has instruments
    if (externalInstruments.length > 0) {
      sections.push({
        title: `Effected External Flow Instruments`,
        keys: externalInstruments
      });
    }

    if (pressureInstruments.length > 0) {
      sections.push({
        title: `Effected Pressure Instruments`,
        keys: pressureInstruments
      });
    }

    if (otherInstruments.length > 0) {
      sections.push({
        title: `Effected Valves/Pumps/Pigs`,
        keys: otherInstruments
      });
    }

    if (qualityInstruments.length > 0) {
      sections.push({
        title: `Effected Qualities`,
        keys: qualityInstruments
      });
    }
  });

  return sections;
}

