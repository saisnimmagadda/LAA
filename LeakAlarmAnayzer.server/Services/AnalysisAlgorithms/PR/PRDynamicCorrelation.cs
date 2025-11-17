using Domain.AnalysisEntities.FB;
using Domain.AnalysisEntities.PR;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class PRDynamicCorrelation
    {
        private readonly IConfiguration _configuration;
        private readonly CommonOperations _commonOperations;
        private readonly MilePosts _milePosts;
        readonly double waveSpeed = 0.0;
        public PRDynamicCorrelation(IConfiguration configuration, CommonOperations commonOperations, MilePosts milePosts)
        {
            _configuration = configuration;
            double bulkModulus = Convert.ToDouble(_configuration["BulkModulus"]) * 6894.76;  ///K
            double density = Convert.ToDouble(_configuration["Density"]) * 16.0185; ////Density
            waveSpeed = Math.Sqrt(bulkModulus / density);
            _commonOperations = commonOperations;
            _milePosts = milePosts;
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
        public static List<(DateTime Time, double Value)> LoadData(List<string> csvFiles)
        {
            List<(DateTime Time, double Value)> valueData =
               new List<(DateTime Time, double Value)>();

            try
            {
                // Load value data
                string fileNameValue = csvFiles.FirstOrDefault(f => f.EndsWith("VolumeBalance-VOL.csv", StringComparison.OrdinalIgnoreCase))!;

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
        public static List<(DateTime Time, double Value)> PressureWeightsAtLDS(List<DateTime> sortedTimes, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, string pressureInstrument, int systemFrequency, double Pref)
        {
            List<(DateTime Time, double Value)> pressures = new List<(DateTime Time, double Value)>();
            List<(DateTime Time, double Value)> pressuresChanges = new List<(DateTime Time, double Value)>();
            List<(DateTime Time, double Avg)> averages = new List<(DateTime Time, double Avg)>();
            try
            {
                // Get any instrument data to extract timestamps (since all instruments have same timestamps)
                var firstInstrumentData = valueDataCache[pressureInstrument];
                if (firstInstrumentData == null) return pressures;

                double prevAvg = 0.0, avg = 0.0;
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


                    // OPTIMIZED: Get timestamps from only one instrument since all have same timestamps
                    var windowTimestamps = firstInstrumentData
                        .Where(dataPoint => dataPoint.Time > windowStart && dataPoint.Time <= windowEnd)
                        .Select(dataPoint => dataPoint.Time)
                        .Distinct()
                        .OrderBy(t => t)
                        .ToList();
                    double sum = 0.0;
                    int c = 0;
                    // For each timestamp in the window, calculate sums
                    foreach (DateTime timestamp in windowTimestamps)
                    {

                        var valueAtTime = firstInstrumentData.FirstOrDefault(v => v.Time == timestamp);
                        if (valueAtTime.Time != default)
                        {
                            sum += valueAtTime.Value;
                            c++;
                        }

                    }
                    if (Math.Abs(sum) <= 0)
                    {
                        avg = 1;
                    }
                    else
                    {
                        avg = sum / c;
                    }
                    if (i == 0)
                    {

                        pressures.Add((currentTimestamp, avg));
                        pressuresChanges.Add((currentTimestamp, avg));
                    }
                    else
                    {

                        double prevChange = pressuresChanges[i - 1].Value;
                        double Pref1 = prevChange * 0.9;
                        double change = Math.Abs(avg - prevAvg);
                        if (Pref1 <= 0) Pref1 = 1;
                        double dpdt = change / systemFrequency;
                        pressuresChanges.Add((currentTimestamp, dpdt));
                        double prefDivison = dpdt / Pref1;
                        double weight = Math.Min(prefDivison, 1.2);

                        ////if (Double.IsNaN(weight))
                        ////{
                        ////    string a = "";
                        ////}

                        pressures.Add((currentTimestamp, weight));

                    }
                    averages.Add((currentTimestamp, avg));
                    prevAvg = avg;
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return pressures;

        }

        public static List<(DateTime Time, double Value)> Weights(List<DateTime> sortedDates, List<(DateTime Time, int mask)> operationMasks, List<(DateTime Time, double Value)> instantFbs)
        {
            List<(DateTime Time, double Value)> weights = new List<(DateTime Time, double Value)>();
            try
            {
                for (int i = 0; i < sortedDates.Count; i++)
                {
                    double calculatedWeight = operationMasks[i].mask * instantFbs[i].Value;
                    weights.Add((sortedDates[i], calculatedWeight));
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }


            return weights;
        }


        public static double Overlap(List<(DateTime Time, int mask)> operationMasks, List<(DateTime Time, double Value)> weights)
        {
            // Pre-allocate variables to avoid boxing/unboxing
            int maskSum = 0;  // Use long to avoid overflow for large sums
            double weightSum = 0.0;
            try
            {
                // Use for loop for maximum performance (faster than foreach)
                int maskCount = operationMasks.Count;
                for (int i = 0; i < maskCount; i++)
                {
                    maskSum += operationMasks[i].mask;
                }

                int weightCount = weights.Count;
                for (int i = 0; i < weightCount; i++)
                {
                    weightSum += weights[i].Value;
                }
            }
            catch (Exception e)
            {
                Console.WriteLine(e.Message);
            }


            // Return ratio with division by zero protection
            return maskSum > 0.0 ? weightSum / maskSum : 0.0;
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
        public static (double, List<DateTime>, List<DateTime>, List<double>, List<double>, double, double) ImpactMagnitudeCalculation(Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, string pressureInstrument, int avgPeriodInSeconds, DateTime stDate, DateTime endDate, int historicalFrequencyInSeconds, int systemSeconds)
        {
            ////int records = avgPeriodInSeconds / historicalFrequencyInSeconds;
            double impactMagnitude = 0.0;
            List<DateTime> preWindowDatesRes = new List<DateTime>();
            List<DateTime> postWindowDatesRes = new List<DateTime>();
            List<double> preWindowListRes = new List<double>();
            List<double> postWindowListRes = new List<double>();
            double preMedianRes = 0.0, postMedianRes = 0.0;
            if (endDate < stDate) stDate = endDate;
            try
            {
                int records = historicalFrequencyInSeconds / systemSeconds;
                // Get any instrument data to find timestamps
                var firstInstrumentData = valueDataCache[pressureInstrument];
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


                var instrumentData = firstInstrumentData;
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
                        preWindow[preCount++] = instrumentData[preIndex].Value;

                        preWindowDates.Add(instrumentData[preIndex].Time);
                    }
                }

                // Get post-window values
                for (int i = 1; i <= 3; i++)
                {
                    int postIndex = endIndex + (i * records);
                    if (postIndex < instrumentData.Count)
                    {
                        postWindow[postCount++] = instrumentData[postIndex].Value;

                        postWindowDates.Add(instrumentData[postIndex].Time);
                    }
                }

                // Convert to lists if needed
                List<double> preWindowList = preWindow.Take(preCount).ToList();
                List<double> postWindowList = postWindow.Take(postCount).ToList();
                double preMedian = CalculateMedian(preWindowList);
                double postMedian = CalculateMedian(postWindowList);
                double tag = Math.Abs(preMedian - postMedian);
                impactMagnitude = tag;
                preWindowDatesRes = preWindowDates;
                postWindowDatesRes = postWindowDates;
                preWindowListRes = preWindowList;
                postWindowListRes = postWindowList;
                preMedianRes = preMedian;
                postMedianRes = postMedian;

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return (impactMagnitude, preWindowDatesRes, postWindowDatesRes, preWindowListRes, postWindowListRes, preMedianRes, postMedianRes);
        }

        public (bool, List<OperationalLeakAlarmsResult>, double) GetDynamicPressureTransients(List<GetTransientsResult> transientsResults, string avgPeriod, string hisFreq, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                           DataTable legs, int systemFrequency, string csvResultsPath, DataTable sensors, MultiDiGraph graph, DateTime leakStartTime, DateTime leakEndTime, List<DateTime> ldTimes)
        {
            List<OperationalLeakAlarmsResult> operationLeaksResult = new List<OperationalLeakAlarmsResult>();

            try
            {
                //////List<(DateTime Time, double Value)> valueData = LoadData(csvFiles);
                //////List<DateTime> sortedTimes = valueData.Select(v => v.Time).OrderBy(t => t).ToList();
                List<DateTime> sortedTimes = ldTimes;
                int avgPeriodInSeconds = GetSeconds(avgPeriod);
                int histPeriodInSeconds = GetSeconds(hisFreq);
                double midOfVbs = MidOfVBS(legs);

                List<(int Id, double OverLap, double Normalize, double Causality)> causalityScores = new List<(int, double, double, double)>();
                List<double> normalizeList = new List<double>();
                List<double> overLapList = new List<double>();
                foreach (var transient in transientsResults)
                {
                    ////DateTime opStartTime =(DateTime) transient.TransientStartTime!;
                    ////DateTime opEndTime =(DateTime) transient.TransientEndTime!;

                    List<List<(string name, string type)>> allpaths;

                    allpaths = _commonOperations.GetAllPathsToLeg(graph, transient.InstrumentName, sensors, "sensor");
                    (double milePost, string legName) = _milePosts.GetPigMilePosts(allpaths, legs, graph, false);
                    double lm = Math.Abs(midOfVbs - milePost);
                    double propagationDelay = ((lm * 1.609) * 1000) / waveSpeed;
                    double vbmaMemoryTime = Convert.ToDouble(_configuration["MemoryFactory"]) * avgPeriodInSeconds;
                    int vbmamt = (int)Math.Round(vbmaMemoryTime);

                    int propSeconds = (int)Math.Round(propagationDelay);

                    DateTime eventStartTime = (DateTime)transient.TransientStartTime!;
                    DateTime eventEndTime = (DateTime)transient.TransientEndTime!;

                    DateTime dailatedStartTime = eventStartTime.AddSeconds(-propSeconds);
                    DateTime daulatedEndTime = eventEndTime.AddSeconds(propSeconds + vbmamt);
                    DateTime averageStart = leakStartTime.AddSeconds(-avgPeriodInSeconds * 1.5);
                    if (daulatedEndTime < averageStart) continue;

                    List<(DateTime Time, int mask)> operationMasks = Masking(sortedTimes, dailatedStartTime, daulatedEndTime, averageStart, leakEndTime);


                    DateTime impactEndDate = eventStartTime.AddSeconds(propSeconds);
                    if (impactEndDate > (leakEndTime.AddSeconds(-histPeriodInSeconds * 3)))
                    {
                        impactEndDate = leakEndTime.AddSeconds(-histPeriodInSeconds * 3);
                    }
                    var (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes) = ImpactMagnitudeCalculation(valueDataCache, transient.InstrumentName, avgPeriodInSeconds, eventStartTime, impactEndDate, histPeriodInSeconds, systemFrequency);


                    var prReferenceMAXNS = sensors.AsEnumerable().Where(row => row.Field<string>("NAME") == transient.InstrumentName && row.Field<string>("TYPE") == "1").Select(row => row.Field<string>("MXSN")).FirstOrDefault();
                    double prReference = 0.5 * Convert.ToDouble(prReferenceMAXNS);
                    var pressuresAtLDSTimes = PressureWeightsAtLDS(sortedTimes, valueDataCache, transient.InstrumentName, histPeriodInSeconds, prReference);
                    List<(DateTime Time, double Value)> weights = Weights(sortedTimes, operationMasks, pressuresAtLDSTimes);
                    double overlap = Overlap(operationMasks, weights);
                    overLapList.Add(overlap);

                    double normailize = Math.Min((imapctMagnitude / prReference), 1.2);
                    normalizeList.Add(normailize);

                    double causality = overlap * normailize;
                    var tup = (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes);

                    SaveImpactMagnitudeResultsToCsv(tup, $"MagnitudeCalculations_PR_TransientId {transient.Id} ", csvResultsPath);
                    SaveInstantFbsToCsv(pressuresAtLDSTimes, operationMasks, weights, $"OverLap Parameters PR_Result_TransientId {transient.Id}", csvResultsPath);
                    causalityScores.Add((transient.Id, overlap, normailize, causality));

                    OperationalLeakAlarmsResult obj = new OperationalLeakAlarmsResult()
                    {
                        OperationId = transient.Id,
                        EventType = "Pressure Transient/s",
                        EventMilePost = milePost,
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
                        CausalityScore = causality,

                    };
                    transient.MilePost = milePost;
                    transient.LegName = legName;
                    ////operation.EffectedPressure = transient.InstrumentName;
                    operationLeaksResult.Add(obj);

                }

                // Sort causalityScores in descending order by causality value
                causalityScores = causalityScores.OrderByDescending(x => x.Causality).ToList();
                operationLeaksResult = operationLeaksResult.OrderByDescending(o => o.CausalityScore).ToList();

                // Calculate causalitySum
                double causalitySum = causalityScores.Sum(x => x.Causality);

                bool isOperation = false;
                if (causalitySum >= 0.3) isOperation = true;
                ////if (operationsCorrelations.Count > 0)
                ////{
                ////    SaveOperationsCorrelations(operationsCorrelations, "Operation Correlations", csvResultsPath);
                ////}
                return (isOperation, operationLeaksResult, causalitySum);

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            return (false, operationLeaksResult, 0.0);
        }

        public (bool, List<OperationalLeakAlarmsResult>, double) GetDynamicCorrelations(List<OperationsCorrelationResults> operationsCorrelations, List<GetTransientsResult> transientsResults, string avgPeriod, string hisFreq, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                           DataTable legs, int systemFrequency, string csvResultsPath, DataTable sensors, MultiDiGraph graph, DateTime leakStartTime, DateTime leakEndTime, List<DateTime>ldTimes)
        {
            if (operationsCorrelations.Count == 0)
            {
                return GetDynamicPressureTransients(transientsResults, avgPeriod, hisFreq, valueDataCache, legs, systemFrequency, csvResultsPath, sensors, graph, leakStartTime, leakEndTime, ldTimes);
            }
            List<OperationalLeakAlarmsResult> operationLeaksResult = new List<OperationalLeakAlarmsResult>();
            try
            {
                ////List<(DateTime Time, double Value)> valueData = LoadData(csvFiles);
                ////List<DateTime> sortedTimes = valueData.Select(v => v.Time).OrderBy(t => t).ToList();
                List<DateTime> sortedTimes = ldTimes;
                int avgPeriodInSeconds = GetSeconds(avgPeriod);
                int histPeriodInSeconds = GetSeconds(hisFreq);
                double midOfVbs = MidOfVBS(legs);

                List<(int Id, double OverLap, double Normalize, double Causality)> causalityScores = new List<(int, double, double, double)>();
                List<double> normalizeList = new List<double>();
                List<double> overLapList = new List<double>();

                foreach (var operation in operationsCorrelations)
                {
                    DateTime opStartTime = operation.EventStartTime;
                    DateTime opEndTime = operation.EventEndTime;

                    bool isdeviceState = opStartTime == opEndTime;
                    // Find transients where operation time range falls within transient time range
                    List<GetTransientsResult> matchingTransients;
                    if (!isdeviceState)
                    {
                        matchingTransients = transientsResults.Where(transient =>
                       transient.TransientStartTime.HasValue &&
                       transient.TransientEndTime.HasValue &&
                       Math.Abs((opStartTime - (DateTime)transient.TransientStartTime).TotalMinutes) <= 5 &&
                       Math.Abs((opEndTime - (DateTime)transient.TransientEndTime).TotalMinutes) <= 5).ToList();
                    }
                    else
                    {
                        matchingTransients = transientsResults.Where(transient =>
                       transient.TransientStartTime.HasValue &&
                       transient.TransientEndTime.HasValue &&
                       Math.Abs((opStartTime - (DateTime)transient.TransientStartTime).TotalMinutes) <= 5).ToList();
                    }


                    if (matchingTransients.Any())
                    {
                        double lm = Math.Abs(midOfVbs - operation.MilePost);
                        double propagationDelay = ((lm * 1.609) * 1000) / waveSpeed;
                        double vbmaMemoryTime = Convert.ToDouble(_configuration["MemoryFactory"]) * avgPeriodInSeconds;
                        int vbmamt = (int)Math.Round(vbmaMemoryTime);

                        int propSeconds = (int)Math.Round(propagationDelay);



                        string instrument = "";
                        double highMagnitude = 0.0;
                        int Id = 0;
                        DateTime? transEndTime = null;
                        foreach (var transient in matchingTransients)
                        {
                            var timeDiff = Math.Abs((opStartTime - (DateTime)transient.TransientStartTime!).TotalSeconds);
                            double percentage = (timeDiff / avgPeriodInSeconds) * 100.0;
                            double magnitude = transient.HighMagnitudes.Max();

                            if (percentage <= 25)
                            {
                                if (magnitude > highMagnitude)
                                {
                                    instrument = transient.InstrumentName;
                                    highMagnitude = magnitude;
                                    Id = transient.Id;
                                    transEndTime = transient.TransientEndTime;
                                }
                            }
                            else
                            {
                                DateTime eventStartTime = operation.EventStartTime;
                                DateTime eventEndTime = operation.EventEndTime;
                                if (isdeviceState) eventEndTime = (DateTime)transient.TransientEndTime!;
                                DateTime dailatedStartTime = eventStartTime.AddSeconds(-propSeconds);
                                DateTime daulatedEndTime = eventEndTime.AddSeconds(propSeconds + vbmamt);
                                DateTime averageStart = operation.LeakStartTime.AddSeconds(-avgPeriodInSeconds * 1.5);
                                if (daulatedEndTime < averageStart) continue;
                                List<(DateTime Time, int mask)> operationMasks = Masking(sortedTimes, dailatedStartTime, daulatedEndTime, averageStart, operation.LeakEndTime);


                                DateTime impactEndDate = eventStartTime.AddSeconds(propSeconds);
                                if (impactEndDate > (operation.LeakEndTime.AddSeconds(-histPeriodInSeconds * 3)))
                                {
                                    impactEndDate = operation.LeakEndTime.AddSeconds(-histPeriodInSeconds * 3);
                                }
                                var (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes) = ImpactMagnitudeCalculation(valueDataCache, transient.InstrumentName, avgPeriodInSeconds, eventStartTime, impactEndDate, histPeriodInSeconds, systemFrequency);


                                var prReferenceMAXNS = sensors.AsEnumerable().Where(row => row.Field<string>("NAME") == instrument && row.Field<string>("TYPE") == "1").Select(row => row.Field<string>("MXSN")).FirstOrDefault();
                                double prReference = 0.5 * Convert.ToDouble(prReferenceMAXNS);
                                var pressuresAtLDSTimes = PressureWeightsAtLDS(sortedTimes, valueDataCache, transient.InstrumentName, histPeriodInSeconds, prReference);
                                List<(DateTime Time, double Value)> weights = Weights(sortedTimes, operationMasks, pressuresAtLDSTimes);
                                double overlap = Overlap(operationMasks, weights);
                                overLapList.Add(overlap);

                                double normailize = Math.Min((imapctMagnitude / prReference), 1.2);
                                normalizeList.Add(normailize);

                                double causality = overlap * normailize;
                                var tup = (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes);
                                SaveImpactMagnitudeResultsToCsv(tup, $"MagnitudeCalculations_PR_OperationId {operation.EventId} _TransientId {transient.Id}", csvResultsPath);
                                SaveInstantFbsToCsv(pressuresAtLDSTimes, operationMasks, weights, $"OverLap Parameters PR_Result_OperationId {operation.EventId} _TransientId {transient.Id}", csvResultsPath);
                                causalityScores.Add((operation.EventId, overlap, normailize, causality));

                                OperationalLeakAlarmsResult obj = new OperationalLeakAlarmsResult()
                                {
                                    OperationId = operation.EventId,
                                    EventType = operation.EventType,
                                    EventMilePost = operation.MilePost,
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
                                    CausalityScore = causality,
                                    TransientId = transient.Id,
                                };
                                ////operation.EffectedPressure = transient.InstrumentName;
                                operationLeaksResult.Add(obj);

                            }
                        }
                        if (instrument != "")
                        {

                            DateTime eventStartTime = operation.EventStartTime;
                            DateTime eventEndTime = operation.EventEndTime;
                            if (isdeviceState) eventEndTime = (DateTime)transEndTime!;
                            DateTime dailatedStartTime = eventStartTime.AddSeconds(-propSeconds);
                            DateTime daulatedEndTime = eventEndTime.AddSeconds(propSeconds + vbmamt);
                            DateTime averageStart = operation.LeakStartTime.AddSeconds(-avgPeriodInSeconds * 1.5);
                            if (daulatedEndTime < averageStart) continue;
                            List<(DateTime Time, int mask)> operationMasks = Masking(sortedTimes, dailatedStartTime, daulatedEndTime, averageStart, operation.LeakEndTime);

                            DateTime impactEndDate = eventStartTime.AddSeconds(propSeconds);
                            if (impactEndDate > (operation.LeakEndTime.AddSeconds(-histPeriodInSeconds * 3)))
                            {
                                impactEndDate = operation.LeakEndTime.AddSeconds(-histPeriodInSeconds * 3);
                            }
                            var (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes) = ImpactMagnitudeCalculation(valueDataCache, instrument, avgPeriodInSeconds, eventStartTime, impactEndDate, histPeriodInSeconds, systemFrequency);

                            var prReferenceMAXNS = sensors.AsEnumerable().Where(row => row.Field<string>("NAME") == instrument && row.Field<string>("TYPE") == "1").Select(row => row.Field<string>("MXSN")).FirstOrDefault();

                            var prReference = 0.5 * Convert.ToDouble(prReferenceMAXNS);
                            var pressuresAtLDSTimes = PressureWeightsAtLDS(sortedTimes, valueDataCache, instrument, systemFrequency, prReference);
                            List<(DateTime Time, double Value)> weights = Weights(sortedTimes, operationMasks, pressuresAtLDSTimes);
                            double overlap = Overlap(operationMasks, weights);
                            overLapList.Add(overlap);

                            double normailize = Math.Min((imapctMagnitude / prReference), 1.2);
                            normalizeList.Add(normailize);
                            double causality = overlap * normailize;
                            var tup = (imapctMagnitude, preWindowDatesRes, postWindowDatesRes, preValues, postValues, preMedianRes, postMedianRes);
                            SaveImpactMagnitudeResultsToCsv(tup, $"MagnitudeCalculations_PR_OperationId {operation.EventId} _TransientId {Id}", csvResultsPath);
                            SaveInstantFbsToCsv(pressuresAtLDSTimes, operationMasks, weights, $"OverLap Parameters PR_Result_OperationId {operation.EventId} _TransientId {Id}", csvResultsPath);
                            causalityScores.Add((operation.EventId, overlap, normailize, causality));

                            OperationalLeakAlarmsResult obj = new OperationalLeakAlarmsResult()
                            {
                                OperationId = operation.EventId,
                                EventType = operation.EventType,
                                EventMilePost = operation.MilePost,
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
                                CausalityScore = causality,
                                TransientId = Id,
                            };
                            //// operation.EffectedPressure = instrument;
                            operationLeaksResult.Add(obj);
                        }
                    }



                }

                // Sort causalityScores in descending order by causality value
                causalityScores = causalityScores.OrderByDescending(x => x.Causality).ToList();
                operationLeaksResult = operationLeaksResult.OrderByDescending(o => o.CausalityScore).ToList();

                // Calculate causalitySum
                double causalitySum = causalityScores.Sum(x => x.Causality);

                bool isOperation = false;
                if (causalitySum >= 0.3) isOperation = true;
                if (operationsCorrelations.Count > 0)
                {
                    SaveOperationsCorrelations(operationsCorrelations, "Operation Correlations", csvResultsPath);
                }
                if (operationLeaksResult.Count == 0)
                {
                    return GetDynamicPressureTransients(transientsResults, avgPeriod, hisFreq, valueDataCache, legs, systemFrequency, csvResultsPath, sensors, graph, leakStartTime, leakEndTime, ldTimes);
                }
                return (isOperation, operationLeaksResult, causalitySum);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            return (false, new List<OperationalLeakAlarmsResult>(), 0.0);
        }

        private void SaveOperationsCorrelations(List<OperationsCorrelationResults> correlations, string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns for OperationsCorrelationResults properties
                dataTable.Columns.Add("EventId", typeof(int));
                dataTable.Columns.Add("EventType", typeof(string));
                dataTable.Columns.Add("EventStartTime", typeof(DateTime));
                dataTable.Columns.Add("EventEndTime", typeof(DateTime));
                dataTable.Columns.Add("MilePost", typeof(double));
                dataTable.Columns.Add("LeakStartTime", typeof(DateTime));
                dataTable.Columns.Add("LeakEndTime", typeof(DateTime));
                dataTable.Columns.Add("LeakMilePost", typeof(double));
                //// dataTable.Columns.Add("EffectedPressure", typeof(string));

                // Add data rows
                foreach (var correlation in correlations)
                {
                    dataTable.Rows.Add(
                        correlation.EventId,
                        correlation.EventType,
                        correlation.EventStartTime,
                        correlation.EventEndTime,
                        correlation.MilePost,
                        correlation.LeakStartTime,
                        correlation.LeakEndTime,
                        correlation.LeakMilePost
                    //// correlation.EffectedPressure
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
                Console.WriteLine($"Error saving operations correlations CSV: {ex.Message}");
            }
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
                dataTable.Columns.Add("Pressure weights (Wi)", typeof(double));
                dataTable.Columns.Add("Mask Value", typeof(int));
                dataTable.Columns.Add("Weight (Wi*Mik)", typeof(double));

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
    }
}
