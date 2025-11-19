using Domain.AnalysisEntities.FB;
using Domain.Entities;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using static System.Runtime.InteropServices.JavaScript.JSType;

namespace Services.AnalysisAlgorithms.FB
{
    public class FlowBehaviour
    {
        private readonly IConfiguration _configuration;
        public FlowBehaviour(IConfiguration configuration)
        { 
            _configuration = configuration;
        }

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
                    if (supplySums.Any() && deliverySums.Any())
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

        public List<DetailedOperationsResult> GetFlowBehaviors(List<DateTime> sortedTimes, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, List<InstrumentConnectionEvent> connectionEvents, string vbs)
        {
            List<DetailedOperationsResult> result = new List<DetailedOperationsResult>();
            var dict = _configuration.GetSection("IRsForVBS").Get<Dictionary<string, int>>();
            double impactReference = Convert.ToDouble(dict![vbs]);
            List<(DateTime Time, double Value)> fbs = InstantaniousFB(sortedTimes, valueDataCache, supplyMeters, deliveryMeters, connectionEvents);
            int c = 0; bool isStartTimeRecorded = false;
            DateTime startTime= DateTime.MinValue;
            DateTime opStartTime= DateTime.MinValue;
            foreach(var obj in fbs)
            {
                if (obj.Value >= 0.005 * impactReference)
                {
                    if (c == 0) startTime = obj.Time;
                    if(c>3 && !isStartTimeRecorded)
                    {
                        isStartTimeRecorded = true;
                        opStartTime = startTime;
                    }
                    c++;
                }
                else
                {
                    if (isStartTimeRecorded && opStartTime != DateTime.MinValue)
                    {
                        DetailedOperationsResult resObj  = new DetailedOperationsResult();
                        resObj.EventType = "ROCEvent";
                        resObj.EventStartTime = opStartTime;
                        resObj.EventEndTime = obj.Time;
                        result.Add(resObj);
                    }
                    isStartTimeRecorded = false;
                    c = 0;
                }
            }
            if(isStartTimeRecorded && opStartTime!= DateTime.MinValue)
            {
                DetailedOperationsResult resObj = new DetailedOperationsResult();
                resObj.EventType = "ROCEvent";
                resObj.EventStartTime = opStartTime;
                resObj.EventEndTime = fbs[fbs.Count-1].Time;
                result.Add(resObj);
                
            }

            return result;
        }

        public static (int, int) StartEndIndex(DateTime stDate, DateTime endDate, List<(DateTime Time, double Value)> firstInstrumentData)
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

        public  (double, List<DateTime>, List<DateTime>, List<double>, List<double>, double, double) ImpactMagnitudeCalculation(Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<string> effectedFlowMeters, DateTime opStDate,   int propSeconds, DateTime opEndDate, List<string> supplyInstruments, DynamicCorrelationResult opObj, List<DetailedOperationsResult> detailedOps)
        {
            ////int records = avgPeriodInSeconds / historicalFrequencyInSeconds;
            double impactMagnitude = 0.0;
            List<DateTime> preWindowDatesRes = new List<DateTime>();
            List<DateTime> postWindowDatesRes = new List<DateTime>();
            List<double> preWindowListRes = new List<double>();
            List<double> postWindowListRes = new List<double>();
            double preMedianRes = 0.0, postMedianRes = 0.0;
           
            try
            {
                DateTime startTime= opObj.EventStartTime.AddSeconds(-propSeconds);
                DateTime endTime= opObj.EventEndTime.AddSeconds(propSeconds);
                string effectedFlowmeter = "";
                foreach(string flowMeter in effectedFlowMeters)
                {
                    var instrumentData= valueDataCache[flowMeter];
                    var filteredData= instrumentData.Where(x=>x.Time>= opObj.EventStartTime && x.Time<= opObj.EventEndTime).ToList();
                    double mxMagnitude = 0.0;

                    var value1 = instrumentData.Where(x => x.Time >= startTime).OrderBy(x => x.Time).Select(x => x.Value).FirstOrDefault();
                    var value2 = instrumentData.Where(x => x.Time <= endTime).OrderByDescending(x => x.Time).Select(x => x.Value).FirstOrDefault();
                    mxMagnitude = filteredData.Select(d => Math.Max( Math.Abs(d.Value - value1),Math.Abs(d.Value - value2))).Max();
                    if (mxMagnitude > impactMagnitude)
                    {
                        impactMagnitude = mxMagnitude;
                        effectedFlowmeter = flowMeter;
                    }
                }
                ////var obj = detailedOps.FirstOrDefault(x => x.Id == opObj.EventId);
                ////if (obj != null) {
                ////    if (supplyInstruments.Contains(effectedFlowmeter)) obj.EffectedSupplyMeters.Add(effectedFlowmeter);
                ////    else obj.EffectedDeliveryMeters.Add(effectedFlowmeter);
                ////}
                
                ////opObj.EffectedMeters.Add(effectedFlowmeter);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);
        }


    }
}
