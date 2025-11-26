using Domain.DTOs;
using Domain.Entities;
using Domain.ReportsResult;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using Services.AnalysisAlgorithms;
using Services.Contracts;
using Services.Manage;
using System;
using System.Collections.Generic;
using System.Data;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using static System.Reflection.Metadata.BlobBuilder;

namespace Services
{
    public class DataLoadingService : IDataLoadingService
    {
        private readonly IConfiguration _configuration;
        private readonly LdModel _ldModel;

        public DataLoadingService(IConfiguration configuration, LdModel ldModel)
        {
            _configuration = configuration;
            _ldModel = ldModel;
        }

        public AnalyzeRequest GetRequestData(AnalyzeRequestDto requestDto)
        {
            AnalyzeRequest analyzeRequest = new AnalyzeRequest();

            analyzeRequest.Id = requestDto.Id;
            analyzeRequest.Model = requestDto.Model;
            analyzeRequest.Vbs = requestDto.Vbs;
            analyzeRequest.AvgPeriod = requestDto.AvgPeriod;
            string[] parts = requestDto.LeakDistance.Trim().Split((char[])null!, StringSplitOptions.RemoveEmptyEntries);

            double leakMilePost = Convert.ToDouble(parts[0]);
            analyzeRequest.LeakMilePost = leakMilePost;
            analyzeRequest.LeakLeg= requestDto.LeakLeg;

            DateTime leakStartTime = requestDto.StartTime;
            DateTime leakEndTime = requestDto.EndTime;

            DateTime leakStartTimeCentral = leakStartTime;
            DateTime leakEndTimeCentral = leakEndTime;
            if (Convert.ToBoolean(_configuration["ConversionFromUTC"]))
            {
                TimeZoneInfo centralZone = TimeZoneInfo.FindSystemTimeZoneById("Central Standard Time");
                leakStartTimeCentral = TimeZoneInfo.ConvertTimeFromUtc(leakStartTime, centralZone);
                leakEndTimeCentral = TimeZoneInfo.ConvertTimeFromUtc(leakEndTime, centralZone);
            }

            analyzeRequest.LeakStartTime= leakStartTimeCentral;
            analyzeRequest.LeakEndTime= leakEndTimeCentral;

            analyzeRequest.LeakSize= requestDto.LeakSize;
            return analyzeRequest;
        }


        public async Task<List<DataTable>> LoadDataTables(string model)
        {
            var tables = new List<DataTable>();

            try
            {
                string drive = _configuration["LDSystemInstallationDrive"]!;
                string filePath = Path.Combine(string.Format(_configuration["ModelsConfigurationPath"]!, drive), $"{model}_kwdTables.json");

                if (!File.Exists(filePath))
                {
                    var result = await _ldModel.GetConfigData(model);
                    SaveDataTablesToJson(result, model);
                    return result;
                }
                var json = await File.ReadAllTextAsync(filePath);
                if (json == null)
                {
                    var result = await _ldModel.GetConfigData(model);
                    SaveDataTablesToJson(result, model);
                    return result;
                }
                var serialized = JsonSerializer.Deserialize<List<SerializableDataTable>>(json);

                foreach (var sTable in serialized!)
                {
                    var dt = new DataTable(sTable.TableName);
                    if (sTable.Rows.Count > 0)
                    {
                        // Create columns
                        foreach (var key in sTable.Rows[0].Keys)
                            dt.Columns.Add(key);
                    }

                    // Add rows
                    foreach (var rowDict in sTable.Rows)
                    {
                        var row = dt.NewRow();
                        foreach (var kv in rowDict)
                            row[kv.Key] = kv.Value ?? DBNull.Value;
                        dt.Rows.Add(row);
                    }

                    tables.Add(dt);
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
            return tables;
        }

       
        public ConfigurationData StructuredConfigData(List<DataTable> configData, string vbs, string avgPeriod)
        {
            ConfigurationData res = new ConfigurationData();
            try
            {
                res.TblSENSOR = configData.FirstOrDefault(x => x.TableName == "SENSOR");
                res.TblDEVICE = configData.FirstOrDefault(x => x.TableName == "DEVICE");
                res.TblINJECT = configData.FirstOrDefault(x => x.TableName == "INJECT");
                res.TblLEG = configData.FirstOrDefault(x => x.TableName == "LEG");
                res.TblLdFreq = configData.FirstOrDefault(x => x.TableName == "LDFRQ");
                res.TblLkCoef = configData.FirstOrDefault(x => x.TableName == "LKCOEF");
                res.TblSystem = configData.FirstOrDefault(x => x.TableName == "SYSTEM");
                res.TblVbs = configData.FirstOrDefault(x => x.TableName == "VBS");
                res.Persistence = Convert.ToInt32(res.TblLkCoef!.AsEnumerable().Where(row => row.Field<string>("NAME") == vbs && row.Field<string>("LDPNAM") == avgPeriod).Select(row => row.Field<string>("PSS")).FirstOrDefault());
                res.HistoricalFrequency = res.TblLdFreq!.AsEnumerable().Where(row => row.Field<string>("NAME") == avgPeriod).Select(row => row.Field<string>("HISNAM")).FirstOrDefault()!;
                res.ModelFrequency = Convert.ToInt32(res.TblSystem!.Rows[0]["SCASTP"]);
            }
            catch(Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
           

            return res;
        }
        public async Task<GetInstrumentsInfo> GetNetWorkX(List<DataTable> configData, string model, string vbs, List<string> csvFiles)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string folderName = string.Format(_configuration["ModelsConfigurationPath"]!, drive);
            string folder = folderName + $@"\{model}'s VBS Networkxs";
            string path = Path.Combine(folder, $"{vbs}.json");
            GetInstrumentsInfo instrumentsObject = new GetInstrumentsInfo(_configuration);

            try
            {
                if (!File.Exists(path))
                {
                    instrumentsObject.CreateGraph(configData, vbs, csvFiles);
                    await SaveGraphAsync(model, vbs, instrumentsObject.graph);
                    /////_ = Task.Run(() => SaveGraphAsync(model, vbs, instrumentsObject.graph));
                    return instrumentsObject;

                }

                var json = await File.ReadAllTextAsync(path);
                if (json == null)
                {
                    instrumentsObject.CreateGraph(configData, vbs, csvFiles);

                   await SaveGraphAsync(model, vbs, instrumentsObject.graph);
                    return instrumentsObject;
                }

                SerializableGraph serializable = JsonSerializer.Deserialize<SerializableGraph>(json)!;
                instrumentsObject.graph=FromSerializable(serializable);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
            return instrumentsObject;
        }

        public VbsInformation GetVBSInfo(GetInstrumentsInfo networkX, ConfigurationData structuredConfigData, string vbs)
        {
            VbsInformation res= new VbsInformation();
            try
            {
                res.ExternalFlowInstruments =networkX.GetExternalFlowMeters(structuredConfigData.TblSENSOR!);
                res.PigInstruments = networkX.GetPigInstruments(structuredConfigData.TblSENSOR!);
                res.PressureInstruments =networkX.GetPressureMeters(structuredConfigData.TblSENSOR!);
                res.Valves= networkX.GetValveMeters(structuredConfigData.TblSENSOR!);
                res.Pumps = networkX.GetPumpMeters(structuredConfigData.TblSENSOR!);
                res.SupplyFlowInstruments = networkX.GetSupplyInstruments(structuredConfigData.TblINJECT!, res.ExternalFlowInstruments);
                res.DeliveryFlowInstruments =res.ExternalFlowInstruments.Except(res.SupplyFlowInstruments).ToList();
                res.AllInstruments.AddRange(res.ExternalFlowInstruments); res.AllInstruments.AddRange(res.PressureInstruments);
                res.AllInstruments.AddRange(res.OtherInstruments);
                res.OtherInstruments.AddRange(res.Valves); res.OtherInstruments.AddRange(res.Pumps); res.OtherInstruments.AddRange(res.PigInstruments);

                var row = structuredConfigData.TblVbs!.AsEnumerable()
                            .FirstOrDefault(r => r.Field<string>("NAME") == vbs);
                var legsList = new List<string>();
                if (row != null)
                {
                    var legs = row.Field<string>("LEGS");

                    if (!string.IsNullOrEmpty(legs))
                    {
                        // Split the LEGS string by comma into a list and trim each leg
                        legsList = legs.Split(',').Select(l => l.Trim()).ToList();
                    }
                }
                foreach(string legName in  legsList)
                {
                    res.CalculatedPressures.Add(legName + ":DownstreamPressure");
                    res.CalculatedPressures.Add(legName + ":UpstreamPressure");
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return res;
        }
        public static List<SerializableDataTable> ConvertToSerializableList(List<DataTable> tables)
        {
            var result = new List<SerializableDataTable>();

            foreach (var table in tables)
            {
                var serializableTable = new SerializableDataTable
                {
                    TableName = table.TableName
                };

                foreach (DataRow row in table.Rows)
                {
                    var dict = new Dictionary<string, object>();
                    foreach (DataColumn col in table.Columns)
                    {
                        dict[col.ColumnName] = row[col];
                    }
                    serializableTable.Rows.Add(dict);
                }

                result.Add(serializableTable);
            }

            return result;
        }
        public void SaveDataTablesToJson(List<DataTable> tables, string model)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string filePath = Path.Combine(string.Format(_configuration["ModelsConfigurationPath"]!, drive), $"{model}_kwdTables.json");

            // Ensure directory exists
            string? directory = Path.GetDirectoryName(filePath);
            if (!string.IsNullOrEmpty(directory))
            {
                Directory.CreateDirectory(directory);
            }

            var serializableList = ConvertToSerializableList(tables);
            var json = JsonSerializer.Serialize(serializableList, new JsonSerializerOptions
            {
                WriteIndented = true
            });
            File.WriteAllText(filePath, json);
        }

        public async Task SaveGraphAsync(string model, string vbs, MultiDiGraph graph)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string folder = string.Format(_configuration["ModelsConfigurationPath"]!, drive) + $@"\{model}'s VBS Networkxs";
            if (!Directory.Exists(folder))
                Directory.CreateDirectory(folder);

            string path = Path.Combine(folder, $"{vbs}.json");
            var serializable = ToSerializable(graph);
            var json = JsonSerializer.Serialize(serializable, new JsonSerializerOptions
            {
                WriteIndented = true,
                Converters = { new JsonStringEnumConverter() }
            });

            await File.WriteAllTextAsync(path, json);
        }
        public SerializableGraph ToSerializable(MultiDiGraph graph)
        {
            return new SerializableGraph
            {
                Nodes = graph.Nodes,
                Edges = graph.Edges.Select(e => new SerializableEdge
                {
                    FromId = e.From.Id,
                    ToId = e.To.Id,
                    Attributes = e.Attributes
                }).ToList()
            };
        }
        
        public MultiDiGraph FromSerializable(SerializableGraph sGraph)
        {
            var graph = new MultiDiGraph();
            graph.Nodes = sGraph.Nodes;

            graph.Edges = sGraph.Edges.Select(e => new Edge
            {
                From = graph.Nodes[e.FromId],
                To = graph.Nodes[e.ToId],
                Attributes = e.Attributes
            }).ToList();

            return graph;
        }


        public string MergeCsvFiles(List<string> csvFilePaths)
        {
            var finalHeader = new List<string>();
            var finalRows = new List<List<string>>();
            string folderName = Path.GetDirectoryName(csvFilePaths[0])!;
            string outputFilePath = Path.Combine(folderName, "FinalData.csv");
            int localTime = 1;
            foreach (var filePath in csvFilePaths)
            {
                var lines = File.ReadAllLines(filePath);
                if (lines.Length == 0) continue;

                // 1) Read headers
                var headers = lines[0].Split(',');
                for (int c = 0; c < headers.Length; c++)
                {
                    string header = headers[c];
                    if (string.IsNullOrWhiteSpace(header))
                    {
                        headers[c] = $"LocalTime_{localTime++}";
                    }
                    else
                    {
                        List<string> headerParts = header.Split(':').ToList();
                        if (header.Contains("Instrument"))
                        {
                            string lastPart = headerParts[headerParts.Count - 1];
                            string instrumentName = headerParts[headerParts.Count - 2];
                            if (lastPart.Contains("Value")) headers[c] = instrumentName + "^Value";
                            else headers[c] = instrumentName + "^Quality";

                        }
                        else if (header.Contains("Pipe"))
                        {
                            string lastPart = headerParts[headerParts.Count - 1];
                            string legName = headerParts[headerParts.Count - 2];
                            lastPart = lastPart.Replace("HYDR.", "");
                            headers[c] = legName + ":" + lastPart;
                        }
                        else
                        {
                            string newheader = headerParts[headerParts.Count - 1].Replace("-VOL", "").Replace("HYDR.", "");
                            headers[c] = newheader;
                        }
                    }


                    finalHeader.Add(headers[c]);                // RAW append
                }

                // Process data rows
                for (int i = 1; i < lines.Length; i++)
                {
                    var rowValues = lines[i].Split(',');

                    // Ensure finalRows has same number of rows as files processed
                    if (finalRows.Count < i)
                    {
                        finalRows.Add(new List<string>());
                    }

                    // Append all columns from current file to this row
                    finalRows[i - 1].AddRange(rowValues);
                }
            }

            // --- Write final output CSV ---
            using var writer = new StreamWriter(outputFilePath);

            // Write header
            writer.WriteLine(string.Join(",", finalHeader));

            // Write all rows
            foreach (var row in finalRows)
            {
                writer.WriteLine(string.Join(",", row));
            }


            // IMPORTANT: close the file manually
            writer.Flush();
            writer.Close();     // <-- this releases the file handle
            writer.Dispose();   // <-- optional but recommended
            string parquetFilePath = Path.Combine(folderName, "FinalData.parquet");
            CsvToParquet parqObj = new CsvToParquet();
            parqObj.CsvToParquetAsync(outputFilePath, parquetFilePath);
            return outputFilePath;
        }


        public List<SeriesDto> LoadSupplyDeliverySeriesFromCsv(string filePath)
        {
            var seriesList = new List<SeriesDto>();

            // Create two SeriesDto (one for each column)
            var supplySeries = new SeriesDto
            {
                InstrumentedName = "SupplySum",
                Name = "SupplySum"
            };

            var deliverySeries = new SeriesDto
            {
                InstrumentedName = "DeliverySum",
                Name = "DeliverySum"
            };

            // Read lines (skip header)
            var lines = File.ReadAllLines(filePath);

            if (lines.Length <= 1)
                return seriesList;   // no data

            for (int i = 1; i < lines.Length; i++)
            {
                var line = lines[i].Trim();
                if (string.IsNullOrWhiteSpace(line))
                    continue;

                var parts = line.Split(',');

                if (parts.Length < 3)
                    continue;

                // Parse columns
                if (!DateTime.TryParse(parts[0], CultureInfo.InvariantCulture, out DateTime timestamp))
                    continue;

                if (!double.TryParse(parts[1], out double supply))
                    supply = double.NaN;

                if (!double.TryParse(parts[2], out double delivery))
                    delivery = double.NaN;

                // Add points
                supplySeries.Points.Add(new ChartPointDto
                {
                    Time = timestamp,
                    Value = supply
                });

                deliverySeries.Points.Add(new ChartPointDto
                {
                    Time = timestamp,
                    Value = delivery
                });
            }

            // Add both series to the result
            seriesList.Add(supplySeries);
            seriesList.Add(deliverySeries);

            return seriesList;
        }


    }
}
