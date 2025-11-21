using Domain.AnalysisEntities.PR;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class PressureBehaviours
    {
        private readonly IConfiguration _configuration;
        public PressureBehaviours(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        public List<GetTransientsResult> GetTransientsInfo(List<(DateTime Time, double Value)> data, string instrumentName, DateTime secondCycleStartTime, ref int transientId)
        {
            List<GetTransientsResult> res = new List<GetTransientsResult>();



            if (data == null || data.Count == 0) return res;


            try
            {
                var configSection = _configuration.GetSection("PressureRocDetectionConfiguration");
                var settings = new PressureRocDetectionConfiguration();
                configSection.Bind(settings);


                if (data == null || data.Count < 50)
                    return res;



                int index = 0;

                // Initialize baseline from first "EndWindow" worth of samples
                int initCount = settings.EndWindowSamples;
                ////double baseline = data.Take(initCount).Average(p => p.Value);
                ////double sigma = ComputeSigma(data, 0, initCount);
                double baseline = data[0].Value;
                double sigma = 0;
                bool inTransient = false;
                int aboveCount = 0;
                int insideCount = 0;

                DateTime? currentStart = null;

                // Baseline at the moment we enter the transient
                double transientBaseline = baseline;
                double transientSigma = sigma;

                // For new steady-state detection while in transient
                var transientWindow = new Queue<double>();

                while (index < data.Count)
                {
                    var (time, value) = data[index];
                    double deviationFromCurrentBaseline = Math.Abs(value - baseline);

                    // Adaptive thresholds using settings (for start relative to current baseline)
                    double startThreshold = Math.Max(
                        settings.RelativeStartThreshold * Math.Abs(baseline),
                        Math.Max(settings.KSigmaStart * sigma, settings.AbsoluteMinDeviation));

                    if (!inTransient)
                    {
                        // Steady-state → check transient start
                        if (deviationFromCurrentBaseline > startThreshold)
                            aboveCount++;
                        else
                            aboveCount = 0;

                        if (aboveCount >= settings.StartWindowSamples)
                        {
                            inTransient = true;
                            currentStart = time.AddSeconds(-(aboveCount - 1) * settings.SampleIntervalSeconds);
                            insideCount = 0;

                            transientBaseline = baseline;
                            transientSigma = sigma;
                            transientWindow.Clear();
                        }
                    }
                    else
                    {
                        // In transient

                        // Maintain a sliding window of last EndWindowSamples values
                        transientWindow.Enqueue(value);
                        if (transientWindow.Count > settings.EndWindowSamples)
                            transientWindow.Dequeue();

                        // ---------- End condition 1: back near original baseline ----------
                        double deviationFromTransientBaseline = Math.Abs(value - transientBaseline);

                        double endThreshold = Math.Max(
                            settings.RelativeEndThreshold * Math.Abs(transientBaseline),
                            Math.Max(settings.KSigmaEnd * transientSigma, settings.AbsoluteMinDeviation / 2.0));

                        if (deviationFromTransientBaseline < endThreshold)
                            insideCount++;
                        else
                            insideCount = 0;

                        bool endByReturnToBaseline = insideCount >= settings.EndWindowSamples;

                        // ---------- End condition 2: new steady state plateau ----------
                        bool endByNewSteady = false;
                        DateTime newSteadyStartTime = time;

                        if (
                            transientWindow.Count == settings.EndWindowSamples &&
                            IsNewSteadyState(transientWindow, settings))
                        {
                            endByNewSteady = true;
                            int firstIndexInWindow = index - (transientWindow.Count - 1);
                            newSteadyStartTime = data[firstIndexInWindow].Time;
                        }

                        // Decide if we end the transient
                        bool shouldEnd = false;
                        DateTime endTime = time;

                        if (endByReturnToBaseline)
                        {
                            int offsetSamples = insideCount - 1;
                            endTime = time.AddSeconds(-(offsetSamples * settings.SampleIntervalSeconds));
                            shouldEnd = true;
                        }

                        if (endByNewSteady)
                        {
                            if (!shouldEnd || newSteadyStartTime < endTime)
                            {
                                endTime = newSteadyStartTime;
                                shouldEnd = true;
                            }
                        }

                        if (shouldEnd && currentStart.HasValue)
                        {
                            if (currentStart.Value >= secondCycleStartTime)
                            {
                                GetTransientsResult obj = new GetTransientsResult()
                                {
                                    Id = transientId,
                                    InstrumentName = instrumentName,
                                    TransientStartTime = currentStart.Value,
                                    TransientEndTime = endTime,
                                    HighMagnitudes = new List<double>(),
                                };
                                transientId = transientId + 1;
                                res.Add(obj);
                            }




                            // Reset back to steady mode
                            inTransient = false;
                            aboveCount = 0;
                            insideCount = 0;

                            // Recompute baseline & sigma from the last steady window
                            if (endByNewSteady)
                            {
                                // Use the plateau window
                                int count = transientWindow.Count;
                                int steadyStart = Math.Max(0, index - count + 1);
                                baseline = ComputeMean(data, steadyStart, count);
                                sigma = ComputeSigma(data, steadyStart, count);
                            }
                            else
                            {
                                // Use last EndWindowSamples around current index
                                int steadyStart = Math.Max(0, index - settings.EndWindowSamples);
                                baseline = ComputeMean(data, steadyStart, settings.EndWindowSamples);
                                sigma = ComputeSigma(data, steadyStart, settings.EndWindowSamples);
                            }

                            transientWindow.Clear();
                            currentStart = null;
                        }
                    }

                    index++;
                }

                // ---------- Handle open transient at end of data ----------
                if (inTransient && currentStart.HasValue && currentStart.Value >= secondCycleStartTime)
                {
                    // No proper end detected; close it at the last timestamp
                    var lastTime = data[^1].Time;
                    DateTime startTime = currentStart.Value > secondCycleStartTime ? currentStart.Value : secondCycleStartTime;
                    GetTransientsResult obj = new GetTransientsResult()
                    {
                        Id = transientId,
                        InstrumentName = instrumentName,

                        TransientStartTime = startTime,
                        TransientEndTime = lastTime,
                        HighMagnitudes = new List<double>(),
                    };
                    transientId = transientId + 1;
                    res.Add(obj);
                }


            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }

            return res;
        }


        /// <summary>
        /// Returns true if the given window looks like a new steady state:
        /// i.e. max(value) - min(value) <= NewSteadyMaxRange.
        /// </summary>
        public static bool IsNewSteadyState(IEnumerable<double> windowValues, PressureRocDetectionConfiguration settings)
        {
            var list = windowValues.ToList();
            if (list.Count == 0) return false;



            double absA = Math.Abs(list[0]);
            double absB = Math.Abs(list[list.Count - 1]);

            // Prevent division by zero
            double denominator = Math.Max(absA, absB);

            if (denominator < double.Epsilon)
                return true; // Both are zero → perfectly close

            double diff = Math.Abs(list[0] - list[list.Count - 1]);
            double closeness = (1.0 - (diff / denominator)) * 100.0;

            // Clamp to 0–100 range
            return Math.Max(0.0, Math.Min(100.0, closeness)) >= 98.5;

        }

        private static double ComputeMean(List<(DateTime Time, double Value)> data, int start, int count)
        {
            int safeCount = Math.Min(count, data.Count - start);
            return data.Skip(start).Take(safeCount).Average(p => p.Value);
        }

        private static double ComputeSigma(List<(DateTime Time, double Value)> data, int start, int count)
        {
            int safeCount = Math.Min(count, data.Count - start);
            if (safeCount <= 1) return 0.1;

            var values = data.Skip(start).Take(safeCount).Select(p => p.Value).ToList();
            double mean = values.Average();
            double variance = values.Select(v => Math.Pow(v - mean, 2)).Sum() / safeCount;
            return Math.Sqrt(variance);
        }
    }
}
