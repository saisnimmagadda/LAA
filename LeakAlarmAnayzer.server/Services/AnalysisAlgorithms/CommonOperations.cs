using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Domain.AnalysisEntities.PR;
using Domain.DTOs;
using Domain.Entities;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using static System.Runtime.InteropServices.JavaScript.JSType;

namespace Services.AnalysisAlgorithms
{
    public class CommonOperations
    {
        private readonly IConfiguration _configuration;
        public CommonOperations(IConfiguration  configuration) 
        { 
        _configuration = configuration;
        }
        public List<List<(string name, string type)>> GetAllPathsToLeg(MultiDiGraph graph, string instrument, DataTable table, string tableType)
        {
            // Find the device row
            var row = table.AsEnumerable()
                   .FirstOrDefault(r => r.Field<string>("NAME") == instrument);

            if (row == null)
            {
                Console.WriteLine($"Device '{instrument}' not found in devices table");
                return new List<List<(string name, string type)>>();
            }

            // Get the start node ID and trim any whitespace
            string startNodeId;

            if (tableType == "device") startNodeId = row["DNNODE"]?.ToString()?.Trim() ?? "";
            else startNodeId = row["NODE"]?.ToString()?.Trim() ?? "";

            if (string.IsNullOrEmpty(startNodeId))
            {
                Console.WriteLine("Start node ID is null or empty");
                return new List<List<(string name, string type)>>();
            }


            // Check if the start node exists in the graph
            if (!graph.Nodes.ContainsKey(startNodeId))
            {

                return new List<List<(string name, string type)>>();
            }

            var allPaths = new List<List<(string name, string type)>>();
            var visited = new HashSet<string>();
            var currentPath = new List<(string name, string type)>();

            void DFS(string currentNodeId)
            {
                if (visited.Contains(currentNodeId))
                    return;

                visited.Add(currentNodeId);

                var edgesFromCurrent = graph.Edges.Where(e => e.From.Id == currentNodeId).ToList();

                foreach (var edge in edgesFromCurrent)
                {
                    string edgeName = edge.Attributes.TryGetValue("name", out var nameVal) ? nameVal?.ToString() ?? "" : "";
                    string edgeType = edge.Attributes.TryGetValue("type", out var typeVal) ? typeVal?.ToString() ?? "" : "";

                    // Check if this edge is a LEG (type "-1")
                    if (edgeType == "-1")
                    {
                        // Found a LEG edge - add path and STOP exploring this branch
                        // Add current path and stop
                        var path = new List<(string name, string type)>(currentPath);
                        path.Add((edgeName, edgeType));
                        if (path.Count > 0) // Only add if there are valves in the path
                        {
                            allPaths.Add(path);
                        }
                        ////    Console.WriteLine($"Found path to LEG: [{string.Join(" -> ", path)}]");


                    }
                    else
                    {
                        // Continue exploring

                        currentPath.Add((edgeName, edgeType));


                        DFS(edge.To.Id);


                        currentPath.RemoveAt(currentPath.Count - 1);

                    }
                }

                visited.Remove(currentNodeId);
            }

            DFS(startNodeId);

            ////  Console.WriteLine($"Total paths found: {allPaths.Count}");
            return allPaths.OrderBy(path => path.Count).ToList();
        }

        public List<List<(string name, string type)>> GetAllPathsToLegReverse(MultiDiGraph graph, string instrument, DataTable table, string tableType)
        {
            // Find the device row
            var row = table.AsEnumerable()
                   .FirstOrDefault(r => r.Field<string>("NAME") == instrument);

            if (row == null)
            {
                Console.WriteLine($"Device '{instrument}' not found in devices table");
                return new List<List<(string name, string type)>>();
            }

            // For delivery instruments, we need to find the UP node (opposite of DNNODE)
            string startNodeId;
            if (tableType == "device") startNodeId = row["UPNODE"]?.ToString()?.Trim() ?? "";
            else startNodeId = row["NODE"]?.ToString()?.Trim() ?? "";

            if (string.IsNullOrEmpty(startNodeId))
            {
                Console.WriteLine("Start node ID is null or empty");
                return new List<List<(string name, string type)>>();
            }

            // Check if the start node exists in the graph
            if (!graph.Nodes.ContainsKey(startNodeId))
            {
                return new List<List<(string name, string type)>>();
            }

            var allPaths = new List<List<(string name, string type)>>();
            var visited = new HashSet<string>();
            var currentPath = new List<(string name, string type)>();

            void DFS(string currentNodeId)
            {
                if (visited.Contains(currentNodeId))
                    return;

                visited.Add(currentNodeId);

                // For reverse direction, look for edges where this node is the "To" node
                var edgesToCurrent = graph.Edges.Where(e => e.To.Id == currentNodeId).ToList();

                foreach (var edge in edgesToCurrent)
                {
                    string edgeName = edge.Attributes.TryGetValue("name", out var nameVal) ? nameVal?.ToString() ?? "" : "";
                    string edgeType = edge.Attributes.TryGetValue("type", out var typeVal) ? typeVal?.ToString() ?? "" : "";

                    // Check if this edge is a LEG (type "-1")
                    if (edgeType == "-1")
                    {
                        // Found a LEG edge - add path and STOP exploring this branch
                        var path = new List<(string name, string type)>(currentPath);
                        path.Add((edgeName, edgeType));
                        if (path.Count > 0)
                        {
                            allPaths.Add(path);
                        }
                    }
                    else
                    {
                        // Continue exploring in reverse direction
                        currentPath.Add((edgeName, edgeType));
                        DFS(edge.From.Id); // Go to the "From" node (reverse direction)
                        currentPath.RemoveAt(currentPath.Count - 1);
                    }
                }

                visited.Remove(currentNodeId);
            }

            DFS(startNodeId);

            return allPaths.OrderBy(path => path.Count).ToList();
        }


        public int GetSeconds(string period)
        {
            string[] avgPeriodParts = period.Split(' ');
            int avgPeriodValue = int.Parse(avgPeriodParts[0]);
            string avgPeriodUnit = avgPeriodParts[1].ToLower();

            int avgPeriodInSeconds = 0;
            if (avgPeriodUnit == "sec") avgPeriodInSeconds = avgPeriodValue;
            else if (avgPeriodUnit == "min") avgPeriodInSeconds = avgPeriodValue * 60;
            else if (avgPeriodUnit == "hour") avgPeriodInSeconds = avgPeriodValue * 60 * 60;

            return avgPeriodInSeconds;
        }

        public double FindMaxPercentageDifference(DateTime meterSwitchOverTime, DateTime operationLastDate, double percentageBefore,
                                                Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, List<InstrumentConnectionEvent> connectionEvents)
        {
            var maxDifference = 0.0;
            //// DateTime timeStampWithMaxDifference = meterSwitchOverTime;

            // Get all unique timestamps in the time range from all instruments
            var allTimestamps = new HashSet<DateTime>();

            // Collect timestamps from supply meters using LINQ
            var supplyTimestamps = supplyMeters
                .Where(meter => valueDataCache.ContainsKey(meter))
                .SelectMany(meter => valueDataCache[meter]
                    .Where(data => data.Time >= meterSwitchOverTime && data.Time <= operationLastDate)
                    .Select(data => data.Time));
            allTimestamps.UnionWith(supplyTimestamps);

            // Collect timestamps from delivery meters using LINQ
            var deliveryTimestamps = deliveryMeters
                .Where(meter => valueDataCache.ContainsKey(meter))
                .SelectMany(meter => valueDataCache[meter]
                    .Where(data => data.Time >= meterSwitchOverTime && data.Time <= operationLastDate)
                    .Select(data => data.Time));
            allTimestamps.UnionWith(deliveryTimestamps);

            // Sort timestamps for ordered processing
            var sortedTimestamps = allTimestamps.OrderBy(t => t).ToList();

            // Calculate percentage at each timestamp
            foreach (DateTime timestamp in sortedTimestamps)
            {
                // Sum supply values at this timestamp using LINQ
                ////double sumSupply = supplyMeters
                ////    .Where(meter => valueDataCache.ContainsKey(meter))
                ////    .Select(meter => valueDataCache[meter]
                ////        .FirstOrDefault(data => data.Time == timestamp))
                ////    .Where(valueAtTime => valueAtTime.Value >= 0)
                ////    .Sum(valueAtTime => valueAtTime.Value);
                var connectedSupplyMeters = supplyMeters.Where(meter => connectionEvents.Any(conn => conn.InstrumentName == meter && conn.IsConnected && conn.Timestamp == timestamp)).ToList();
                double sumSupply = connectedSupplyMeters
                    .Where(meter => valueDataCache.ContainsKey(meter))
                    .Select(meter => valueDataCache[meter]
                        .FirstOrDefault(data => data.Time == timestamp))
                    .Where(valueAtTime => valueAtTime.Value >= 0)
                    .Sum(valueAtTime => valueAtTime.Value);


                // Sum delivery values at this timestamp using LINQ
                ////double sumDelivery = deliveryMeters
                ////    .Where(meter => valueDataCache.ContainsKey(meter))
                ////    .Select(meter => valueDataCache[meter]
                ////        .FirstOrDefault(data => data.Time == timestamp))
                ////    .Where(valueAtTime => valueAtTime.Value >= 0)
                ////    .Sum(valueAtTime => valueAtTime.Value);

                var connectedDeliveryMeters = deliveryMeters.Where(meter => connectionEvents.Any(conn => conn.InstrumentName == meter && conn.IsConnected && conn.Timestamp == timestamp)).ToList();

                double sumDelivery = connectedDeliveryMeters
                    .Where(meter => valueDataCache.ContainsKey(meter))
                    .Select(meter => valueDataCache[meter]
                        .FirstOrDefault(data => data.Time == timestamp))
                    .Where(valueAtTime => valueAtTime.Value >= 0)
                    .Sum(valueAtTime => valueAtTime.Value);

                // Calculate current percentage
                ////double currentPercentage = sumSupply > 0 ? (sumDelivery / sumSupply) * 100 : 0;

                double minValue = Math.Min(sumSupply, sumDelivery);
                double maxValue = Math.Max(sumSupply, sumDelivery);
                double currentPercentage = maxValue > 0 ? (minValue / maxValue) * 100 : 0;

                // Calculate difference from percentageBefore
                double difference = Math.Abs(currentPercentage - percentageBefore);

                // Update max difference if current is larger
                if (difference > maxDifference)
                {
                    maxDifference = difference;
                    ////  timeStampWithMaxDifference = timestamp;
                }
            }

            //// return (timeStampWithMaxDifference, maxDifference);

            return maxDifference;
        }

        public (double MaxDifference, DateTime EndDate) FindMaxPercentageDifferenceAndEndDate(DateTime startTime, double percentageBefore,
                                        Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, List<InstrumentConnectionEvent> connectionEvents, DateTime leakEndTime)
        {
            var maxDifference = 0.0;
            DateTime endDate = leakEndTime;
            DateTime? firstTimestampIn90Series = null;
            int requiredConsecutiveMinutes = int.Parse(_configuration["MinimumMinutesForCloseness"]!);
            double thresholdPercentage = Convert.ToDouble(_configuration["SupplyDeliveryClosenessPercentage"]);

            // Get all unique timestamps in the time range from all instruments
            var allTimestamps = new HashSet<DateTime>();

            // Since all instruments have same timestamps, just get from first available instrument
            var firstAvailableMeter = supplyMeters.Concat(deliveryMeters)
                .FirstOrDefault(meter => valueDataCache.ContainsKey(meter));

            if (firstAvailableMeter != null)
            {
                var timestamps = valueDataCache[firstAvailableMeter]
                    .Where(data => data.Time > startTime)
                    .Select(data => data.Time);
                allTimestamps.UnionWith(timestamps);
            }

            // Sort timestamps for ordered processing
            var sortedTimestamps = allTimestamps.OrderBy(t => t).ToList();

            // Calculate percentage at each timestamp
            foreach (DateTime timestamp in sortedTimestamps)
            {
                // Sum supply values at this timestamp using LINQ
                ////double sumSupply = supplyMeters
                ////    .Where(meter => valueDataCache.ContainsKey(meter))
                ////    .Select(meter => valueDataCache[meter]
                ////        .FirstOrDefault(data => data.Time == timestamp))
                ////    .Where(valueAtTime => valueAtTime.Value >= 0)
                ////    .Sum(valueAtTime => valueAtTime.Value);

                var connectedSupplyMeters = supplyMeters.Where(meter => connectionEvents.Any(conn => conn.InstrumentName == meter && conn.IsConnected && conn.Timestamp == timestamp)).ToList();
                double sumSupply = connectedSupplyMeters
                    .Where(meter => valueDataCache.ContainsKey(meter))
                    .Select(meter => valueDataCache[meter]
                        .FirstOrDefault(data => data.Time == timestamp))
                    .Where(valueAtTime => valueAtTime.Value >= 0)
                    .Sum(valueAtTime => valueAtTime.Value);



                // Sum delivery values at this timestamp using LINQ
                ////double sumDelivery = deliveryMeters
                ////    .Where(meter => valueDataCache.ContainsKey(meter))
                ////    .Select(meter => valueDataCache[meter]
                ////        .FirstOrDefault(data => data.Time == timestamp))
                ////    .Where(valueAtTime => valueAtTime.Value >= 0)
                ////    .Sum(valueAtTime => valueAtTime.Value);

                var connectedDeliveryMeters = deliveryMeters.Where(meter => connectionEvents.Any(conn => conn.InstrumentName == meter && conn.IsConnected && conn.Timestamp == timestamp)).ToList();

                double sumDelivery = connectedDeliveryMeters
                    .Where(meter => valueDataCache.ContainsKey(meter))
                    .Select(meter => valueDataCache[meter]
                        .FirstOrDefault(data => data.Time == timestamp))
                    .Where(valueAtTime => valueAtTime.Value >= 0)
                    .Sum(valueAtTime => valueAtTime.Value);
                // Calculate current percentage
                //// double currentPercentage = sumSupply > 0 ? (sumDelivery / sumSupply) * 100 : 0;
                double minValue = Math.Min(sumSupply, sumDelivery);
                double maxValue = Math.Max(sumSupply, sumDelivery);
                double currentPercentage = maxValue > 0 ? (minValue / maxValue) * 100 : 0;
                // Calculate difference from percentageBefore
                double difference = Math.Abs(currentPercentage - percentageBefore);

                // Update max difference if current is larger
                if (difference > maxDifference)
                {
                    maxDifference = difference;
                }

                // Check for 90% threshold condition
                if (currentPercentage >= 95)//thresholdPercentage
                {
                    // Start tracking the 90% series
                    if (firstTimestampIn90Series == null)
                    {
                        firstTimestampIn90Series = timestamp;
                    }
                    else
                    {

                        // Check if we have 2 consecutive minutes (assuming timestamps are 1 minute apart)
                        if ((timestamp - firstTimestampIn90Series.Value).TotalMinutes >= 3)
                        {
                            endDate = firstTimestampIn90Series.Value;
                            break; // Found our end date, exit the loop
                        }
                    }
                }
                else
                {
                    // Reset the 90% series tracking if percentage drops below threshold
                    firstTimestampIn90Series = null;
                }
            }

            return (maxDifference, endDate);
        }
        public void SaveDataTableToCsv(DataTable table, string fileName, string csvResultsPath)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string folderPath = string.Format(_configuration["LAAResults"]!, drive) + $@"\{csvResultsPath}";
            string csvFileName = $"{fileName}.csv";
            Directory.CreateDirectory(folderPath);
            string csvPath = Path.Combine(folderPath, csvFileName);

            using (StreamWriter writer = new StreamWriter(csvPath))
            {
                // Write header
                for (int i = 0; i < table.Columns.Count; i++)
                {
                    writer.Write(table.Columns[i].ColumnName);
                    if (i < table.Columns.Count - 1)
                        writer.Write(",");
                }
                writer.WriteLine();

                // Write rows
                foreach (DataRow row in table.Rows)
                {
                    for (int i = 0; i < table.Columns.Count; i++)
                    {
                        var value = row[i]?.ToString()?.Replace(",", ""); // Clean value
                        writer.Write(value);
                        if (i < table.Columns.Count - 1)
                            writer.Write(",");
                    }
                    writer.WriteLine();
                }
            }
        }
        public void SaveStartupsandShutDownsToCsv(Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns with DateTime in single column
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("DateTime", typeof(DateTime));

                // Add data rows
                foreach (var kvp in instrumentStartUps)
                {
                    string instrumentName = kvp.Key;
                    foreach (DateTime startupTime in kvp.Value)
                    {
                        dataTable.Rows.Add(instrumentName, startupTime);
                    }
                }

                // Save using the repository method
                SaveDataTableToCsv(
                    dataTable,
                    "Instrument StartUps", csvResultsPath

                );


                DataTable dataTable2 = new DataTable();

                // Add columns with DateTime in single column
                dataTable2.Columns.Add("InstrumentName", typeof(string));
                dataTable2.Columns.Add("DateTime", typeof(DateTime));

                // Add data rows
                foreach (var kvp in instrumentShutDowns)
                {
                    string instrumentName = kvp.Key;
                    foreach (DateTime startupTime in kvp.Value)
                    {
                        dataTable2.Rows.Add(instrumentName, startupTime);
                    }
                }

                // Save using the repository method
                SaveDataTableToCsv(
                    dataTable2,
                    "Instrument ShutDowns", csvResultsPath

                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving CSV: {ex.Message}");
            }
        }

        public (string, List<string>, List<string>) ResultMessage(List<OperationalLeakAlarmsResult> operationalLeaks, List<FlowMetersIsolationResult> flowIsolations, List<DetailedOperationsResult> detailedOperations, bool isLeak, List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves, string primaryCause)
        {
            List<string> effectedInstruments = new List<string>();
            List<string> effectedQualities = new List<string>();
            string res = "";
            if (!isLeak)
            {
                string result = $"Here Primary Cause is {primaryCause}, But as causality is low it seems this is real leak, The information regarding  causality operations are stored in operationsCausality.csv";
                res += result;
            }
            else
            {
                bool isFlowIsolation = flowIsolations.Count > 0;
                string resMess = "";
                int c = 0;

                foreach (var operation in operationalLeaks)
                {
                    if (c >= 1) break;
                    if (isFlowIsolation)
                    {
                        var obj = flowIsolations.FirstOrDefault(r => r.Id == operation.OperationId);
                        var eventObj = manuallyOrBadlyClosedValves.FirstOrDefault(r => r.InstrumentName == obj!.ValveName && r.StartTime == obj.StartTime && r.EndTime == obj.EndTime);
                        int quality = eventObj!.QualityType;
                        string qualityString;
                        if (quality == -1) qualityString = "Manual In Model";
                        else qualityString = "Bad";
                        effectedInstruments.Add(obj!.ValveName);
                        effectedInstruments.Add(obj.EffectedFlowMeter);
                        if (qualityString == "Bad") effectedQualities.Add(obj.ValveName);
                    }
                    else
                    {
                        var obj = detailedOperations.FirstOrDefault(r => r.Id == operation.OperationId);
                        List<string> effectedMeters = obj!.EffectedDeliveryMeters.Concat(obj.EffectedSupplyMeters).ToList();
                        effectedInstruments.AddRange(effectedMeters);
                    }
                    resMess = $"The operational activity {operation.EventType} (ID {operation.OperationId}) significantly contributed to the positive Flow Balance , which in turn led to an increase in the positive Volume Balance within this VBS.";
                    c++;

                }

                return (resMess, effectedInstruments, effectedQualities);


            }
            return (res, effectedInstruments, effectedQualities);
        }


        public (string, List<string>, List<string>) ResultMessagePR(List<OperationalLeakAlarmsResult> operationalLeaks, List<OperationsCorrelationResults> operationCorrelations, List<GetTransientsResult> transients, List<string> supplyMeters, List<string> deliveryMeters, bool isLeak, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<PumpOrValveStateDetectionResult> deviceChanges, List<ScraperDetectionResult> scraperDetections, List<DeviceStateToggleResult> toggles, string primaryCause)
        {
            List<string> effectedInstruments = new List<string>();
            List<string> effectedQualities = new List<string>();

            string res = "";
            if (!isLeak)
            {
                string result = $"Here Primary Cause is {primaryCause}, But as causality is low it seems this is real leak, The information regarding  causality operations are stored in operationsCausality.csv";
                res += result;
            }
            else
            {
                var ob = operationalLeaks[0];
                string ress = $"Here Primary Cause is {primaryCause}, The operational activity {ob.EventType} (ID {ob.OperationId}) significantly contributed to the negative Packing Rate, which in turn led to an increase in the positive Volume Balance within this VBS.";
                
                if (operationCorrelations.Count == 0)
                {
                    int c1 = 0;
                    foreach (var operation in operationalLeaks)
                    {
                        if (c1 >= 1) break;
                        var transEvent = transients.FirstOrDefault(r => r.Id == operation.OperationId);                
                        effectedInstruments.Add(transEvent.InstrumentName);
                        c1++;

                    }
                    return (ress, effectedInstruments, effectedQualities);
                }


                int c = 0;

                foreach (var operation in operationalLeaks)
                {
                    if (c >= 1) break;
                    var opEvent = operationCorrelations.FirstOrDefault(r => r.EventId == operation.OperationId);
                    var transEvent = transients.FirstOrDefault(r => r.Id == operation.TransientId);
                    effectedInstruments.Add(transEvent!.InstrumentName);
                    DateTime operationStartTime = opEvent!.EventStartTime;
                    string effectedFlow = opEvent.EffectedFlows;
                    List<string> effectedFlows = effectedFlow.Split(", ", StringSplitOptions.RemoveEmptyEntries).ToList();
                    effectedInstruments.AddRange(effectedFlows);

                    if (opEvent.EventStartTime == opEvent.EventEndTime)
                    {
                        if (opEvent.EventType == "ValveStateDetected" || opEvent.EventType == "PumpStateDetected")
                        {
                            foreach (var obj in deviceChanges)
                            {
                                string quality = "";
                                if (obj.DetectedTime == opEvent.EventStartTime)
                                {
                                    if (obj.IsGoodQuality) quality = "Good";
                                    else quality = "Bad";
                                    
                                    effectedInstruments.Add(obj.InstrumentName);
                                    if (quality == "Bad") effectedQualities.Add(obj.InstrumentName);
                                    break;
                                }
                            }
                        }
                        else
                        {
                            foreach (var obj in scraperDetections)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else quality = "Bad";
                                
                                effectedInstruments.Add(obj.InstrumentName);
                                if (quality == "Bad") effectedQualities.Add(obj.InstrumentName);
                            }
                        }

                    }
                    else
                    {

                        bool toggleEvent = toggles.Any(t => t.EventType == operation.EventType);
                        if (toggleEvent)
                        {
                            foreach (var obj in toggles)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else quality = "Bad";
                                

                                if (obj.ToggleStart == opEvent.EventStartTime && obj.ToggleEnd == opEvent.EventEndTime && obj.EventType == operation.EventType)
                                {
                                    effectedInstruments.Add(obj.InstrumentName);
                                    if (quality == "Bad") effectedQualities.Add(obj.InstrumentName);
                                    break;
                                }
                            }
                        }
                        else
                        {
                            var effectedDevice = deviceChanges.Where(transient => Math.Abs((opEvent.EventStartTime - transient.DetectedTime).TotalMinutes) <= 5).ToList();
                            var effectedScraper = scraperDetections.Where(transient => Math.Abs((opEvent.EventStartTime - (DateTime)transient.StartTime!).TotalMinutes) <= 5).ToList();
                            if (operation.EventType == "VBSStartUp")
                            {
                                // Find the latest delivery meter startup before operation
                                var latestDeliveryStartup = deliveryMeters
                                    .Where(meter => instrumentStartUps.ContainsKey(meter))
                                    .SelectMany(meter => instrumentStartUps[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();
                                var latestSupplyStartup = supplyMeters
                                    .Where(meter => instrumentStartUps.ContainsKey(meter))
                                    .SelectMany(meter => instrumentStartUps[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();

                                if ((latestSupplyStartup == null && latestDeliveryStartup != null) || (latestDeliveryStartup != null && latestDeliveryStartup.StartTime < latestSupplyStartup!.StartTime))
                                {
                                    effectedInstruments.Add(latestDeliveryStartup.Meter);
                                    effectedInstruments.Add(latestSupplyStartup!.Meter);
                                }
                                
                            }
                            else if (operation.EventType == "VBSShutDown")
                            {
                                // Find the latest delivery meter startup before operation
                                var latestSupplyShutIn = supplyMeters
                                    .Where(meter => instrumentShutDowns.ContainsKey(meter))
                                    .SelectMany(meter => instrumentShutDowns[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();
                                var latestDeliveryShutIn = deliveryMeters
                                    .Where(meter => instrumentShutDowns.ContainsKey(meter))
                                    .SelectMany(meter => instrumentShutDowns[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();

                                if ((latestDeliveryShutIn == null && latestSupplyShutIn != null) || (latestSupplyShutIn != null && latestSupplyShutIn.StartTime < latestDeliveryShutIn.StartTime))
                                {
                                    
                                    effectedInstruments.Add(latestSupplyShutIn.Meter);
                                    effectedInstruments.Add(latestDeliveryShutIn.Meter);
                                }
                               
                            }
                            
                           
                            if (effectedDevice.Any() || effectedScraper.Any())
                            {
                                if (effectedScraper.Any())
                                {
                                    effectedInstruments.Add(effectedScraper[0].InstrumentName);
                                    if (!effectedScraper[0].IsGoodQuality) effectedQualities.Add(effectedScraper[0].InstrumentName);
                                }
                                if (effectedDevice.Any())
                                {
                                    effectedInstruments.Add(effectedDevice[0].InstrumentName);
                                    if (!effectedDevice[0].IsGoodQuality) effectedQualities.Add(effectedDevice[0].InstrumentName);

                                }
                            }

                        }

                    }

                    c++;

                }

              
                return (ress, effectedInstruments, effectedQualities);


            }
            return (res, effectedInstruments, effectedQualities);
        }



        public (string, List<string>, List<string>) ResultMessageCalcPR(List<OperationalLeakAlarmsResult> operationalLeaks, List<OperationsCorrelationResults> operationCorrelations, List<GetTransientsResult> transients, List<string> supplyMeters, List<string> deliveryMeters, bool isLeak, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<PumpOrValveStateDetectionResult> deviceChanges, List<ScraperDetectionResult> scraperDetections, List<DeviceStateToggleResult> toggles, string primaryCause
                                                                        )
        {
            List<string> effectedInstruments = new List<string>();
            List<string> effectedQualities = new List<string>();

            string res = "";
            if (!isLeak)
            {
                string result = $"Here Primary Cause is {primaryCause}, But as causality is low it seems this is real leak, The information regarding  causality operations are stored in operationsCausality.csv";
                res += result;
            }
            else
            {
                var ob = operationalLeaks[0];
                string ress = $"Here Primary Cause is {primaryCause}, The operational activity {ob.EventType} (ID {ob.OperationId}) significantly contributed to the negative Packing Rate, which in turn led to an increase in the positive Volume Balance within this VBS. But here measured pressure not getting transients as calculated pressure due to pipeline pressure.";
                ////var transient= transients.FirstOrDefault(t => t.Id == ob.TransientId);


                if (operationCorrelations.Count == 0)
                {
                    int c1 = 0;
                    foreach (var operation in operationalLeaks)
                    {
                        if (c1 >= 1) break;
                        var transEvent = transients.FirstOrDefault(r => r.Id == operation.OperationId);
                        effectedInstruments.Add(transEvent.InstrumentName);
                        c1++;

                    }
                    return (ress, effectedInstruments, effectedQualities);
                }


                int c = 0;

                foreach (var operation in operationalLeaks)
                {
                    if (c >= 1) break;
                    var opEvent = operationCorrelations.FirstOrDefault(r => r.EventId == operation.OperationId);
                    var transEvent = transients.FirstOrDefault(r => r.Id == operation.TransientId);
                    effectedInstruments.Add(transEvent!.InstrumentName);
                    DateTime operationStartTime = opEvent!.EventStartTime;
                    string effectedFlow = opEvent.EffectedFlows;
                    List<string> effectedFlows = effectedFlow.Split(", ", StringSplitOptions.RemoveEmptyEntries).ToList();
                    effectedInstruments.AddRange(effectedFlows);

                    if (opEvent.EventStartTime == opEvent.EventEndTime)
                    {
                        if (opEvent.EventType == "ValveStateDetected" || opEvent.EventType == "PumpStateDetected")
                        {
                            foreach (var obj in deviceChanges)
                            {
                                string quality = "";
                                if (obj.DetectedTime == opEvent.EventStartTime)
                                {
                                    if (obj.IsGoodQuality) quality = "Good";
                                    else quality = "Bad";

                                    effectedInstruments.Add(obj.InstrumentName);
                                    if (quality == "Bad") effectedQualities.Add(obj.InstrumentName);
                                    break;
                                }
                            }
                        }
                        else
                        {
                            foreach (var obj in scraperDetections)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else quality = "Bad";

                                effectedInstruments.Add(obj.InstrumentName);
                                if (quality == "Bad") effectedQualities.Add(obj.InstrumentName);
                            }
                        }

                    }
                    else
                    {

                        bool toggleEvent = toggles.Any(t => t.EventType == operation.EventType);
                        if (toggleEvent)
                        {
                            foreach (var obj in toggles)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else quality = "Bad";


                                if (obj.ToggleStart == opEvent.EventStartTime && obj.ToggleEnd == opEvent.EventEndTime && obj.EventType == operation.EventType)
                                {
                                    effectedInstruments.Add(obj.InstrumentName);
                                    if (quality == "Bad") effectedQualities.Add(obj.InstrumentName);
                                    break;
                                }
                            }
                        }
                        else
                        {
                            var effectedDevice = deviceChanges.Where(transient => Math.Abs((opEvent.EventStartTime - transient.DetectedTime).TotalMinutes) <= 5).ToList();
                            var effectedScraper = scraperDetections.Where(transient => Math.Abs((opEvent.EventStartTime - (DateTime)transient.StartTime!).TotalMinutes) <= 5).ToList();
                            if (operation.EventType == "VBSStartUp")
                            {
                                // Find the latest delivery meter startup before operation
                                var latestDeliveryStartup = deliveryMeters
                                    .Where(meter => instrumentStartUps.ContainsKey(meter))
                                    .SelectMany(meter => instrumentStartUps[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();
                                var latestSupplyStartup = supplyMeters
                                    .Where(meter => instrumentStartUps.ContainsKey(meter))
                                    .SelectMany(meter => instrumentStartUps[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();

                                if ((latestSupplyStartup == null && latestDeliveryStartup != null) || (latestDeliveryStartup != null && latestDeliveryStartup.StartTime < latestSupplyStartup!.StartTime))
                                {
                                    effectedInstruments.Add(latestDeliveryStartup.Meter);
                                    effectedInstruments.Add(latestSupplyStartup!.Meter);
                                }

                            }
                            else if (operation.EventType == "VBSShutDown")
                            {
                                // Find the latest delivery meter startup before operation
                                var latestSupplyShutIn = supplyMeters
                                    .Where(meter => instrumentShutDowns.ContainsKey(meter))
                                    .SelectMany(meter => instrumentShutDowns[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();
                                var latestDeliveryShutIn = deliveryMeters
                                    .Where(meter => instrumentShutDowns.ContainsKey(meter))
                                    .SelectMany(meter => instrumentShutDowns[meter]
                                        .Where(startTime => startTime <= operationStartTime)
                                        .Select(startTime => new { Meter = meter, StartTime = startTime }))
                                    .OrderByDescending(x => x.StartTime)
                                    .FirstOrDefault();

                                if ((latestDeliveryShutIn == null && latestSupplyShutIn != null) || (latestSupplyShutIn != null && latestSupplyShutIn.StartTime < latestDeliveryShutIn.StartTime))
                                {

                                    effectedInstruments.Add(latestSupplyShutIn.Meter);
                                    effectedInstruments.Add(latestDeliveryShutIn.Meter);
                                }

                            }


                            if (effectedDevice.Any() || effectedScraper.Any())
                            {
                                if (effectedScraper.Any())
                                {
                                    effectedInstruments.Add(effectedScraper[0].InstrumentName);
                                    if (!effectedScraper[0].IsGoodQuality) effectedQualities.Add(effectedScraper[0].InstrumentName);
                                }
                                if (effectedDevice.Any())
                                {
                                    effectedInstruments.Add(effectedDevice[0].InstrumentName);
                                    if (!effectedDevice[0].IsGoodQuality) effectedQualities.Add(effectedDevice[0].InstrumentName);

                                }
                            }

                        }

                    }

                    c++;

                }


                return (ress, effectedInstruments, effectedQualities);


            }
            return (res, effectedInstruments, effectedQualities);
        }

        public (string, List<string>, List<string>) ResultMessageBoth(double fbCausality, double prCausality, List<OperationalLeakAlarmsResult> operationalLeaksFb, List<FlowMetersIsolationResult> flowIsolations, List<DetailedOperationsResult> detailedOperations, bool isLeak, List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves,
                                                                     List<OperationalLeakAlarmsResult> operationalLeaksPR, List<OperationsCorrelationResults> operationCorrelations, List<GetTransientsResult> transients, List<string> supplyMeters, List<string> deliveryMeters, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<PumpOrValveStateDetectionResult> deviceChanges, List<ScraperDetectionResult> scraperDetections, List<DeviceStateToggleResult> toggles)
        {
            string primaryCause = "Both FlowBalance and PackingRate";
            if (fbCausality >= prCausality)
            {
                return ResultMessage(operationalLeaksFb, flowIsolations, detailedOperations, isLeak, manuallyOrBadlyClosedValves, primaryCause);
            }
            else
            {
                return ResultMessagePR(operationalLeaksPR, operationCorrelations, transients, supplyMeters, deliveryMeters, isLeak, instrumentStartUps, instrumentShutDowns, deviceChanges, scraperDetections, toggles, primaryCause);
            }
        }
        public void SaveData(AnalysisResult res, string leakInfo, string csvResultsPath)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string resultDataFile = string.Format(_configuration["LAAResults"]!, drive) + $@"\{csvResultsPath}\resultData.json";
            AnalysisResultDto resultData = new AnalysisResultDto
            {
                LeakResult = res.ResultMessage,
                LeakInfo = leakInfo,
                EffectedInstruments = res.EffectedInstruments,
                EffectedQualities = res.EffectedQualities,
                CausalityTable = res.CausalityTable,
                EffectedInstrumentsTable = res.AffectedInstrumentsTbale,
                LeakResultTable = res.LeakResultsTable,
                OperationalTrends= res.OperationalTrends,
                NotGoodQualityInfos= res.NotGoodQualityInfos
            };
            string json = JsonConvert.SerializeObject(resultData, Formatting.Indented);
            System.IO.File.WriteAllText(resultDataFile, json);
        }

        public void SupplyDeliveryStore(Dictionary<string, List<(DateTime Time, double Value)>> valueData, List<string> supplies, List<string> deliveries, string csvResultPath)
        {
            
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string folderPath = string.Format(_configuration["LAAResults"]!, drive) + $@"\{csvResultPath}";
            string fileName = $"SupplyDeliverySums.csv";
            string csvPath = Path.Combine(folderPath, fileName);
            var result = valueData.Values.First().Select((x, index) => new
                    {
                        Timestamp = x.Time,   // keep original format
                        SupplySum = supplies.Sum(inst => valueData[inst][index].Value),
                        DeliverySum = deliveries.Sum(inst => valueData[inst][index].Value)
                        }).ToList();

            using (var writer = new StreamWriter(csvPath))
            {
                writer.WriteLine("Timestamp,SupplySum,DeliverySum");

                foreach (var row in result)
                {
                    writer.WriteLine($"{row.Timestamp},{row.SupplySum},{row.DeliverySum}");
                }
            }
        }
    }
}
