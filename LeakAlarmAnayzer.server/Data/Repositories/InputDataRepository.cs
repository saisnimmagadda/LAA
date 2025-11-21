using Data.Repositories.Contracts;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Data.Repositories
{
    public class InputDataRepository:IInputDataRepository
    {
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadLDData(List<string> instruments, List<string> csvFiles)
        {
            Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache = new Dictionary<string, List<(DateTime Time, double Value)>>();
            try
            {
                foreach (string instrument in instruments)
                {
                    // Load value data
                    string fileEndWithValue = instrument + "-VOL.csv";
                    string fileNameValue = csvFiles.FirstOrDefault(f => f.EndsWith(fileEndWithValue, StringComparison.OrdinalIgnoreCase))!;

                    if (!string.IsNullOrEmpty(fileNameValue))
                    {
                        var valueData = new List<(DateTime Time, double Value)>();
                        var lines = File.ReadAllLines(fileNameValue).Skip(1);

                        foreach (var line in lines)
                        {
                            var parts = line.Split(',');
                            if (parts.Length >= 2 &&
                                DateTime.TryParse(parts[0].Trim(), CultureInfo.InvariantCulture, out DateTime time) &&
                                double.TryParse(parts[1].Trim(), out double value))
                            {
                                valueData.Add((time, value));
                            }
                        }
                        _valueDataCache[instrument] = valueData;
                    }
                }
            }
            catch(Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
            
            return _valueDataCache;
        }
        public Dictionary<string, List<(DateTime Time, double Value)>> LoadInstrumentsData(List<string> instruments, List<string> csvFiles)
        {
            Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache = new Dictionary<string, List<(DateTime Time, double Value)>>();
            try
            {
                foreach (string instrument in instruments)
                {
                    // Load value data
                    string fileEndWithValue = instrument + "^Value.csv";
                    string fileNameValue = csvFiles.FirstOrDefault(f => f.EndsWith(fileEndWithValue, StringComparison.OrdinalIgnoreCase))!;

                    if (!string.IsNullOrEmpty(fileNameValue))
                    {
                        var valueData = new List<(DateTime Time, double Value)>();
                        var lines = File.ReadAllLines(fileNameValue).Skip(1);

                        foreach (var line in lines)
                        {
                            var parts = line.Split(',');
                            if (parts.Length >= 2 &&
                                DateTime.TryParse(parts[0].Trim(), CultureInfo.InvariantCulture, out DateTime time) &&
                                double.TryParse(parts[1].Trim(), out double value))
                            {
                                valueData.Add((time, value));
                            }
                        }
                        _valueDataCache[instrument] = valueData;
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }

            return _valueDataCache;
        }

        public Dictionary<string, List<(DateTime Time, int quality)>> LoadInstrumentsQuality(List<string> instruments, List<string> csvFiles)
        {
            Dictionary<string, List<(DateTime Time, int quality)>> _qualityDataCache = new Dictionary<string, List<(DateTime Time, int quality)>>(); try
            {
                foreach (string instrument in instruments)
                {
                    // Load quality data
                    string fileEndWithQuality = instrument + "^Quality.csv";
                    string fileNameQuality = csvFiles.FirstOrDefault(f => f.EndsWith(fileEndWithQuality, StringComparison.OrdinalIgnoreCase))!;

                    if (!string.IsNullOrEmpty(fileNameQuality))
                    {
                        var qualityData = new List<(DateTime Time, int Quality)>();
                        var lines = File.ReadAllLines(fileNameQuality).Skip(1);

                        foreach (var line in lines)
                        {
                            var parts = line.Split(',');
                            if (parts.Length >= 2 &&
                                DateTime.TryParse(parts[0].Trim(), CultureInfo.InvariantCulture, out DateTime time) &&
                                int.TryParse(parts[1].Trim(), out int quality))
                            {
                                qualityData.Add((time, quality));
                            }
                        }
                        _qualityDataCache[instrument] = qualityData;
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }

            return _qualityDataCache;
        }



        public  Dictionary<string, List<(DateTime Time, double Value)>> ReadParamSeries(
        string csvPath, List<string>instrumentNames,bool areLdParams, bool areInstruments)
        {
            var result = new Dictionary<string, List<(DateTime Time, double Value)>>(StringComparer.OrdinalIgnoreCase);

            // Read all lines (streaming also fine; this is straightforward & clear)
            var allLines = File.ReadAllLines(csvPath);
            if (allLines.Length == 0) return result;

            // Header
            ////var headers = SplitCsvLine(allLines[0], delimiter);
            var headers = allLines[0].Split(',').ToList();
            if (headers.Count == 0) return result;

            // Build mappings: for every NON-EMPTY parameter header, use the previous column as its LocalTime
            // (That previous header may be empty or "LocalTime" — that's okay.)
            var mappings = new List<(string Param, int TimeIdx, int ValIdx)>();
            for (int col = 1; col < headers.Count; col++)
            {
                var paramName = headers[col].Trim();
               //// if (paramName.Length == 0) continue; // skip unnamed parameter columns
                if(paramName.Contains("LocalTime")) continue;
                if (paramName.Contains("Quality")) continue;
                if (areLdParams && paramName.Contains("Value")) continue;
                if (areInstruments && !paramName.Contains("Value")) continue;
                if (areInstruments && paramName.Contains("Value")){
                    var parts = paramName.Split('^');
                    if (!instrumentNames.Contains(parts[0])) continue;
                    paramName = parts[0];
                }
                int timeIdx = col - 1;
                mappings.Add((paramName, timeIdx, col));
                result[paramName] = new List<(DateTime, double)>(capacity: 1024);
            }

            if (mappings.Count == 0) return result;

            // Data rows
            for (int i = 1; i < allLines.Length; i++)
            {
                var line = allLines[i];
                if (string.IsNullOrWhiteSpace(line)) continue;

                ////var parts = SplitCsvLine(line, delimiter);
                var parts = line.Split(',').ToList();
                if (parts.Count == 0) continue;

                foreach (var (param, timeIdx, valIdx) in mappings)
                {
                    if (timeIdx >= parts.Count || valIdx >= parts.Count) continue;

                    var timeText = parts[timeIdx].Trim();
                    var valText = parts[valIdx].Trim();

                    if (!DateTime.TryParse(timeText, CultureInfo.InvariantCulture, out var ts)) continue;
                    if (!double.TryParse(valText, NumberStyles.Float | NumberStyles.AllowThousands,
                                         CultureInfo.InvariantCulture, out var value)) continue;

                    result[param].Add((ts, value));
                }
            }

            // Sort each series by time (CSV might not be sorted)
            foreach (var kv in result)
                kv.Value.Sort((a, b) => a.Time.CompareTo(b.Time));

            return result;
        }


        public  Dictionary<string, List<(DateTime Time, int quality)>> ReadParamSeriesQuality(
        string csvPath, List<string> instrumentNames)
        {
            var result = new Dictionary<string, List<(DateTime Time, int quality)>>(StringComparer.OrdinalIgnoreCase);

            // Read all lines (streaming also fine; this is straightforward & clear)
            var allLines = File.ReadAllLines(csvPath);
            if (allLines.Length == 0) return result;

            // Header
            ////var headers = SplitCsvLine(allLines[0], delimiter);
            var headers = allLines[0].Split(',').ToList();
            if (headers.Count == 0) return result;

            // Build mappings: for every NON-EMPTY parameter header, use the previous column as its LocalTime
            // (That previous header may be empty or "LocalTime" — that's okay.)
            var mappings = new List<(string Param, int TimeIdx, int ValIdx)>();
            for (int col = 1; col < headers.Count; col++)
            {
                var paramName = headers[col].Trim();
                //// if (paramName.Length == 0) continue; // skip unnamed parameter columns
                if (paramName.Contains("LocalTime")) continue;
                if (!paramName.Contains("Quality")) continue;
                var parts= paramName.Split('^');
                if(!instrumentNames.Contains(parts[0])) continue;
                paramName = parts[0];
                int timeIdx = col - 1;
                mappings.Add((paramName, timeIdx, col));
                result[paramName] = new List<(DateTime, int)>(capacity: 1024);
            }

            if (mappings.Count == 0) return result;

            // Data rows
            for (int i = 1; i < allLines.Length; i++)
            {
                var line = allLines[i];
                if (string.IsNullOrWhiteSpace(line)) continue;

                ////var parts = SplitCsvLine(line, delimiter);
                var parts = line.Split(',').ToList();
                if (parts.Count == 0) continue;

                foreach (var (param, timeIdx, valIdx) in mappings)
                {
                    if (timeIdx >= parts.Count || valIdx >= parts.Count) continue;

                    var timeText = parts[timeIdx].Trim();
                    var valText = parts[valIdx].Trim();

                    if (!DateTime.TryParse(timeText, CultureInfo.InvariantCulture, out var ts)) continue;
                    if (!int.TryParse(valText, NumberStyles.Float | NumberStyles.AllowThousands,
                                         CultureInfo.InvariantCulture, out var value)) continue;

                    result[param].Add((ts, value));
                }
            }

            // Sort each series by time (CSV might not be sorted)
            foreach (var kv in result)
                kv.Value.Sort((a, b) => a.Time.CompareTo(b.Time));

            return result;
        }

        // Minimal CSV splitter that respects quoted fields ("a,b",c)
        ////private static List<string> SplitCsvLine(string line, char delimiter)
        ////{
        ////    var fields = new List<string>();
        ////    if (string.IsNullOrEmpty(line)) { fields.Add(string.Empty); return fields; }

        ////    var sb = new System.Text.StringBuilder(line.Length);
        ////    bool inQuotes = false;

        ////    for (int i = 0; i < line.Length; i++)
        ////    {
        ////        char c = line[i];

        ////        if (c == '"')
        ////        {
        ////            // Handle escaped quotes ""
        ////            if (inQuotes && i + 1 < line.Length && line[i + 1] == '"')
        ////            {
        ////                sb.Append('"'); i++;
        ////            }
        ////            else
        ////            {
        ////                inQuotes = !inQuotes;
        ////            }
        ////        }
        ////        else if (c == delimiter && !inQuotes)
        ////        {
        ////            fields.Add(sb.ToString());
        ////            sb.Clear();
        ////        }
        ////        else
        ////        {
        ////            sb.Append(c);
        ////        }
        ////    }
        ////    fields.Add(sb.ToString());
        ////    return fields;
        ////}



    }
}
