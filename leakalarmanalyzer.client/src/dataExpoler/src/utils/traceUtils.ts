/**
 * Utility functions for trace management and deduplication
 */

/**
 * Checks if a trace already exists in the traces array
 * @param existingTraces - Array of existing traces
 * @param newTrace - The new trace to check
 * @returns boolean - True if trace already exists, false otherwise
 */
export const traceExists = (existingTraces: any[], newTrace: any): boolean => {
  return existingTraces.some(existingTrace => 
    existingTrace.name === newTrace.name && 
    existingTrace.metadata?.source === newTrace.metadata?.source &&
    existingTrace.metadata?.modelName === newTrace.metadata?.modelName &&
    existingTrace.metadata?.treePath === newTrace.metadata?.treePath &&
    existingTrace.metadata?.columnName === newTrace.metadata?.columnName
  );
};

/**
 * Adds a trace to the traces array with deduplication
 * @param traces - Array of existing traces
 * @param newTrace - The new trace to add
 * @returns any[] - Updated traces array
 */
export const addTraceWithDeduplication = (traces: any[], newTrace: any): any[] => {
  if (!traceExists(traces, newTrace)) {
    return [...traces, newTrace];
  }
  return traces;
};

/**
 * Removes duplicate traces from an array based on name and metadata
 * @param traces - Array of traces to deduplicate
 * @returns any[] - Deduplicated traces array
 */
export const removeDuplicateTraces = (traces: any[]): any[] => {
  const seen = new Set<string>();
  return traces.filter(trace => {
    const key = `${trace.name}-${trace.metadata?.source}-${trace.metadata?.modelName}-${trace.metadata?.treePath}-${trace.metadata?.columnName}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
};
