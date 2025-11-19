using Domain.DTOs;
using Domain.Entities;
using Domain.ReportsResult;
using InstrumentsRetriever;
using LeakAlarmAnalyzer.server.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Services.Contracts;
using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace LeakAlarmAnayzer.server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AlarmReportController : ControllerBase
    {
        private readonly PathsOptions _paths;
        private readonly IConfiguration _configuration;
        private readonly string LDSystemServers;
        private readonly string LDSystemInstallationDrive;
        private readonly IDataLoadingService _dataLoadingService;


        private readonly ILeakReportService _leakSvc;
        public AlarmReportController(IOptions<PathsOptions> opts, IConfiguration configuration, IDataLoadingService dataLoadingService, ILeakReportService leakSvc)
        {
            _paths = opts.Value;
            _configuration = configuration;
            _dataLoadingService = dataLoadingService;
            LDSystemServers = configuration["LDSystemServers"] ?? string.Empty;
            LDSystemInstallationDrive = configuration["LDSystemInstallationDrive"] ?? "C";
            _leakSvc = leakSvc;
        }

        [HttpPost("Trends")]
        public async Task<IActionResult> GetForDataTable([FromBody] AnalyzeRequestDto q)
        {

            if (q == null) return BadRequest("Request is required.");
            if (string.IsNullOrWhiteSpace(q.Model) ||
                string.IsNullOrWhiteSpace(q.Vbs) ||
                string.IsNullOrWhiteSpace(q.AvgPeriod))
                return BadRequest("Model, Vbs, and AvgPeriod are required.");

            // Parse leak distance (e.g., "12.3 mi" -> 12.3)
            double leakMilePost = 0d;
            if (!string.IsNullOrWhiteSpace(q.LeakDistance))
            {
                var tok = q.LeakDistance.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (tok.Length > 0) double.TryParse(tok[0], out leakMilePost);
            }

            ///string leakLeg = q.LeakLeg;
            DateTime leakStartTimeUtc = q.StartTime; // expected UTC
            DateTime leakEndTimeUtc = q.EndTime;   // expected UTC

            var configData = await _dataLoadingService.LoadDataTables(q.Model);
            var networkX = await _dataLoadingService.GetNetWorkX(configData, q.Model, q.Vbs, new List<string>());
            var graph= networkX.graph;
            ////var configData = _savedData.LoadDataTablesFromJson(q.Model);

            var tblSENSOR = configData.FirstOrDefault(x => x.TableName == "SENSOR");
            //////var tblDEVICE = configData.FirstOrDefault(x => x.TableName == "DEVICE");
            //////var tblINJECT = configData.FirstOrDefault(x => x.TableName == "INJECT");
            //////var tblLEG = configData.FirstOrDefault(x => x.TableName == "LEG");
            //////var tblLdFreq = configData.FirstOrDefault(x => x.TableName == "LDFRQ");
            //////var tblLkCoef = configData.FirstOrDefault(x => x.TableName == "LKCOEF");
            //////var tblSystem = configData.FirstOrDefault(x => x.TableName == "SYSTEM");

            var instrumentsObject = new GetInstrumentsInfo(_configuration) { graph = graph };
            List<string> externalFlowInstruments = instrumentsObject.GetExternalFlowMeters(tblSENSOR!);
            List<string> pressureInstruments = instrumentsObject.GetPressureMeters(tblSENSOR!);



            List<string> pigInstruments = instrumentsObject.GetPigInstruments(tblSENSOR!);
            List<string> valves = instrumentsObject.GetValveMeters(tblSENSOR!);
            List<string> pumps = instrumentsObject.GetPumpMeters(tblSENSOR!);
            List<string> otherInstrument = new List<string>();
            otherInstrument.AddRange(valves);
            otherInstrument.AddRange(pumps);
            otherInstrument.AddRange(pigInstruments);
            DateTime leakStartCentral = leakStartTimeUtc;
            ////DateTime leakEndCentral = leakEndTimeUtc;
            if (Convert.ToBoolean(_configuration["ConversionFromUTC"]))
            {
                TimeZoneInfo centralZone = TimeZoneInfo.FindSystemTimeZoneById("Central Standard Time");
                leakStartCentral = TimeZoneInfo.ConvertTimeFromUtc(leakStartTimeUtc, centralZone);
                ////leakEndCentral = TimeZoneInfo.ConvertTimeFromUtc(leakEndTimeUtc, centralZone);
            }
            string safeDate = leakStartCentral.ToString("yyyy-MM-dd_HH-mm-ss");

            string outPutCsvFolder = string.Format(_configuration["outPutCsvFolder"]!, _configuration["LDSystemInstallationDrive"]) ?? string.Empty;
            string LAAResultsFolder = string.Format(_configuration["LAAResults"]!, _configuration["LDSystemInstallationDrive"]) ?? string.Empty;
            string csvResultsPath = $"{q.Model}_{q.Vbs}_{q.AvgPeriod}_{safeDate}";
            string resultFolder = Path.Combine(outPutCsvFolder, csvResultsPath);
            string resultJsonPath = Path.Combine(LAAResultsFolder, csvResultsPath, "resultData.json");

            // Build LDP group early (independent of effected arrays)
            var preferredOrder = _configuration.GetSection("LeakDetectionParameters:Order").Get<string[]>() ?? Array.Empty<string>();
            var ldpGroup = _leakSvc.BuildLeakDetectionParametersTree(resultFolder, preferredOrder);

            // Read resultData.json (effected instruments, etc.)
            List<string> effectedInstrumentNames = new();

            List<string> effectedOthersInstument = new();

            if (System.IO.File.Exists(resultJsonPath))
            {
                var json = await System.IO.File.ReadAllTextAsync(resultJsonPath);
                using var doc = JsonDocument.Parse(json);
                var root = doc.RootElement;
                effectedInstrumentNames = _leakSvc.ReadStringArray(root, "EffectedInstruments") ?? new List<string>();
                effectedOthersInstument = _leakSvc.ReadStringArray(root, "EffectedQualities") ?? new List<string>();

            }

            // Normalize sets for matching
            var externalSet = new HashSet<string>(externalFlowInstruments.Select(_leakSvc.Normalize),
                                                  StringComparer.OrdinalIgnoreCase);
            var pressureSet = new HashSet<string>(pressureInstruments.Select(_leakSvc.Normalize),
                                                  StringComparer.OrdinalIgnoreCase);

            // Compute which effected belong to flow/pressure (based on known lists)
            var filteredExternal = effectedInstrumentNames
                .Where(inst => externalSet.Contains(_leakSvc.Normalize(inst)))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(s => s)
                .ToList();

            var filteredPressure = effectedInstrumentNames
                .Where(inst => pressureSet.Contains(_leakSvc.Normalize(inst)))
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(s => s)
                .ToList();

            // "Other" = effected instruments not in either known bucket
            var otherEffected = effectedInstrumentNames
                .Except(filteredExternal, StringComparer.OrdinalIgnoreCase).Except(filteredPressure, StringComparer.OrdinalIgnoreCase)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(s => s)
                .ToList();

            // Quick lookups for IsEffected flags when building nodes
            var effFlowSet = new HashSet<string>(filteredExternal, StringComparer.OrdinalIgnoreCase);
            var effPressureSet = new HashSet<string>(filteredPressure, StringComparer.OrdinalIgnoreCase);
            var OtherInstrumentGroups = otherInstrument
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(s => s)
                .Select(name =>
                {
                    bool isEff = effFlowSet.Contains(name);

                    var children = new List<TreeNode<InstrumentData>>
                    {
                Tree.Leaf(
                    key:   $"flow:{name}:value",
                    label: "Value",
                    data:  new InstrumentData { MeterType = "flow",  IsEffected = isEff, InstrumentName = name, Channel = "^Value" }
                ),
                Tree.Leaf(
                    key:   $"flow:{name}:quality",
                    label: "Quality",
                    data:  new InstrumentData { MeterType = "flow",  IsEffected = isEff, InstrumentName = name, Channel = "^Quality" }
                )
                    };

                    return Tree.Group(
                        key: $"flow:{name}",
                        label: name,
                        children: children
                    );
                })
                .ToList();
            var flowInstrumentGroups = externalFlowInstruments
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(s => s)
                .Select(name =>
                {
                    bool isEff = effFlowSet.Contains(name);

                    var children = new List<TreeNode<InstrumentData>>
                    {
                Tree.Leaf(
                    key:   $"flow:{name}:value",
                    label: "Value",
                    data:  new InstrumentData { MeterType = "flow",  IsEffected = isEff, InstrumentName = name, Channel = "^Value" }
                ),
                Tree.Leaf(
                    key:   $"flow:{name}:quality",
                    label: "Quality",
                    data:  new InstrumentData { MeterType = "flow",  IsEffected = isEff, InstrumentName = name, Channel = "^Quality" }
                )
                    };

                    return Tree.Group(
                        key: $"flow:{name}",
                        label: name,
                        children: children
                    );
                })
                .ToList();

            var flowGroup = Tree.Group("group:flow", "ExternalFlowInstruments", flowInstrumentGroups);
            var pressureInstrumentGroups = pressureInstruments
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(s => s)
                .Select(name =>
                {
                    bool isEff = effPressureSet.Contains(name);

                    var children = new List<TreeNode<InstrumentData>>
                    {
                Tree.Leaf(
                    key:   $"pressure:{name}:value",
                    label: "Value",
                    data:  new InstrumentData { MeterType = "pressure", IsEffected = isEff, InstrumentName = name, Channel = "^Value" }
                ),
                Tree.Leaf(
                    key:   $"pressure:{name}:quality",
                    label: "Quality",
                    data:  new InstrumentData { MeterType = "pressure", IsEffected = isEff, InstrumentName = name, Channel = "^Quality" }
                )
                    };

                    return Tree.Group(
                        key: $"pressure:{name}",
                        label: name,
                        children: children
                    );
                })
                .ToList();

            var pressureGroup = Tree.Group("group:pressure", "PressureInstruments", pressureInstrumentGroups);
            var OtherGroup = Tree.Group("group:Other", "Valves/Pumps/PigInstruments", OtherInstrumentGroups);

            // If your MapNode converts a typed TreeNode<T> to TreeNode<object>
            var unifiedTree = new List<TreeNode<object>>
    {
        MapNode(flowGroup),
        MapNode(pressureGroup),
        MapNode(ldpGroup),
        MapNode(OtherGroup)
    };

            List<string> AddValueSuffix(IEnumerable<string> names) =>
        names.Select(n => n.EndsWith("^Value", StringComparison.OrdinalIgnoreCase) ? n : n + "^Value")
             .ToList();
            List<string> AddQualitySuffix(IEnumerable<string> names) =>
    names.Select(n =>
    {
        var baseName = n.Contains("^") ? n[..n.LastIndexOf('^')] : n;
        return baseName + "^Quality";
    })
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToList();
            var effectedPayload = new
            {
                externalFlowInstruments = AddValueSuffix(filteredExternal),
                pressureInstruments = AddValueSuffix(filteredPressure),
                otherInstruments = AddValueSuffix(otherEffected),
                qualityInstruments = AddQualitySuffix(effectedOthersInstument)
            };

            return Ok(new
            {
                success = true,
                tree = unifiedTree,
                leakDetectionParameters = ldpGroup,
                effected = effectedPayload,
                instrumentJsonPath = resultJsonPath,
                model = q.Model,
                vbs = q.Vbs,
                avgPeriod = q.AvgPeriod,
                startTime = q.StartTime,
                endTime = q.EndTime,
                id = q.Id
            });
        }


        [HttpPost("DragDrop")]
        public async Task<IActionResult> GetForDragDrop([FromBody] DragDropRequestDto q)
        {
            if (q == null) return BadRequest("Request is required.");
            if (string.IsNullOrWhiteSpace(q.Model) ||
                string.IsNullOrWhiteSpace(q.Vbs) ||
                string.IsNullOrWhiteSpace(q.AvgPeriod))
                return BadRequest("Model, Vbs, and AvgPeriod are required.");

            TimeZoneInfo centralZone = TimeZoneInfo.FindSystemTimeZoneById("Central Standard Time");
            DateTime leakStartTimeCentral = q.StartTime;
            DateTime leakEndTimeCentral = q.EndTime;

            if (Convert.ToBoolean(_configuration["ConversionFromUTC"]))
            {
                leakStartTimeCentral = TimeZoneInfo.ConvertTimeFromUtc(leakStartTimeCentral, centralZone);
                leakEndTimeCentral = TimeZoneInfo.ConvertTimeFromUtc(leakEndTimeCentral, centralZone);
            }

            // Resolve result folder from config + naming convention
            var resultFolder = ResolveResultFolder(_configuration, q.Model, q.Vbs, q.AvgPeriod, leakStartTimeCentral);
            if (!Directory.Exists(resultFolder))
                return NotFound($"Result folder not found: {resultFolder}");

            // Find Value CSVs (optionally filter by InstrumentedName)
            var files = FindInstrumentValueFiles(resultFolder, q.InstumentedName).ToList();
            if (files.Count == 0)
                return NotFound($"No matching '^Instrument^...^Value.csv' files in: {resultFolder}");

            // Read each file into a series (only Time + Value)
            var series = new List<SeriesDto>(files.Count);
            foreach (var f in files)
            {
                var s = ReadSeriesFromCsv(f, centralZone, leakStartTimeCentral, leakEndTimeCentral);
                if (s.Points.Count > 0) series.Add(s);
            }
            return Ok(new { Folder = resultFolder, Series = series });
        }

        // ---------- Controller ----------
        [HttpPost("Report")]
        public async Task<IActionResult> GetForReported(ReportRequestDto q, [FromServices] ILeakReportService leakSvc)
        {
            if (q == null) return BadRequest("Request is required.");
            if (string.IsNullOrWhiteSpace(q.Model) || string.IsNullOrWhiteSpace(q.Vbs) || string.IsNullOrWhiteSpace(q.AvgPeriod))
                return BadRequest("Model, Vbs, and AvgPeriod are required.");

            try
            {
                //// var result = await leakSvc.BuildLeakReportAsync(q);
                var result = await leakSvc.BuildLeakReportNewAsync(q);
                bool debugModeOn = Convert.ToBoolean(_configuration["DebugMode"]);
                result.DebugMode= debugModeOn;
                return Ok(result);
            }
            catch (FileNotFoundException ex)
            {
                return NotFound(ex.Message);
            }
            catch (Exception ex)
            {
                // log as needed
                return StatusCode(500, $"Error building leak report: {ex.Message}");
            }
        }

        private static string ResolveResultFolder(IConfiguration cfg, string model, string vbs, string avg, DateTime startCst)
        {
            var root = string.Format(cfg["outPutCsvFolder"]!, cfg["LDSystemInstallationDrive"]) ?? string.Empty;
            if (string.IsNullOrWhiteSpace(root))
                throw new InvalidOperationException("outPutCsvFolder is not configured.");
            var safeDate = startCst.ToString("yyyy-MM-dd_HH-mm-ss");
            var leaf = $"{model}_{vbs}_{avg}_{safeDate}";
            return Path.Combine(root, leaf);
        }

        private static IEnumerable<string> FindInstrumentValueFiles(string folder, string? instrumentName)
        {
            if (string.IsNullOrWhiteSpace(folder) || !Directory.Exists(folder) ||
                string.IsNullOrWhiteSpace(instrumentName))
                return Enumerable.Empty<string>();

            // Normalize/special-case the name
            var actualName = instrumentName.Trim();
            var parts = actualName.Split('^', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length >= 2 &&
                parts[0].Equals("LeakDetectionParameters", StringComparison.OrdinalIgnoreCase))
            {
                var name = parts[1];
                actualName = $"{name}-VOL";
            }

            // Build the exact suffix we expect
            var suffix = $"^{actualName}.csv";

            return Directory.EnumerateFiles(folder, "*.csv", SearchOption.TopDirectoryOnly)
                            .Where(p => Path.GetFileName(p)
                                .EndsWith(suffix, StringComparison.OrdinalIgnoreCase));
        }

        private static string ExtractInstrumentNameFromFile(string filePath)
        {
            var file = Path.GetFileNameWithoutExtension(filePath) ?? string.Empty;
            var parts = file.Split('^');

            var tok2 = parts[parts.Length - 2];
            var tok3 = parts[parts.Length - 1];

            var combined = $"{tok2}^{tok3}";
            return combined;
        }

        private static SeriesDto ReadSeriesFromCsv(string filePath, TimeZoneInfo centralZone, DateTime startCst, DateTime endCst)
        {
            var series = new SeriesDto
            {
                InstrumentedName = ExtractInstrumentNameFromFile(filePath)
            };

            using var fs = System.IO.File.Open(filePath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            using var sr = new StreamReader(fs, Encoding.UTF8, detectEncodingFromByteOrderMarks: true);

            // Skip the first header line (not a CSV header, just metadata)
            var header = sr.ReadLine();
            if (header == null) return series;

            string? line;
            while ((line = sr.ReadLine()) != null)
            {
                if (string.IsNullOrWhiteSpace(line)) continue;

                // Each line looks like "04/28/2025 5:18:08 AM,0"
                var parts = line.Split(',');
                if (parts.Length < 2) continue;

                // Parse date/time
                if (!DateTime.TryParse(parts[0].Trim(),
                                       CultureInfo.InvariantCulture,
                                       DateTimeStyles.AssumeLocal, out var local))
                    continue;
                ///var utc = DateTime.SpecifyKind(local, DateTimeKind.Utc);
                ///var cst = TimeZoneInfo.ConvertTimeFromUtc(utc, centralZone);
                var cst = Convert.ToDateTime(local);

                if (!double.TryParse(parts[1].Trim('"'),
                        NumberStyles.Any, CultureInfo.InvariantCulture, out var val))
                    continue;

                series.Points.Add(new ChartPointDto { Time = cst, Value = val });
            }

            // Sort for safety
            series.Points.Sort((a, b) => a.Time.CompareTo(b.Time));
            return series;
        }

        private static TreeNode<object> MapNode<T>(TreeNode<T> node) =>
    new()
    {
        Key = node.Key,
        Label = node.Label,
        Type = node.Type,
        Data = (object?)node.Data,
        Children = node.Children?.Select(MapNode).ToList()
    };
        public static TreeNode<FilePayload> BuildLeakDetectionParametersTree(string resultFolder, IEnumerable<string>? preferredOrder = null)
        {
            var volFiles = Directory.EnumerateFiles(resultFolder, "*VOL.csv", SearchOption.TopDirectoryOnly).ToList();
            var volByMetric = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var path in volFiles)
            {
                var file = Path.GetFileName(path);
                if (TryParseVolMetricFlexible(file, out var metric))
                    volByMetric[metric] = path;
            }

            // 3) Compute dynamic order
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
        private static bool TryParseVolMetricFlexible(string fileName, out string metric)
        {
            metric = default!;
            var lastSeg = fileName.Split('^').LastOrDefault() ?? fileName;
            var stem = Path.GetFileNameWithoutExtension(lastSeg);
            var m = Regex.Match(stem, @"^(?<name>.+?)[-_]?VOL$", RegexOptions.IgnoreCase);
            if (!m.Success) return false;
            metric = m.Groups["name"].Value.Trim();
            return !string.IsNullOrWhiteSpace(metric);
        }
        private static EffectedInstrumentNames ReadEffectedInstrumentsOrEmpty(string filePath)
        {
            var options = new System.Text.Json.JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            };
            if (!System.IO.File.Exists(filePath))
                return new EffectedInstrumentNames(); // empty lists
            var json = System.IO.File.ReadAllText(filePath);
            var obj = System.Text.Json.JsonSerializer.Deserialize<EffectedInstrumentNames>(json, options)
                      ?? new EffectedInstrumentNames();
            obj.EffectedFlowMeters ??= new();
            obj.EffectedPressureInstruments ??= new();

            obj.EffectedFlowMeters = obj.EffectedFlowMeters
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s.Trim())
                .ToList();
            obj.EffectedPressureInstruments = obj.EffectedPressureInstruments
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s.Trim())
                .ToList();

            return obj;
        }

    }
}
