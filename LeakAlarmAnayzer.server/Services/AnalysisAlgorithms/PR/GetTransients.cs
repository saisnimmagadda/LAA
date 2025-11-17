using Domain.AnalysisEntities.PR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class GetTransients
    {
        public GetTransients()
        {

        }


        public static double FindMaxPercentageDifference(DateTime? operationStartTime, DateTime? operationLastDate,
                                                List<(DateTime Time, double Value)> valueDataCache, double currentValue)
        {
            var maxDifferencePercentage = 0.0;
            var valuesInRange = valueDataCache.Where(v => v.Time >= operationStartTime && v.Time <= operationLastDate).Select(v => v.Value).ToList();

            if (valuesInRange.Any())
            {
                double averageValue = valuesInRange.Average();
                double difference = Math.Abs(currentValue - averageValue);
                maxDifferencePercentage = (difference / averageValue) * 100;
            }

            return maxDifferencePercentage;
        }


        public List<GetTransientsResult> GetTransientsInfo(List<(DateTime Time, double Value)> valueData, string instrumentName, DateTime secondCycleStartTime, ref int transientId)
        {
            List<GetTransientsResult> res = new List<GetTransientsResult>();



            if (valueData == null || valueData.Count == 0) return res;

            const int movingAvgPeriod = 120; // 90 seconds / 5 seconds = 18 data points
            const int slopeWindowSize = 120; // 90-second slope window
            const double deviationThreshold = 0.0001; // 2%
            const double slopeThreshold = 0.0001; // 2% per scan threshold
            const double epsilon = 1e-9; // Small value to avoid division by zero

            ////int transientId = 1;

            List<double> movingAverages = new List<double>();
            List<DateTime> timestamps = new List<DateTime>();

            // Calculate moving averages
            for (int i = 0; i < valueData.Count; i++)
            {
                double avg;
                if (i < movingAvgPeriod - 1)
                {
                    // Simple average for first 90 seconds
                    avg = valueData.Take(i + 1).Average(v => v.Value);
                }
                else
                {
                    // Moving average for 90-second window
                    avg = valueData.Skip(i - movingAvgPeriod + 1).Take(movingAvgPeriod).Average(v => v.Value);
                }

                movingAverages.Add(avg);
                timestamps.Add(valueData[i].Time);
            }

            DateTime? actualStartTime = null;
            DateTime? actualEndTime = null;
            bool previousPositiveSign = false;
            int thresholdsCrossed = 0, thresholdsNotCrossed = 0;
            List<double> magnitudes = new List<double>();
            bool operationChanged = false;
            List<double> deviations = new List<double>();
            try
            {
                for (int i = 1; i < movingAverages.Count; i++)
                {
                    if (timestamps[i] < secondCycleStartTime) continue;
                    double currentAvg = movingAverages[i];
                    double previousAvg = movingAverages[i - 1];
                    double deviation = Math.Abs(currentAvg - previousAvg) / previousAvg;
                    deviations.Add(deviation * 100);
                    bool isPostiveSign = currentAvg > previousAvg;
                    List<double> slopeScope;


                    if (i >= slopeWindowSize - 1)
                    {
                        slopeScope = movingAverages.Skip(i - slopeWindowSize + 1).Take(slopeWindowSize).ToList();
                    }
                    else
                    {
                        slopeScope = movingAverages.Take(i + 1).ToList();
                    }
                    //// && ConfirmDeviationBySlope(slopeScope, slopeThreshold, epsilon, isPostiveSign)
                    if (deviation > deviationThreshold && ConfirmDeviationBySlope(slopeScope, slopeThreshold, epsilon, isPostiveSign))
                    {


                        if (thresholdsCrossed >= (12) && (previousPositiveSign != isPostiveSign))
                        {
                            thresholdsNotCrossed = 0;
                            operationChanged = true;
                            magnitudes.Add(FindMaxPercentageDifference(actualStartTime?.AddMinutes(-2), actualStartTime, valueData, valueData[i].Value));
                        }
                        thresholdsCrossed++;
                        if (thresholdsCrossed == (12))
                        {
                            thresholdsNotCrossed = 0;
                            actualStartTime = timestamps[i - thresholdsCrossed];
                        }
                    }
                    else if (actualStartTime != null)
                    {

                        thresholdsNotCrossed++;
                        if (thresholdsNotCrossed == (12))
                        {
                            thresholdsCrossed = 0;
                            if (!operationChanged)
                            {
                                magnitudes.Add(FindMaxPercentageDifference(actualStartTime?.AddMinutes(-2), actualStartTime, valueData, valueData[i].Value));
                            }
                            actualEndTime = timestamps[i - thresholdsNotCrossed];
                            var topTenMagnitudes = magnitudes.OrderByDescending(x => x).Take(10).ToList();
                            GetTransientsResult obj = new GetTransientsResult()
                            {
                                Id = transientId,
                                InstrumentName = instrumentName,
                                TransientStartTime = actualStartTime,
                                TransientEndTime = actualEndTime,
                                HighMagnitudes = topTenMagnitudes,
                            };
                            transientId = transientId + 1;
                            res.Add(obj);
                            actualStartTime = null;
                            operationChanged = false;

                            magnitudes = new List<double>();
                        }
                    }

                    if (i == movingAverages.Count - 1 && actualStartTime != null)
                    {
                        magnitudes.Add(FindMaxPercentageDifference(actualStartTime?.AddMinutes(-2), actualStartTime, valueData, valueData[i].Value));
                        var topTenMagnitudes = magnitudes.OrderByDescending(x => x).Take(10).ToList();
                        GetTransientsResult obj = new GetTransientsResult()
                        {
                            Id = transientId,
                            InstrumentName = instrumentName,
                            TransientStartTime = actualStartTime,
                            TransientEndTime = timestamps[i],
                            HighMagnitudes = topTenMagnitudes,
                        };
                        transientId = transientId + 1;
                        res.Add(obj);

                    }


                    previousPositiveSign = currentAvg > previousAvg;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }

            return res;
        }



        private static bool ConfirmDeviationBySlope(List<double> slopeBuffer, double threshold, double epsilon, bool expectedPositiveDeviation)
        {
            if (slopeBuffer.Count < 2) return false;

            double first = slopeBuffer[0];           // First MA in 90s window
            double last = slopeBuffer[slopeBuffer.Count - 1];  // Last MA in 90s window

            double delta = last - first;             // Total change over window
            int steps = slopeBuffer.Count - 1;      // Number of scan intervals

            double level = Math.Max(Math.Abs(last), epsilon);
            double relPerScan = Math.Abs(delta) / (level * (double)steps); // % per scan

            // Check if slope magnitude exceeds threshold
            if (relPerScan <= threshold) return false;

            // Check if slope sign matches expected deviation sign
            bool actualPositiveSlope = delta > 0;
            return actualPositiveSlope == expectedPositiveDeviation;
        }
    }
}
