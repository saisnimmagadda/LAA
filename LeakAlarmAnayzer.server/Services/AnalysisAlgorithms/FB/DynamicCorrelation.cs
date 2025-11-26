using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class DynamicCorrelation
    {
        private readonly IConfiguration _configuration;
        private readonly CommonOperations _commonOperations;
        private readonly FlowBehaviour _flowBehaviour;
        readonly double waveSpeed = 0.0;

        public DynamicCorrelation(IConfiguration configuration, CommonOperations commonOperations, FlowBehaviour flowBehaviour)
        {
            _configuration = configuration;
            double bulkModulus = Convert.ToDouble(_configuration["BulkModulus"]) * 6894.76;  ///K
            double density = Convert.ToDouble(_configuration["Density"]) * 16.0185; ////Density
            waveSpeed = Math.Sqrt(bulkModulus / density);

            _commonOperations = commonOperations;
            _flowBehaviour = flowBehaviour;
        }

        public List<DynamicCorrelationResult> GetFormattedEvents(List<DetailedOperationsResult> detailedOperations, List<FlowMetersIsolationResult> flowMetersIsolationresult, DateTime leakStartTime, DateTime leakEndTime, double leakMilePost, List<OperationsTrends> opTrends)
        {
            ////Dictionary<string,int> eventIds = _configuration.GetSection("EventIds").Get<Dictionary<string, int>>()!;
            List<DynamicCorrelationResult> res = new List<DynamicCorrelationResult>();
            /////   List<OperationsTrends> opTrends = new List<OperationsTrends>();
            int i = 0;
            foreach (var obj in detailedOperations)
            {
                i++;
                string eventType = obj.EventType;
                //// int eventId= eventIds[eventType];
                List<string> effectedMeters = new List<string>();
                effectedMeters.AddRange(obj.EffectedSupplyMeters);
                effectedMeters.AddRange(obj.EffectedDeliveryMeters);
                DynamicCorrelationResult operationResult = new DynamicCorrelationResult()
                {
                    EventId = obj.Id,
                    EventType = eventType,
                    EventStartTime = obj.EventStartTime,
                    EventEndTime = obj.EventEndTime,
                    MilePost = obj.MilePost,
                    LeakStartTime = leakStartTime,
                    LeakEndTime = leakEndTime,
                    LeakMilePost = leakMilePost,
                    EffectedMeters = effectedMeters
                };
                if (i == 2)
                {
                    OperationsTrends op1 = new OperationsTrends()
                    {
                        OperationName = "VBStartUp",
                        StartTime = obj.EventStartTime.AddMinutes(2),
                        EndTime = obj.EventEndTime.AddMinutes(-2),
                        InstrumentsInvolved = effectedMeters,
                    };
                    opTrends.Add(op1);
                }

                OperationsTrends op= new OperationsTrends()
                {
                    OperationName= eventType,
                    StartTime= obj.EventStartTime,
                    EndTime= obj.EventEndTime,
                    InstrumentsInvolved= effectedMeters,
                };
                opTrends.Add(op);
                res.Add(operationResult);
            }

            foreach (var obj in flowMetersIsolationresult)
            {
                string eventType = "";
                if (obj.IsFlowMeterEffectedInVbsStartUp) eventType = "VBSStartUp";
                else if (obj.IsFlowMeterEffectedInMeterSwitchOver) eventType = "MeterSwitchOver";
                else if (obj.IsFlowMeterEffectedInConnectionDisconnection) eventType = "ConnectionDisconnection";
                ////int eventId= eventIds[eventType] ;
                List<string> effectedMeters = new List<string>() { obj.EffectedFlowMeter };
                DynamicCorrelationResult operationResult = new DynamicCorrelationResult()
                {
                    EventId = obj.Id,
                    EventType = eventType,
                    EventStartTime = obj.StartTime,
                    EventEndTime = obj.EndTime,
                    MilePost = obj.MilePost,
                    LeakStartTime = leakStartTime,
                    LeakEndTime = leakEndTime,
                    LeakMilePost = leakMilePost,
                    EffectedMeters = effectedMeters
                };

                OperationsTrends op = new OperationsTrends()
                {
                    OperationName = eventType,
                    StartTime = obj.StartTime,
                    EndTime = obj.EndTime,
                    InstrumentsInvolved = effectedMeters,
                };
                op.InstrumentsInvolved.Add(obj.ValveName);
                opTrends.Add(op);

                res.Add(operationResult);
            }

           

            return res;
        }
        public static List<(DateTime Time, double Value)> LoadData(List<string> csvFiles)
        {
            List<(DateTime Time, double Value)> valueData =
               new List<(DateTime Time, double Value)>();

            try
            {
                // Load value data
                string fileNameValue = csvFiles.FirstOrDefault(f => f.EndsWith("FlowBalance-VOL.csv", StringComparison.OrdinalIgnoreCase))!;

                if (!string.IsNullOrEmpty(fileNameValue))
                {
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
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
            }


            return valueData;
        }

        public static double MidOfVBS(DataTable legs)
        {
            double midOfVBS = 0.0;

            try
            {
                // Filter first
                var legRows = legs.AsEnumerable()
                    .Where(row => row.Field<string>("Class") == "LEG" &&
                                  !string.IsNullOrWhiteSpace(row["UPMILP"]?.ToString()))
                    .OrderBy(row => row.Field<string>("UPMILP")) // Sort once
                    .ToList(); // Materialize to allow Last()

                // Extract min and max
                var minLeg = legRows.FirstOrDefault();
                var maxLeg = legRows.LastOrDefault();
                if (minLeg != null && maxLeg != null)
                {
                    double minUPMILP = Convert.ToDouble(minLeg.Field<string>("UPMILP"));
                    ////  string minName = minLeg.Field<string>("NAME")!;

                    ////  double maxUPMILP = maxLeg.Field<double>("UPMILP");
                    string maxName = maxLeg.Field<string>("NAME")!;

                    // Find the LAST ELEMENT of this LEG
                    var lastElementRow = legs.AsEnumerable()
                        .Where(row => row.Field<string>("Class") == "ELEMNT" &&
                                     row.Field<string>("NAME")!.StartsWith(maxName + "_"))
                        .OrderByDescending(row => row.Field<string>("NAME"))
                        .FirstOrDefault();
                    // Retrieve UPMILP value from the matching row
                    object dnmilpObj = lastElementRow!["RMPP"];
                    double maxdnmilp = Convert.ToDouble(dnmilpObj);
                    midOfVBS = Math.Abs(maxdnmilp - minUPMILP) / 2;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }



            return midOfVBS;

        }
        public static List<(DateTime Time, int mask)> Masking(List<DateTime> sortedTimes, DateTime startDate, DateTime endDate, DateTime leakStartTime, DateTime leakEndTime)
        {
            List<(DateTime Time, int mask)> operationMasks = new List<(DateTime Time, int mask)>();
            try
            {
                foreach (DateTime obj in sortedTimes)
                {
                    if (obj >= startDate && obj <= endDate && obj >= leakStartTime && obj <= leakEndTime)
                    {
                        operationMasks.Add((obj, 1));
                    }
                    else
                    {
                        operationMasks.Add((obj, 0));
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return operationMasks;
        }

        // Helper method to calculate median efficiently
        private static double CalculateMedian(List<double> values)
        {
            if (values.Count == 0) return 0;

            values.Sort(); // Sort in place for efficiency
            try
            {
                int count = values.Count;
                if (count % 2 == 0)
                {
                    // Even number of elements - average of two middle values
                    return (values[count / 2 - 1] + values[count / 2]) / 2.0;
                }
                else
                {
                    // Odd number of elements - middle value
                    return values[count / 2];
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            return 0;
        }
        public static List<(DateTime Time, double Value)> InstantaniousFB(List<DateTime> sortedTimes, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, List<InstrumentConnectionEvent> connectionEvents)
        {
            List<(DateTime Time, double Value)> instantaniousFbs = new List<(DateTime Time, double Value)>();

            try
            {
                // Get any instrument data to extract timestamps (since all instruments have same timestamps)
                var firstInstrumentData = valueDataCache.Values.FirstOrDefault();
                if (firstInstrumentData == null) return instantaniousFbs;

                // Process each timestamp in sortedTimes
                for (int i = 0; i < sortedTimes.Count; i++)
                {
                    DateTime currentTimestamp = sortedTimes[i];
                    DateTime windowStart, windowEnd = currentTimestamp;

                    // Determine window start
                    if (i == 0)
                    {
                        // For first timestamp, get all data from start
                        windowStart = DateTime.MinValue;
                    }
                    else
                    {
                        // For subsequent timestamps, get data from previous timestamp
                        windowStart = sortedTimes[i - 1];
                    }

                    // Collect all supply and delivery sums for this window
                    var supplySums = new List<double>();
                    var deliverySums = new List<double>();

                    // OPTIMIZED: Get timestamps from only one instrument since all have same timestamps
                    var windowTimestamps = firstInstrumentData
                        .Where(dataPoint => dataPoint.Time > windowStart && dataPoint.Time <= windowEnd)
                        .Select(dataPoint => dataPoint.Time)
                        .Distinct()
                        .OrderBy(t => t)
                        .ToList();

                    // For each timestamp in the window, calculate sums
                    foreach (DateTime timestamp in windowTimestamps)
                    {
                        double supplySum = 0;
                        double deliverySum = 0;

                        // Calculate supply sum
                        foreach (string supplyMeter in supplyMeters)
                        {
                            if (valueDataCache.TryGetValue(supplyMeter, out var supplyData))
                            {
                                var valueAtTime = supplyData.FirstOrDefault(v => v.Time == timestamp);
                                var obj = connectionEvents.FirstOrDefault(r => r.InstrumentName == supplyMeter && r.Timestamp == timestamp);
                                if (valueAtTime.Time != default && obj!.IsConnected)
                                {
                                    supplySum += valueAtTime.Value;
                                }
                            }
                        }

                        // Calculate delivery sum
                        foreach (string deliveryMeter in deliveryMeters)
                        {
                            if (valueDataCache.TryGetValue(deliveryMeter, out var deliveryData))
                            {
                                var valueAtTime = deliveryData.FirstOrDefault(v => v.Time == timestamp);
                                var obj = connectionEvents.FirstOrDefault(r => r.InstrumentName == deliveryMeter && r.Timestamp == timestamp);
                                if (valueAtTime.Time != default && obj!.IsConnected)
                                {
                                    deliverySum += valueAtTime.Value;
                                }
                            }
                        }

                        // Add sums to lists (only if we have valid data)
                        if (supplySum > 0 || deliverySum > 0)
                        {
                            supplySums.Add(supplySum);
                            deliverySums.Add(deliverySum);
                        }
                    }

                    // Calculate medians and difference
                    if (supplySums.Count >= 0 && deliverySums.Count >= 0)
                    {
                        double supplyMedian = CalculateMedian(supplySums);
                        double deliveryMedian = CalculateMedian(deliverySums);
                        double difference = supplyMedian - deliveryMedian;

                        instantaniousFbs.Add((currentTimestamp, difference));
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return instantaniousFbs;

        }
        public (List<(DateTime Time, double Value)>, List<DateTime>) Weights(List<DateTime> sortedDates, List<(DateTime Time, int mask)> operationMasks, List<(DateTime Time, double Value)> instantFbs, double impactReference)
        {
            List<(DateTime Time, double Value)> weights = new List<(DateTime Time, double Value)>();
            List<DateTime> lowIFBs = new List<DateTime>();
            try
            {
                for (int i = 0; i < sortedDates.Count; i++)
                {
                    /////instantFbs[i].Value<= 0.005 * impactReference
                    if (instantFbs[i].Value <= 0.005 * impactReference)
                    {
                        lowIFBs.Add(sortedDates[i]);
                    }
                    double calculatedWeight = operationMasks[i].mask * (instantFbs[i].Value / impactReference);
                    weights.Add((sortedDates[i], calculatedWeight));
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return (weights, lowIFBs);
        }

        public static double Overlap(List<(DateTime Time, int mask)> operationMasks, List<(DateTime Time, double Value)> weights, List<DateTime> lowIFBs)
        {
            // Pre-allocate variables to avoid boxing/unboxing
            int maskSum = 0;  // Use long to avoid overflow for large sums
            double weightSum = 0.0;
            int avoidCount = 0;
            try
            {
                // Use for loop for maximum performance (faster than foreach)
                int maskCount = operationMasks.Count;
                for (int i = 0; i < maskCount; i++)
                {
                    if (lowIFBs.Contains(operationMasks[i].Time)) continue;
                    maskSum += operationMasks[i].mask;
                }

                int weightCount = weights.Count;
                for (int i = 0; i < weightCount; i++)
                {
                    if (lowIFBs.Contains(weights[i].Time)) continue;
                    weightSum += weights[i].Value;
                }
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            // Return ratio with division by zero protection
            return maskSum > 0.0 ? weightSum / (maskSum - avoidCount) : 0.0;
        }
        public static List<List<DateTime>> PostiveIFBGroups(List<(DateTime Time, double Value)> instantFbs)
        {
            var res = new List<List<DateTime>>();
            if (instantFbs == null || instantFbs.Count == 0) return res;

            var group = new List<DateTime>();
            int negStreak = 0;

            foreach (var (time, value) in instantFbs)
            {
                if (value > 0) // treat 0 as non-positive; change to >= 0 if needed
                {
                    group.Add(time);
                    negStreak = 0;
                }
                else
                {
                    negStreak++;
                    if (negStreak >= 3)
                    {
                        if (group.Count >= 2) res.Add(group);
                        group = new List<DateTime>();
                        negStreak = 0; // reset after split
                    }
                }
            }

            if (group.Count >= 2) res.Add(group);
            return res;
        }
        public static double ClosedValue(List<List<DateTime>> grps, DateTime eventTime, List<(DateTime Time, double Value)> instantFbs)
        {
            double val = 0.0;
            foreach (var grp in grps)
            {
                if (grp[grp.Count - 1] < eventTime) continue;
                for (int i = 0; i < grp.Count; i++)
                {
                    if (grp[i] >= eventTime) return instantFbs.FirstOrDefault(x => x.Time == grp[i]).Value;
                }
            }

            return val;
        }
        public static (double, List<DateTime>, List<DateTime>, List<double>, List<double>, double, double) Magnitude(string flowMeter, List<(DateTime Time, double Value)> instrumentData, int startIndex, int endIndex, List<InstrumentConnectionEvent> connectionEvents)
        {
            double impactMagnitude = 0.0;
            List<DateTime> preWindowDatesRes = new List<DateTime>();
            List<DateTime> postWindowDatesRes = new List<DateTime>();
            List<double> preWindowListRes = new List<double>();
            List<double> postWindowListRes = new List<double>();
            double preMedianRes = 0.0, postMedianRes = 0.0;
            List<DateTime> preWindowDates = new List<DateTime>();
            List<DateTime> postWindowDates = new List<DateTime>();
            double[] preWindow = new double[3];
            double[] postWindow = new double[3];
            int preCount = 0, postCount = 0;
            try
            {
                if (startIndex == -1 || endIndex == -1) return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);

                // Get pre-window values
                for (int i = 0; i < 3; i++)
                {
                    int preIndex = startIndex + i;
                    if (preIndex >= 0)
                    {
                        bool isConnecetd = connectionEvents.Any(r => r.InstrumentName == flowMeter && r.Timestamp == instrumentData[preIndex].Time && r.IsConnected);
                        if (isConnecetd)
                        {
                            preWindow[preCount++] = instrumentData[preIndex].Value;
                        }
                        else
                        {
                            preWindow[preCount++] = 0;
                        }

                        preWindowDates.Add(instrumentData[preIndex].Time);
                    }
                }

                // Get post-window values
                for (int i = 0; i < 3; i++)
                {
                    int postIndex = endIndex + i;
                    if (postIndex < instrumentData.Count)
                    {
                        bool isConnecetd = connectionEvents.Any(r => r.InstrumentName == flowMeter && r.Timestamp == instrumentData[postIndex].Time && r.IsConnected);

                        if (isConnecetd)
                        {
                            postWindow[postCount++] = instrumentData[postIndex].Value;
                        }
                        else
                        {
                            postWindow[postCount++] = 0;
                        }

                        postWindowDates.Add(instrumentData[postIndex].Time);
                    }
                }

                // Convert to lists if needed
                preWindowListRes = preWindow.Take(preCount).ToList();
                postWindowListRes = postWindow.Take(postCount).ToList();
                preMedianRes = CalculateMedian(preWindowListRes);
                postMedianRes = CalculateMedian(postWindowListRes);
                impactMagnitude = Math.Abs(preMedianRes - postMedianRes);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return (impactMagnitude, preWindowDates, postWindowDates, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);
        }
        public static (int, int) StartEndIndex(DateTime stDate, DateTime endDate, List<(DateTime Time, double Value)> firstInstrumentData, DateTime impEndDate)
        {
            try
            {
                ////if (endDate > impEndDate) endDate = impEndDate;

                int startIndex = -1, endIndex = -1;

                for (int i = 0; i < firstInstrumentData!.Count; i++)
                {
                    var time = firstInstrumentData[i].Time;

                    if (time >= stDate && startIndex == -1)
                    {
                        startIndex = i;
                    }

                    if (time >= endDate && endIndex == -1)
                    {
                        endIndex = i;
                    }
                    if (i == firstInstrumentData.Count - 1) endIndex = i;
                    // Early exit if both found
                    if (startIndex != -1 && endIndex != -1)
                    {
                        break;
                    }
                }
                return (startIndex, endIndex);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            return (-1, -1);
        }
        public static (double, List<DateTime>, List<DateTime>, List<double>, List<double>, double, double) ImpactMagnitudeNewCalculation(string flowMeter, List<(DateTime Time, double Value)> instrumentData, DateTime opStDate, DateTime impEndDate, DateTime opEndTime, int records, List<InstrumentConnectionEvent> connectionEvents, List<DateTime> startUpDates, List<DateTime> shutDownDates,
                                                                                                                                        int propSeconds, List<(DateTime Time, double Value)> instantFbs, double impactRef)
        {
            double impactMagnitude = 0.0;
            List<DateTime> preWindowDatesRes = new List<DateTime>();
            List<DateTime> postWindowDatesRes = new List<DateTime>();
            List<double> preWindowListRes = new List<double>();
            List<double> postWindowListRes = new List<double>();
            double preMedianRes = 0.0, postMedianRes = 0.0;
            DateTime stDate, endDate;
            var grps = PostiveIFBGroups(instantFbs);
            try
            {

                //// var startUpDates = instrumentStartUps.ContainsKey(flowMeter) ? instrumentStartUps[flowMeter].Where(d => d >= opStDate && d <= opEndTime).OrderBy(d => d).ToList(): new List<DateTime>();
                ////  var shutDownDates = instrumentStartUps.ContainsKey(flowMeter) ? instrumentStartUps[flowMeter].Where(d => d >= opStDate && d <= opEndTime).OrderBy(d => d).ToList() : new List<DateTime>();

                /////int records = historicalFrequencyInSeconds / systemSeconds;
                var firstInstrumentData = instrumentData;
                if (startUpDates.Count > 0 && shutDownDates.Count > 0)
                {
                    startUpDates.AddRange(shutDownDates);
                    foreach (DateTime dt in startUpDates)
                    {
                        stDate = dt.AddSeconds(-propSeconds);
                        endDate = dt.AddSeconds(propSeconds);
                        ////if(endDate>impEndDate) endDate=impEndDate;
                        if (ClosedValue(grps, dt, instantFbs) >= 0.005 * impactRef)
                        {

                            int startIndex = -1, endIndex = -1;

                            for (int i = 0; i < firstInstrumentData!.Count; i++)
                            {
                                var time = firstInstrumentData[i].Time;

                                if (time >= stDate && startIndex == -1)
                                {
                                    startIndex = i;
                                }

                                if (time >= endDate && endIndex == -1)
                                {
                                    endIndex = i;
                                }
                                if (i == firstInstrumentData.Count - 1) endIndex = i;
                                // Early exit if both found
                                if (startIndex != -1 && endIndex != -1)
                                {
                                    break;
                                }
                            }
                            if (startIndex == -1 || endIndex == -1) return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);


                            //// var instrumentData = valueDataCache[flowMeter];
                            // Pre-allocate arrays for maximum performance
                            List<DateTime> preWindowDates = new List<DateTime>();
                            List<DateTime> postWindowDates = new List<DateTime>();
                            double[] preWindow = new double[3];
                            double[] postWindow = new double[3];
                            int preCount = 0, postCount = 0;

                            // Get pre-window values
                            for (int i = 0; i < 3; i++)
                            {
                                int preIndex = startIndex + i;
                                if (preIndex >= 0)
                                {
                                    bool isConnecetd = connectionEvents.Any(r => r.InstrumentName == flowMeter && r.Timestamp == instrumentData[preIndex].Time && r.IsConnected);
                                    if (isConnecetd)
                                    {
                                        preWindow[preCount++] = instrumentData[preIndex].Value;
                                    }
                                    else
                                    {
                                        preWindow[preCount++] = 0;
                                    }

                                    preWindowDates.Add(instrumentData[preIndex].Time);
                                }
                            }

                            // Get post-window values
                            for (int i = 0; i < 3; i++)
                            {
                                int postIndex = endIndex + i;
                                if (postIndex < instrumentData.Count)
                                {
                                    bool isConnecetd = connectionEvents.Any(r => r.InstrumentName == flowMeter && r.Timestamp == instrumentData[postIndex].Time && r.IsConnected);

                                    if (isConnecetd)
                                    {
                                        postWindow[postCount++] = instrumentData[postIndex].Value;
                                    }
                                    else
                                    {
                                        postWindow[postCount++] = 0;
                                    }

                                    postWindowDates.Add(instrumentData[postIndex].Time);
                                }
                            }

                            // Convert to lists if needed
                            List<double> preWindowList = preWindow.Take(preCount).ToList();
                            List<double> postWindowList = postWindow.Take(postCount).ToList();
                            double preMedian = CalculateMedian(preWindowList);
                            double postMedian = CalculateMedian(postWindowList);
                            double tag = Math.Abs(preMedian - postMedian);
                            if (tag > impactMagnitude)
                            {
                                impactMagnitude = tag;
                                preWindowDatesRes = preWindowDates;
                                postWindowDatesRes = postWindowDates;
                                preWindowListRes = preWindowList;
                                postWindowListRes = postWindowList;
                                preMedianRes = preMedian;
                                postMedianRes = postMedian;
                            }

                        }

                    }
                }



            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);

        }

        public static (double, List<DateTime>, List<DateTime>, List<double>, List<double>, double, double) ROCImpactMagnitude(RocAnalysisResult lastRoc, string flowMeter, List<(DateTime Time, double Value)> instrumentData, DateTime opStDate, DateTime impEndDate, DateTime opEndTime, int records, List<InstrumentConnectionEvent> connectionEvents,
                                       int propSeconds, List<(DateTime Time, double Value)> instantFbs, double impactRef)
        {
            double impactMagnitude = 0.0;
            List<DateTime> preWindowDatesRes = new List<DateTime>();
            List<DateTime> postWindowDatesRes = new List<DateTime>();
            List<double> preWindowListRes = new List<double>();
            List<double> postWindowListRes = new List<double>();
            double preMedianRes = 0.0, postMedianRes = 0.0;

            ////var rocEvent1= rocEvents.FirstOrDefault(x=>x.Timestamp == opStDate);

            ////var lastRoc = rocEvents.Where(r => r.Timestamp > opStDate && r.Timestamp < opEndTime && r.FlowChangeType != rocEvent1!.FlowChangeType).OrderByDescending(r => r.Timestamp).FirstOrDefault();

            if (lastRoc != null)
            {
                (int startIndex1, int endIndex1) = StartEndIndex(opStDate.AddMinutes(-5).AddSeconds(-propSeconds), (DateTime)lastRoc.Timestamp!, instrumentData, impEndDate);
                (double impMagn, List<DateTime> preWindowDatesR, List<DateTime> postWindowDatesR, List<double> preWindowListR, List<double> postWindowListR, double preMedianR, double postMedianR) = Magnitude(flowMeter, instrumentData, startIndex1, endIndex1, connectionEvents);
                if (impMagn > impactMagnitude)
                {
                    impactMagnitude = impMagn;
                    preWindowDatesRes = preWindowDatesR;
                    postWindowDatesRes = postWindowDatesR;
                    preWindowListRes = preWindowListR;
                    postWindowListRes = postWindowListR;
                    preMedianRes = preMedianR;
                    postMedianRes = postMedianR;
                }

                (int startIndex2, int endIndex2) = StartEndIndex((DateTime)lastRoc.Timestamp!, opEndTime.AddSeconds(propSeconds), instrumentData, impEndDate);
                (double impMagn2, List<DateTime> preWindowDatesR2, List<DateTime> postWindowDatesR2, List<double> preWindowListR2, List<double> postWindowListR2, double preMedianR2, double postMedianR2) = Magnitude(flowMeter, instrumentData, startIndex2, endIndex2, connectionEvents);
                if (impMagn2 > impactMagnitude)
                {
                    impactMagnitude = impMagn2;
                    preWindowDatesRes = preWindowDatesR2;
                    postWindowDatesRes = postWindowDatesR2;
                    preWindowListRes = preWindowListR2;
                    postWindowListRes = postWindowListR2;
                    preMedianRes = preMedianR2;
                    postMedianRes = postMedianR2;
                }
            }


            return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);

        }

        public  (double, List<DateTime>, List<DateTime>, List<double>, List<double>, double, double) ImpactMagnitudeCalculation(Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<String> effectedFlowMeters, int avgPeriodInSeconds, DateTime opStDate, DateTime endDate, int historicalFrequencyInSeconds, int systemSeconds, List<InstrumentConnectionEvent> connectionEvents,
                                                                                                                                           Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, int propSeconds, List<(DateTime Time, double Value)> instantFbs, double impactRef, DateTime opEndDate, bool isConnectionDisconnection, bool isROC, List<string> supplyInstruments, List<string> deliveryInstruments, DynamicCorrelationResult curObj, List<DetailedOperationsResult> detailedOps)
        {
            ////int records = avgPeriodInSeconds / historicalFrequencyInSeconds;
            double impactMagnitude = 0.0;
            List<DateTime> preWindowDatesRes = new List<DateTime>();
            List<DateTime> postWindowDatesRes = new List<DateTime>();
            List<double> preWindowListRes = new List<double>();
            List<double> postWindowListRes = new List<double>();
            double preMedianRes = 0.0, postMedianRes = 0.0;
            DateTime stDate = opStDate;
            if (endDate < stDate) stDate = endDate;
            try
            {
                if (isROC)
                {
                    ////return _flowBehaviour.ImpactMagnitudeCalculation(valueDataCache, supplyInstruments.Concat(deliveryInstruments).ToList(), opStDate, propSeconds, opEndDate, supplyInstruments, curObj, detailedOps);
                    return _flowBehaviour.ImpactMagnitudeCalculation(valueDataCache, curObj.EffectedMeters, opStDate, propSeconds, opEndDate, supplyInstruments, curObj, detailedOps);

                }
                int records = historicalFrequencyInSeconds / systemSeconds;
                // Get any instrument data to find timestamps
                var firstInstrumentData = valueDataCache.Values.FirstOrDefault();
                if (firstInstrumentData == null) return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);

                int startIndex = -1, endIndex = -1;

                for (int i = 0; i < firstInstrumentData.Count; i++)
                {
                    var time = firstInstrumentData[i].Time;

                    if (time >= stDate && startIndex == -1)
                    {
                        startIndex = i;
                    }

                    if (time >= endDate && endIndex == -1)
                    {
                        endIndex = i;
                    }
                    if (i == firstInstrumentData.Count - 1) endIndex = i;
                    // Early exit if both found
                    if (startIndex != -1 && endIndex != -1)
                    {
                        break;
                    }
                }
                if (startIndex == -1 || endIndex == -1) return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);


                foreach (string instrument in effectedFlowMeters)
                {
                    var instrumentData = valueDataCache[instrument];
                    if (isConnectionDisconnection)
                    {
                        var startUpDates = instrumentStartUps.ContainsKey(instrument) ? instrumentStartUps[instrument].Where(d => d >= stDate && d <= opEndDate).OrderBy(d => d).ToList() : new List<DateTime>();
                        var shutDownDates = instrumentShutDowns.ContainsKey(instrument) ? instrumentShutDowns[instrument].Where(d => d >= stDate && d <= opEndDate).OrderBy(d => d).ToList() : new List<DateTime>();

                        if (startUpDates.Count > 0 && shutDownDates.Count > 0)
                        {
                            (double impMagn, List<DateTime> preWindowDatesR, List<DateTime> postWindowDatesR, List<double> preWindowListR, List<double> postWindowListR, double preMedianR, double postMedianR) = ImpactMagnitudeNewCalculation(instrument, instrumentData, opStDate, endDate, opEndDate, records, connectionEvents, startUpDates, shutDownDates, propSeconds, instantFbs, impactRef);
                            if (impMagn > impactMagnitude)
                            {
                                impactMagnitude = impMagn;
                                preWindowDatesRes = preWindowDatesR;
                                postWindowDatesRes = postWindowDatesR;
                                preWindowListRes = preWindowListR;
                                postWindowListRes = postWindowListR;
                                preMedianRes = preMedianR;
                                postMedianRes = postMedianR;
                            }

                            continue;
                        }

                    }
                    ////if (isROC)
                    ////{
                    ////    var rocEvent1 = rocs.FirstOrDefault(x => x.Timestamp == opStDate && x.InstrumentName == instrument);

                    ////    var lastRoc = rocs.Where(r => r.InstrumentName == instrument && r.Timestamp > opStDate && r.Timestamp < opEndDate && r.FlowChangeType != rocEvent1!.FlowChangeType).OrderByDescending(r => r.Timestamp).FirstOrDefault();
                    ////    if (lastRoc != null)
                    ////    {
                    ////        (double impMagn, List<DateTime> preWindowDatesR, List<DateTime> postWindowDatesR, List<double> preWindowListR, List<double> postWindowListR, double preMedianR, double postMedianR) = ROCImpactMagnitude(lastRoc, instrument, instrumentData, opStDate, endDate, opEndDate, records, connectionEvents, propSeconds, instantFbs, impactRef);
                    ////        if (impMagn > impactMagnitude)
                    ////        {
                    ////            impactMagnitude = impMagn;
                    ////            preWindowDatesRes = preWindowDatesR;
                    ////            postWindowDatesRes = postWindowDatesR;
                    ////            preWindowListRes = preWindowListR;
                    ////            postWindowListRes = postWindowListR;
                    ////            preMedianRes = preMedianR;
                    ////            postMedianRes = postMedianR;
                    ////        }

                    ////        continue;
                    ////    }
                    ////}
                    // Pre-allocate arrays for maximum performance
                    List<DateTime> preWindowDates = new List<DateTime>();
                    List<DateTime> postWindowDates = new List<DateTime>();
                    double[] preWindow = new double[3];
                    double[] postWindow = new double[3];
                    int preCount = 0, postCount = 0;

                    // Get pre-window values
                    for (int i = 1; i <= 3; i++)
                    {
                        int preIndex = startIndex - (i * records);
                        if (preIndex >= 0)
                        {
                            bool isConnecetd = connectionEvents.Any(r => r.InstrumentName == instrument && r.Timestamp == instrumentData[preIndex].Time && r.IsConnected);
                            if (isConnecetd)
                            {
                                preWindow[preCount++] = instrumentData[preIndex].Value;
                            }
                            else
                            {
                                preWindow[preCount++] = 0;
                            }

                            preWindowDates.Add(instrumentData[preIndex].Time);
                        }
                    }

                    // Get post-window values
                    for (int i = 1; i <= 3; i++)
                    {
                        int postIndex = endIndex + (i * records);
                        if (postIndex < instrumentData.Count)
                        {
                            bool isConnecetd = connectionEvents.Any(r => r.InstrumentName == instrument && r.Timestamp == instrumentData[postIndex].Time && r.IsConnected);

                            if (isConnecetd)
                            {
                                postWindow[postCount++] = instrumentData[postIndex].Value;
                            }
                            else
                            {
                                postWindow[postCount++] = 0;
                            }

                            postWindowDates.Add(instrumentData[postIndex].Time);
                        }
                    }

                    // Convert to lists if needed
                    List<double> preWindowList = preWindow.Take(preCount).ToList();
                    List<double> postWindowList = postWindow.Take(postCount).ToList();
                    double preMedian = CalculateMedian(preWindowList);
                    double postMedian = CalculateMedian(postWindowList);
                    double tag = Math.Abs(preMedian - postMedian);
                    if (tag > impactMagnitude)
                    {
                        impactMagnitude = tag;
                        preWindowDatesRes = preWindowDates;
                        postWindowDatesRes = postWindowDates;
                        preWindowListRes = preWindowList;
                        postWindowListRes = postWindowList;
                        preMedianRes = preMedian;
                        postMedianRes = postMedian;
                    }
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);
        }


        public (bool, List<OperationalLeakAlarmsResult>, double, List<(DateTime Time, double Value)>) CorrelateOperationalLeaks(List<DynamicCorrelationResult> operationalEvents, string avgPeriod, string hisFreq, List<string> supplyMeters, List<string> deliveryMeters,
                                              Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, DataTable legs, int systemFrequency, List<InstrumentConnectionEvent> connectionEvents, bool valvesIsoalted, string csvResultsPath, string vbs, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<FlowRocResult> rocs, List<DateTime> ldTimes, List<DetailedOperationsResult> detailedOps)
        {
            try
            {
                ////List<(DateTime Time, double Value)> valueData = LoadData(csvFiles);
                ////List<DateTime> sortedTimes = valueData.Select(v => v.Time).OrderBy(t => t).ToList();

                List<DateTime> sortedTimes = ldTimes;
                var dict = _configuration.GetSection("IRsForVBS").Get<Dictionary<string, int>>();
                var dynamicIrs= _configuration.GetSection("DynamicImpactReferences").Get<Dictionary<string, double>>();
                double impactReference;

                int avgPeriodInSeconds = GetSeconds(avgPeriod);
                int histPeriodInSeconds = GetSeconds(hisFreq);
                List<(int Id, double OverLap, double Normalize, double Causality)> causalityScores = new List<(int, double, double, double)>();

                List<double> normalizeList = new List<double>();
                List<double> overLapList = new List<double>();
                List<(DateTime Time, double Value)> instantFbs = InstantaniousFB(sortedTimes, valueDataCache, supplyMeters, deliveryMeters, connectionEvents);
                /////List<(DateTime Time, double Value)> instantFbs = valueData;

                //// SaveInstantFbsToCsv(instantFbs, "OverLap Parameters Result");
                List<OperationalLeakAlarmsResult> operationLeaksResult = new List<OperationalLeakAlarmsResult>();
                foreach (var operationalEvent in operationalEvents)
                {
                    bool isConnectionDisconnectionEvent = operationalEvent.EventType == "ConnectionDisconnection";
                    bool isROC = operationalEvent.EventType == "ROCEvent";
                    if (isROC)
                    {
                        var rocEvent = rocs.FirstOrDefault(r => r.EventStartTime == operationalEvent.EventStartTime && r.EventEndTime == operationalEvent.EventEndTime);
                        impactReference = dynamicIrs![avgPeriod]/100 * rocEvent!.SteadyStateTrueValue;
                    }
                    else
                    {
                        impactReference = Convert.ToDouble(dict![vbs]);
                    }


                    double midOfVbs = MidOfVBS(legs);
                    double lm = Math.Abs(midOfVbs - operationalEvent.MilePost);
                    double propagationDelay = ((lm * 1.609) * 1000) / waveSpeed; ///100.0 is Lm , need to calculate
                    double vbmaMemoryTime = Convert.ToDouble(_configuration["MemoryFactory"]) * avgPeriodInSeconds;
                    int vbmamt = (int)Math.Round(vbmaMemoryTime);

                    DateTime eventStartTime = operationalEvent.EventStartTime;
                    DateTime eventEndTime = operationalEvent.EventEndTime;
                    int propSeconds = (int)Math.Round(propagationDelay);
                    DateTime dailatedStartTime = eventStartTime.AddSeconds(-propSeconds);
                    DateTime daulatedEndTime = eventEndTime.AddSeconds(propSeconds + vbmamt);

                    ////var nextOperation = operationalEvents.Where(op => op.EventStartTime > eventStartTime && daulatedEndTime > op.EventStartTime && !op.EffectedMeters.Except(operationalEvent.EffectedMeters).Any() && !operationalEvent.EffectedMeters.Except(op.EffectedMeters).Any()).OrderBy(op => op.EventStartTime).FirstOrDefault();
                    ////if (nextOperation != null)
                    ////{
                    ////    daulatedEndTime = nextOperation.EventStartTime.AddSeconds(-systemFrequency);
                    ////}

                    DateTime averageStart = operationalEvent.LeakStartTime.AddSeconds(-avgPeriodInSeconds * 2);   ////1.5
                    List<(DateTime Time, int mask)> operationMasks = Masking(sortedTimes, dailatedStartTime, daulatedEndTime, averageStart, operationalEvent.LeakEndTime);



                    (List<(DateTime Time, double Value)> weights, List<DateTime> lowIFBs) = Weights(sortedTimes, operationMasks, instantFbs, impactReference);



                    double overlap = Overlap(operationMasks, weights, lowIFBs);
                    overLapList.Add(overlap);
                    DateTime impactEndDate;

                    if (valvesIsoalted)
                    {
                        impactEndDate = eventStartTime.AddSeconds(propSeconds);
                    }
                    else
                    {
                        impactEndDate = eventEndTime.AddSeconds(propSeconds);
                    }

                    if (impactEndDate > (operationalEvent.LeakEndTime.AddSeconds(-histPeriodInSeconds * 3)))
                    {
                        impactEndDate = operationalEvent.LeakEndTime.AddSeconds(-histPeriodInSeconds * 3);
                    }
                    
                    var (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes) = ImpactMagnitudeCalculation(valueDataCache, operationalEvent.EffectedMeters, avgPeriodInSeconds, eventStartTime, impactEndDate, histPeriodInSeconds, systemFrequency, connectionEvents, instrumentStartUps, instrumentShutDowns, propSeconds, instantFbs, impactReference, eventEndTime, isConnectionDisconnectionEvent, isROC, supplyMeters,deliveryMeters, operationalEvent, detailedOps);

                    double normailize = Math.Min((imapctMagnitude / impactReference), 1.2);
                    normalizeList.Add(normailize);
                    double causality = overlap * normailize;
                    bool isAlreadyExisted = operationLeaksResult.Any(r =>
                    r.Propagation == propSeconds && r.DialatedWindowEndTime == daulatedEndTime && r.DialatedWindowStartTime == dailatedStartTime);
                    if (isAlreadyExisted) continue;
                    var tup = (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes);
                    SaveImpactMagnitudeResultsToCsv(tup, $"MagnitudeCalculations_FB_OperationId {operationalEvent.EventId}", csvResultsPath);
                    SaveInstantFbsToCsv(instantFbs, operationMasks, weights, $"OverLap Parameters Result_FB_OperationId {operationalEvent.EventId}", csvResultsPath);
                    causalityScores.Add((operationalEvent.EventId, overlap, normailize, causality));
                    OperationalLeakAlarmsResult operation = new OperationalLeakAlarmsResult()
                    {
                        OperationId = operationalEvent.EventId,
                        EventType = operationalEvent.EventType,
                        EventMilePost = operationalEvent.MilePost,
                        WaveSpeed = waveSpeed,
                        Lm = lm,
                        Propagation = propSeconds,
                        MemoryTime = vbmamt,
                        DialatedWindowStartTime = dailatedStartTime,
                        DialatedWindowEndTime = daulatedEndTime,
                        OverLap = overlap,
                        ImpactEndDate = impactEndDate,
                        Magnitude = imapctMagnitude,
                        Normalize = normailize,
                        CausalityScore = causality
                    };

                    operationLeaksResult.Add(operation);
                }

                // Sort causalityScores in descending order by causality value
                causalityScores = causalityScores.OrderByDescending(x => x.Causality).ToList();
                operationLeaksResult = operationLeaksResult.OrderByDescending(o => o.CausalityScore).ToList();

                // Calculate causalitySum
                double causalitySum = causalityScores.Sum(x => x.Causality);

                bool isOperation = false;
                if (causalitySum >= 0.3) isOperation = true;


                ////int i = 1;
                ////foreach ((int Id,double Overlap, double Normalize, double Causality) in causalityScores)
                ////{
                ////    if (i > 3) break;
                ////    var operationalEvent = operationalEvents.FirstOrDefault(x => x.EventId == Id);
                ////    OperationalLeakAlarmsResult operation = new OperationalLeakAlarmsResult()
                ////    {
                ////        Rank = i++,
                ////        OperationId = Id,
                ////        EventType = operationalEvent!.EventType,
                ////        EventMilePost = operationalEvent!.MilePost,
                ////        OverLap = Overlap,
                ////        Normalize = Normalize,
                ////        CausalityScore = Causality,

                ////    };
                ////    operationLeaksResult.Add(operation);
                ////}




                return (isOperation, operationLeaksResult, causalitySum, instantFbs);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return (false, new List<OperationalLeakAlarmsResult>(), 0.0, new List<(DateTime Time, double Value)>());
        }


        private void SaveImpactMagnitudeResultsToCsv(
    (double impactMagnitude,
     List<DateTime> preWindowDates,
     List<DateTime> postWindowDates,
     List<double> preValues,
     List<double> postValues,
     double preMedian,
     double postMedian) results,
    string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Define columns
                dataTable.Columns.Add("WindowType", typeof(string));
                dataTable.Columns.Add("Index", typeof(int));
                dataTable.Columns.Add("DateTime", typeof(string));
                dataTable.Columns.Add("Value", typeof(double));

                // Add pre-window data
                for (int i = 0; i < results.preWindowDates.Count; i++)
                {
                    dataTable.Rows.Add(
                        "PreWindow",
                        i + 1,
                        results.preWindowDates[i].ToString("yyyy-MM-dd HH:mm:ss"),
                        results.preValues[i]
                    );
                }

                // Add post-window data
                for (int i = 0; i < results.postWindowDates.Count; i++)
                {
                    dataTable.Rows.Add(
                        "PostWindow",
                        i + 1,
                        results.postWindowDates[i].ToString("yyyy-MM-dd HH:mm:ss"),
                        results.postValues[i]
                    );
                }

                // Add summary row (as metadata)
                dataTable.Rows.Add("Summary", 0, "ImpactMagnitude", results.impactMagnitude);
                dataTable.Rows.Add("Summary", 0, "PreWindowMedian", results.preMedian);
                dataTable.Rows.Add("Summary", 0, "PostWindowMedian", results.postMedian);
                dataTable.Rows.Add("Summary", 0, "PreWindowCount", results.preValues.Count);
                dataTable.Rows.Add("Summary", 0, "PostWindowCount", results.postValues.Count);

                // Save
                _commonOperations.SaveDataTableToCsv(dataTable, fileName, csvResultsPath);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving CSV: {ex.Message}");
            }
        }


        private void SaveInstantFbsToCsv(List<(DateTime Time, double Value)> instantFbs, List<(DateTime Time, int mask)> masks, List<(DateTime Time, double Value)> weights, string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns for the tuple structure
                dataTable.Columns.Add("Time", typeof(DateTime));
                dataTable.Columns.Add("InstantaniousFBValue", typeof(double));
                dataTable.Columns.Add("Mask Value", typeof(int));
                dataTable.Columns.Add("Weight", typeof(double));

                // Add data rows
                for (int i = 0; i < instantFbs.Count; i++)
                {
                    dataTable.Rows.Add(instantFbs[i].Time, instantFbs[i].Value, masks[i].mask, weights[i].Value);

                }

                ////foreach (var (time, value) in instantFbs)
                ////{
                ////    dataTable.Rows.Add(time, value);
                ////}

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    fileName, csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving CSV: {ex.Message}");
            }
        }

        public static int GetSeconds(string period)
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

        public DataTable OperationLeaksTable(List<OperationalLeakAlarmsResult> operationLeaksResult)
        {
            DataTable result = new DataTable();

            // Add columns to the DataTable
            result.Columns.Add("OperationId", typeof(int));
            result.Columns.Add("EventType", typeof(string));
            result.Columns.Add("EventMilePost", typeof(double));
            result.Columns.Add("WaveSpeed", typeof(double));
            result.Columns.Add("Lk", typeof(double));
            result.Columns.Add("Propagation (sec)", typeof(int));
            result.Columns.Add("Memory Time (sec)", typeof(int));
            result.Columns.Add("DialatedWindowStartTime", typeof(DateTime));
            result.Columns.Add("DialatedWindowEndTime", typeof(DateTime));

            result.Columns.Add("Overlap", typeof(double));
            result.Columns.Add("ImpactEndTime", typeof(DateTime));
            result.Columns.Add("Magnitude", typeof(double));
            result.Columns.Add("Normalize", typeof(double));
            result.Columns.Add("CausalityScore", typeof(double));

            // Add rows to the DataTable
            foreach (var operation in operationLeaksResult)
            {
                result.Rows.Add(

                    operation.OperationId,
                    operation.EventType,
                    operation.EventMilePost,
                    operation.WaveSpeed,
                    operation.Lm,
                    operation.Propagation,
                    operation.MemoryTime,
                    operation.DialatedWindowStartTime,
                    operation.DialatedWindowEndTime,
                    operation.OverLap,
                    operation.ImpactEndDate,
                    operation.Magnitude,
                    operation.Normalize,
                    operation.CausalityScore
                );
            }

            return result;
        }

        public DataTable OperationDetails(List<DynamicCorrelationResult> dynamicCorrelations)
        {
            DataTable result = new DataTable();

            // Add columns to the DataTable
            result.Columns.Add("EventId", typeof(int));
            result.Columns.Add("EventType", typeof(string));
            result.Columns.Add("EventStartTime", typeof(DateTime));
            result.Columns.Add("EventEndTime", typeof(DateTime));
            result.Columns.Add("MilePost", typeof(double));
            result.Columns.Add("LeakStartTime", typeof(DateTime));
            result.Columns.Add("LeakEndTime", typeof(DateTime));
            result.Columns.Add("LeakMilePost", typeof(double));
            result.Columns.Add("EffectedMeters", typeof(string));

            // Add rows to the DataTable
            foreach (var correlation in dynamicCorrelations)
            {
                // Convert EffectedMeters list to comma-separated string
                string effectedMetersString = string.Join(", ", correlation.EffectedMeters);

                result.Rows.Add(
                    correlation.EventId,
                    correlation.EventType,
                    correlation.EventStartTime,
                    correlation.EventEndTime,
                    correlation.MilePost,
                    correlation.LeakStartTime,
                    correlation.LeakEndTime,
                    correlation.LeakMilePost,
                    effectedMetersString
                );
            }

            return result;
        }


    }
}
