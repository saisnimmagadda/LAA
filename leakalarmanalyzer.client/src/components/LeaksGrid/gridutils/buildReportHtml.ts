// report-view.ts
import type { LeakIncident } from "../types";
import type { BackendReportResponse } from "../types";
import { renderOperationalTrendsSection } from "./renderOperationalTrendsSection.ts";
import { renderQualityInformationSection } from "./renderQualityInformationSection.ts";
import { createOperationsEffectedInstrumentsCharts } from "./renderOperationsEffectedInstrumentsCharts.ts";

/**
 * Optional: pass a custom section mapping to control which series go in which chart section.
 * By default, all series are auto-split into 4 sections with these titles.
 */
const DEFAULT_SECTION_TITLES = [
  "Leak Detection Parameters",
  "Instruments Data",
  "Chart 3",
  "Chart 4",
] as const;

type SectionConfig = { title: string; keys: string[] }[];

export function buildReportHtml(
  leakData: LeakIncident,
  reportData: BackendReportResponse,
  sectionConfig?: SectionConfig, // optional manual mapping
  hidePdfDownload?: boolean // hide PDF download button
): string {
  try {
    // Handle different data structures
    let allSeriesKeys: string[];
    let seriesMetaMap: Map<string, any>;
    let ldpSeriesMetaMap: Map<string, any> = new Map(); // Separate map for LDP data
    let labels: Date[];
    let ldpLabels: Date[] = [];
    let commonLabels: Date[] = [];
    
    if (reportData?.ldpSeries || reportData?.externalSeries || reportData?.supplyDeliverySeries || reportData?.pressureSeries || reportData?.otherSeries || reportData?.effectedQualitySeries) {
      // Use backend series structure
      const allSeries = [
        ...(reportData.ldpSeries || []),
        ...(reportData.externalSeries || []),
        ...(reportData.supplyDeliverySeries || []),
        ...(reportData.pressureSeries || []),
        ...(reportData.otherSeries || []),
        ...(reportData.effectedQualitySeries || [])
      ];
      
      allSeriesKeys = allSeries.map((s) => s.instrumentedName || s.name);
      seriesMetaMap = new Map(allSeries.map((s) => [s.instrumentedName || s.name, s]));
      
      // Create separate map for LDP series
      if (reportData.ldpSeries && reportData.ldpSeries.length > 0) {
        ldpSeriesMetaMap = new Map(reportData.ldpSeries.map((s) => [s.instrumentedName || s.name, s]));
        ldpLabels = reportData.ldpSeries[0]?.points?.map((p: any) => new Date(p.time)) || [];
        console.log('📊 LDP Series Map created with', ldpSeriesMetaMap.size, 'entries');
        console.log('📊 LDP Labels created with', ldpLabels.length, 'time points');
      }
      
      // Get common labels from non-LDP series (for other charts)
      const nonLdpSeries = [
        ...(reportData.externalSeries || []),
        ...(reportData.supplyDeliverySeries || []),
        ...(reportData.pressureSeries || []),
        ...(reportData.otherSeries || []),
        ...(reportData.effectedQualitySeries || [])
      ];
      
      if (nonLdpSeries.length > 0) {
        // Try to find the series with the most points for better timeline coverage
        const seriesWithMostPoints = nonLdpSeries.reduce((max, current) => 
          (current.points?.length || 0) > (max.points?.length || 0) ? current : max
        );
        commonLabels = seriesWithMostPoints?.points?.map((p: any) => new Date(p.time)) || [];
        console.log('📊 Using common timeline from series:', seriesWithMostPoints?.instrumentedName || seriesWithMostPoints?.name, 'with', commonLabels.length, 'points');
      }
      
      // Default to first series if no non-LDP series available
      labels = commonLabels.length > 0 ? commonLabels : (allSeries[0]?.points?.map((p: any) => new Date(p.time)) || []);
    } else if (reportData?.series && Array.isArray(reportData.series)) {
      // Use series data structure
      allSeriesKeys = reportData.series.map((s) => s.instrumentedName || s.name);
      seriesMetaMap = new Map(reportData.series.map((s) => [s.instrumentedName || s.name, s]));
      
      // Get labels from the first series points
      const firstSeries = reportData.series[0];
      labels = firstSeries?.points?.map((p: any) => new Date(p.time)) || [];
    } else {
      // Use legacy structure
      allSeriesKeys = (reportData?.seriesMeta || []).map((s) => s.key || s.file);
      seriesMetaMap = new Map((reportData?.seriesMeta || []).map((s) => [s.key || s.file, s]));
      labels = (reportData?.points || []).map((p: any) => new Date(p.t));
    }

    // Create charts based on backend series structure
    let sections: SectionConfig;
    if (reportData?.ldpSeries || reportData?.externalSeries || reportData?.supplyDeliverySeries || reportData?.pressureSeries || reportData?.otherSeries || reportData?.effectedQualitySeries) {
      console.log('📊 Using backend series structure for charts');
      sections = createBackendSeriesCharts(reportData);
      console.log('📈 Created backend series sections:', sections);
      
      // Add operation-specific charts after Supply & Delivery
      const operationSections = createOperationsEffectedInstrumentsCharts(reportData);
      if (operationSections.length > 0) {
        // Find the index of Supply & Delivery chart
        const supplyDeliveryIndex = sections.findIndex(s => s.title === 'Supply & Delivery');
        if (supplyDeliveryIndex >= 0) {
          // Insert operation charts after Supply & Delivery
          sections.splice(supplyDeliveryIndex + 1, 0, ...operationSections);
        } else {
          // If Supply & Delivery not found, append at the end
          sections.push(...operationSections);
        }
        console.log('📈 Added operation-specific sections:', operationSections);
      }
    } else if (reportData?.series && Array.isArray(reportData.series)) {
      console.log('📊 Using series data to create Value/Quality charts:', reportData.series);
      sections = createValueQualityCharts(reportData.series, allSeriesKeys);
      console.log('📈 Created Value/Quality sections:', sections);
    } else if (reportData?.groupedSeries) {
      console.log('📊 Using grouped series from backend:', reportData.groupedSeries);
      sections = createSectionsFromGroupedSeries(reportData.groupedSeries, allSeriesKeys);
      console.log('📈 Created sections from grouped series:', sections);
    } else {
      console.log('📊 No series data found, using fallback configuration');
      sections = sectionConfig?.length
        ? normalizeSectionConfig(sectionConfig, allSeriesKeys)
        : autoSectionConfig(allSeriesKeys, DEFAULT_SECTION_TITLES as unknown as string[]);
    }

    // Build datasets per section with optimized processing
    const colorPool = [
      "#2E86DE", "#E74C3C", "#F39C12", "#27AE60",
      "#9B59B6", "#16A085", "#E67E22", "#34495E",
      "#E91E63", "#00BCD4", "#FF9800", "#4CAF50",
    ];

    // Pre-calculate timeline maps for faster lookups
    const createTimelineMap = (timeline: Date[]) => {
      const map = new Map();
      timeline.forEach((timestamp, index) => {
        const timeKey = Math.floor(timestamp.getTime() / 1000); // Round to seconds for faster matching
        map.set(timeKey, index);
      });
      return map;
    };

    const ldpTimelineMap = ldpLabels.length > 0 ? createTimelineMap(ldpLabels) : null;
    const commonTimelineMap = labels.length > 0 ? createTimelineMap(labels) : null;

    const sectionData = sections.map((sec, si) => {
      // Skip processing for subtitle sections (they have empty keys)
      if (sec.title && sec.title.startsWith('__OPERATION_SUBTITLE__:')) {
        return { title: sec.title, keys: [], datasets: [] };
      }
      
      const datasets = sec.keys.map((key, ki) => {
        // Use appropriate points data based on data structure
        const pointsData = reportData?.series ? [] : (reportData?.points || []);
        
        // Determine which map to use based on section title
        const isLdpSection = sec.title.includes('Leak Detection Parameters');
        const metaMap = isLdpSection ? ldpSeriesMetaMap : seriesMetaMap;
        
        const dataset = makeDatasetForKey(key, pointsData, colorPool[(si * 4 + ki) % colorPool.length], metaMap);
        
        // For backend series structure, we need to align data with the correct timeline
        if (reportData?.ldpSeries || reportData?.externalSeries || reportData?.supplyDeliverySeries || reportData?.pressureSeries || reportData?.otherSeries || reportData?.effectedQualitySeries) {
          const seriesMeta = metaMap.get(key);
          if (seriesMeta?.points) {
            // Determine which timeline to use for this chart
            const isLdpChart = sec.title.includes('Leak Detection Parameters');
            const isQualityChart = sec.title.includes('Quality');
            const targetTimeline = isLdpChart && ldpLabels.length > 0 ? ldpLabels : labels;
            const targetTimelineMap = isLdpChart && ldpTimelineMap ? ldpTimelineMap : commonTimelineMap;
            
            // For LDP series, use the series' own timeline if available
            if (isLdpChart && seriesMeta.points.length > 0) {
              console.log('🔍 Processing LDP series:', key, 'with', seriesMeta.points.length, 'points');
              const seriesTimeline = seriesMeta.points.map((p: any) => new Date(p.time));
              const seriesData = seriesMeta.points.map((p: any) => {
                if (p.value !== null && p.value !== undefined) {
                  const num = typeof p.value === "string" ? parseFloat(p.value) : Number(p.value);
                  return Number.isFinite(num) ? num : null;
                }
                return null;
              });
              
              console.log('📈 LDP series data sample:', {
                key,
                timelineLength: seriesTimeline.length,
                dataLength: seriesData.length,
                firstDataPoint: seriesData.find((d: number | null) => d !== null),
                firstTimePoint: seriesTimeline[0]
              });
              
              return {
                ...dataset,
                data: seriesData,
                timeline: seriesTimeline
              };
            }
            
            // For quality series, use the series' own timeline if available
            if (isQualityChart && seriesMeta.points.length > 0) {
              console.log('🔍 Processing quality series:', key, 'with', seriesMeta.points.length, 'points');
              const seriesTimeline = seriesMeta.points.map((p: any) => new Date(p.time));
              const seriesData = seriesMeta.points.map((p: any) => {
                if (p.value !== null && p.value !== undefined) {
                  const num = typeof p.value === "string" ? parseFloat(p.value) : Number(p.value);
                  return Number.isFinite(num) ? num : null;
                }
                return null;
              });
            
              console.log('📈 Quality series data sample:', {
                key,
              timelineLength: seriesTimeline.length,
                dataLength: seriesData.length,
                firstDataPoint: seriesData.find((d: number | null) => d !== null),
                firstTimePoint: seriesTimeline[0]
            });
            
            return {
              ...dataset,
              data: seriesData,
              timeline: seriesTimeline
            };
          }
            
            // Create aligned data array with optimized matching
            const alignedData = targetTimeline.map((timestamp) => {
              const timeKey = Math.floor(timestamp.getTime() / 1000);
              const timelineIndex = targetTimelineMap?.get(timeKey);
              
              if (timelineIndex !== undefined && seriesMeta.points[timelineIndex]) {
                const point = seriesMeta.points[timelineIndex];
                if (point.value !== null && point.value !== undefined) {
                  const num = typeof point.value === "string" ? parseFloat(point.value) : Number(point.value);
                  return Number.isFinite(num) ? num : null;
                }
              }
              return null;
            });
            
            return {
              ...dataset,
              data: alignedData
            };
          }
        }
        
        return dataset;
      });
      return { title: sec.title, keys: sec.keys, datasets };
    });
    const plotlyStatic = "https://cdn.plot.ly/plotly-2.32.0.min.js";
    // ----- HTML -----
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Leak Analysis Report - ${escapeHtml(leakData?.model || "")}</title>
<script src="${plotlyStatic}"></script>
<style>
  :root {
    --ink:#1a202c; --muted:#718096; --rule:#2B6CB0; --heading:#2d3748;
    --paper:#fff; --bg:#f7fafc; --card:#ffffff; --border:#e2e8f0;
    --primary:#2563eb; --secondary:#0891b2; --accent:#059669; --warning:#d97706;
    --gradient-start:#1e40af; --gradient-end:#0891b2;
  }
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:var(--bg);color:var(--ink);
    font-family:Segoe UI, Roboto, system-ui, -apple-system, sans-serif;
    overflow-x: auto;
    overflow-y: auto;
    height: 100%;
    min-height: 100vh;}
  .page{width:1024px;margin:24px auto;background:var(--paper);padding:48px 56px;
    box-shadow:0 20px 60px rgba(0,0,0,.08), 0 8px 32px rgba(37,99,235,.04);
    border-radius:16px;min-height: calc(100vh - 48px);position:relative;
    border:1px solid rgba(37,99,235,.08);}
  .head{text-align:center;margin-bottom:32px;position:relative}
  .brand{display:flex;align-items:center;justify-content:center;gap:16px;margin-bottom:12px}
  .logo{width:56px;height:56px;border-radius:12px;display:flex;align-items:center;justify-content:center;
    background:linear-gradient(135deg, var(--gradient-start), var(--gradient-end));
    box-shadow:0 8px 32px rgba(37,99,235,0.25);position:relative;overflow:hidden;}
  .logo::before{content:'';position:absolute;top:0;left:0;right:0;bottom:0;
    background:linear-gradient(135deg, rgba(255,255,255,0.1), transparent);border-radius:12px;}
  .logo svg{width:75%;height:75%;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.1))}
  .title{font-size:36px;font-weight:900;letter-spacing:-.5px;
    background:linear-gradient(135deg, var(--gradient-start), var(--gradient-end));
    -webkit-background-clip:text;-webkit-text-fill-color:transparent;
    background-clip:text;color:var(--gradient-start);
    text-shadow:0 4px 8px rgba(37,99,235,0.15)}
  .rule{height:6px;background:linear-gradient(90deg, var(--gradient-start), var(--gradient-end));
    border-radius:3px;margin:18px auto 0;width:85%;box-shadow:0 2px 8px rgba(37,99,235,0.3)}
  .generated{position:absolute;top:20px;left:20px;color:var(--muted);font-size:12px;background:rgba(255,255,255,0.9);padding:4px 8px;border-radius:4px;backdrop-filter:blur(5px)}
  .meta{display:flex;gap:16px;justify-content:center;color:var(--muted);font-size:13px;margin-top:6px;flex-wrap:wrap}
  .section{margin-top:28px}
    .section h2{text-align:left;font-size:18px;color:var(--heading);margin:0 0 10px;font-weight:600}
  .section-title h2,.ldp-section h2,.operations-table h3,.causality-table h3{text-align:center;font-size:22px;font-weight:700}
  .section .subheading{font-size:18px;font-weight:600;margin:0;text-align:left}
  .section .subheading.light{font-weight:500;color:var(--muted);text-align:left;margin-bottom:10px}
  .section .operation-subtitle{font-size:20px;font-weight:700;color:var(--heading);margin:24px 0 12px;text-align:left;border-bottom:2px solid var(--border);padding-bottom:8px}
    .card{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:14px;overflow-y:auto;max-height:500px}
    .canvas-wrap{width:100%;min-height:400px;height:auto;position:relative;padding:0;margin-top:20px}
    .legend{display:flex;gap:16px;flex-wrap:wrap;justify-content:center;margin-top:8px;color:#374151;font-size:12px}
  .dot{display:inline-block;width:10px;height:10px;border-radius:999px;margin-right:6px;vertical-align:middle}
  .placeholder{display:flex;align-items:center;justify-content:center;min-height:400px;color:#94a3b8;font-style:italic;background:#f8fafc;border:1px dashed var(--border);border-radius:8px;padding:0}
  .analysis{margin-top:28px;border-top:1px dashed var(--border);padding-top:16px}
  .analysis h3{font-size:18px;text-align:center;margin:0 0 12px}
  .kv{display:grid;grid-template-columns:180px 1fr;gap:10px;font-size:14px}
  .kv div:nth-child(odd){color:var(--muted)}
  
  /* Leak Info and Result Styles */
  .leak-info{margin-top:28px;border-top:1px dashed var(--border);padding-top:16px}
  .leak-info h3{font-size:18px;text-align:center;margin:0 0 12px;color:var(--heading)}
  .leak-info-content{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:16px;margin-bottom:16px}
  .leak-info-text{font-size:14px;line-height:1.6;color:var(--ink)}
  
  /* Leak Info Table Styles */
  .leak-info-table{margin-top:28px;border-top:1px dashed var(--border);padding-top:16px}
  .leak-info-table h3{font-size:18px;text-align:center;margin:0 0 12px;color:var(--heading)}
  .leak-info-table .table-container{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:16px;overflow-x:auto}
  .leak-info-table table{width:100%;border-collapse:collapse;font-size:12px}
  .leak-info-table th{background:var(--bg);color:var(--heading);font-weight:600;padding:8px 6px;text-align:left;border-bottom:2px solid var(--border);white-space:nowrap}
  .leak-info-table td{padding:8px 12px;border-bottom:1px solid var(--border);border-right:1px solid var(--border);color:var(--ink);white-space:nowrap;background:var(--paper);text-align:center}
  .leak-info-table tr:nth-child(even){background:var(--bg)}
  .leak-info-table tr:hover td{background:rgba(37,99,235,0.05)}
  
  /* Horizontal Table Styles */
  .leak-info-table .horizontal-table{width:100%;border-collapse:collapse;font-size:13px}
  .leak-info-table .horizontal-table th{background:var(--bg);color:var(--heading);font-weight:700;font-size:14px;padding:12px 16px;text-align:center;border-bottom:2px solid var(--border);border-right:1px solid var(--border);white-space:nowrap}
  .leak-info-table .horizontal-table th:last-child{border-right:none}
  .leak-info-table .horizontal-table td{background:var(--paper);color:var(--ink);padding:10px 16px;border-bottom:1px solid var(--border);border-right:1px solid var(--border);white-space:nowrap;vertical-align:middle;text-align:center}
  .leak-info-table .horizontal-table tbody tr:hover td{background:rgba(37,99,235,0.05)}
  .leak-info-table .horizontal-table tbody tr:last-child td{border-bottom:none}
  .leak-info-table .horizontal-table td:last-child{border-right:none}
  
  .leak-result{margin-top:20px;padding-top:0}
  .leak-result h4{font-size:16px;text-align:left;margin:0 0 8px;color:var(--heading);font-weight:600;font-style:italic}
  .leak-result-content{background:transparent;border:none;padding:0;margin-bottom:16px}
  .leak-result-text{font-size:14px;line-height:1.8;color:var(--ink);font-style:italic;text-align:justify}
  
/* Operations Table Styles (formerly Effected Instrument Table) */
.effected-instrument-table{margin-top:32px;border-top:1px dashed var(--border);padding-top:16px}
.effected-instrument-table h3{font-size:22px;text-align:center;margin:0 0 16px;color:var(--heading)}
.effected-instrument-table table{width:100%;border-collapse:collapse;font-size:12px}
.effected-instrument-table th{background:var(--bg);color:var(--heading);font-weight:600;padding:8px 6px;text-align:left;border-bottom:2px solid var(--border);white-space:nowrap}
.effected-instrument-table td{padding:6px;border-bottom:1px solid var(--border);color:var(--ink);vertical-align:top}
.effected-instrument-table tr:nth-child(even){background:var(--bg)}
.effected-instrument-table tr:hover{background:rgba(37,99,235,0.05)}
.effected-instrument-table .multi-value-cell{display:flex;flex-direction:column;gap:4px}
.effected-instrument-table .multi-value-item{padding:3px 8px;font-size:11px}

/* Section Title Styles */
.section-title{margin-top:32px;padding-top:16px;border-top:1px dashed var(--border)}
.section-title h2{font-size:22px;text-align:center;margin:0 0 16px;color:var(--heading);font-weight:700}

/* Quality Information Table Styles */
.quality-information-table{margin-top:32px;border-top:1px dashed var(--border);padding-top:16px}
.quality-information-table h3{font-size:22px;text-align:center;margin:0 0 16px;color:var(--heading)}
.quality-information-table table{width:100%;border-collapse:collapse;font-size:12px}
.quality-information-table th{background:var(--bg);color:var(--heading);font-weight:600;padding:8px 6px;text-align:left;border-bottom:2px solid var(--border);white-space:nowrap}
.quality-information-table td{padding:6px;border-bottom:1px solid var(--border);color:var(--ink);vertical-align:top}
.quality-information-table tr:nth-child(even){background:var(--bg)}
.quality-information-table tr:hover{background:rgba(37,99,235,0.05)}

/* Leak Analysis Table Styles (formerly Leak Result Table) */
.leak-result-table{margin-top:20px;padding-top:0}
.leak-result-table h3{font-size:18px;text-align:left;margin:0 0 12px;color:var(--heading)}
.leak-result-table table{width:100%;border-collapse:collapse;font-size:12px}
.leak-result-table th{background:var(--bg);color:var(--heading);font-weight:600;padding:8px 6px;text-align:left;border-bottom:2px solid var(--border);white-space:nowrap}
.leak-result-table td{padding:6px;border-bottom:1px solid var(--border);color:var(--ink);vertical-align:top}
.leak-result-table tr:nth-child(even){background:var(--bg)}
.leak-result-table tr:hover{background:rgba(37,99,235,0.05)}
.leak-result-table .multi-value-cell{display:flex;flex-direction:column;gap:4px}
.leak-result-table .multi-value-item{padding:3px 8px;font-size:11px}
  
  /* Causality Table Styles */
  .causality-table{margin-top:28px;border-top:1px dashed var(--border);padding-top:16px}
  .causality-table h3{font-size:18px;text-align:center;margin:0 0 12px;color:var(--heading)}
  .table-container{background:var(--card);border:1px solid var(--border);border-radius:10px;padding:16px;overflow-x:auto}
  .causality-table table{width:100%;border-collapse:collapse;font-size:12px}
  .causality-table th{background:var(--bg);color:var(--heading);font-weight:600;padding:8px 6px;text-align:left;border-bottom:2px solid var(--border);white-space:nowrap}
  .causality-table td{padding:6px;border-bottom:1px solid var(--border);color:var(--ink);white-space:nowrap}
  .causality-table tr:nth-child(even){background:var(--bg)}
  .causality-table tr:hover{background:rgba(37,99,235,0.05)}
  .causality-score{font-weight:600;color:var(--primary)}
  .operation-id{font-weight:600;color:var(--secondary)}
  .plotly-chart {
    width: 100% !important;
    height: auto !important;
    min-height: 400px !important;
    background-color: #f8f9fa !important;
  }
  
  .plotly .main-svg {
    border-radius: 8px;
    cursor: crosshair !important;
  }
  
  .plotly .modebar {
    background: rgba(255, 255, 255, 0.9) !important;
    border-radius: 6px !important;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1) !important;
    margin-top: 5px !important;
  }
  
  .plotly .modebar-btn {
    background: transparent !important;
    border: none !important;
  }
  
  .plotly .modebar-btn:hover {
    background: rgba(37, 99, 235, 0.1) !important;
    border-radius: 4px !important;
  }
  
  /* Range Selector Button Styles */
  .plotly .rangeselector {
    background: rgba(255, 255, 255, 0.95) !important;
    border: 1px solid #e5e7eb !important;
    border-radius: 6px !important;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1) !important;
  }
  
  .plotly .rangeselector-btn {
    background: transparent !important;
    border: 1px solid #e5e7eb !important;
    border-radius: 4px !important;
    margin: 2px !important;
    padding: 4px 8px !important;
    font-family: 'Century Gothic', Arial, sans-serif !important;
    font-size: 11px !important;
    color: #374151 !important;
    transition: all 0.2s ease !important;
  }
  
  .plotly .rangeselector-btn:hover {
    background: rgba(37, 99, 235, 0.1) !important;
    border-color: #2563eb !important;
    color: #2563eb !important;
  }
  
  .plotly .rangeselector-btn.active {
    background: #2563eb !important;
    border-color: #2563eb !important;
    color: white !important;
  }
  
  /* Enhanced Chart System Styles */
  .layout-selector, .time-range-selector, .range-slider-container {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: 16px;
    padding: 8px;
    background: rgba(255, 255, 255, 0.9);
    border-radius: 6px;
    border: 1px solid var(--border);
  }
  
  .layout-selector label, .time-range-selector label, .range-slider label {
    font-size: 12px;
    font-weight: 600;
    color: var(--ink);
    white-space: nowrap;
  }
  
  .layout-selector select, .time-range-selector input {
    padding: 4px 8px;
    border: 1px solid var(--border);
    border-radius: 4px;
    font-size: 12px;
  }
  
  .customization-modal {
    display: none;
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    z-index: 10000;
  }
  
  .modal-content {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: var(--paper);
    border-radius: 8px;
    box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    min-width: 400px;
    max-width: 600px;
  }
  
  .modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
  }
  
  .modal-header h3 {
    margin: 0;
    color: var(--heading);
  }
  
  .close-btn {
    background: none;
    border: none;
    font-size: 24px;
    cursor: pointer;
    color: var(--muted);
  }
  
  .modal-body {
    padding: 20px;
  }
  
  .customization-section {
    margin-bottom: 20px;
  }
  
  .customization-section h4 {
    margin: 0 0 8px 0;
    color: var(--heading);
    font-size: 14px;
  }
  
  .color-palette {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  
  .color-box {
    width: 32px;
    height: 32px;
    border-radius: 4px;
    cursor: pointer;
    border: 2px solid transparent;
    transition: all 0.2s ease;
  }
  
  .color-box:hover, .color-box.selected {
    border-color: var(--primary);
    transform: scale(1.1);
  }
  
  .modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 16px 20px;
    border-top: 1px solid var(--border);
  }
  
  .context-menu {
    position: fixed;
    background: var(--paper);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    z-index: 10001;
    min-width: 150px;
  }
  
  .context-menu-item {
    padding: 8px 16px;
    cursor: pointer;
    font-size: 12px;
    color: var(--ink);
    transition: background 0.2s ease;
  }
  
  .context-menu-item:hover {
    background: var(--bg);
  }
  
  .range-slider {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .range-slider input[type="range"] {
    width: 120px;
  }
  
  #rangeValue {
    font-size: 12px;
    color: var(--muted);
    min-width: 30px;
  }
  
  /* Header Controls */
  .header-controls {
    position: fixed;
    top: 20px;
    right: 20px;
    display: flex;
    gap: 8px;
    z-index: 1000;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(10px);
    border-radius: 8px;
    padding: 4px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  }
  .control-btn {
    background: var(--paper);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 8px 12px;
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink);
    transition: all 0.2s ease;
    display: flex;
    align-items: center;
    gap: 4px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  }
  .control-btn:hover {
    background: var(--bg);
    border-color: var(--rule);
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(0,0,0,0.15);
  }
  .control-btn:active {
    transform: translateY(0);
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  }
  .control-btn.primary {
    background: linear-gradient(135deg, var(--gradient-start), var(--gradient-end));
    color: white;
    border: none;
    box-shadow: 0 4px 12px rgba(37,99,235,0.25);
  }
  .control-btn.primary:hover {
    background: linear-gradient(135deg, var(--primary), var(--secondary));
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(37,99,235,0.35);
  }
  
  /* Zoom Controls */
  .zoom-controls {
    display: flex;
    gap: 4px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--paper);
    overflow: hidden;
  }
  .zoom-btn {
    background: transparent;
    border: none;
    padding: 8px 10px;
    cursor: pointer;
    font-size: 14px;
    font-weight: bold;
    color: var(--ink);
    transition: background 0.2s ease;
    min-width: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .zoom-btn:hover {
    background: var(--bg);
  }
  .zoom-btn:not(:last-child) {
    border-right: 1px solid var(--border);
  }
  .zoom-level {
    padding: 8px 12px;
    font-size: 11px;
    color: var(--muted);
    background: var(--bg);
    border-right: 1px solid var(--border);
    min-width: 50px;
    text-align: center;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  
  /* Fullscreen styles */
  .fullscreen {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    margin: 0 !important;
    padding: 0 !important;
    z-index: 9999 !important;
    overflow-x: auto !important;
    overflow-y: auto !important;
    background: var(--bg) !important;
  }
  
  /* Hide PDF download button when in viewer mode */
  ${hidePdfDownload ? `
  .control-btn.primary {
    display: none !important;
  }
  ` : ''}
  .fullscreen .page {
    max-width: none !important;
    width: calc(100% - 40px) !important;
    height: auto !important;
    margin: 20px !important;
    margin-top: 80px !important;
    min-height: calc(100vh - 100px) !important;
  }
  .fullscreen .header-controls {
    position: fixed !important;
    top: 10px !important;
    right: 10px !important;
    z-index: 10000 !important;
    background: rgba(255, 255, 255, 0.95) !important;
    backdrop-filter: blur(10px) !important;
    border-radius: 8px !important;
    padding: 4px !important;
    box-shadow: 0 4px 12px rgba(0,0,0,0.15) !important;
  }
  
  @media print {
    body{background:#fff !important;overflow:visible !important}
    html{overflow:visible !important}
    .page{box-shadow:none;margin:0;width:auto;padding:24px 32px;border:none}
    .header-controls{display:none !important}
    .title{
      background:none !important;
      -webkit-background-clip:unset !important;
      -webkit-text-fill-color:unset !important;
      background-clip:unset !important;
      color:#1e40af !important;
      text-shadow:none !important;
    }
    .logo{
      background:none !important;
      box-shadow:none !important;
    }
    .logo svg path[fill*="logoGradient1"] { fill: #3EE15C !important; }
    .logo svg path[fill*="logoGradient2"] { fill: #3EE15C !important; }
    .logo svg path[fill*="logoGradient3"] { fill: #38D254 !important; }
    .logo svg path[fill*="logoGradient4"] { fill: #3EE15C !important; }
    .logo svg rect[fill*="logoGradient5"] { fill: #3EE15C !important; }
    .logo svg rect[fill*="logoGradient6"] { fill: #3EE15C !important; }
    /* Override all gradient references */
    .logo svg [fill^="url(#logoGradient"] { 
      fill: #3EE15C !important; 
    }
    .logo svg path:nth-child(3) { fill: #38D254 !important; }
    .rule{
      background:#2B6CB0 !important;
      box-shadow:none !important;
    }
    .fullscreen{
      position:static !important;
      width:auto !important;
      height:auto !important;
      overflow:visible !important;
    }
    .plotly-chart{
      height: 450px !important;
      min-height: 450px !important;
    }
    .plotly .modebar{
      display: none !important;
    }
    .causality-table table{font-size:10px !important}
    .causality-table th,.causality-table td{padding:4px 3px !important}
    .effected-instrument-table table{font-size:10px !important}
    .effected-instrument-table th,.effected-instrument-table td{padding:4px 3px !important}
    .effected-instrument-table .multi-value-item{font-size:9px !important;padding:2px 6px !important}
    .leak-result-table table{font-size:10px !important}
    .leak-result-table th,.leak-result-table td{padding:4px 3px !important}
    .leak-result-table .multi-value-item{font-size:9px !important;padding:2px 6px !important}
    .leak-info-table table{font-size:10px !important}
    .leak-info-table th,.leak-info-table td{padding:4px 3px !important}
    .leak-info-table .horizontal-table{font-size:10px !important}
    .leak-info-table .horizontal-table th{font-size:11px !important;padding:8px 10px !important}
    .leak-info-table .horizontal-table td{padding:6px 10px !important}
  }
</style>
</head>
<body>
  <!-- Header Controls -->
  <div class="header-controls">
    <div class="zoom-controls">
      <div class="zoom-level" id="zoomLevel">100%</div>
      <button class="zoom-btn" id="zoomOut" title="Zoom Out">−</button>
      <button class="zoom-btn" id="zoomIn" title="Zoom In">+</button>
      <button class="zoom-btn" id="zoomReset" title="Reset Zoom">⌂</button>
    </div>
    <button class="control-btn" id="fullscreenBtn" title="Toggle Fullscreen">
      <span id="fullscreenIcon">⛶</span>
      <span id="fullscreenText">Fullscreen</span>
    </button>
    <button class="control-btn primary" id="downloadPdf" title="Download as PDF">
      <span>📄</span>
      <span>Download PDF</span>
    </button>
  </div>

  <div class="page">
    <div class="generated">Generated on: ${new Date().toLocaleString()}</div>
    <div class="head">
      <div class="brand">
        <span class="logo">
          <svg width="39" height="24" viewBox="0 0 39 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M28.667 0.105263H21.0881L22.5 5H30.0789L28.667 0.105263Z" fill="url(#logoGradient1)"/>
            <path d="M27.1295 21L23.0911 7.00001H30.67L34.7085 21H27.1295Z" fill="url(#logoGradient2)"/>
            <path d="M17.0789 0L21.943 17H14.364L9.5 0H17.0789Z" fill="url(#logoGradient3)"/>
            <path d="M17.0861 0L11.0284 21H3.44946L9.50716 0H17.0861Z" fill="url(#logoGradient4)"/>
            <rect y="20.8421" width="15.1579" height="2.84211" rx="1.42105" fill="url(#logoGradient5)"/>
            <rect x="23" y="20.8421" width="15.1579" height="2.84211" rx="1.42105" fill="url(#logoGradient6)"/>
            <defs>
              <linearGradient id="logoGradient1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#e2e8f0;stop-opacity:0.9" />
              </linearGradient>
              <linearGradient id="logoGradient2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#cbd5e1;stop-opacity:0.9" />
              </linearGradient>
              <linearGradient id="logoGradient3" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#f1f5f9;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#e2e8f0;stop-opacity:0.95" />
              </linearGradient>
              <linearGradient id="logoGradient4" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#e2e8f0;stop-opacity:0.9" />
              </linearGradient>
              <linearGradient id="logoGradient5" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#cbd5e1;stop-opacity:0.8" />
              </linearGradient>
              <linearGradient id="logoGradient6" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
                <stop offset="100%" style="stop-color:#cbd5e1;stop-opacity:0.8" />
              </linearGradient>
            </defs>
          </svg>
        </span>
        <div class="title">Leak Analysis Report</div>
      </div>
      <div class="rule"></div>
      
    </div>

    ${renderLeakInfoTableBlock(reportData)}

    ${sectionData
      .map((sec, idx) => {
        // Only render Leak Detection Parameters chart here
        if (sec.title.includes('Leak Detection Parameters')) {
          const hasData = sec.datasets.some(d => Array.isArray(d.data) && d.data.some(v => v !== null && v !== undefined));
          return `
          <div class="section ldp-section">
            <h2>${escapeHtml(sec.title)}</h2>
                ${
                  hasData
                    ? `<div class="canvas-wrap">
                         <div id="chart_${idx}" class="plotly-chart"></div>
                       </div>`
                    : `<div class="placeholder">No data available for this section</div>`
                }
          </div>`;
        }
        return '';
      })
      .join("")}

    ${renderEffectedInstrumentTableBlock(reportData)}
    
    <div class="section-title">
      <h2>Operational Trends</h2>
    </div>

    ${renderOperationalTrendsSection(reportData)}

    ${renderQualityInformationSection(reportData)}

    <div class="section-title">
      <h2>Leak Analysis Result</h2>
    </div>
    
    ${renderLeakResultBlock(reportData)}
    
    ${renderLeakResultTableBlock(reportData)}
    
    <div class="section-title">
      <h2>Charts</h2>
    </div>

    ${sectionData
      .map((sec, idx) => {
        // Render all charts EXCEPT Leak Detection Parameters
        if (!sec.title.includes('Leak Detection Parameters')) {
          // Check if this is an operation subtitle
          if (sec.title.startsWith('__OPERATION_SUBTITLE__:')) {
            const subtitleText = sec.title.replace('__OPERATION_SUBTITLE__:', '');
            return `
            <div class="section">
              <h3 class="operation-subtitle">${escapeHtml(subtitleText)}</h3>
            </div>`;
          } else if (sec.keys && sec.keys.length > 0) {
            // Regular chart section
            const hasData = sec.datasets && sec.datasets.length > 0 && sec.datasets.some(d => Array.isArray(d.data) && d.data.some(v => v !== null && v !== undefined));
            return `
            <div class="section">
              <h2>${escapeHtml(sec.title)}</h2>
                  ${
                    hasData
                      ? `<div class="canvas-wrap">
                           <div id="chart_${idx}" class="plotly-chart"></div>
                         </div>`
                      : `<div class="placeholder">No data available for this section</div>`
                  }
            </div>`;
          }
        }
        return '';
      })
      .join("")}

    ${renderCausalityTableBlock(reportData)}

    ${renderAnalysisBlock(reportData)}
  </div>

  <script>
    // Enhanced Chart System with Advanced Features
    class AdvancedChartSystem {
      constructor() {
        this.charts = new Map();
        this.syncEnabled = true;
        this.layoutMode = 'single'; // single, dual, quadrants
        this.customization = {
          colors: ['#2E86DE', '#E74C3C', '#F39C12', '#27AE60', '#9B59B6', '#16A085', '#E67E22', '#34495E'],
          lineStyles: ['solid', 'dash', 'dot', 'dashdot'],
          fontFamily: 'Segoe UI, Roboto, system-ui, -apple-system, sans-serif',
          fontSize: 12
        };
        this.timeRange = { start: null, end: null };
        this.draggedElement = null;
        this.contextMenu = null;
        this.modal = null;
        this.toolbar = null;
        this.rangeSlider = null;
      }

      // Initialize the chart system
      async initialize() {
        if (typeof Plotly === 'undefined') {
          setTimeout(() => this.initialize(), 100);
          return;
        }
        
        const labels = ${JSON.stringify(labels)};
        const ldpLabels = ${JSON.stringify(ldpLabels)};
        const sections = ${JSON.stringify(sectionData)};
        
        this.labels = labels;
        this.ldpLabels = ldpLabels;
        this.sections = sections;
        
        
        // Create customization modal
        this.createCustomizationModal();
        
        // Initialize charts
        await this.createCharts();
        
        // Setup synchronization
        this.setupSynchronization();
        
        // Setup drag and drop
        this.setupDragAndDrop();
        
        // Setup context menus
        this.setupContextMenus();
        
        // Setup keyboard shortcuts
        this.setupKeyboardShortcuts();
      }


      // Create customization modal
      createCustomizationModal() {
        const modal = document.createElement('div');
        modal.className = 'customization-modal';
        modal.innerHTML = \`
          <div class="modal-content">
            <div class="modal-header">
              <h3>Chart Customization</h3>
              <button class="close-btn">&times;</button>
            </div>
            <div class="modal-body">
              <div class="customization-section">
                <h4>Colors</h4>
                <div class="color-palette" id="colorPalette"></div>
              </div>
              <div class="customization-section">
                <h4>Line Styles</h4>
                <select id="lineStyleSelect">
                  <option value="solid">Solid</option>
                  <option value="dash">Dashed</option>
                  <option value="dot">Dotted</option>
                  <option value="dashdot">Dash-Dot</option>
                </select>
              </div>
              <div class="customization-section">
                <h4>Font</h4>
                <select id="fontFamilySelect">
                  <option value="Segoe UI">Segoe UI</option>
                  <option value="Arial">Arial</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Courier New">Courier New</option>
                </select>
                <input type="number" id="fontSizeInput" min="8" max="24" value="12" />
              </div>
            </div>
            <div class="modal-footer">
              <button id="applyCustomization" class="control-btn primary">Apply</button>
              <button id="resetCustomization" class="control-btn">Reset</button>
            </div>
          </div>
        \`;
        
        document.body.appendChild(modal);
        this.modal = modal;
        
        // Setup color palette
        this.setupColorPalette();
        
        // Event listeners
        document.querySelector('.close-btn').addEventListener('click', () => {
          this.hideCustomizationModal();
        });
        
        document.getElementById('applyCustomization').addEventListener('click', () => {
          this.applyCustomization();
        });
        
        document.getElementById('resetCustomization').addEventListener('click', () => {
          this.resetCustomization();
        });
      }

      // Setup color palette
      setupColorPalette() {
        const colorPalette = document.getElementById('colorPalette');
        this.customization.colors.forEach((color, index) => {
          const colorBox = document.createElement('div');
          colorBox.className = 'color-box';
          colorBox.style.backgroundColor = color;
          colorBox.dataset.color = color;
          colorBox.addEventListener('click', () => {
            this.selectColor(color, index);
          });
          colorPalette.appendChild(colorBox);
        });
      }

      // Create charts with enhanced features
      async createCharts() {
        for (let i = 0; i < this.sections.length; i++) {
          const sec = this.sections[i];
          // Skip subtitle sections
          if (sec.title && sec.title.startsWith('__OPERATION_SUBTITLE__:')) {
            continue;
          }
          const el = document.getElementById('chart_' + i);
          if (!el) continue;
          
          // Filter valid datasets
          const validDatasets = sec.datasets.filter(dataset => 
            Array.isArray(dataset.data) && dataset.data.some(v => v !== null && v !== undefined)
          );
          
          if (validDatasets.length === 0) {
            el.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No valid data available for this chart.</div>';
            continue;
          }
          
          // Prepare traces with enhanced styling
          const traces = validDatasets.map((dataset, traceIndex) => {
            // Check if this dataset has a custom timeline (for quality series)
            const timeline = dataset.timeline || this.labels;
            
            // Create arrays with proper time-value pairs, filtering out null values
            const timeValuePairs = [];
            for (let idx = 0; idx < timeline.length; idx++) {
                const value = dataset.data[idx];
              if (value !== null && value !== undefined) {
                timeValuePairs.push({
                  time: new Date(timeline[idx]),
                  value: value
                });
              }
            }
            
            // Separate x and y arrays - keep local timezone (don't convert to UTC)
            const x = timeValuePairs.map(pair => {
              const d = pair.time;
              // Format as local time string: YYYY-MM-DD HH:MM:SS
              const year = d.getFullYear();
              const month = String(d.getMonth() + 1).padStart(2, '0');
              const day = String(d.getDate()).padStart(2, '0');
              const hours = String(d.getHours()).padStart(2, '0');
              const minutes = String(d.getMinutes()).padStart(2, '0');
              const seconds = String(d.getSeconds()).padStart(2, '0');
              return year + '-' + month + '-' + day + ' ' + hours + ':' + minutes + ':' + seconds;
            });
            const y = timeValuePairs.map(pair => pair.value);
            
            // Define colors to match the image
            const colors = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f'];
            
            return {
              x: x,
              y: y,
              type: 'scatter',
              mode: 'lines',
              name: dataset.label,
              line: {
                color: colors[traceIndex % colors.length],
                width: 2,
                shape: 'linear'
              },
              hovertemplate: '<b>%{fullData.name}</b><br>' +
                            'Time: %{x|%Y-%m-%d %H:%M:%S}<br>' +
                            'Value: %{y}<br>' +
                            '<extra></extra>',
              showlegend: true,
              visible: true
            };
          });

          // Calculate dynamic bottom margin and legend position based on number of legend items
          const numLegendItems = traces.length;
          // Estimate average characters per legend item (rough estimate)
          const avgCharsPerItem = traces.reduce((sum, t) => sum + (t.name?.length || 20), 0) / numLegendItems;
          // Estimate width per character (approximately 7px per char at font-size 11px)
          const estimatedItemWidth = avgCharsPerItem * 7 + 40; // +40 for color box, padding
          // Calculate how many items can fit per row (assuming 950px usable width)
          const itemsPerRow = Math.max(1, Math.floor(950 / estimatedItemWidth));
          // Calculate number of rows needed
          const numRows = Math.ceil(numLegendItems / itemsPerRow);
          // Calculate height needed (25px per row)
          const legendHeight = numRows * 25;
          // Calculate bottom margin - keep legend position same, only reduce space AFTER legend
          // Base: space for x-axis labels (~40px) + legend height + minimal padding after legend (10px)
          const dynamicBottomMargin = 40 + legendHeight + 10;
          // Keep legend Y position as before to avoid overlapping with range slider
          // Start at -0.35 (keeps gap after slider), then move down based on rows
          const legendYPosition = -0.35 - (numRows * 0.08);
          
          console.log('📊 Legend calculation:', {
            numItems: numLegendItems,
            avgCharsPerItem: Math.round(avgCharsPerItem),
            itemsPerRow,
            numRows,
            legendHeight,
            dynamicBottomMargin,
            legendYPosition
          });

          const layout = {
            xaxis: {
              type: 'date',
              gridcolor: '#e5e5e5',
              showgrid: true,
              zeroline: false,
              showline: true,
              linecolor: '#000000',
              rangeselector: {
                // buttons: [
                //   {count: 1, step: "hour", stepmode: "backward", label: "1h"},
                //   {count: 6, step: "hour", stepmode: "backward", label: "6h"},
                //   {count: 12, step: "hour", stepmode: "backward", label: "12h"},
                //   {count: 1, step: "day", stepmode: "backward", label: "1d"},
                //   {count: 7, step: "day", stepmode: "backward", label: "1w"},
                //   {step: "all", label: "All"}
                // ],
                bgcolor: "rgba(255, 255, 255, 0.9)",
                bordercolor: "#e5e7eb",
                borderwidth: 1,
                font: {
                  family: 'Century Gothic, Arial, sans-serif',
                  size: 11,
                  color: '#000000'
                }
              },
              rangeslider: { 
                visible: true,
                thickness: 0.15,
                bgcolor: "rgba(0,0,0,0)",
                bordercolor: "#e5e7eb",
                borderwidth: 1
              },
              tickformat: '%H:%M',
              tickmode: 'auto',
              nticks: 8,
              tickfont: {
                family: 'Century Gothic, Arial, sans-serif',
                size: 11,
                color: '#000000'
              },
              tickangle: 0,
              showspikes: true,
              spikemode: 'across',
              spikesnap: 'cursor',
              spikethickness: 1,
              spikecolor: '#000000'
            },
            yaxis: {
              gridcolor: '#e5e5e5',
              showgrid: true,
              zeroline: false,
              showline: true,
              linecolor: '#000000',
              tickmode: 'auto',
              nticks: 8,
              showticklabels: true,
              ticklabelposition: 'outside',
              side: 'left',
              tickfont: {
                family: 'Century Gothic, Arial, sans-serif',
                size: 11,
                color: '#000000'
              },
              showspikes: true,
              spikemode: 'across',
              spikesnap: 'cursor',
              spikethickness: 1,
              spikecolor: '#000000'
            },
            legend: {
              orientation: 'h',
              y: legendYPosition,
              x: 0.5,
              xanchor: 'center',
              yanchor: 'top',
              font: {
                family: 'Century Gothic, Arial, sans-serif',
                size: 10,
                color: '#000000'
              },
              bgcolor: 'rgba(255, 255, 255, 0.95)',
              bordercolor: '#cccccc',
              borderwidth: 1,
              itemclick: 'toggle',
              itemdoubleclick: 'toggleothers',
              tracegroupgap: 3,
              itemwidth: 30,
              valign: 'top'
            },
            plot_bgcolor: 'white',
            paper_bgcolor: '#f8f9fa',
            margin: { t: 40, r: 40, b: dynamicBottomMargin, l: 60 },
            autosize: true,
            hovermode: 'x unified',
            hoverdistance: 10,
            spikedistance: -1,
            showlegend: true,
            font: {
              family: 'Century Gothic, Arial, sans-serif',
              size: 12,
              color: '#000000'
            },
            dragmode: 'pan',
            selectdirection: 'diagonal'
          };

          const config = {
            displayModeBar: true,
            modeBarButtonsToRemove: ['lasso2d', 'select2d'],
            displaylogo: false,
            toImageButtonOptions: {
              format: 'png',
              filename: sec.title.replace(/[^a-zA-Z0-9]/g, '_'),
              scale: 1
            },
            staticPlot: false,
            responsive: true,
            autosizable: true,
            hoverlabel: {
              bgcolor: 'rgba(255, 255, 255, 0.95)',
              bordercolor: '#cccccc',
              font: {
                family: 'Century Gothic, Arial, sans-serif',
                size: 12,
                color: '#000000'
              }
            },
            doubleClick: 'reset+autosize',
            showEditInChartStudio: false,
            sendData: false
          };
          try {
            await Plotly.newPlot(el, traces, layout, config);
            this.charts.set(i, el);
            // Setup chart event listeners
            this.setupChartEventListeners(el, i);
            console.log('Enhanced Plotly chart created successfully:', 'chart_' + i);
          } catch (error) {
            console.error('Error creating Plotly chart:', error);
            el.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">Chart loading failed. Please refresh the page.</div>';
          }
        }
      }

      // Setup chart event listeners
      setupChartEventListeners(element, chartIndex) {
        element.on('plotly_hover', (data) => {
          console.log('Chart hover:', data);
        });
        
        element.on('plotly_click', (data) => {
          console.log('Chart click:', data);
        });
        
        element.on('plotly_selected', (data) => {
          console.log('Chart selection:', data);
          if (data && data.range) {
            // Apply rectangle zoom with proper date handling
            const xRange = data.range.x;
            const yRange = data.range.y;
            
            if (xRange && yRange && xRange.length === 2 && yRange.length === 2) {
              // Convert date strings to proper date objects for zoom
              const startDate = new Date(xRange[0]);
              const endDate = new Date(xRange[1]);
              
              // Apply the selected range as zoom
              Plotly.relayout(element, {
                'xaxis.range': [startDate, endDate],
                'yaxis.range': [yRange[0], yRange[1]],
                'xaxis.autorange': false,
                'yaxis.autorange': false,
                'dragmode': 'pan'
              });
            }
          }
        });
        
        // Double-click to reset zoom
        element.on('plotly_doubleclick', (data) => {
          Plotly.relayout(element, {
            'xaxis.autorange': true,
            'yaxis.autorange': true,
            'dragmode': 'pan'
          });
        });
      }


      // Setup synchronization between charts
      setupSynchronization() {
        // Implementation for chart synchronization
        console.log('Chart synchronization setup');
      }

      // Setup drag and drop functionality
      setupDragAndDrop() {
        // Implementation for drag and drop
        console.log('Drag and drop setup');
      }

      // Setup context menus
      setupContextMenus() {
        // Implementation for context menus
        console.log('Context menus setup');
      }

      // Setup keyboard shortcuts
      setupKeyboardShortcuts() {
        // Implementation for keyboard shortcuts
        console.log('Keyboard shortcuts setup');
      }





      // Show customization modal
      showCustomizationModal() {
        if (this.modal) {
          this.modal.style.display = 'block';
        }
      }

      // Hide customization modal
      hideCustomizationModal() {
        if (this.modal) {
          this.modal.style.display = 'none';
        }
      }

      // Apply customization
      applyCustomization() {
        console.log('Applying customization');
        this.hideCustomizationModal();
        // Implementation for applying customization
      }

      // Reset customization
      resetCustomization() {
        console.log('Resetting customization');
        // Implementation for resetting customization
      }

      // Select color
      selectColor(color, index) {
        console.log('Selected color:', color, 'at index:', index);
        // Implementation for color selection
      }

    }

    // Initialize chart system
    const chartSystem = new AdvancedChartSystem();

    // Start initialization when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => chartSystem.initialize());
    } else {
      chartSystem.initialize();
    }
    
    // Make chart system globally available for debugging
    window.chartSystem = chartSystem;


    // Header Controls Functionality
    let currentZoom = 1;
    let isFullscreen = false;


    // Page zoom functionality
    function updateZoom(newZoom) {
      currentZoom = Math.max(0.5, Math.min(3, newZoom)); // Limit between 50% and 300%
      const page = document.querySelector('.page');
      page.style.transform = \`scale(\${currentZoom})\`;
      page.style.transformOrigin = 'top center';
      document.getElementById('zoomLevel').textContent = Math.round(currentZoom * 100) + '%';
    }

    // Zoom controls - Page zoom
    document.getElementById('zoomIn').addEventListener('click', () => {
      updateZoom(currentZoom + 0.1);
    });

    document.getElementById('zoomOut').addEventListener('click', () => {
      updateZoom(currentZoom - 0.1);
    });

    document.getElementById('zoomReset').addEventListener('click', () => {
      updateZoom(1);
    });


    // Fullscreen functionality
    document.getElementById('fullscreenBtn').addEventListener('click', () => {
      const body = document.body;
      const html = document.documentElement;
      const icon = document.getElementById('fullscreenIcon');
      const text = document.getElementById('fullscreenText');
      
      if (!isFullscreen) {
        // Enter fullscreen
        body.classList.add('fullscreen');
        html.style.overflow = 'auto';
        body.style.overflow = 'auto';
        icon.textContent = '✕';
        text.textContent = 'Exit Fullscreen';
        isFullscreen = true;
        
        // Ensure scrollbars are visible
        body.style.overflowX = 'auto';
        body.style.overflowY = 'auto';
        
      } else {
        // Exit fullscreen
        body.classList.remove('fullscreen');
        html.style.overflow = '';
        body.style.overflow = '';
        body.style.overflowX = '';
        body.style.overflowY = '';
        icon.textContent = '⛶';
        text.textContent = 'Fullscreen';
        isFullscreen = false;
      }
      
      // Force scroll recalculation
      setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
      }, 100);
    });

    // ESC key to exit fullscreen
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isFullscreen) {
        document.getElementById('fullscreenBtn').click();
      }
    });

    // PDF Download functionality
    document.getElementById('downloadPdf').addEventListener('click', async () => {
      const button = document.getElementById('downloadPdf');
      const originalText = button.innerHTML;
      
      try {
        button.innerHTML = '<span>⏳</span><span>Generating...</span>';
        button.disabled = true;
        
        // Store original styles
        const body = document.body;
        const html = document.documentElement;
        const page = document.querySelector('.page');
        const controls = document.querySelector('.header-controls');
        
        const originalBodyOverflow = body.style.overflow;
        const originalHtmlOverflow = html.style.overflow;
        const originalTransform = page.style.transform;
        const originalControlsDisplay = controls.style.display;
        
        // Prepare for PDF generation
        controls.style.display = 'none';
        page.style.transform = 'scale(1)';
        body.style.overflow = 'visible';
        html.style.overflow = 'visible';
        
        
        // Exit fullscreen if active
        if (isFullscreen) {
          body.classList.remove('fullscreen');
        }
        
        // Ensure Plotly charts are ready for printing
        if (window.chartInstances) {
          await Promise.all(window.chartInstances.map(chart => {
            if (chart) {
              return Plotly.Plots.resize(chart);
            }
          }));
        }
        await new Promise(resolve => setTimeout(resolve, 500));
        window.print();
        setTimeout(() => {
          controls.style.display = originalControlsDisplay || 'flex';
          page.style.transform = originalTransform;
          body.style.overflow = originalBodyOverflow;
          html.style.overflow = originalHtmlOverflow;
          button.innerHTML = originalText;
          button.disabled = false;
          
          
          // Restore fullscreen if it was active
          if (isFullscreen) {
            body.classList.add('fullscreen');
            body.style.overflow = 'auto';
            html.style.overflow = 'auto';
          }
        }, 1000);
        
      } catch (error) {
        console.error('PDF generation failed:', error);
        alert('PDF generation failed. Please try using your browser\\'s Print to PDF function (Ctrl+P).');
        
        // Restore button state
        button.innerHTML = originalText;
        button.disabled = false;
        document.querySelector('.header-controls').style.display = 'flex';
      }
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch(e.key) {
          case '=':
          case '+':
            e.preventDefault();
            document.getElementById('zoomIn').click();
            break;
          case '-':
            e.preventDefault();
            document.getElementById('zoomOut').click();
            break;
          case '0':
            e.preventDefault();
            document.getElementById('zoomReset').click();
            break;
          case 'p':
            e.preventDefault();
            document.getElementById('downloadPdf').click();
            break;
        }
      }
      if (e.key === 'F11') {
        e.preventDefault();
        document.getElementById('fullscreenBtn').click();
      }
    });
  </script>
</body>
</html>`;
  } catch (err: any) {
    return minimalErrorPage(err?.message || String(err));
  }
}

/* ------------------------ helpers ------------------------ */

function makeDatasetForKey(key: string, points: any[], color: string, seriesMetaMap: Map<string, any>) {
  const seriesMeta = seriesMetaMap.get(key);
  
  let data: (number | null)[];
  let label: string;
  
  // Check if this is series data structure (has points array)
  if (seriesMeta?.points && Array.isArray(seriesMeta.points)) {
    // Use series points data
    data = seriesMeta.points.map((p: any) => {
      const v = p?.value;
      if (v === null || v === undefined || v === "") return null;
      const num = typeof v === "string" ? parseFloat(v) : Number(v);
      return Number.isFinite(num) ? num : null;
    });
    
    // Use series name for label
    label = seriesMeta.name || seriesMeta.instrumentedName || key;
  } else {
    // Use legacy points data structure
    data = points.map((p) => {
      const v = p?.[key];
      if (v === null || v === undefined || v === "") return null;
      const num = typeof v === "string" ? parseFloat(v) : Number(v);
      return Number.isFinite(num) ? num : null;
    });
    
    // Get better label from series metadata
    const fileName = seriesMeta?.file || '';
    const cleanFileName = fileName ? fileName.replace(/\.csv$/i, '').replace(/[^A-Za-z0-9_\-@]/g, ' ') : '';
    label = seriesMeta?.name || seriesMeta?.displayName || seriesMeta?.description || cleanFileName || key;
  }
  
  return {
    label,
    data,
    borderColor: color,
    backgroundColor: color + "22",
    borderWidth: 2,
    pointRadius: 0,
    tension: 0.15,
  };
}

function normalizeSectionConfig(cfg: SectionConfig, allKeys: string[]): SectionConfig {
  // keep only keys that actually exist in seriesMeta
  const set = new Set(allKeys);
  return cfg.slice(0, 4).map((s, i) => ({
    title: s.title || DEFAULT_SECTION_TITLES[i] || `Chart ${i + 1}`,
    keys: (s.keys || []).filter((k) => set.has(k)),
  }));
}

function autoSectionConfig(allKeys: string[], titles: string[]): SectionConfig {
  // split into 4 nearly-even chunks
  const chunks = chunk(allKeys, 4);
  return new Array(4).fill(0).map((_, i) => ({
    title: titles[i] || `Chart ${i + 1}`,
    keys: chunks[i] || [],
  }));
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = Array.from({ length: n }, () => []);
  arr.forEach((v, i) => out[i % n].push(v));
  return out;
}

function createBackendSeriesCharts(reportData: any): SectionConfig {
  const sections: SectionConfig = [];
  
  // LDP Series Chart
  if (reportData?.ldpSeries && Array.isArray(reportData.ldpSeries) && reportData.ldpSeries.length > 0) {
    const ldpKeys = reportData.ldpSeries.map((s: any) => s.instrumentedName || s.name);
    sections.push({
      title: `Leak Detection Parameters`,
      keys: ldpKeys
    });
  }
  
  // Supply & Delivery Series Chart
  if (reportData?.supplyDeliverySeries && Array.isArray(reportData.supplyDeliverySeries) && reportData.supplyDeliverySeries.length > 0) {
    const supplyDeliveryKeys = reportData.supplyDeliverySeries.map((s: any) => s.instrumentedName || s.name);
    sections.push({
      title: `Supply & Delivery`,
      keys: supplyDeliveryKeys
    });
  }
  
  // Note: External, Pressure, Other, and Quality Series charts are now handled
  // per operation in createOperationsEffectedInstrumentsCharts, so we don't
  // create combined charts here anymore
  
  return sections;
}

function createValueQualityCharts(series: any[], allSeriesKeys: string[]): SectionConfig {
  const sections: SectionConfig = [];
  
  // Separate series into Value and Quality based on instrumentedName
  const valueKeys: string[] = [];
  const qualityKeys: string[] = [];
  
  series.forEach(serie => {
    const instrumentedName = serie.instrumentedName || '';
    const name = serie.name || '';
    
    console.log(`🔍 Processing series: ${instrumentedName} | ${name}`);
    
    // Check if it's a Value series
    if (instrumentedName.includes('^Value') || name.includes('^Value')) {
      // Extract the key from the series data structure
      const key = serie.instrumentedName || serie.name || '';
      if (allSeriesKeys.includes(key)) {
        valueKeys.push(key);
        console.log(`✅ Added to Value chart: ${key}`);
      }
    }
    // Check if it's a Quality series
    else if (instrumentedName.includes('^Quality') || name.includes('^Quality')) {
      // Extract the key from the series data structure
      const key = serie.instrumentedName || serie.name || '';
      if (allSeriesKeys.includes(key)) {
        qualityKeys.push(key);
        console.log(`✅ Added to Quality chart: ${key}`);
      }
    } else {
      console.log(`⚠️ Series not categorized: ${instrumentedName}`);
    }
  });
  
  // Create Value chart section
  if (valueKeys.length > 0) {
    sections.push({
      title: `Values (${valueKeys.length} series)`,
      keys: valueKeys
    });
  }
  
  // Create Quality chart section
  if (qualityKeys.length > 0) {
    sections.push({
      title: `Quality (${qualityKeys.length} series)`,
      keys: qualityKeys
    });
  }
  
  // If no Value/Quality series found, fallback to default grouping
  if (sections.length === 0) {
    console.log('📊 No Value/Quality series found, using default grouping');
    return autoSectionConfig(allSeriesKeys, DEFAULT_SECTION_TITLES as unknown as string[]);
  }
  
  return sections;
}

function createSectionsFromGroupedSeries(groupedSeries: any, allSeriesKeys: string[]): SectionConfig {
  const sections: SectionConfig = [];
  
  // Define preferred order for chart sections
  const preferredOrder = [
    "Volume Balance",
    "Threshold Volume", 
    "Quality",
    "Value",
    "Instrument",
    "Other"
  ];
  
  // Process groups in preferred order
  preferredOrder.forEach(groupName => {
    const seriesList = groupedSeries[groupName];
    if (Array.isArray(seriesList) && seriesList.length > 0) {
      // Extract keys from the series in this group
      const groupKeys = seriesList
        .map((series: any) => series.Key || series.key)
        .filter((key: string) => key && allSeriesKeys.includes(key));
      
      if (groupKeys.length > 0) {
        sections.push({
          title: `${groupName} (${groupKeys.length} series)`,
          keys: groupKeys
        });
      }
    }
  });
  
  // Process any remaining groups not in preferred order
  Object.entries(groupedSeries).forEach(([groupName, seriesList]: [string, any]) => {
    if (!preferredOrder.includes(groupName) && Array.isArray(seriesList) && seriesList.length > 0) {
      const groupKeys = seriesList
        .map((series: any) => series.Key || series.key)
        .filter((key: string) => key && allSeriesKeys.includes(key));
      
      if (groupKeys.length > 0) {
        sections.push({
          title: `${groupName} (${groupKeys.length} series)`,
          keys: groupKeys
        });
      }
    }
  });
  
  // If no grouped sections were created, fallback to default
  if (sections.length === 0) {
    return autoSectionConfig(allSeriesKeys, DEFAULT_SECTION_TITLES as unknown as string[]);
  }
  
  return sections;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderAnalysisBlock(reportData: any): string {
  // Supports a few likely shapes; renders nothing if not present
  const a = reportData?.analysis || reportData?.analysisResults || null;
  if (!a) return "";
  const primary = a.primaryCause ?? a.primary ?? a.cause ?? null;
  const pred    = a.prediction ?? a.predicted ?? null;
  const abnormal = a.abnormalInstruments ?? a.abnormal ?? a.instruments ?? null;

  if (!primary && !pred && !abnormal) return "";
  return `
  <div class="analysis">
    <h3>Analysis Results &amp; Causes</h3>
    <div class="kv">
      ${primary ? `<div>Primary Cause</div><div><b>${escapeHtml(String(primary))}</b></div>` : ""}
      ${pred    ? `<div>Prediction</div><div>${escapeHtml(String(pred))}</div>` : ""}
      ${abnormal ? `<div>Abnormal Instruments</div><div>${escapeHtml(String(abnormal))}</div>` : ""}
    </div>
  </div>`;
}

function renderLeakInfoTableBlock(reportData: any): string {
  const leakInfoTable = reportData?.leakInfoTable;
  if (!leakInfoTable || !Array.isArray(leakInfoTable) || leakInfoTable.length === 0) return "";
  
  // Function to calculate duration
  function calculateDuration(startTime: any, endTime: any): string {
    try {
      const start = new Date(startTime);
      const end = new Date(endTime);
      
      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        return 'N/A';
      }
      
      const diffMs = Math.abs(end.getTime() - start.getTime());
      
      const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);
      
      return days + 'd ' + hours + 'h ' + minutes + 'm ' + seconds + 's';
    } catch (error) {
      return 'N/A';
    }
  }
  
  // Find start and end time entries
  const startTimeEntry = leakInfoTable.find(item => 
    item.field && item.field.toLowerCase().includes('starttime')
  );
  const endTimeEntry = leakInfoTable.find(item => 
    item.field && item.field.toLowerCase().includes('endtime')
  );
  
  // Calculate duration
  let durationValue = 'N/A';
  if (startTimeEntry && endTimeEntry && startTimeEntry.value && endTimeEntry.value) {
    durationValue = calculateDuration(startTimeEntry.value, endTimeEntry.value);
  }
  
  // Find the index of endTimeEntry to insert duration after it
  const endTimeIndex = leakInfoTable.findIndex(item => 
    item.field && item.field.toLowerCase().includes('endtime')
  );
  
  // Create new table with duration inserted after end time
  const enrichedTable = [...leakInfoTable];
  if (endTimeIndex !== -1) {
    enrichedTable.splice(endTimeIndex + 1, 0, {
      field: 'Leak Duration',
      value: durationValue
    });
  }
  
  return `
  <div class="leak-info-table">
    <div class="table-container">
      <table class="horizontal-table">
        <thead>
          <tr>
            ${enrichedTable.map(item => '<th>' + escapeHtml(String(item.field || '')) + '</th>').join('')}
          </tr>
        </thead>
        <tbody>
            <tr>
            ${enrichedTable.map(item => '<td>' + escapeHtml(String(item.value || '')) + '</td>').join('')}
            </tr>
        </tbody>
      </table>
    </div>
  </div>`;
}

function renderLeakResultBlock(reportData: any): string {
  const leakResult = reportData?.leakResult;
  if (!leakResult) return "";
  
  return `
  <div class="leak-result">
    <h4>Executive Summary:</h4>
    <div class="leak-result-content">
      <div class="leak-result-text">${escapeHtml(leakResult)}</div>
    </div>
  </div>`;
}

function renderCausalityTableBlock(reportData: any): string {
  const causalityTable = reportData?.causalityTable;
  if (!causalityTable || !Array.isArray(causalityTable) || causalityTable.length === 0) return "";
  
  return `
  <div class="causality-table">
    <h3>Causality Analysis Table</h3>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Operation ID</th>
            <th>Event Type</th>
            <th>Mile Post</th>
            <th>Causality Score</th>
            <th>Magnitude</th>
            <th>Normalize</th>
            <th>Overlap</th>
            <th>Wave Speed</th>
            <th>LK</th>
            <th>Start Time</th>
            <th>End Time</th>
            <th>Impact End Time</th>
          </tr>
        </thead>
        <tbody>
          ${causalityTable.map(row => `
            <tr>
              <td class="operation-id">${row.operationId}</td>
              <td>${escapeHtml(row.eventType)}</td>
              <td>${row.eventMilePost}</td>
              <td class="causality-score">${Number(row.causalityScore).toFixed(3)}</td>
              <td>${Number(row.magnitude).toFixed(3)}</td>
              <td>${Number(row.normalize).toFixed(3)}</td>
              <td>${Number(row.overlap).toFixed(3)}</td>
              <td>${Number(row.waveSpeed).toFixed(3)}</td>
              <td>${Number(row.lk).toFixed(3)}</td>
              <td>${new Date(row.dialatedWindowStartTime).toLocaleString()}</td>
              <td>${new Date(row.dialatedWindowEndTime).toLocaleString()}</td>
              <td>${new Date(row.impactEndTime).toLocaleString()}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function renderEffectedInstrumentTableBlock(reportData: any): string {
  const effectedInstrumentTable = reportData?.effectedInstrumentTable;
  if (!effectedInstrumentTable || !Array.isArray(effectedInstrumentTable) || effectedInstrumentTable.length === 0) return "";
  
  return `
  <div class="effected-instrument-table operations-table">
    <h3>Operations Table</h3>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Operation ID</th>
            <th>Operation Type</th>
            <th>Affected Device/Instrument</th>
            <th>Operation Start Time</th>
            <th>Operation End Time</th>
          </tr>
        </thead>
        <tbody>
          ${effectedInstrumentTable.map(row => {
            // Handle both camelCase and PascalCase property names
            const operationId = row.OperationId ?? row.operationId ?? 'N/A';
            const operationType = row.OperationType ?? row.operationType ?? 'N/A';
            const deviceName = row.DeviceName ?? row.deviceName ?? [];
            const startTime = row.StartTime ?? row.startTime ?? null;
            const endTime = row.EndTime ?? row.endTime ?? null;
            
            return `
            <tr>
              <td>${operationId}</td>
              <td>${escapeHtml(operationType)}</td>
              <td>
                ${Array.isArray(deviceName) && deviceName.length > 0
                  ? `<div class="multi-value-cell">
                      ${deviceName.map((device: string) => `<div class="multi-value-item">${escapeHtml(device)}</div>`).join('')}
                    </div>`
                  : (deviceName ? escapeHtml(String(deviceName)) : 'N/A')
                }
              </td>
              <td>${startTime ? new Date(startTime).toLocaleString() : 'N/A'}</td>
              <td>${endTime ? new Date(endTime).toLocaleString() : 'N/A'}</td>
            </tr>
          `;
          }).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function renderLeakResultTableBlock(reportData: any): string {
  const leakResultTable = reportData?.leakResultTable;
  if (!leakResultTable || !Array.isArray(leakResultTable) || leakResultTable.length === 0) return "";
  
  return `
  <div class="leak-result-table">
    <h3>Leak Analysis Table:</h3>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            
            <th>Operation ID</th>
            <th>Operation Type</th>
            <th>Primary Cause</th>
            <th>Operation Duration</th>
            <th>Summary of Event</th>
          </tr>
        </thead>
        <tbody>
          ${leakResultTable.map(row => `
            <tr>
              
              <td>${row.operationId}</td>
              <td>${escapeHtml(row.operationType)}</td>
              <td>${escapeHtml(row.primaryCause)}</td>
              <td>${escapeHtml(row.operationDuration)}</td>
              <td>
                ${Array.isArray(row.effectedFlowMeters) && row.effectedFlowMeters.length > 0
                  ? `<div class="multi-value-cell">
                      ${row.effectedFlowMeters.map((meter: string) => `<div class="multi-value-item">${escapeHtml(meter)}</div>`).join('')}
                    </div>`
                  : 'N/A'
                }
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  </div>`;
}

function minimalErrorPage(message: string) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Report Error</title>
<style>body{font-family:Segoe UI,Arial;margin:48px} .err{color:#c0392b}</style></head>
<body><h1>⚠️ Report Generation Error</h1><p class="err">${escapeHtml(message)}</p></body></html>`;
}
