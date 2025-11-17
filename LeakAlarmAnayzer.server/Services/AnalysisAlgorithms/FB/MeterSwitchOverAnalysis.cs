using Domain.AnalysisEntities.FB;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class MeterSwitchOverAnalysis
    {
        private readonly IConfiguration _configuration;
        private readonly CommonOperations _commonOperations;
        public MeterSwitchOverAnalysis(IConfiguration configuration, CommonOperations commonOperations)
        {

            _configuration = configuration;
            _commonOperations = commonOperations;

        }



        public List<MeterSwitchoverResult> DetectMeterSwitchovers(Dictionary<string, List<DateTime>> instrumentStartUps,
                                                                   Dictionary<string, List<DateTime>> instrumentShutDowns,
                                                                   List<string> supplyMeters,
                                                                   List<string> deliveryMeters, Dictionary<string, List<List<(string name, string type)>>> instrumentPaths, string csvResultsPath)
        {
            var allSwitchoverResults = new List<MeterSwitchoverResult>();

            // Analyze supply meters separately
            var supplySwitchovers = DetectMeterSwitchoversByType(instrumentStartUps, instrumentShutDowns,
                supplyMeters, "Supply", instrumentPaths);
            allSwitchoverResults.AddRange(supplySwitchovers);

            // Analyze delivery meters separately
            var deliverySwitchovers = DetectMeterSwitchoversByType(instrumentStartUps, instrumentShutDowns,
                deliveryMeters, "Delivery", instrumentPaths);
            allSwitchoverResults.AddRange(deliverySwitchovers);

            if (allSwitchoverResults.Count > 0)
            {
                SaveMeterSwitchoverResultsToCsv(allSwitchoverResults, csvResultsPath);
            }

            return allSwitchoverResults;
        }

        private List<MeterSwitchoverResult> DetectMeterSwitchoversByType(
           Dictionary<string, List<DateTime>> instrumentStartUps,
           Dictionary<string, List<DateTime>> instrumentShutDowns,
           List<string> metersOfType,
           string meterType,
           Dictionary<string, List<List<(string name, string type)>>> instrumentPaths)
        {
            var switchoverResults = new List<MeterSwitchoverResult>();

            // Group meters by their connection points
            var meterGroups = CreateMeterGroups(metersOfType, instrumentPaths);

            // Check each group that has multiple meters of this type
            foreach (var group in meterGroups)
            {
                List<string> metersInGroup = group.Value;

                // Only process if there are 2 or more meters of this type in this group
                if (metersInGroup.Count < 2) continue;

                // Check for switchovers within this meter group
                var switchovers = DetectSwitchoversAtConnection(
                    metersInGroup,
                    instrumentStartUps,
                    instrumentShutDowns,
                    meterType);

                switchoverResults.AddRange(switchovers);
            }

            return switchoverResults;
        }


        private static Dictionary<string, List<string>> CreateMeterGroups(
            List<string> metersOfType,
            
            Dictionary<string, List<List<(string name, string type)>>> instrumentPaths)
        {
            var meterGroups = new Dictionary<string, List<string>>();

            // First, handle meters with valve paths
            var metersWithPaths = metersOfType.Where(m =>
                instrumentPaths.ContainsKey(m) && instrumentPaths[m].Count > 0).ToList();

            // Create groups based on shared LEG destinations (last element of paths)
            var processedLegs = new HashSet<string>();

            foreach (string meter in metersWithPaths)
            {
                foreach (var path in instrumentPaths[meter])
                {
                    // Get the last element (LEG) of this path
                    if (path.Count > 0)
                    {
                        var lastElement = path[path.Count - 1]; // Last element is the LEG
                        string legKey = $"{lastElement.name}"; // e.g., "LEG1_-1"

                        if (processedLegs.Contains(legKey)) continue;

                        // Find all meters that have at least one path ending with the same LEG
                        var metersInThisLeg = new List<string>();

                        foreach (string otherMeter in metersWithPaths)
                        {
                            if (instrumentPaths[otherMeter].Any(otherPath =>
                                otherPath.Count > 0 &&
                                otherPath[otherPath.Count - 1].name == lastElement.name &&
                                otherPath[otherPath.Count - 1].type == lastElement.type))
                            {
                                metersInThisLeg.Add(otherMeter);
                            }
                        }

                        // Only create group if there are multiple meters sharing this LEG
                        if (metersInThisLeg.Count >= 2)
                        {
                            string groupKey = $"LEG_{legKey}";
                            meterGroups[groupKey] = metersInThisLeg;

                        }
                        processedLegs.Add(legKey);
                    }
                }
            }

            // Then, handle meters without valve paths using node-based logic
            ////var metersWithoutPaths = metersOfType.Where(m =>
            ////    !instrumentPaths.ContainsKey(m) || instrumentPaths[m].Count == 0).ToList();

            ////foreach (string meter in metersWithoutPaths)
            ////{
            ////    var deviceRow = devices.AsEnumerable()
            ////        .FirstOrDefault(r => r.Field<string>("NAME") == meter);

            ////    if (deviceRow != null)
            ////    {
            ////        string downNode = deviceRow["DNNODE"]?.ToString()?.Trim() ?? "";
            ////        if (!string.IsNullOrEmpty(downNode))
            ////        {
            ////            if (!meterGroups.ContainsKey(downNode))
            ////                meterGroups[downNode] = new List<string>();
            ////            meterGroups[downNode].Add(meter);
            ////        }
            ////    }
            ////}

            return meterGroups;
        }
        private List<MeterSwitchoverResult> DetectSwitchoversAtConnection(List<string> metersAtConnection,
                                                                       Dictionary<string, List<DateTime>> instrumentStartUps,
                                                                       Dictionary<string, List<DateTime>> instrumentShutDowns,

                                                                       string meterType)
        {
            var switchovers = new List<MeterSwitchoverResult>();
            try
            {
                int switchoverTimeWindowMinutes = int.Parse(_configuration["MeterSwitchOverCheckingMinutes"]!);

                // Get all events for meters at this connection point
                var allEvents = new List<(string meter, DateTime time, string eventType)>();

                foreach (string meter in metersAtConnection)
                {
                    // Add shutdown events
                    if (instrumentShutDowns.ContainsKey(meter))
                    {
                        foreach (DateTime shutdownTime in instrumentShutDowns[meter])
                        {
                            allEvents.Add((meter, shutdownTime, "Shutdown"));
                        }
                    }

                    // Add startup events
                    if (instrumentStartUps.ContainsKey(meter))
                    {
                        foreach (DateTime startupTime in instrumentStartUps[meter])
                        {
                            allEvents.Add((meter, startupTime, "Startup"));
                        }
                    }
                }

                // Sort all events by time
                allEvents.Sort((a, b) => a.time.CompareTo(b.time));

                // Check each event for potential switchover
                foreach (var triggerEvent in allEvents)
                {
                    string triggerMeter = triggerEvent.meter;
                    DateTime triggerTime = triggerEvent.time;
                    string triggerEventType = triggerEvent.eventType;

                    // Find related events within the time window (before or after) with OPPOSITE event type
                    var relatedEvents = allEvents
                        .Where(e => e.meter != triggerMeter &&
                                   e.eventType != triggerEventType &&
                                   e.time > triggerTime && // OPPOSITE event type only
                                   Math.Abs((e.time - triggerTime).TotalMinutes) <= switchoverTimeWindowMinutes)
                        .ToList();

                    if (relatedEvents.Any())
                    {
                        var switchover = new MeterSwitchoverResult
                        {
                            SwitchoverTime = triggerTime,
                            TriggerMeter = triggerMeter,
                            RelatedMeters = relatedEvents.Select(e => e.meter).ToList(),
                            MeterType = meterType
                        };

                        switchovers.Add(switchover);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }


            return switchovers;
        }

        public void SaveMeterSwitchoverResultsToCsv(List<MeterSwitchoverResult> switchovers, string csvResultsPath)
        {
            if (switchovers.Count == 0) return;

            DataTable switchoverTable = new DataTable();
            switchoverTable.Columns.Add("SwitchoverTime", typeof(DateTime));
            switchoverTable.Columns.Add("TriggerMeter", typeof(string));
            switchoverTable.Columns.Add("RelatedMeters", typeof(string));
            switchoverTable.Columns.Add("MeterType", typeof(string));

            foreach (var switchover in switchovers)
            {
                switchoverTable.Rows.Add(

                    switchover.SwitchoverTime,
                    switchover.TriggerMeter,
                    string.Join("; ", switchover.RelatedMeters),
                    switchover.MeterType
                );
            }

            _commonOperations.SaveDataTableToCsv(switchoverTable, "Meter Switch Over Result", csvResultsPath);
        }



    }
}
