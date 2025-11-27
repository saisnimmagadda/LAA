using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class DetailedOperationalAnalysis
    {
        private readonly CommonOperations _commonOperations;
        private readonly IConfiguration _configuration;
        public readonly int previousMinutes;
        public readonly FlowBehaviour _flowBehaviour;
        public readonly FlowBehaviours _flowBehaviours;
        public DetailedOperationalAnalysis(CommonOperations commonOperations, IConfiguration configuration, FlowBehaviour flowBehaviour, FlowBehaviours flowBehaviours)
        {
            _commonOperations = commonOperations;
            _configuration = configuration;
            previousMinutes = int.Parse(_configuration["PreviousDataMinutes"]!);
            _flowBehaviour = flowBehaviour;
            _flowBehaviours = flowBehaviours;
        }

        public DetailedOperationsResult StartUpLagDetection(DateTime vbsStartUptime, List<InstrumentConnectionEvent> connectionEvents, Dictionary<string,
                                               List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, Dictionary<string, double> instrumentMilePosts, Dictionary<string, List<DateTime>> instrumentStartUps, DateTime leakEndTime)
        {

            try
            {
                DateTime startSupply = vbsStartUptime;
                DateTime startDeliveryNinety = DateTime.MinValue;

                // Step 1: Find startSupply
                // Check if any supply instruments are connected at vbsStartUptime
                ////var supplyInstrumentsAtStartup = connectionEvents
                ////    .Where(e => e.Timestamp == vbsStartUptime && e.IsConnected && e.IsSupply)
                ////    .ToList();

                List<string> startUpSupplies = supplyMeters.Where(meter => instrumentStartUps.ContainsKey(meter) &&
                   instrumentStartUps[meter].Contains(vbsStartUptime)).ToList();

                ////List<string> startUpDeliveries= deliveryMeters.Where(meter => instrumentStartUps.ContainsKey(meter) &&
                ////   instrumentStartUps[meter].Contains(vbsStartUptime)).ToList();

                List<string> effectedSupplyMeters = startUpSupplies;
                //// List<string> effectedDeliveryMeters = deliveryMeters;
                ////bool isFirstInstrument = true;
                double milePost = 0.0;

                if (startUpSupplies.Count > 0)
                {
                    startSupply = vbsStartUptime;
                    milePost = instrumentMilePosts[startUpSupplies[0]];

                }
                else
                {
                    var firstSupplyAfterStartup = supplyMeters.Where(meter => instrumentStartUps.ContainsKey(meter)).SelectMany(meter => instrumentStartUps[meter]
                                               .Where(startupTime => startupTime > vbsStartUptime)
                                               .Select(startupTime => new { InstrumentName = meter, StartupTime = startupTime }))
                                               .OrderBy(x => x.StartupTime).FirstOrDefault();
                    if (firstSupplyAfterStartup != null)
                    {
                        startSupply = firstSupplyAfterStartup.StartupTime;
                        effectedSupplyMeters = new List<string>() { firstSupplyAfterStartup.InstrumentName };
                    }
                }

                ////if (supplyInstrumentsAtStartup.Any())
                ////{
                ////    // Supply instruments are connected at vbsStartUptime
                ////    startSupply = vbsStartUptime;
                ////    foreach (var instrument in supplyInstrumentsAtStartup)
                ////    {
                ////        if (isFirstInstrument)
                ////        {
                ////            milePost = instrumentMilePosts[instrument.InstrumentName];
                ////            isFirstInstrument = false;
                ////        }
                ////        effectedSupplyMeters.Add(instrument.InstrumentName);
                ////    }
                ////}
                ////else
                ////{
                ////    // Find first timestamp after vbsStartUptime when supply instruments are connected
                ////    var firstSupplyConnection = connectionEvents
                ////        .Where(e => e.Timestamp > vbsStartUptime && e.IsConnected && e.IsSupply)
                ////        .OrderBy(e => e.Timestamp)
                ////        .FirstOrDefault();



                ////    startSupply = firstSupplyConnection?.Timestamp ?? DateTime.MaxValue;
                ////    effectedSupplyMeters.Add(firstSupplyConnection!.InstrumentName);

                ////    if (isFirstInstrument)
                ////    {
                ////        milePost = instrumentMilePosts[firstSupplyConnection!.InstrumentName];
                ////        isFirstInstrument = false;
                ////    }
                ////}

                // Get 2-minute averages before rocStartTime
                DateTime beforeStartTime = vbsStartUptime.AddMinutes(-previousMinutes);
                var supplyAveragesBefore = GetTwoMinuteAverages(beforeStartTime, vbsStartUptime, supplyMeters, valueDataCache);
                var deliveryAveragesBefore = GetTwoMinuteAverages(beforeStartTime, vbsStartUptime, deliveryMeters, valueDataCache);

                double sumSupplyBefore = supplyAveragesBefore.Sum();
                double sumDeliveryBefore = deliveryAveragesBefore.Sum();
                double min = Math.Min(sumSupplyBefore, sumDeliveryBefore);
                double max = Math.Max(sumSupplyBefore, sumDeliveryBefore);

                //// double percentageBefore = sumSupplyBefore > 0 ? (sumDeliveryBefore / sumSupplyBefore) * 100 : 0;
                double percentageBefore = max > 0 ? min / max * 100 : 0;

                (double highMagnitude, startDeliveryNinety) = _commonOperations.FindMaxPercentageDifferenceAndEndDate(startSupply, percentageBefore, valueDataCache, supplyMeters, deliveryMeters, connectionEvents, leakEndTime);

                var matchingDeliveryMeters = deliveryMeters.Where(m => instrumentStartUps.ContainsKey(m) &&
                instrumentStartUps[m].Any(d => d >= startSupply && d <= startDeliveryNinety)).ToList();
                DetailedOperationsResult obj = new DetailedOperationsResult()
                {
                    EventType = "VBSStartUp",
                    EventStartTime = startSupply,
                    EventEndTime = startDeliveryNinety,
                    Delta = vbsStartUptime - startDeliveryNinety,
                    EffectedSupplyMeters = effectedSupplyMeters,
                    EffectedDeliveryMeters = matchingDeliveryMeters,
                    HighMagnitudePercentage = highMagnitude,
                    MilePost = milePost,
                };

                return obj;



            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            return new DetailedOperationsResult();

            ////// Step 3: Calculate the lag (difference between startDeliveryNinety and startSupply)
            ////if (startDeliveryNinety != DateTime.MinValue && startSupply != DateTime.MaxValue)
            ////{
            ////    TimeSpan lag = startDeliveryNinety - startSupply;
            ////    // You can store or return this lag value as needed
            ////}
        }

        public DetailedOperationsResult ShutDownDetection(DateTime vbsShutdown, List<InstrumentConnectionEvent> connectionEvents, List<DateTime> instrumentsLocalTimes, Dictionary<DateTime, int> n_conn,
                                       Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                    List<string> supplyMeters, List<string> deliveryMeters, Dictionary<string, double> instrumentMilePosts)
        {
            try
            {
                DateTime shutDownEndDate = vbsShutdown;
                DateTime shutDownStartDate = vbsShutdown;
                int maxStableMin = 2;

                // Step 1: Quick validation - check if shutDownEndDate has count 0 in n_conn
                if (!n_conn.TryGetValue(shutDownEndDate, out int endDateCount) || endDateCount != 0)
                {
                    return new DetailedOperationsResult(); // Don't proceed if shutdown end date doesn't have count 0
                }

                // Step 2: Create sorted array for faster access (avoid LINQ overhead)
                var sortedConnections = n_conn.ToArray();
                Array.Sort(sortedConnections, (a, b) => a.Key.CompareTo(b.Key));

                // Step 3: Binary search for endDateIndex (much faster than linear search)
                int endDateIndex = Array.BinarySearch(sortedConnections,
                    new KeyValuePair<DateTime, int>(shutDownEndDate, 0),
                    Comparer<KeyValuePair<DateTime, int>>.Create((a, b) => a.Key.CompareTo(b.Key)));

                // If end date not found, return
                if (endDateIndex < 0)
                {
                    return new DetailedOperationsResult();
                }

                // Step 4: Go backwards from shutDownEndDate and check for stable period
                DateTime firstStableDate = DateTime.MinValue;

                // Pre-calculate bounds to avoid repeated calculations
                int startIndex = Math.Max(0, endDateIndex - maxStableMin * 5 * 12 - 1);



                for (int i = endDateIndex - 1; i >= startIndex; i--)
                {
                    var currentEntry = sortedConnections[i];
                    var nextEntry = sortedConnections[i + 1];

                    // Check if current count <= next count
                    if (currentEntry.Value >= nextEntry.Value)
                    {

                        // Mark the first date where stability starts
                        if (firstStableDate == DateTime.MinValue)
                        {
                            firstStableDate = currentEntry.Key;
                        }

                        // If we've found 2 consecutive stable minutes, we've found our start date
                        if (Math.Abs((currentEntry.Key - firstStableDate).TotalMinutes) >= maxStableMin)
                        {
                            shutDownStartDate = nextEntry.Key;
                            break;
                        }
                    }
                    else
                    {
                        // Reset stability counter if condition is not met
                        firstStableDate = DateTime.MinValue;
                    }
                }


                var disconnectedSupplyInstruments = new HashSet<string>();
                var disconnectedDeliveryInstruments = new HashSet<string>();
                bool isFirstInstrument = true;
                double milePost = 0.0;
                foreach (var connectionEvent in connectionEvents)
                {
                    // Check if event is within the shutdown period and is a disconnection
                    if (connectionEvent.Timestamp >= shutDownStartDate &&
                        connectionEvent.Timestamp <= shutDownEndDate &&
                        !connectionEvent.IsConnected)
                    {
                        if (connectionEvent.IsSupply) disconnectedSupplyInstruments.Add(connectionEvent.InstrumentName);

                        else disconnectedDeliveryInstruments.Add(connectionEvent.InstrumentName);

                        if (isFirstInstrument)
                        {
                            milePost = instrumentMilePosts.ContainsKey(connectionEvent.InstrumentName)
                                        ? instrumentMilePosts[connectionEvent.InstrumentName] : 0.0;
                            isFirstInstrument = false;
                        }
                    }
                }

                // Convert to lists if needed
                List<string> effectedSupplyMeters = disconnectedSupplyInstruments.ToList();
                List<string> effectedDeliveryMeters = disconnectedDeliveryInstruments.ToList();

                // Get 2-minute averages before rocStartTime
                DateTime beforeStartTime = shutDownStartDate.AddMinutes(-previousMinutes);
                var supplyAveragesBefore = GetTwoMinuteAverages(beforeStartTime, shutDownStartDate, supplyMeters, valueDataCache);
                var deliveryAveragesBefore = GetTwoMinuteAverages(beforeStartTime, shutDownStartDate, deliveryMeters, valueDataCache);

                double sumSupplyBefore = supplyAveragesBefore.Sum();
                double sumDeliveryBefore = deliveryAveragesBefore.Sum();

                double min = Math.Min(sumSupplyBefore, sumDeliveryBefore);
                double max = Math.Max(sumSupplyBefore, sumDeliveryBefore);

                ////double percentageBefore = sumSupplyBefore > 0 ? (sumDeliveryBefore / sumSupplyBefore) * 100 : 0;
                double percentageBefore = max > 0 ? min / max * 100 : 0;

                double highMagnitude = _commonOperations.FindMaxPercentageDifference(shutDownStartDate, shutDownEndDate, percentageBefore, valueDataCache, supplyMeters, deliveryMeters, connectionEvents);
                ////  TimeSpan lag = shutDelivery - shutSupply;


                DetailedOperationsResult obj = new DetailedOperationsResult()
                {
                    EventType = "VBSShutDown",
                    EventStartTime = shutDownStartDate,
                    EventEndTime = shutDownEndDate,
                    Delta = shutDownStartDate - shutDownEndDate,
                    EffectedSupplyMeters = effectedSupplyMeters,
                    EffectedDeliveryMeters = effectedDeliveryMeters,
                    HighMagnitudePercentage = highMagnitude,
                    MilePost = milePost
                };
                return obj;
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            return new DetailedOperationsResult();
        }

        public DetailedOperationsResult RAMP(DateTime rocStartTime, Dictionary<string, List<(DateTime Time, double Average)>> instrumentAverages, List<string> supplyMeters, List<string> deliveryMeters, List<RocAnalysisResult> rocResult, List<DateTime> localTimesOfInstruments, Dictionary<string, double> instrumentMilePosts, List<InstrumentConnectionEvent> connectionEvents, DateTime leakEndTime, Dictionary<string, List<(DateTime Time, double Average)>> valueDataCache)
        {
            try
            {
                // Step 1: Get instrument names that are active at rocStartTime from rocResult
                var rocInstrumentsAtStartTime = rocResult
                    .Where(r => r.Timestamp == rocStartTime) // Filter by rocStartTime
                    .Select(r => r.InstrumentName)
                    .Distinct()
                    .ToList();
                DateTime rampStartTime = DateTime.MinValue;
                // Check if instruments at rocStartTime are only supply or only delivery
                bool hasOnlySupply = rocInstrumentsAtStartTime.All(instrument => supplyMeters.Contains(instrument));
                bool hasOnlyDelivery = rocInstrumentsAtStartTime.All(instrument => deliveryMeters.Contains(instrument));

                // Check if all instruments have the same flow type - OPTIMIZED
                bool allSameFlowType = rocResult
                    .Where(r => r.Timestamp == rocStartTime)
                    .Select(r => r.FlowChangeType)
                    .Distinct()
                    .Count() == 1;

                // Step 2: Calculate percentage before rocStartTime (last 2 minutes)
                DateTime beforeStartTime = rocStartTime.AddMinutes(-previousMinutes);

                // Get 2-minute averages before rocStartTime
                var supplyAveragesBefore = GetTwoMinuteAverages(beforeStartTime, rocStartTime, supplyMeters, instrumentAverages);
                var deliveryAveragesBefore = GetTwoMinuteAverages(beforeStartTime, rocStartTime, deliveryMeters, instrumentAverages);

                double sumSupplyBefore = supplyAveragesBefore.Sum();
                double sumDeliveryBefore = deliveryAveragesBefore.Sum();
                double minValue = Math.Min(sumSupplyBefore, sumDeliveryBefore);
                double maxValue = Math.Max(sumSupplyBefore, sumDeliveryBefore);
                double percentageBefore = minValue / maxValue * 100;
                ////double percentageBefore = sumSupplyBefore > 0 ? (sumDeliveryBefore / sumSupplyBefore) * 100 : 0;

                List<string> effectedSupplyMeters = new List<string>();
                List<string> effectedDeliveryMeters = new List<string>();
                bool isFirstInstrument = true;
                double milePost = 0.0;
                foreach (string instrument in rocInstrumentsAtStartTime)
                {
                    if (supplyMeters.Contains(instrument)) effectedSupplyMeters.Add(instrument);
                    else if (deliveryMeters.Contains(instrument)) effectedDeliveryMeters.Add(instrument);

                    if (isFirstInstrument)
                    {
                        milePost = instrumentMilePosts.ContainsKey(instrument)
                                    ? instrumentMilePosts[instrument] : 0.0;
                        isFirstInstrument = false;
                    }
                }

                (double highMagnitude, DateTime operationEndDate) = _commonOperations.FindMaxPercentageDifferenceAndEndDate(rocStartTime, percentageBefore, valueDataCache, supplyMeters, deliveryMeters, connectionEvents, leakEndTime);

                DetailedOperationsResult obj1 = new DetailedOperationsResult()
                {
                    EventType = "ROC in Flow",
                    EventStartTime = rocStartTime,
                    EventEndTime = operationEndDate,
                    Delta = rocStartTime - operationEndDate,
                    EffectedSupplyMeters = effectedSupplyMeters,
                    EffectedDeliveryMeters = effectedDeliveryMeters,
                    HighMagnitudePercentage = highMagnitude,
                    MilePost = milePost,
                };

                return obj1;

                ////if (!hasOnlySupply && !hasOnlyDelivery && allSameFlowType)
                ////{
                ////    (double highMagnitude, DateTime operationEndDate) = _commonOperations.FindMaxPercentageDifferenceAndEndDate(rocStartTime, percentageBefore, instrumentAverages, supplyMeters, deliveryMeters, connectionEvents, leakEndTime);

                ////    DetailedOperationsResult obj1 = new DetailedOperationsResult()
                ////    {
                ////        EventType = "ROCEvent",
                ////        EventStartTime = rocStartTime,
                ////        EventEndTime = operationEndDate,
                ////        Delta = rocStartTime - operationEndDate,
                ////        EffectedSupplyMeters = effectedSupplyMeters,
                ////        EffectedDeliveryMeters = effectedDeliveryMeters,
                ////        HighMagnitudePercentage = highMagnitude,
                ////        MilePost = milePost,
                ////    };

                ////    return obj1;
                ////}
                ////else 
                ////{
                ////    var sortedTimes = localTimesOfInstruments.Where(t => t >= rocStartTime).OrderBy(t => t).ToList();
                ////    double maxMagnitude = 0.0;

                ////    for (int i = 0; i < sortedTimes.Count - 1; i++)
                ////    {
                ////        DateTime windowStart = sortedTimes[i];
                ////        DateTime windowEnd = windowStart.AddMinutes(previousMinutes);

                ////        // Ensure we don't go beyond available data
                ////        if (windowEnd > sortedTimes.Last()) break;

                ////        // Get 2-minute averages for current window
                ////        var supplyAveragesWindow = GetTwoMinuteAverages(windowStart, windowEnd, supplyMeters, instrumentAverages);
                ////        var deliveryAveragesWindow = GetTwoMinuteAverages(windowStart, windowEnd, deliveryMeters, instrumentAverages);

                ////        double sumSupplyWindow = supplyAveragesWindow.Sum();
                ////        double sumDeliveryWindow = deliveryAveragesWindow.Sum();

                ////        double minValue2 = Math.Min(sumSupplyWindow, sumDeliveryWindow);
                ////        double maxValue2 = Math.Max(sumSupplyWindow, sumDeliveryWindow);
                ////        double percentageWindow = (minValue2 / maxValue2) * 100;
                ////        //// double percentageWindow = sumSupplyWindow > 0 ? (sumDeliveryWindow / sumSupplyWindow) * 100 : 0;
                ////        double percentageDifference = Math.Abs(percentageWindow - percentageBefore);
                ////        if (percentageDifference > maxMagnitude) maxMagnitude = percentageDifference;
                ////        // Check if percentages match (with some tolerance)
                ////        if (percentageDifference < 1.0) // 1% tolerance
                ////        {
                ////            // Found matching percentage - windowStart is the answer
                ////            rampStartTime = windowStart;

                ////            // You can store or return this rampStartTime as needed
                ////            // For example, add to a result collection or return it
                ////            break;
                ////        }
                ////    }

                ////    DetailedOperationsResult obj = new DetailedOperationsResult()
                ////    {
                ////        EventType = "ROCEvent",
                ////        EventStartTime = rocStartTime,
                ////        EventEndTime = rampStartTime,
                ////        Delta = rocStartTime - rampStartTime,
                ////        EffectedSupplyMeters = effectedSupplyMeters,
                ////        EffectedDeliveryMeters = effectedDeliveryMeters,
                ////        HighMagnitudePercentage = maxMagnitude,
                ////        MilePost = milePost,
                ////    };

                ////    return obj;
                ////}

            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }

            return new DetailedOperationsResult();
        }

        // Helper method to calculate 2-minute averages for given instruments in a time window
        private static List<double> GetTwoMinuteAverages(DateTime startTime, DateTime endTime, List<string> instruments, Dictionary<string, List<(DateTime Time, double Average)>> instrumentAverages)
        {
            List<double> averages = new List<double>();

            foreach (string instrument in instruments)
            {
                if (instrumentAverages.ContainsKey(instrument))
                {
                    var instrumentData = instrumentAverages[instrument]
                        .Where(data => data.Time >= startTime && data.Time <= endTime)
                        .ToList();

                    if (instrumentData.Any())
                    {
                        double average = instrumentData.Average(data => data.Average);
                        averages.Add(average);
                    }
                }
            }

            return averages;
        }

        public DetailedOperationsResult MeterSwitchOver(DateTime meterSwitchOverTime, List<MeterSwitchoverResult> meterSwitchResult, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                    List<string> supplyMeters, List<string> deliveryMeters, Dictionary<string, double> instrumentMilePosts, List<InstrumentConnectionEvent> connectionEvents, DateTime leakEndTime)
        {
            try
            {
                int switchOverMinutes = int.Parse(_configuration["MeterSwitchOverCheckingMinutes"]!);
                var matchingSwitchovers = meterSwitchResult.Where(result => result.SwitchoverTime == meterSwitchOverTime).ToList();
                DateTime operationLastDate = DateTime.MinValue;
                List<string> effectedSupplyMeters = new List<string>(), effectedDeliveryMeters = new List<string>();
                bool isFirstElement = true;
                double milePost = 0.0;
                foreach (var switchover in matchingSwitchovers)
                {
                    string flowInstrument = switchover.TriggerMeter;
                    List<string> relatedFlowMeters = switchover.RelatedMeters;
                    string meterType = switchover.MeterType;
                    // Check if trigger meter's switchover time is in startups
                    bool isTriggerInStartups = instrumentStartUps.ContainsKey(flowInstrument) &&
                                              instrumentStartUps[flowInstrument].Contains(meterSwitchOverTime);

                    // Check if trigger meter's switchover time is in shutdowns
                    bool isTriggerInShutdowns = instrumentShutDowns.ContainsKey(flowInstrument) &&
                                               instrumentShutDowns[flowInstrument].Contains(meterSwitchOverTime);

                    List<DateTime> relevantDates = new List<DateTime>();

                    if (isTriggerInStartups)
                    {
                        // Trigger meter is in startups, check related meters in shutdowns within +5 min
                        foreach (string relatedMeter in relatedFlowMeters)
                        {
                            if (instrumentShutDowns.ContainsKey(relatedMeter))
                            {
                                var shutdownTimes = instrumentShutDowns[relatedMeter].Where(time => time >= meterSwitchOverTime &&
                                  (time - meterSwitchOverTime).TotalMinutes <= switchOverMinutes).ToList();
                                relevantDates.AddRange(shutdownTimes);
                            }
                        }
                    }
                    else if (isTriggerInShutdowns)
                    {
                        // Trigger meter is in shutdowns, check related meters in startups within +5 min
                        foreach (string relatedMeter in relatedFlowMeters)
                        {
                            if (instrumentStartUps.ContainsKey(relatedMeter))
                            {
                                var startupTimes = instrumentStartUps[relatedMeter].Where(time => time >= meterSwitchOverTime &&
                                  (time - meterSwitchOverTime).TotalMinutes <= switchOverMinutes).ToList();
                                relevantDates.AddRange(startupTimes);
                            }
                        }
                    }


                    // Get the latest date from all relevant dates
                    if (relevantDates.Any())
                    {
                        DateTime latestDate = relevantDates.Max();
                        if (latestDate > operationLastDate)
                        {
                            operationLastDate = latestDate;
                        }
                    }
                    if (meterType == "Supply")
                    {
                        effectedSupplyMeters.Add(flowInstrument);
                        effectedSupplyMeters.AddRange(relatedFlowMeters);
                    }
                    else
                    {
                        effectedDeliveryMeters.Add(flowInstrument);
                        effectedDeliveryMeters.AddRange(relatedFlowMeters);
                    }
                    if (isFirstElement)
                    {
                        milePost = instrumentMilePosts.ContainsKey(flowInstrument) ? instrumentMilePosts[flowInstrument] : 0.0;
                        isFirstElement = false;
                    }
                }
                DateTime beforeStartTime = meterSwitchOverTime.AddMinutes(-previousMinutes);
                // Get 2-minute averages before rocStartTime
                var supplyAveragesBefore = GetTwoMinuteAverages(beforeStartTime, meterSwitchOverTime, supplyMeters, valueDataCache);
                var deliveryAveragesBefore = GetTwoMinuteAverages(beforeStartTime, meterSwitchOverTime, deliveryMeters, valueDataCache);

                double sumSupplyBefore = supplyAveragesBefore.Sum();
                double sumDeliveryBefore = deliveryAveragesBefore.Sum();
                double min = Math.Min(sumSupplyBefore, sumDeliveryBefore);
                double max = Math.Max(sumSupplyBefore, sumDeliveryBefore);

                ////double percentageBefore = sumSupplyBefore > 0 ? (sumDeliveryBefore / sumSupplyBefore) * 100 : 0;
                double percentageBefore = max > 0 ? min / max * 100 : 0;

                (double highMagnitude, DateTime eventEndDate) = _commonOperations.FindMaxPercentageDifferenceAndEndDate(operationLastDate, percentageBefore, valueDataCache, supplyMeters, deliveryMeters, connectionEvents, leakEndTime);

                DetailedOperationsResult obj = new DetailedOperationsResult()
                {
                    EventType = "MeterSwitchOver",
                    EventStartTime = meterSwitchOverTime,
                    EventEndTime = eventEndDate,
                    Delta = meterSwitchOverTime - eventEndDate,
                    EffectedSupplyMeters = effectedSupplyMeters,
                    EffectedDeliveryMeters = effectedDeliveryMeters,
                    HighMagnitudePercentage = highMagnitude,
                    MilePost = milePost
                };
                return obj;
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return new DetailedOperationsResult();
        }

        public List<DetailedOperationsResult> ConnectionDisconnection(List<DateTime> instrumentsLocalTimes, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, Dictionary<string, double> instrumentMilePosts,
                                            Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<string> supplyMeters, List<string> deliveryMeters, DateTime secondDate, List<InstrumentConnectionEvent> connectionEvents, DateTime leakEndTime)
        {
            int commonOperationMinutes = int.Parse(_configuration["MinTimeInMinutesDuringConnectionDisconnection"]!);
            DateTime prevStartDate = DateTime.MinValue;
            List<DetailedOperationsResult> result = new List<DetailedOperationsResult>();

            try
            {
                for (int i = 0; i < instrumentsLocalTimes.Count; i++)
                {
                    DateTime operationStartDate = instrumentsLocalTimes[i];
                    if (operationStartDate < secondDate) continue;
                    bool isStartUp = instrumentStartUps.Values.Any(startupTimes => startupTimes.Contains(operationStartDate));
                    bool isShutDown = instrumentShutDowns.Values.Any(shutdownTimes => shutdownTimes.Contains(operationStartDate));
                    if (!isStartUp && !isShutDown) continue;
                    // Skip if this date is within the previous window
                    if (prevStartDate != DateTime.MinValue &&
                        operationStartDate <= prevStartDate.AddMinutes(commonOperationMinutes))
                    {
                        continue;
                    }

                    DateTime windowStartTime = operationStartDate;
                    DateTime windowEnd = windowStartTime.AddMinutes(commonOperationMinutes);
                    DateTime lastEventDate = windowStartTime;
                    List<string> supplyInstrumentsInWindow = new List<string>();
                    List<string> deliveryInstrumentsInWindow = new List<string>();

                    // Check for startup times in the window using LINQ
                    var startupInstruments = instrumentStartUps
                        .Where(kvp => kvp.Value.Any(time => time >= windowStartTime && time <= windowEnd))
                        .Select(kvp => new { Instrument = kvp.Key, EventTime = kvp.Value.First(time => time >= windowStartTime && time <= windowEnd) })
                        .ToList();
                    // Check for shutdown times in the window using LINQ
                    var shutdownInstruments = instrumentShutDowns
                        .Where(kvp => kvp.Value.Any(time => time >= windowStartTime && time <= windowEnd))
                        .Select(kvp => new { Instrument = kvp.Key, EventTime = kvp.Value.First(time => time >= windowStartTime && time <= windowEnd) })
                        .ToList();

                    bool isFirstElement = true;
                    double milePost = 0.0;
                    foreach (var item in startupInstruments)
                    {
                        if (supplyMeters.Contains(item.Instrument)) supplyInstrumentsInWindow.Add(item.Instrument);

                        else deliveryInstrumentsInWindow.Add(item.Instrument);
                        if (item.EventTime > lastEventDate)
                        {
                            if (isFirstElement)
                            {
                                milePost = instrumentMilePosts.ContainsKey(item.Instrument) ? instrumentMilePosts[item.Instrument] : 0.0;
                                isFirstElement = false;
                            }
                            lastEventDate = item.EventTime;
                        }
                    }



                    foreach (var item in shutdownInstruments)
                    {
                        if (supplyMeters.Contains(item.Instrument)) supplyInstrumentsInWindow.Add(item.Instrument);

                        else deliveryInstrumentsInWindow.Add(item.Instrument);
                        if (item.EventTime > lastEventDate)
                        {
                            if (isFirstElement)
                            {
                                milePost = instrumentMilePosts.ContainsKey(item.Instrument) ? instrumentMilePosts[item.Instrument] : 0.0;
                                isFirstElement = false;
                            }
                            lastEventDate = item.EventTime;
                        }
                    }
                    ////if (lastEventDate == windowStartTime) continue;
                    DateTime beforeStartTime = operationStartDate.AddMinutes(-previousMinutes);
                    // Get 2-minute averages before rocStartTime
                    var supplyAveragesBefore = GetTwoMinuteAverages(beforeStartTime, operationStartDate, supplyMeters, valueDataCache);
                    var deliveryAveragesBefore = GetTwoMinuteAverages(beforeStartTime, operationStartDate, deliveryMeters, valueDataCache);

                    double sumSupplyBefore = supplyAveragesBefore.Sum();
                    double sumDeliveryBefore = deliveryAveragesBefore.Sum();

                    double min = Math.Min(sumSupplyBefore, sumDeliveryBefore);
                    double max = Math.Max(sumSupplyBefore, sumDeliveryBefore);

                    ////double percentageBefore = sumSupplyBefore > 0 ? (sumDeliveryBefore / sumSupplyBefore) * 100 : 0;

                    double percentageBefore = max > 0 ? min / max * 100 : 0;

                    (double highMagnitude, DateTime operationEndDate) = _commonOperations.FindMaxPercentageDifferenceAndEndDate(lastEventDate, percentageBefore, valueDataCache, supplyMeters, deliveryMeters, connectionEvents, leakEndTime);

                    DetailedOperationsResult obj = new DetailedOperationsResult()
                    {
                        EventType = "ConnectionDisconnection",
                        EventStartTime = operationStartDate,
                        EventEndTime = operationEndDate,
                        Delta = operationStartDate - operationEndDate,
                        EffectedSupplyMeters = supplyInstrumentsInWindow,
                        EffectedDeliveryMeters = deliveryInstrumentsInWindow,
                        HighMagnitudePercentage = highMagnitude,
                        MilePost = milePost,
                    };
                    result.Add(obj);
                    prevStartDate = operationStartDate;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }



            return result;
        }
        public (List<DetailedOperationsResult>, List<FlowRocResult>) DetailedOperations(DataTable operationalTypes, Dictionary<DateTime, int> n_connection, List<InstrumentConnectionEvent> connectionEvents, Dictionary<string,
                                      List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, Dictionary<string, double> instrumentMilePosts,
                                      Dictionary<string, List<(DateTime Time, double Average)>> instrumentAverages, List<RocAnalysisResult> rocResult,
                                      List<MeterSwitchoverResult> meterSwitchResult, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, DateTime secondCycleStartTime, string csvResultsPath, DateTime leakEndTime, List<DateTime> instrumentDates, string vbs)
        {
            List<DetailedOperationsResult> result = new List<DetailedOperationsResult>();
            List<FlowRocResult> flowRocs = new List<FlowRocResult>();
            Dictionary<DateTime, int> n_conn = n_connection.OrderBy(kv => kv.Key).ToDictionary(kv => kv.Key, kv => kv.Value);

            ////List<DateTime> instrumentsLocalTimes = n_conn.Select(kv => kv.Key).ToList();
            List<DateTime> instrumentsLocalTimes = instrumentDates;

            int id = 1;
            try
            {
                foreach (DataRow row in operationalTypes.Rows)
                {
                    DateTime timestamp = (DateTime)row["Timestamp"];
                    if (timestamp < secondCycleStartTime) continue;
                    bool vbsStartUp = (bool)row["VBSStartUp"];
                    bool vbsShutDown = (bool)row["VBSShutDown"];
                    bool roc = (bool)row["ROC"];
                    bool meterSwitch = (bool)row["MeterSwitched"];
                    // Check if VBSStartUp is true and note the timestamp
                    if (vbsStartUp)
                    {
                        var obj = StartUpLagDetection(timestamp, connectionEvents, valueDataCache, supplyMeters, deliveryMeters, instrumentMilePosts, instrumentStartUps, leakEndTime);
                        bool hasMatchingEvent = result.Any(r => r.EventEndTime == obj.EventEndTime && r.EventType == obj.EventType);
                        if (obj != null && !hasMatchingEvent && obj.EventEndTime > obj.EventStartTime && obj.EventStartTime >= secondCycleStartTime)
                        {
                            obj.Id = id++;
                            result.Add(obj);
                        }
                    }

                    // Check if VBSShutDown is true and note the timestamp
                    if (vbsShutDown)
                    {
                        var obj = ShutDownDetection(timestamp, connectionEvents, instrumentsLocalTimes, n_conn, valueDataCache, supplyMeters, deliveryMeters, instrumentMilePosts);

                        bool hasMatchingEvent = result.Any(r => r.EventEndTime == obj.EventEndTime && r.EventType == obj.EventType);
                        if (obj != null && !hasMatchingEvent && obj.EventEndTime > obj.EventStartTime && obj.EventStartTime >= secondCycleStartTime)
                        {
                            obj.Id = id++;
                            result.Add(obj);
                        }
                    }
                    if (roc)
                    {
                        var obj = RAMP(timestamp, instrumentAverages, supplyMeters, deliveryMeters, rocResult, instrumentsLocalTimes, instrumentMilePosts, connectionEvents, leakEndTime, valueDataCache);
                        bool hasMatchingEvent1 = result.Any(r => (r.EventType == "VBSStartUp" || r.EventType == "VBSShutDown") && obj.EventStartTime >= r.EventStartTime && obj.EventStartTime <= r.EventEndTime);
                        ////bool hasMatchingEvent = result.Any(r => r.EventEndTime == obj.EventEndTime && r.EventType == obj.EventType);
                        bool hasMatchingEvent = false;
                        if (obj != null && !hasMatchingEvent1 && !hasMatchingEvent && obj.EventEndTime > obj.EventStartTime && obj.EventStartTime >= secondCycleStartTime)
                        {
                            obj.Id = id++;
                            result.Add(obj);
                        }
                    }
                    if (meterSwitch)
                    {
                        var obj = MeterSwitchOver(timestamp, meterSwitchResult, instrumentStartUps, instrumentShutDowns, valueDataCache, supplyMeters, deliveryMeters, instrumentMilePosts, connectionEvents, leakEndTime);
                        bool hasMatchingEvent1 = result.Any(r => (r.EventType == "VBSStartUp" || r.EventType == "VBSShutDown") && obj.EventStartTime >= r.EventStartTime && obj.EventStartTime <= r.EventEndTime);
                        bool hasMatchingEvent = result.Any(r => r.EventEndTime == obj.EventEndTime && r.EventType == obj.EventType);
                        if (obj != null && !hasMatchingEvent1 && !hasMatchingEvent && obj.EventEndTime > obj.EventStartTime && obj.EventStartTime >= secondCycleStartTime)
                        {
                            obj.Id = id++;
                            result.Add(obj);
                        }
                    }
                }

                ////var rocEVents = _flowBehaviour.GetFlowBehaviors(instrumentsLocalTimes, valueDataCache, supplyMeters, deliveryMeters, connectionEvents, vbs);
                (var rocEVents, flowRocs) = _flowBehaviours.GetFlowBehaviors( valueDataCache, supplyMeters, deliveryMeters, connectionEvents, secondCycleStartTime);
                foreach (var obj in rocEVents)
                {
                    bool hasMatchingEvent1 = result.Any(r => (r.EventType == "VBSStartUp" || r.EventType == "VBSShutDown") && obj.EventStartTime >= r.EventStartTime && obj.EventStartTime <= r.EventEndTime);
                    if (hasMatchingEvent1) continue;
                    bool hasMatchingEvent = false;
                    if (obj != null && !hasMatchingEvent1 && !hasMatchingEvent && obj.EventEndTime > obj.EventStartTime && obj.EventStartTime >= secondCycleStartTime)
                    {
                        obj.Id = id++;
                        result.Add(obj);
                    }

                }

                var objects = ConnectionDisconnection(instrumentsLocalTimes, valueDataCache, instrumentMilePosts, instrumentStartUps, instrumentShutDowns, supplyMeters, deliveryMeters, secondCycleStartTime, connectionEvents, leakEndTime);
                foreach (var obj in objects)
                {
                    bool hasMatchingEvent1 = result.Any(r => (r.EventType == "VBSStartUp" || r.EventType == "VBSShutDown") && obj.EventStartTime >= r.EventStartTime && obj.EventStartTime <= r.EventEndTime);
                    if (hasMatchingEvent1) continue;
                    bool hasMatchingEvent = result.Any(r => r.EventEndTime == obj.EventEndTime && r.EventType == obj.EventType);
                    if (obj != null && !hasMatchingEvent && obj.EventEndTime > obj.EventStartTime && obj.EventStartTime >= secondCycleStartTime)
                    {
                        obj.Id = id++;
                        result.Add(obj);
                    }

                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            ////if (result.Count > 0)
            ////{
            ////    SaveDetailedOperationalResultsToCsv(result, "Detailed Operational Analysis", csvResultsPath);
            ////}

            return (result, flowRocs);
        }
        public void SaveFlowRocResults(
    List<FlowRocResult> flows,
    string name,
    string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("EventStartTime", typeof(DateTime));
                dataTable.Columns.Add("EventEndTime", typeof(DateTime));
                dataTable.Columns.Add("SteadyStateTrueValue", typeof(double));

                // Add rows
                foreach (var f in flows)
                {
                    dataTable.Rows.Add(
                        f.InstrumentName,
                        f.EventStartTime,
                        f.EventEndTime,
                        f.SteadyStateTrueValue
                    );
                }

                // Save using your DataTable → CSV writer
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    name,
                    csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving Flow ROC CSV: {ex.Message}");
            }
        }
        // Add this method to the class
        public void SaveDetailedOperationalResultsToCsv(List<DetailedOperationsResult> results, string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns
                dataTable.Columns.Add("Id", typeof(int));
                dataTable.Columns.Add("EventType", typeof(string));
                dataTable.Columns.Add("EventStartTime", typeof(DateTime));
                dataTable.Columns.Add("EventEndTime", typeof(DateTime));
                dataTable.Columns.Add("Delta", typeof(TimeSpan));
                dataTable.Columns.Add("HighMagnitudePercentage", typeof(double));
                dataTable.Columns.Add("MilePost", typeof(double));
                dataTable.Columns.Add("EffectedSupplyMeters", typeof(string));
                dataTable.Columns.Add("EffectedDeliveryMeters", typeof(string));

                // Add data rows
                foreach (var result in results)
                {
                    dataTable.Rows.Add(
                        result.Id,
                        result.EventType,
                        result.EventStartTime,
                        result.EventEndTime,
                        result.Delta,
                        result.HighMagnitudePercentage,
                        result.MilePost,
                        string.Join(", ", result.EffectedSupplyMeters),
                        string.Join(", ", result.EffectedDeliveryMeters)
                    );
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    fileName,
                    csvResultsPath

                );
            }
            catch (Exception ex)
            {
                // Handle or log the error
                Console.WriteLine($"Error saving CSV: {ex.Message}");
            }
        }
    }
}
