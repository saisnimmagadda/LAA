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
    public class FlowMetersIsolationByValves
    {
        private readonly CommonOperations _commonOperations;
        private readonly IConfiguration _configuration;
        public FlowMetersIsolationByValves(CommonOperations commonOperations, IConfiguration configuration)
        {
            _commonOperations = commonOperations;
            _configuration = configuration;
        }



        public List<ManuallyClosedOrBadlyClosed> FindManuallyOrBadlyValvePeriods(
                                                List<(DateTime Time, double Value)> valueData,
                                                List<(DateTime Time, int Quality)> qualityData,
            string valveName)
        {
            var valveResults = new List<ManuallyClosedOrBadlyClosed>();
            try
            {
                if (valueData.Count == 0 || qualityData.Count == 0)
                    return valveResults;

                var qualityDict = qualityData.ToDictionary(q => q.Time, q => q.Quality);
                var baseData = valueData;

                bool isInManuallyClosedPeriod = false;
                bool isInBadQualityPeriod = false;
                DateTime? manuallyClosedStartTime = null;
                DateTime? badQualityStartTime = null;

                foreach (var (currentTime, value) in baseData)
                {
                    int quality = qualityDict.TryGetValue(currentTime, out var q) ? q : 0;
                    int intValue = Convert.ToInt32(value);

                    // Check manually closed condition (value == 1 && quality == -1)
                    bool isManuallyClosedCondition = (intValue == 1 && quality == -1);

                    // Check bad quality condition (value == 1 && quality == 2)
                    bool isBadQualityCondition = (intValue == 1 && quality == 2);

                    // Handle manually closed periods
                    if (isManuallyClosedCondition && !isInManuallyClosedPeriod)
                    {
                        isInManuallyClosedPeriod = true;
                        manuallyClosedStartTime = currentTime;
                    }
                    else if (!isManuallyClosedCondition && isInManuallyClosedPeriod)
                    {
                        if (manuallyClosedStartTime.HasValue)
                        {
                            valveResults.Add(new ManuallyClosedOrBadlyClosed
                            {
                                InstrumentName = valveName,
                                StartTime = manuallyClosedStartTime.Value,
                                EndTime = currentTime,
                                DurationMinutes = (currentTime - manuallyClosedStartTime.Value).TotalMinutes,
                                QualityType = -1 // Manually closed
                            });
                        }
                        isInManuallyClosedPeriod = false;
                        manuallyClosedStartTime = null;
                    }

                    // Handle bad quality periods
                    if (isBadQualityCondition && !isInBadQualityPeriod)
                    {
                        isInBadQualityPeriod = true;
                        badQualityStartTime = currentTime;
                    }
                    else if (!isBadQualityCondition && isInBadQualityPeriod)
                    {
                        if (badQualityStartTime.HasValue)
                        {
                            valveResults.Add(new ManuallyClosedOrBadlyClosed
                            {
                                InstrumentName = valveName,
                                StartTime = badQualityStartTime.Value,
                                EndTime = currentTime,
                                DurationMinutes = (currentTime - badQualityStartTime.Value).TotalMinutes,
                                QualityType = 1 // Bad quality
                            });
                        }
                        isInBadQualityPeriod = false;
                        badQualityStartTime = null;
                    }
                }

                // Handle end cases
                if (isInManuallyClosedPeriod && manuallyClosedStartTime.HasValue)
                {
                    var lastTime = baseData[baseData.Count - 1].Time;
                    valveResults.Add(new ManuallyClosedOrBadlyClosed
                    {
                        InstrumentName = valveName,
                        StartTime = manuallyClosedStartTime.Value,
                        EndTime = lastTime,
                        DurationMinutes = (lastTime - manuallyClosedStartTime.Value).TotalMinutes,
                        QualityType = -1 // Manually closed
                    });
                }

                if (isInBadQualityPeriod && badQualityStartTime.HasValue)
                {
                    var lastTime = baseData[baseData.Count - 1].Time;
                    valveResults.Add(new ManuallyClosedOrBadlyClosed
                    {
                        InstrumentName = valveName,
                        StartTime = badQualityStartTime.Value,
                        EndTime = lastTime,
                        DurationMinutes = (lastTime - badQualityStartTime.Value).TotalMinutes,
                        QualityType = 2 // Bad quality
                    });
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }


            return valveResults;
        }



        public List<ManuallyClosedOrBadlyClosed> ValvesClosedManuallyOrBadly(MultiDiGraph graph, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        {
            var isolationResults = new List<ManuallyClosedOrBadlyClosed>();

            try
            {
                // Get all edges of type "1" (valves)
                var valveEdges = graph.Edges.Where(e =>
                    e.Attributes.TryGetValue("type", out var typeVal) &&
                    typeVal?.ToString() == "1").ToList();

                foreach (var valveEdge in valveEdges)
                {
                    string valveName = valveEdge.Attributes.TryGetValue("name", out var nameVal) ?
                        nameVal?.ToString() ?? "" : "";

                    if (string.IsNullOrEmpty(valveName) || !_valueDataCache.ContainsKey(valveName) || !_qualityDataCache.ContainsKey(valveName)) continue;

                    // Get cached data for this valve
                    var valueData = _valueDataCache[valveName];
                    var qualityData = _qualityDataCache[valveName];

                    if (valueData.Count == 0 || qualityData.Count == 0) continue;

                    // Find isolation periods (value=1 AND quality=-1)
                    var isolationPeriods = FindManuallyOrBadlyValvePeriods(valueData, qualityData, valveName);
                    isolationResults.AddRange(isolationPeriods);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return isolationResults;
        }


        /// <summary>
        public static List<string> CheckEffectedFlowMeters(List<string> flowMeters, List<string> deliveryMeters, Dictionary<string, List<List<(string name, string type)>>> instrumentPaths, List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache, List<InstrumentConnectionEvent> connectionEvents)
        {
            flowMeters.AddRange(deliveryMeters);
            List<string> result = new List<string>();

            // Pre-build all lookups
            var closedValveLookup = manuallyOrBadlyClosedValves
                .ToDictionary(v => v.InstrumentName, v => v);

            var connectionLookup = connectionEvents
                .GroupBy(e => e.InstrumentName)
                .ToDictionary(g => g.Key, g => g.ToDictionary(e => e.Timestamp, e => e.IsConnected));

            // Pre-filter flow meters that have all required data
            var validFlowMeters = flowMeters.Where(fm =>
                instrumentPaths.ContainsKey(fm) &&
                _valueDataCache.ContainsKey(fm) &&
                _qualityDataCache.ContainsKey(fm)).ToList();

            foreach (string flowMeter in validFlowMeters)
            {
                var flowMeterPaths = instrumentPaths[flowMeter];
                var valueData = _valueDataCache[flowMeter];
                var qualityData = _qualityDataCache[flowMeter];

                // Create value and quality lookups once per flow meter
                var valueDict = valueData.ToDictionary(v => v.Time, v => v.Value);
                var qualityDict = qualityData.ToDictionary(q => q.Time, q => q.Quality);
                var flowMeterConnections = connectionLookup.TryGetValue(flowMeter, out var connections)
                    ? connections
                    : new Dictionary<DateTime, bool>();

                // Check each path
                bool isEffected = false;
                foreach (var path in flowMeterPaths)
                {
                    foreach (var (valveName, valveType) in path)
                    {
                        if (valveType != "1") continue;

                        if (closedValveLookup.TryGetValue(valveName, out var closedValve))
                        {
                            // Check criteria using pre-built lookups
                            var timestampsInPeriod = valueDict.Keys
                                .Where(time => time >= closedValve.StartTime && time <= closedValve.EndTime);

                            foreach (var timestamp in timestampsInPeriod)
                            {
                                if (valueDict.TryGetValue(timestamp, out double value) &&
                                    qualityDict.TryGetValue(timestamp, out int quality) &&
                                    value > 50 && quality == 0 &&
                                    flowMeterConnections.TryGetValue(timestamp, out bool isConnected) &&
                                    !isConnected)
                                {
                                    isEffected = true;
                                    break;
                                }
                            }
                        }
                        if (isEffected) break;
                    }
                    if (isEffected) break;
                }

                if (isEffected)
                {
                    result.Add(flowMeter);
                }
            }

            return result;
        }



        //Checking flowMeters

        public static List<string> GetConnectedSupplyInstrumentsAtVBSStartup(List<string> supplyInstruments, List<InstrumentConnectionEvent> connectionEvents, DateTime vbsStartUp, Dictionary<string, List<DateTime>> instrumentStartUps)
        {



            return supplyInstruments
        .Where(supplyInstrument =>
            instrumentStartUps.ContainsKey(supplyInstrument) && // Check if instrument exists in dictionary
            instrumentStartUps[supplyInstrument].Contains(vbsStartUp) // Check if date exists
        )
        .ToList();


        }

        ////public List<FlowMetersIsolationReslut> FlowMetersIsolationByValves(DataTable operations, List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves, List<string>supplyMeters, List<string> deliveryMeters, List<InstrumentConnectionEvent> connectionEvents, Dictionary<string, List<List<(string name, string type)>>> instrumentPaths, string vbsName, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        ////{
        ////    List<FlowMetersIsolationReslut> results = new List<FlowMetersIsolationReslut>();


        ////    return results;
        ////}


        public List<FlowMetersIsolationResult> FlowMetersIsolations(
        DataTable operations,
        List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves,
        List<string> supplyMeters,
        List<string> deliveryMeters,
        List<string> effectedFlowMeters,
        List<InstrumentConnectionEvent> connectionEvents,
        Dictionary<string, List<List<(string name, string type)>>> instrumentPaths,
        string vbsName,
        Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
        Dictionary<string, List<(DateTime Time, int Quality)>> qualityDataCache,
        Dictionary<string, double> instrumentMilePosts, DateTime secondCycleStartTime,
        Dictionary<string, List<DateTime>> instrumentStartUps,
        Dictionary<string, List<DateTime>> instrumentShutDowns, string csvResultsPath
        )
        {
            var results = new List<FlowMetersIsolationResult>();
            try
            {
                int id = 1;
                int maxDiffMinutes = int.Parse(_configuration["MaxMinutesBetweenStartUpAndInstrumentStartUp"]!);
                int minSwitchOverTime = int.Parse(_configuration["MeterSwitchOverCheckingMinutes"]!);
                foreach (DataRow row in operations.Rows)
                {
                    DateTime timeStamp = Convert.ToDateTime(row[0]);
                    bool vbsStartUp = Convert.ToBoolean(row[1]);

                    // 1. Find all valves closed at this timestamp
                    var closedValves = manuallyOrBadlyClosedValves
                        .Where(valve => timeStamp >= valve.StartTime && timeStamp <= valve.EndTime)
                        .ToList();

                    if (closedValves.Count == 0)
                        continue;

                    foreach (var effectedMeter in deliveryMeters)
                    {
                        if (!effectedFlowMeters.Contains(effectedMeter)) continue;
                        // --- Find instrument startup time for this meter ---
                        DateTime? instrumentStartUpTime = GetInstrumentStartUpTime(
                            effectedMeter, timeStamp, valueDataCache, qualityDataCache, instrumentStartUps);
                        if (instrumentStartUpTime == null) continue;
                        // --- Find if the startup time is within any closed valve duration and the valve is in the path ---
                        var matchingValve = closedValves.FirstOrDefault(valve =>
                            instrumentStartUpTime.HasValue &&
                            instrumentStartUpTime.Value >= valve.StartTime &&
                            instrumentStartUpTime.Value <= valve.EndTime &&
                            instrumentPaths[effectedMeter].Any(path => path.Any(edge => edge.type == "1" && edge.name == valve.InstrumentName))
                        );
                        if (matchingValve == null) continue;
                        //// if (matchingValve.StartTime < secondCycleStartTime) continue;
                        // --- Calculate time difference ---
                        double? diffMinutes = instrumentStartUpTime.HasValue ? (instrumentStartUpTime.Value - timeStamp).TotalMinutes : (double?)null;

                        // --- Find supply meters connected at VBS startup ---
                        var connectedSupplyList = GetConnectedSupplyInstrumentsAtVBSStartup(supplyMeters, connectionEvents, timeStamp, instrumentStartUps);


                        string valveName = matchingValve?.InstrumentName ?? "";
                        bool hasMatchingEvent = results.Any(r => r.ValveName == matchingValve!.InstrumentName && r.StartTime == matchingValve.StartTime && r.EndTime == matchingValve.EndTime);
                        if (hasMatchingEvent) continue;
                        // --- Result object ---
                        var result = new FlowMetersIsolationResult
                        {
                            Id = id++,
                            ValveName = matchingValve?.InstrumentName ?? "",
                            StartTime = matchingValve?.StartTime ?? DateTime.MinValue,
                            EndTime = matchingValve?.EndTime ?? DateTime.MinValue,
                            DurationInMinutes = matchingValve != null ? (matchingValve.EndTime - matchingValve.StartTime).TotalMinutes : 0,
                            ValveQuality = matchingValve?.QualityType ?? 0,
                            VbsName = vbsName,

                            ConnectedSupplyList = connectedSupplyList,
                            EffectedFlowMeter = effectedMeter,
                            EffectedFlowMeterStartUpTime = instrumentStartUpTime,

                            ////  IsAnyDeliveryConnectedToVbs = isAnyDeliveryConnected

                        };
                        if (valveName != "") result.MilePost = instrumentMilePosts[effectedMeter];
                        // --- Logic for result flags ---
                        if (vbsStartUp)
                        {
                            if (instrumentStartUpTime.HasValue && matchingValve != null)
                            {
                                if (diffMinutes <= maxDiffMinutes)
                                {
                                    result.VbsStartUpTime = timeStamp;
                                    result.IsFlowMeterEffectedInVbsStartUp = true;
                                }
                                else
                                {
                                    // --- Check if any other delivery meter is connected within 30 min of VBS startup ---
                                    bool isAnyDeliveryConnected = deliveryMeters
                                                .Where(m => m != effectedMeter).Any(m =>
                                                instrumentStartUps.ContainsKey(m) &&
                                                instrumentStartUps[m].Any(startupTime =>
                                                startupTime >= timeStamp &&
                                                startupTime <= timeStamp.AddMinutes(maxDiffMinutes)));
                                    if (isAnyDeliveryConnected)
                                    {
                                        result.IsAnyDeliveryConnectedToVbs = true;
                                        result.IsFlowMeterEffectedInConnectionDisconnection = true;
                                    }
                                    else
                                    {
                                        result.VbsStartUpTime = timeStamp;
                                        result.IsFlowMeterEffectedInVbsStartUp = true;
                                    }
                                }

                            }
                        }
                        else // VBS StartUp is false
                        {
                            if (instrumentStartUpTime.HasValue && matchingValve != null)
                            {
                                // Check for meter switch over event (within +-5 min any delivery meter connected/disconnected)
                                ////bool meterSwitchOver = deliveryMeters
                                ////    .Any(m => connectionEvents.Any(e => e.InstrumentName != effectedMeter &&
                                ////        e.InstrumentName == m && 
                                ////        Math.Abs((e.Timestamp - instrumentStartUpTime.Value).TotalMinutes) <= 5));
                                bool isOtherDeliveryConnected = deliveryMeters
                                                .Where(m => m != effectedMeter).Any(m =>
                                                instrumentStartUps.ContainsKey(m) &&
                                                instrumentStartUps[m].Any(startupTime => Math.Abs((startupTime - instrumentStartUpTime.Value).TotalMinutes) <= minSwitchOverTime));
                                bool isOtherDeliveryDisConnected = deliveryMeters
                                                .Where(m => m != effectedMeter).Any(m =>
                                                instrumentShutDowns.ContainsKey(m) &&
                                                instrumentShutDowns[m].Any(shutdownTime => Math.Abs((shutdownTime - instrumentStartUpTime.Value).TotalMinutes) <= minSwitchOverTime));
                                if (isOtherDeliveryConnected || isOtherDeliveryDisConnected)
                                {
                                    result.IsFlowMeterEffectedInMeterSwitchOver = true;
                                }
                                else
                                {
                                    result.IsFlowMeterEffectedInConnectionDisconnection = true;
                                }
                            }
                        }


                        results.Add(result);
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
            }


            if (results.Count > 0)
            {
                SaveFlowMeterIsolationResultsToCsv(results, "Flow Meter Isolations Result", csvResultsPath);
            }

            return results;
        }

        // Add this method to the class
        private void SaveFlowMeterIsolationResultsToCsv(List<FlowMetersIsolationResult> results, string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add ALL columns from FlowMetersIsolationResult
                dataTable.Columns.Add("Id", typeof(int));
                dataTable.Columns.Add("ValveName", typeof(string));
                dataTable.Columns.Add("StartTime", typeof(DateTime));
                dataTable.Columns.Add("EndTime", typeof(DateTime));
                dataTable.Columns.Add("DurationInMinutes", typeof(double));
                dataTable.Columns.Add("ValveQuality", typeof(int));
                dataTable.Columns.Add("VbsName", typeof(string));
                dataTable.Columns.Add("VbsStartUpTime", typeof(DateTime));
                dataTable.Columns.Add("ConnectedSupplyList", typeof(string));
                dataTable.Columns.Add("EffectedFlowMeter", typeof(string));
                dataTable.Columns.Add("EffectedFlowMeterStartUpTime", typeof(DateTime));
                dataTable.Columns.Add("IsAnyDeliveryConnectedToVbs", typeof(bool));
                dataTable.Columns.Add("IsFlowMeterEffectedInVbsStartUp", typeof(bool));
                dataTable.Columns.Add("IsFlowMeterEffectedInConnectionDisconnection", typeof(bool));
                dataTable.Columns.Add("IsFlowMeterEffectedInMeterSwitchOver", typeof(bool));
                dataTable.Columns.Add("MilePost", typeof(double));

                // Add data rows with ALL properties
                foreach (var result in results)
                {
                    dataTable.Rows.Add(
                        result.Id,
                        result.ValveName,
                        result.StartTime,
                        result.EndTime,
                        result.DurationInMinutes,
                        result.ValveQuality,
                        result.VbsName,
                        result.VbsStartUpTime ?? DateTime.MinValue, // Handle nullable DateTime
                        string.Join(", ", result.ConnectedSupplyList), // Convert List<string> to comma-separated string
                        result.EffectedFlowMeter,
                        result.EffectedFlowMeterStartUpTime ?? DateTime.MinValue, // Handle nullable DateTime
                        result.IsAnyDeliveryConnectedToVbs,
                        result.IsFlowMeterEffectedInVbsStartUp,
                        result.IsFlowMeterEffectedInConnectionDisconnection,
                        result.IsFlowMeterEffectedInMeterSwitchOver,
                        result.MilePost
                    );
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    fileName, csvResultsPath

                );
            }
            catch (Exception ex)
            {
                // Handle or log the error
                Console.WriteLine($"Error saving CSV: {ex.Message}");
            }
        }

        private static DateTime? GetInstrumentStartUpTime(
            string instrument,
            DateTime referenceTime,
            Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
            Dictionary<string, List<(DateTime Time, int Quality)>> qualityDataCache,
             Dictionary<string, List<DateTime>> instrumentStartUps)
        {
            // Get data for this instrument
            if (!valueDataCache.ContainsKey(instrument) || !qualityDataCache.ContainsKey(instrument))
                return null;

            if (!instrumentStartUps.ContainsKey(instrument)) return null;

            DateTime startTime = referenceTime.AddMinutes(-5);

            DateTime startUptime = instrumentStartUps[instrument]
            .Where(t => t > startTime)
            .OrderBy(t => t)   // ensure ascending order
            .FirstOrDefault();
            if (startUptime == DateTime.MinValue) return null;
            var qualityData = qualityDataCache[instrument]
                .Where(q => q.Time <= startUptime && q.Time >= startTime)
                .OrderBy(q => q.Time)
                .ToList();

            if (qualityData.Count == 0)
                return null;

            bool hasNonZeroQuality = qualityData.Any(q => q.Quality != 0);
            if (!hasNonZeroQuality) return startUptime;
            return null;
        }

        ////private DateTime? GetInstrumentStartUpTime(
        ////    string instrument,
        ////    DateTime referenceTime,
        ////    Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
        ////    Dictionary<string, List<(DateTime Time, int Quality)>> qualityDataCache,
        ////    List<InstrumentConnectionEvent> connectionEvents)
        ////{
        ////    // Get data for this instrument
        ////    if (!valueDataCache.ContainsKey(instrument) || !qualityDataCache.ContainsKey(instrument))
        ////        return null;

        ////    var valueData = valueDataCache[instrument]
        ////        .Where(v => v.Time <= referenceTime)
        ////        .OrderBy(v => v.Time)
        ////        .ToList();
        ////    var qualityData = qualityDataCache[instrument]
        ////        .Where(q => q.Time <= referenceTime)
        ////        .OrderBy(q => q.Time)
        ////        .ToList();

        ////    if (valueData.Count == 0 || qualityData.Count == 0)
        ////        return null;

        ////    // Scan backwards from referenceTime to find a period of at least 5 min <50, then 2 min >50, all with quality==0 and disconnected
        ////    int n = valueData.Count;
        ////    int i = 0;
        ////    while (i < n)
        ////    {
        ////        // Find start of a <50 segment
        ////        if (valueData[i].Value < 50)
        ////        {
        ////            int lowStart = i;
        ////            int lowEnd = i;

        ////            // Expand low segment
        ////            for (int j = i + 1; j < n && valueData[j].Value < 50; j++)
        ////                lowEnd = j;

        ////            double lowDuration = (valueData[lowEnd].Time - valueData[lowStart].Time).TotalMinutes;
        ////            if (lowDuration >= 5)
        ////            {
        ////                // Now look for a >50 segment immediately after
        ////                int highStart = lowEnd + 1;
        ////                for (int k = highStart; k < n && valueData[k].Value <= 50; k++)
        ////                    highStart = k + 1;

        ////                if (highStart < n)
        ////                {
        ////                    int highEnd = highStart;
        ////                    for (int m = highStart + 1; m < n && valueData[m].Value > 50; m++)
        ////                        highEnd = m;

        ////                    double highDuration = (valueData[highEnd].Time - valueData[highStart].Time).TotalMinutes;
        ////                    if (highDuration >= 2)
        ////                    {
        ////                        // Check quality and connection for the high segment
        ////                        bool allGoodQuality = true;
        ////                        bool allDisconnected = true;
        ////                        for (int idx = highStart; idx <= highEnd; idx++)
        ////                        {
        ////                            var t = valueData[idx].Time;
        ////                            var q = qualityData.FirstOrDefault(qd => qd.Time == t);
        ////                            if (q.Quality != 0)
        ////                            {
        ////                                allGoodQuality = false;
        ////                                break;
        ////                            }
        ////                            if (connectionEvents.Any(e => e.InstrumentName == instrument && e.Timestamp == t && e.IsConnected))
        ////                            {
        ////                                allDisconnected = false;
        ////                                break;
        ////                            }
        ////                        }
        ////                        if (allGoodQuality && allDisconnected)
        ////                            return valueData[highStart].Time;
        ////                    }
        ////                }
        ////            }

        ////            i = lowEnd + 1; // Move to next position after low segment
        ////        }
        ////        else
        ////        {
        ////            i++; // Move to next position
        ////        }
        ////    }
        ////    return null;
        ////}

    }
}
