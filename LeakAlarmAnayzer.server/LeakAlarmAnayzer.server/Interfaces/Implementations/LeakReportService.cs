
using Data.Repositories.Contracts;
using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Domain.ReportsResult;
using Domain.ReportsResult.ResultDTO;
using InstrumentsRetriever;
using Services.Contracts;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using static System.Runtime.InteropServices.JavaScript.JSType;

namespace LeakAlarmAnalyzer.server.Interfaces.Implementations
{
    public sealed class LeakReportService : ILeakReportService
    {
        public readonly IConfiguration _configuration;
        private readonly IDataLoadingService _dataLoadingService;
        public readonly string LDSystemServers;
        public readonly string LDSystemInstallationDrive;
        public readonly IInputDataRepository _inputDataRepository;

        public LeakReportService(IConfiguration configuration, IDataLoadingService dataLoadingService, IInputDataRepository inputDataRepository)
        {
            _configuration = configuration;
            _dataLoadingService =dataLoadingService;
            LDSystemServers = configuration["LDSystemServers"] ?? string.Empty;
            LDSystemInstallationDrive = configuration["LDSystemInstallationDrive"] ?? "C";
            _inputDataRepository = inputDataRepository;
        }
        public async Task<LeakReportResult> BuildLeakReportNewAsync(ReportRequestDto q)
        {
            // ---- Inputs / base data ----
           ///// string leakLeg = q.LeakLeg;
            DateTime leakStartTimeUtc = q.StartTime; // expected UTC
           ///// DateTime leakEndTimeUtc = q.EndTime;   // expected UTC

            var configData = await _dataLoadingService.LoadDataTables(q.Model);
            var networkX = await _dataLoadingService.GetNetWorkX(configData, q.Model, q.Vbs, new List<string>());
            var graph = networkX.graph;

            var tblSENSOR = configData!.FirstOrDefault(x => x.TableName == "SENSOR");

            var instrumentsObject = new GetInstrumentsInfo(_configuration) { graph = graph };
            List<string> externalFlowInstruments = tblSENSOR is null ? new() : instrumentsObject.GetExternalFlowMeters(tblSENSOR);
            List<string> pressureInstruments = tblSENSOR is null ? new() : instrumentsObject.GetPressureMeters(tblSENSOR);

            // ---- Paths for this run ----
            DateTime leakStartCentral = leakStartTimeUtc;
            TimeZoneInfo centralZone = TimeZoneInfo.FindSystemTimeZoneById("Central Standard Time");
            if (Convert.ToBoolean(_configuration["ConversionFromUTC"]))
            {

                leakStartCentral = TimeZoneInfo.ConvertTimeFromUtc(leakStartTimeUtc, centralZone);
            }
            var safeDate = leakStartCentral.ToString("yyyy-MM-dd_HH-mm-ss");

            var outPutCsvFolder = string.Format(_configuration["outPutCsvFolder"]!, _configuration["LDSystemInstallationDrive"]) ?? "";
            var laaResultsFolder = string.Format(_configuration["LAAResults"]!, _configuration["LDSystemInstallationDrive"]) ?? "";
            var csvResultsPath = $"{q.Model}_{q.Vbs}_{q.AvgPeriod}_{safeDate}";
            var resultFolder = Path.Combine(outPutCsvFolder, csvResultsPath);
            var resultJsonPath = Path.Combine(laaResultsFolder, csvResultsPath, "resultData.json");

            if (!File.Exists(resultJsonPath))
                throw new FileNotFoundException($"Result JSON not found at: {resultJsonPath}", resultJsonPath);

            // ---- Read resultData.json ----
            string json = await File.ReadAllTextAsync(resultJsonPath);
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            string leakResult = root.TryGetProperty("LeakResult", out var lr) ? (lr.GetString() ?? "") : "";
            string leakInfo = root.TryGetProperty("LeakInfo", out var li) ? (li.GetString() ?? "") : "";
            var leakInfoTable = ParseLeakInfoToTable(leakInfo);
            ////var causalityRows = ParseCausalityTable(root);
            var causalityRows = new List<CausalityRowDto>();

            var effectedInstrumentRows = ParseAffectedInstrumentsDetailsTable(root);
            var leakResultRows = ParseLeakResultTable(root);
            var operationalTrends = ParseOperationsTrends(root);
            var effectedInstruments = ReadStringArray(root, "EffectedInstruments");
            var effectedQualities = ReadStringArray(root, "EffectedQualities");
            var qualityInfo = ParseNotGoodQualityInfo(root);
            var operationsInstruments = ParseOperationsInstruments(root);
            string csvFile = Path.Combine(resultFolder, "FinalData.csv");

            ///LDParams
            var paramsData = _inputDataRepository.ReadParamSeries(csvFile, new List<string>(), true, false);
            var effectedInstrumentsData= _inputDataRepository.ReadParamSeries(csvFile, effectedInstruments, false, true);
            var effectedQualitiesData = _inputDataRepository.ReadParamSeriesQuality(csvFile, effectedQualities);
            List<string> leakDetectionParameters = new List<string>() { "FlowBalance", "PackingRate", "VolumeBalance", "TotalThreshold" };

            (var ldpSeriesDtos, var externalSeries, var pressureSeries, var otherSeries, var effectedQualitySeries) = GetTrendsData(paramsData, effectedInstrumentsData, effectedQualitiesData, externalFlowInstruments, pressureInstruments, leakDetectionParameters);

            var supplyDeliveryFile = Path.Combine(laaResultsFolder, csvResultsPath, "SupplyDeliverySums.csv");
            var supplyDeliverySeries = _dataLoadingService.LoadSupplyDeliverySeriesFromCsv(supplyDeliveryFile);
            // ---- Build & return ----
            return new LeakReportResult
            {
                LDSystemInstallationDrive = LDSystemInstallationDrive,
                LDSystemServers = LDSystemServers,
                LeakResult = leakResult,
                LeakInfoTable = leakInfoTable,          // parsed from LeakInfo string
                CausalityTable = causalityRows,
                EffectedInstrumentTable = effectedInstrumentRows,
                LeakResultTable = leakResultRows,
                OperationalTrends= operationalTrends,
                NotGoodQualityInfos= qualityInfo,
                OperationsEffectedInstruments= operationsInstruments,
                LdpSeries = ldpSeriesDtos,
                ExternalSeries = externalSeries,          // uses ^Value.csv
                PressureSeries = pressureSeries,          // uses ^Value.csv
                OtherSeries = otherSeries,             // uses ^Value.csv
                EffectedQualitySeries = effectedQualitySeries, // uses ^Quality.csv
                SupplyDeliverySeries= supplyDeliverySeries,
                LeakDetectionParameters = leakDetectionParameters // Formatted as "PARAMETER_NAME:VALUE&INDEX"
            };
        }
        public (List<SeriesDto>, List<SeriesDto>, List<SeriesDto>, List<SeriesDto>, List<SeriesDto>) GetTrendsData(Dictionary<string, List<(DateTime Time, double Value)>> ldData,Dictionary<string, List<(DateTime Time, double Value)>> effInstruments, Dictionary<string, List<(DateTime Time, int quality)>>effQualities, List<string> externalFlows, List<string>pressureInstruments, List<string>ldParameters)
        {
            List<SeriesDto> ldps= new List<SeriesDto>();
            List<SeriesDto> externals = new List<SeriesDto>();
            List<SeriesDto> pressures = new List<SeriesDto>();
            List<SeriesDto> others = new List<SeriesDto>();
            List<SeriesDto> qualities = new List<SeriesDto>();

            foreach(var ldp in ldData)
            {
                SeriesDto obj = new SeriesDto();
                obj.Name = ldp.Key;
                if (!ldParameters.Contains(ldp.Key)) continue;
                obj.InstrumentedName = ldp.Key;
                List<ChartPointDto> dataPoints = ldp.Value.Select(kvp => new ChartPointDto
                                            {
                                                Time = kvp.Time,
                                                Value = kvp.Value
                                            }).OrderBy(p => p.Time).ToList();
                obj.Points = dataPoints;
                ldps.Add(obj);
            }
            foreach (var instrumentData in effInstruments)
            {
                SeriesDto obj = new SeriesDto();
                obj.Name = instrumentData.Key;
                obj.InstrumentedName = instrumentData.Key;
                List<ChartPointDto> dataPoints = instrumentData.Value.Select(kvp => new ChartPointDto
                {
                    Time = kvp.Time,
                    Value = kvp.Value
                }).OrderBy(p => p.Time).ToList();
                obj.Points = dataPoints;
                if (externalFlows.Contains(obj.Name))
                {
                    externals.Add(obj);
                }
                else if (pressureInstruments.Contains(obj.Name))
                {
                    pressures.Add(obj);
                }
                else
                {
                    others.Add(obj);
                }

            }

            foreach (var qualityData in effQualities)
            {
                SeriesDto obj = new SeriesDto();
                obj.Name = qualityData.Key;
                obj.InstrumentedName = qualityData.Key;
                List<ChartPointDto> dataPoints = qualityData.Value.Select(kvp => new ChartPointDto
                {
                    Time = kvp.Time,
                    Value = kvp.quality
                }).OrderBy(p => p.Time).ToList();
                obj.Points = dataPoints;
                qualities.Add(obj);
            }

            return (ldps, externals, pressures, others, qualities);
        }
        public async Task<LeakReportResult> BuildLeakReportAsync(ReportRequestDto q)
        {
            // ---- Inputs / base data ----
            string leakLeg = q.LeakLeg;
            DateTime leakStartTimeUtc = q.StartTime; // expected UTC
            DateTime leakEndTimeUtc = q.EndTime;   // expected UTC

            var configData = await _dataLoadingService.LoadDataTables(q.Model);
            var networkX = await _dataLoadingService.GetNetWorkX(configData, q.Model, q.Vbs, new List<string>());
            var graph = networkX.graph;

            var tblSENSOR = configData!.FirstOrDefault(x => x.TableName == "SENSOR");
            
            var instrumentsObject = new GetInstrumentsInfo(_configuration) { graph = graph };
            List<string> externalFlowInstruments = tblSENSOR is null ? new() : instrumentsObject.GetExternalFlowMeters(tblSENSOR);
            List<string> pressureInstruments = tblSENSOR is null ? new() : instrumentsObject.GetPressureMeters(tblSENSOR);

            // ---- Paths for this run ----
            DateTime leakStartCentral = leakStartTimeUtc;
            TimeZoneInfo centralZone = TimeZoneInfo.FindSystemTimeZoneById("Central Standard Time");
            if (Convert.ToBoolean(_configuration["ConversionFromUTC"]))
            {
               
                leakStartCentral = TimeZoneInfo.ConvertTimeFromUtc(leakStartTimeUtc, centralZone);
            }
            var safeDate = leakStartCentral.ToString("yyyy-MM-dd_HH-mm-ss");

            var outPutCsvFolder = string.Format(_configuration["outPutCsvFolder"]!, _configuration["LDSystemInstallationDrive"]) ?? "";
            var laaResultsFolder = string.Format(_configuration["LAAResults"]! , _configuration["LDSystemInstallationDrive"])?? "";
            var csvResultsPath = $"{q.Model}_{q.Vbs}_{q.AvgPeriod}_{safeDate}";
            var resultFolder = Path.Combine(outPutCsvFolder, csvResultsPath);
            var resultJsonPath = Path.Combine(laaResultsFolder, csvResultsPath, "resultData.json");

            if (!File.Exists(resultJsonPath))
                throw new FileNotFoundException($"Result JSON not found at: {resultJsonPath}", resultJsonPath);

            // ---- Read resultData.json ----
            string json = await File.ReadAllTextAsync(resultJsonPath);
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            string leakResult = root.TryGetProperty("LeakResult", out var lr) ? (lr.GetString() ?? "") : "";
            string leakInfo = root.TryGetProperty("LeakInfo", out var li) ? (li.GetString() ?? "") : "";
            var leakInfoTable = ParseLeakInfoToTable(leakInfo);
            var causalityRows = ParseCausalityTable(root);
            var effectedInstrumentRows= ParseAffectedInstrumentsDetailsTable(root);
            var leakResultRows = ParseLeakResultTable(root);
            var effectedInstruments = ReadStringArray(root, "EffectedInstruments");
            var effectedQualities = ReadStringArray(root, "EffectedQualities");

            // Optional order from config (if BuildLeakDetectionParametersTree expects it)
            var preferredOrder = _configuration.GetSection("LeakDetectionParameters:Order").Get<string[]>() ?? Array.Empty<string>();
            var ldpGroup = BuildLeakDetectionParametersTree(resultFolder, preferredOrder);

            var ldpCsvPaths = new List<string>();
            var leakDetectionParameters = new List<string>();
            if (ldpGroup?.Children != null)
            {
                foreach (var child in ldpGroup.Children)
                {
                    var p = child?.Data?.FullPath;
                    if (!string.IsNullOrWhiteSpace(p) && IsCsv(p))
                    {
                        ldpCsvPaths.Add(p);

                        // Parse leak detection parameters from CSV file
                        var parameters = ParseLeakDetectionParametersFromCsv(p, child?.Label ?? "");
                        leakDetectionParameters.AddRange(parameters);
                    }
                }
                ldpCsvPaths = ldpCsvPaths.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            }

            var externalSet = new HashSet<string>(externalFlowInstruments.Select(Normalize), StringComparer.OrdinalIgnoreCase);
            var pressureSet = new HashSet<string>(pressureInstruments.Select(Normalize), StringComparer.OrdinalIgnoreCase);

            var filteredExternal = effectedInstruments
                .Where(inst => externalSet.Contains(Normalize(inst)))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var filteredPressure = effectedInstruments
                .Where(inst => pressureSet.Contains(Normalize(inst)))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            var otherEffected = effectedInstruments
                .Except(filteredExternal, StringComparer.OrdinalIgnoreCase)
                .Except(filteredPressure, StringComparer.OrdinalIgnoreCase)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            // ---- Index ^Value.csv and ^Quality.csv once under resultFolder ----
            var valueCsvByInst = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            var qualityCsvByInst = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

            if (Directory.Exists(resultFolder))
            {
                foreach (var p in Directory.EnumerateFiles(resultFolder, "*.csv", SearchOption.TopDirectoryOnly))
                {
                    if (!TryParseInstrumentCsv(p, out var inst, out var measure)) continue;
                    var key = Normalize(inst);

                    if (measure.Equals("Value", StringComparison.OrdinalIgnoreCase))
                        valueCsvByInst[key] = p;
                    else if (measure.Equals("Quality", StringComparison.OrdinalIgnoreCase))
                        qualityCsvByInst[key] = p;
                }
            }

            // ---- Raw groups (Instrument -> rows) ----
            InstrumentDataResult ToValueData(string inst) => ToData(inst, valueCsvByInst);
            InstrumentDataResult ToQualityData(string inst) => ToData(inst, qualityCsvByInst);

            var externalData = filteredExternal.Select(ToValueData).ToList();
            var pressureData = filteredPressure.Select(ToValueData).ToList();
            var otherData = otherEffected.Select(ToValueData).ToList();

            // ONLY ^Quality.csv for EffectedQualities
            var effectedQualityData = effectedQualities
                .Select(ToQualityData)
                .Where(d => d.CsvPath != null)
                .ToList();

            // ---- Formatted series (for charts) from the raw groups ----
            bool timestampsAreUtc = true; // set false if your CSV times are already Central

            var externalSeries = externalData
                .Select(d => ToSeriesDto(d, centralZone, timestampsAreUtc, "^Value"))
                .Where(s => s.Points.Count > 0)
                .ToList();

            var pressureSeries = pressureData
                .Select(d => ToSeriesDto(d, centralZone, timestampsAreUtc, "^Value"))
                .Where(s => s.Points.Count > 0)
                .ToList();

            var otherSeries = otherData
                .Select(d => ToSeriesDto(d, centralZone, timestampsAreUtc, "^Value"))
                .Where(s => s.Points.Count > 0)
                .ToList();

            var effectedQualitySeries = effectedQualityData
                .Select(d => ToSeriesDto(d, centralZone, timestampsAreUtc,"^Quality"))
                .Where(s => s.Points.Count > 0)
                .ToList();
            var ldpSeriesDtos = ldpCsvPaths
                .Select(p => ReadSeriesDtoFromCsv(p, centralZone, timestampsAreUtc))
                .Where(s => s.Points.Count > 0)
                .ToList();

            // ---- Build & return ----
            return new LeakReportResult
            {
                LDSystemInstallationDrive = LDSystemInstallationDrive,
                LDSystemServers = LDSystemServers,
                LeakResult = leakResult,
                LeakInfoTable = leakInfoTable,          // parsed from LeakInfo string
                CausalityTable = causalityRows,
                EffectedInstrumentTable = effectedInstrumentRows,
                LeakResultTable = leakResultRows,
                LdpSeries = ldpSeriesDtos,
                ExternalSeries = externalSeries,          // uses ^Value.csv
                PressureSeries = pressureSeries,          // uses ^Value.csv
                OtherSeries = otherSeries,             // uses ^Value.csv
                EffectedQualitySeries = effectedQualitySeries, // uses ^Quality.csv
                LeakDetectionParameters = leakDetectionParameters // Formatted as "PARAMETER_NAME:VALUE&INDEX"
            };
        }
        public static List<LeakInfoCellDto> ParseLeakInfoToTable(string leakInfo)
        {
            var items = new List<LeakInfoCellDto>();
            if (string.IsNullOrWhiteSpace(leakInfo)) return items;

            // Split on commas that separate pairs (your example values don't contain commas)
            foreach (var part in leakInfo.Split(',', StringSplitOptions.RemoveEmptyEntries))
            {
                var kv = part.Split(':', 2, StringSplitOptions.TrimEntries);
                if (kv.Length == 2)
                    items.Add(new LeakInfoCellDto { Field = kv[0], Value = kv[1] });
            }
            return items;
        }
        public  string Normalize(string s)
        {
            // Keep letters/digits/@; drop other punctuation; lowercase
            var f = new string(s.Where(ch => char.IsLetterOrDigit(ch) || ch == '@').ToArray());
            return f.ToLowerInvariant();
        }

        public static bool IsCsv(string? path) =>
            !string.IsNullOrWhiteSpace(path) &&
            path.EndsWith(".csv", StringComparison.OrdinalIgnoreCase);
        public  bool TryParseInstrumentCsv(string path, out string instrument, out string measure)
        {
            instrument = ""; measure = "";
            var name = Path.GetFileNameWithoutExtension(path);
            if (string.IsNullOrWhiteSpace(name)) return false;

            var parts = name.Split('^'); // e.g., [..., "Instrument", "STR...@PLPress", "Value"]
            if (parts.Length < 3) return false;

            instrument = parts[^2];
            measure = parts[^1];
            return true;
        }
        public  List<string> ReadStringArray(JsonElement root, string prop)
        {
            var list = new List<string>();
            if (root.TryGetProperty(prop, out var arr) && arr.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in arr.EnumerateArray())
                {
                    var s = el.GetString();
                    if (!string.IsNullOrWhiteSpace(s)) list.Add(s!);
                }
            }
            return list;
        }

        // Convert an instrument -> (csv path + parsed rows) using an index map
        public  InstrumentDataResult ToData(string instrument, Dictionary<string, string> index)
        {
            index.TryGetValue(Normalize(instrument), out var csvPath);
            var rows = (csvPath is not null && File.Exists(csvPath)) ? ReadCsv(csvPath) : new List<Dictionary<string, string>>();
            return new InstrumentDataResult(instrument, csvPath, rows);
        }

        // Lightweight CSV reader supporting your two formats:
        //   A) LAA-style (^Value/^Quality): first line is a header like "...Instrument:MLV.003.DUM2:HYDR.Value"
        //      -> Treat following lines as "timestamp,value" and return rows with keys "Time","Value"
        //   B) Normal CSV with header row: "Col1,Col2,..."
        public static List<Dictionary<string, string>> ReadCsv(string path)
        {
            var rows = new List<Dictionary<string, string>>();
            var lines = File.ReadAllLines(path)
                            .Where(l => !string.IsNullOrWhiteSpace(l))
                            .ToList();

            if (lines.Count == 0) return rows;

            // Detect LAA-style header (no comma or looks like "...Instrument:... .Value/.Quality")
            bool looksLikeLaaHeader =
                !lines[0].Contains(',') ||
                lines[0].Contains("Instrument:", StringComparison.OrdinalIgnoreCase) ||
                lines[0].EndsWith(".Value", StringComparison.OrdinalIgnoreCase) ||
                lines[0].EndsWith(".Quality", StringComparison.OrdinalIgnoreCase);

            if (looksLikeLaaHeader)
            {
                // Lines after the first are "timestamp,value"
                for (int i = 1; i < lines.Count; i++)
                {
                    var parts = lines[i].Split(',', 2); // timestamp can have spaces; split into 2 pieces
                    if (parts.Length < 2) continue;

                    var row = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
                    {
                        ["Time"] = parts[0].Trim(),
                        ["Value"] = parts[1].Trim()
                    };
                    rows.Add(row);
                }
                return rows;
            }

            // Otherwise: assume standard CSV header in first line
            var headers = lines[0].Split(',');
            for (int i = 1; i < lines.Count; i++)
            {
                var cols = lines[i].Split(',');
                var row = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                for (int c = 0; c < headers.Length; c++)
                    row[headers[c]] = c < cols.Length ? cols[c] : string.Empty;
                rows.Add(row);
            }
            return rows;
        }



        public  TreeNode<FilePayload> BuildLeakDetectionParametersTree(string resultFolder, IEnumerable<string>? preferredOrder = null)
        {
            var volFiles = Directory.EnumerateFiles(resultFolder, "*VOL.csv", SearchOption.TopDirectoryOnly).ToList();
            var volByMetric = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var path in volFiles)
            {
                var file = Path.GetFileName(path);
                if (TryParseVolMetricFlexible(file, out var metric))
                    volByMetric[metric] = path;
            }
            var preferred = preferredOrder?.ToList() ?? new List<string>();
            int prefIndex(string name)
            {
                var i = preferred.FindIndex(x => x.Equals(name, StringComparison.OrdinalIgnoreCase));
                return i >= 0 ? i : int.MaxValue;
            }

            var names = volByMetric.Keys
                .OrderBy(n => prefIndex(n))
                .ThenBy(n => n, StringComparer.OrdinalIgnoreCase)
                .ToList();
            var children = names
                .Select((name, i) => Tree.Leaf(
                    key: $"ldp:{i}:{name}",
                    label: $"{name}",
                    data: new FilePayload { FileName = Path.GetFileName(volByMetric[name]), FullPath = volByMetric[name] }
                ))
                .ToList();
            return Tree.Group("group:ldp", $"LeakDetectionParameters", children);
        }
        public static bool TryParseVolMetricFlexible(string fileName, out string metric)
        {
            metric = default!;
            var lastSeg = fileName.Split('^').LastOrDefault() ?? fileName;
            var stem = Path.GetFileNameWithoutExtension(lastSeg);
            var m = Regex.Match(stem, @"^(?<name>.+?)[-_]?VOL$", RegexOptions.IgnoreCase);
            if (!m.Success) return false;
            metric = m.Groups["name"].Value.Trim();
            return !string.IsNullOrWhiteSpace(metric);
        }

        /// <summary>
        /// Parses leak detection parameters from CSV file and formats them as "PARAMETER_NAME:VALUE&INDEX"
        /// </summary>
        public static List<string> ParseLeakDetectionParametersFromCsv(string csvPath, string parameterName)
        {
            var parameters = new List<string>();
            if (!File.Exists(csvPath)) return parameters;

            try
            {
                var lines = File.ReadAllLines(csvPath)
                    .Where(l => !string.IsNullOrWhiteSpace(l))
                    .ToList();

                if (lines.Count == 0) return parameters;

                // Parse the header line to extract parameter information
                var header = lines[0];
                var parameterPrefix = ExtractParameterPrefix(header, parameterName);

                // Process data lines to extract parameter values
                for (int i = 1; i < lines.Count; i++)
                {
                    var line = lines[i].Trim();
                    if (string.IsNullOrWhiteSpace(line)) continue;

                    var parts = line.Split(',', 2);
                    if (parts.Length >= 2)
                    {
                        var timestamp = parts[0].Trim();
                        var value = parts[1].Trim();

                        // Format as "PARAMETER_NAME:VALUE&INDEX"
                        var formattedParam = $"{parameterPrefix}:{value}&{i}";
                        parameters.Add(formattedParam);
                    }
                }
            }
            catch (Exception ex)
            {
                // Log error if needed, but don't fail the entire process
                Console.WriteLine($"Error parsing leak detection parameters from {csvPath}: {ex.Message}");
            }

            return parameters;
        }

        /// <summary>
        /// Extracts parameter prefix from CSV header or uses the provided parameter name
        /// </summary>
        public static string ExtractParameterPrefix(string header, string parameterName)
        {
            // Try to extract parameter name from header if it contains "Instrument:" pattern
            if (header.Contains("Instrument:", StringComparison.OrdinalIgnoreCase))
            {
                var match = Regex.Match(header, @"Instrument:([^:]+):([^.]+)", RegexOptions.IgnoreCase);
                if (match.Success)
                {
                    var instrument = match.Groups[1].Value.Trim();
                    var parameter = match.Groups[2].Value.Trim();
                    return $"{instrument}.{parameter}";
                }
            }

            // Fallback to using the provided parameter name
            return parameterName;
        }

        public static int GetInt(JsonElement e, string name)
            => e.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number ? p.GetInt32() : 0;

        public static double GetDouble(JsonElement e, string name)
        {
            if (!e.TryGetProperty(name, out var p)) return 0d;
            if (p.ValueKind == JsonValueKind.Number) return p.GetDouble();
            if (p.ValueKind == JsonValueKind.String && double.TryParse(p.GetString(), out var d)) return d;
            return 0d;
        }

        public static string GetString(JsonElement e, string name)
            => e.TryGetProperty(name, out var p) ? (p.GetString() ?? string.Empty) : string.Empty;

        public static List<CausalityRowDto> ParseCausalityTable(JsonElement root)
        {
            var rows = new List<CausalityRowDto>();
            if (!root.TryGetProperty("CausalityTable", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return rows;

            foreach (var it in arr.EnumerateArray())
            {
                rows.Add(new CausalityRowDto
                {
                    OperationId = GetInt(it, "OperationId"),
                    EventType = GetString(it, "EventType"),
                    EventMilePost = GetDouble(it, "EventMilePost"),
                    WaveSpeed = GetDouble(it, "WaveSpeed"),
                    Lk = GetDouble(it, "Lk"),
                    PropagationSec = GetDouble(it, "Propagation (sec)"),
                    MemoryTimeSec = GetDouble(it, "Memory Time (sec)"),
                    DialatedWindowStartTime = GetString(it, "DialatedWindowStartTime"),
                    DialatedWindowEndTime = GetString(it, "DialatedWindowEndTime"),
                    Overlap = GetDouble(it, "Overlap"),
                    ImpactEndTime = GetString(it, "ImpactEndTime"),
                    Magnitude = GetDouble(it, "Magnitude"),
                    Normalize = GetDouble(it, "Normalize"),
                    CausalityScore = GetDouble(it, "CausalityScore")
                });
            }
            return rows;
        }
        public static List<AffectedInstrumentsDetailsTable> ParseAffectedInstrumentsDetailsTable(JsonElement root)
        {
            var rows = new List<AffectedInstrumentsDetailsTable>();
            if (!root.TryGetProperty("EffectedInstrumentsTable", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return rows;

            foreach (var it in arr.EnumerateArray())
            {
                var deviceNames = new List<string>();
                if (it.TryGetProperty("DeviceName", out var devices) && devices.ValueKind == JsonValueKind.Array)
                {
                    foreach (var device in devices.EnumerateArray())
                    {
                        var deviceName = device.GetString();
                        if (!string.IsNullOrEmpty(deviceName))
                            deviceNames.Add(deviceName);
                    }
                }

                rows.Add(new AffectedInstrumentsDetailsTable
                {
                    OperationId = GetInt(it, "OperationId"),
                    OperationType = GetString(it, "OperationType"),
                    DeviceName = deviceNames,
                    StartTime = DateTime.TryParse(GetString(it, "StartTime"), CultureInfo.CurrentCulture, DateTimeStyles.None, out var startTime) ? startTime : null,
                    EndTime = DateTime.TryParse(GetString(it, "EndTime"), CultureInfo.CurrentCulture, DateTimeStyles.None, out var endTime) ? endTime : null

                });
            }

            return rows;
        }
        ////public static List<EffectedInstrumentRowDto> ParseEffectedInstrumentTable(JsonElement root)
        ////{
        ////    var rows = new List<EffectedInstrumentRowDto>();
        ////    if (!root.TryGetProperty("EffectedInstrumentsTable", out var arr) || arr.ValueKind != JsonValueKind.Array)
        ////        return rows;

        ////    foreach (var it in arr.EnumerateArray())
        ////    {
        ////        rows.Add(new EffectedInstrumentRowDto
        ////        {
        ////            OperationType = GetString(it, "OperationType"),
        ////            DeviceName = GetString(it, "Device/Instrument"),
        ////            Quality = GetString(it, "Quality"),
        ////            StartTime = DateTime.TryParse(GetString(it, "Start Date"), CultureInfo.CurrentCulture, DateTimeStyles.None, out var startTime) ? startTime : DateTime.MinValue,
        ////            EndTime = DateTime.TryParse(GetString(it, "End Date"), CultureInfo.CurrentCulture, DateTimeStyles.None, out var endTime) ? endTime : DateTime.MinValue
        ////        });
        ////    }

        ////    return rows;
        ////}

        public static List<LeakResultTable> ParseLeakResultTable(JsonElement root)
        {
            var rows = new List<LeakResultTable>();
            if (!root.TryGetProperty("LeakResultTable", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return rows;

            foreach (var it in arr.EnumerateArray())
            {
                var effectedFlowMeters = new List<string>();
                if (it.TryGetProperty("EffectedFlowMeters", out var meters) && meters.ValueKind == JsonValueKind.Array)
                {
                    foreach (var meter in meters.EnumerateArray())
                    {
                        var meterName = meter.GetString();
                        if (!string.IsNullOrEmpty(meterName))
                            effectedFlowMeters.Add(meterName);
                    }
                }

                rows.Add(new LeakResultTable
                {
                    PrimaryCause = GetString(it, "PrimaryCause"),
                    OperationId = GetInt(it, "OperationId"),
                    OperationType = GetString(it, "OperationType"),
                    OperationDuration = GetString(it, "OperationDuration"),
                    EffectedFlowMeters = effectedFlowMeters
                });
            }

            return rows;
        }

        public static List<OperationsTrends> ParseOperationsTrends(JsonElement root)
        {
            var rows = new List<OperationsTrends>();
            if (!root.TryGetProperty("OperationalTrends", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return rows;

            foreach (var it in arr.EnumerateArray())
            {
                var instruments = new List<string>();
                if (it.TryGetProperty("InstrumentsInvolved", out var instArray) && instArray.ValueKind == JsonValueKind.Array)
                {
                    foreach (var inst in instArray.EnumerateArray())
                    {
                        var name = inst.GetString();
                        if (!string.IsNullOrWhiteSpace(name))
                            instruments.Add(name);
                    }
                }

                rows.Add(new OperationsTrends
                {
                    OperationName = GetString(it, "OperationName"),
                    StartTime = DateTime.TryParse(
                                   GetString(it, "StartTime"),
                                   CultureInfo.CurrentCulture,
                                   DateTimeStyles.None,
                                   out var start)
                               ? start
                               : null,
                    EndTime = DateTime.TryParse(
                                 GetString(it, "EndTime"),
                                 CultureInfo.CurrentCulture,
                                 DateTimeStyles.None,
                                 out var end)
                             ? end
                             : null,
                    InstrumentsInvolved = instruments
                });
            }

            return rows;
        }

        public static List<NotGoodQualityInfo> ParseNotGoodQualityInfo(JsonElement root)
        {
            var rows = new List<NotGoodQualityInfo>();
            if (!root.TryGetProperty("NotGoodQualityInfos", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return rows;

            foreach (var it in arr.EnumerateArray())
            {
                rows.Add(new NotGoodQualityInfo
                {
                    InstrumentName = GetString(it, "InstrumentName"),
                    Quality= GetString(it,"Quality"),
                    StartTime = DateTime.TryParse(
                                   GetString(it, "StartTime"),
                                   CultureInfo.CurrentCulture,
                                   DateTimeStyles.None,
                                   out var start)
                               ? start
                               : null,
                    EndTime = DateTime.TryParse(
                                 GetString(it, "EndTime"),
                                 CultureInfo.CurrentCulture,
                                 DateTimeStyles.None,
                                 out var end)
                             ? end
                             : null,
                });
            }

            return rows;
        }
        public static List<OperationsInstruments> ParseOperationsInstruments(JsonElement root)
        {
            var rows = new List<OperationsInstruments>();
            if (!root.TryGetProperty("OperationsEffectedInstruments", out var arr) || arr.ValueKind != JsonValueKind.Array)
                return rows;

            foreach (var it in arr.EnumerateArray())
            {
                var instruments = new List<string>();
                if (it.TryGetProperty("Instruments", out var meters) && meters.ValueKind == JsonValueKind.Array)
                {
                    foreach (var meter in meters.EnumerateArray())
                    {
                        var meterName = meter.GetString();
                        if (!string.IsNullOrEmpty(meterName))
                            instruments.Add(meterName);
                    }
                }

                rows.Add(new OperationsInstruments
                {
                    Id = GetInt(it, "Id"),
                    Instruments= instruments
                    
                });
            }

            return rows;
        }

        public static readonly string[] CsvTimeFormats =
        {
            "M/d/yyyy h:mm:ss tt", "M/d/yyyy hh:mm:ss tt",
            "MM/dd/yyyy h:mm:ss tt", "MM/dd/yyyy hh:mm:ss tt",
            "yyyy-MM-dd HH:mm:ss", "yyyy-MM-ddTHH:mm:ss"
        };

        public static string ExtractSeriesNameFromHeader(string header)
        {
            if (string.IsNullOrWhiteSpace(header)) return "Unknown";
            var s = header.Trim();

            const string tag = "Instrument:";
            var i = s.IndexOf(tag, StringComparison.OrdinalIgnoreCase);
            if (i >= 0) s = s[(i + tag.Length)..];

            if (s.EndsWith(".Value", StringComparison.OrdinalIgnoreCase))
                s = s[..^(".Value".Length)];
            else if (s.EndsWith(".Quality", StringComparison.OrdinalIgnoreCase))
                s = s[..^(".Quality".Length)];

            var lastColon = s.LastIndexOf(':');
            if (lastColon >= 0 && lastColon < s.Length - 1)
                s = s[..lastColon] + "@" + s[(lastColon + 1)..];

            return s.Trim();
        }

        public static bool LooksLikeNameHeader(string firstLine) =>
            !firstLine.Contains(',') ||
            firstLine.Contains("Instrument:", StringComparison.OrdinalIgnoreCase) ||
            firstLine.EndsWith(".Value", StringComparison.OrdinalIgnoreCase) ||
            firstLine.EndsWith(".Quality", StringComparison.OrdinalIgnoreCase);

        public static bool TryParseTimeToCentral(string text, TimeZoneInfo central, bool timestampsAreUtc, out DateTime centralTime)
        {
            centralTime = default;
            centralTime = Convert.ToDateTime(text);

            // Exact formats first
            ////if (DateTime.TryParseExact(
            ////        text,
            ////        CsvTimeFormats,
            ////        CultureInfo.InvariantCulture,
            ////        timestampsAreUtc ? DateTimeStyles.AssumeUniversal : DateTimeStyles.None,
            ////        out var dt))
            ////{
            ////    centralTime = timestampsAreUtc
            ////        ? TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(dt, DateTimeKind.Utc), central)
            ////        : dt; // assume already Central
            ////    return true;
            ////}

            ////// Fallback
            ////if (DateTime.TryParse(text, CultureInfo.InvariantCulture,
            ////                      timestampsAreUtc ? DateTimeStyles.AssumeUniversal : DateTimeStyles.None,
            ////                      out dt))
            ////{
            ////    centralTime = timestampsAreUtc
            ////        ? TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(dt, DateTimeKind.Utc), central)
            ////        : dt;
            ////    return true;
            ////}

            return true;
        }

        public  string GuessSeriesNameFromPath(string path)
        {
            if (TryParseInstrumentCsv(path, out var inst, out _)) return inst;
            return Path.GetFileNameWithoutExtension(path);
        }

        public  SeriesDto ReadSeriesDtoFromCsv(string path, TimeZoneInfo central, bool timestampsAreUtc)
        {
            var dto = new SeriesDto
            {
                Name = Path.GetFileNameWithoutExtension(path),          // fallback
                InstrumentedName = Path.GetFileNameWithoutExtension(path)
            };

            var lines = File.ReadAllLines(path)
                            .Where(l => !string.IsNullOrWhiteSpace(l))
                            .ToList();

            if (lines.Count == 0) return dto;

            int start = 0;
            if (LooksLikeNameHeader(lines[0]))
            {
                var friendly = ExtractSeriesNameFromHeader(lines[0]);
                dto.Name = friendly;
                dto.InstrumentedName = friendly;
                start = 1;
            }
            else
            {
                // If first row is a CSV header like "Time,Value", skip it
                if (lines[0].IndexOf("Time", StringComparison.OrdinalIgnoreCase) >= 0 &&
                    lines[0].IndexOf("Value", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    start = 1;
                }
                else
                {
                    dto.Name = GuessSeriesNameFromPath(path);
                    dto.InstrumentedName = dto.Name;
                }
            }

            for (int i = start; i < lines.Count; i++)
            {
                var parts = lines[i].Split(',', 2);
                if (parts.Length < 2) continue;

                if (!TryParseTimeToCentral(parts[0].Trim(), central, timestampsAreUtc, out var tCst)) continue;
                ////if (!double.TryParse(parts[1].Trim(), NumberStyles.Float | NumberStyles.AllowThousands,
                ////                     CultureInfo.InvariantCulture, out var v)) continue;
                var v= Convert.ToDouble(parts[1].Trim());
                dto.Points.Add(new ChartPointDto { Time = tCst, Value = v });
            }

            return dto;
        }




        public static SeriesDto ToSeriesDto(InstrumentDataResult data, TimeZoneInfo central, bool timestampsAreUtc, string type)
        {
            // Add ^Value suffix to instrument names
            var instrumentName = data.Instrument + type;
            ////if (!instrumentName.EndsWith("^Value") && !instrumentName.EndsWith("^Quality"))
            ////{
            ////    instrumentName = instrumentName + "^Value";
            ////}
            var dto = new SeriesDto
            {
                Name = instrumentName,
                InstrumentedName = instrumentName
            };

            foreach (var row in data.Rows)
            {
                // Expect keys "Time" and "Value" (your ReadCsv created these for ^Value/^Quality CSVs)
                if (!row.TryGetValue("Time", out var tStr) || !row.TryGetValue("Value", out var vStr))
                    continue;

                if (!TryParseTimeToCentral(tStr, central, timestampsAreUtc, out var tCst))
                    continue;

                ////if (!double.TryParse(vStr, NumberStyles.Float | NumberStyles.AllowThousands,
                ////                     CultureInfo.InvariantCulture, out var v))
                ////    continue;

                var v = Convert.ToDouble(vStr);

                dto.Points.Add(new ChartPointDto { Time = tCst, Value = v });
            }

            return dto;
        }


        public static SeriesDto ToQualitySeriesDto(InstrumentDataResult data, TimeZoneInfo central, bool timestampsAreUtc)
        {
            // Add ^Quality suffix to instrument names
            var instrumentName = data.Instrument;
            if (!instrumentName.EndsWith("^Value") && !instrumentName.EndsWith("^Quality"))
            {
                instrumentName = instrumentName + "^Quality";
            }

            var dto = new SeriesDto
            {
                Name = instrumentName,
                InstrumentedName = instrumentName
            };

            foreach (var row in data.Rows)
            {
                // Expect keys "Time" and "Value" (your ReadCsv created these for ^Value/^Quality CSVs)
                if (!row.TryGetValue("Time", out var tStr) || !row.TryGetValue("Value", out var vStr))
                    continue;

                if (!TryParseTimeToCentral(tStr, central, timestampsAreUtc, out var tCst))
                    continue;

                if (!double.TryParse(vStr, NumberStyles.Float | NumberStyles.AllowThousands,
                                     CultureInfo.InvariantCulture, out var v))
                    continue;

                dto.Points.Add(new ChartPointDto { Time = tCst, Value = v });
            }

            return dto;
        }
        ////public static SeriesDto ToSeriesDto(InstrumentDataResult data, TimeZoneInfo central, bool timestampsAreUtc)
        ////{
        ////    var dto = new SeriesDto
        ////    {
        ////        Name = data.Instrument,
        ////        InstrumentedName = data.Instrument
        ////    };

        ////    foreach (var row in data.Rows)
        ////    {
        ////        // Expect keys "Time" and "Value" (your ReadCsv created these for ^Value/^Quality CSVs)
        ////        if (!row.TryGetValue("Time", out var tStr) || !row.TryGetValue("Value", out var vStr))
        ////            continue;

        ////        if (!TryParseTimeToCentral(tStr, central, timestampsAreUtc, out var tCst))
        ////            continue;

        ////        if (!double.TryParse(vStr, NumberStyles.Float | NumberStyles.AllowThousands,
        ////                             CultureInfo.InvariantCulture, out var v))
        ////            continue;

        ////        dto.Points.Add(new ChartPointDto { Time = tCst, Value = v });
        ////    }

        ////    return dto;
        ////}

    }
}
