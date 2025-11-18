using Domain.AnalysisEntities.FB;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class ThresholdCalculator
    {
        public ThresholdCalculator() { }
        public ThresholdResult CalculateInitialThreshold(List<(DateTime Time, double Value)> dataPoints, FlowRocDetectionConfiguration settings)
        {
            if (dataPoints == null || dataPoints.Count == 0)
            {
                throw new ArgumentException("Data points list cannot be null or empty.", nameof(dataPoints));
            }


            // Extract first 1 hour of data as buffer
            ////var bufferStartTime = dataPoints.First().Time;
            ////var bufferEndTime = bufferStartTime.AddHours(1);
            var bufferData = dataPoints;

            if (bufferData.Count < 2)
            {
                throw new InvalidOperationException("Insufficient buffer data for threshold calculation.");
            }



            // Detect segments
            var segments = DetectSegments(bufferData, settings);

            double steadyStateTrueValue;
            List<(DateTime Time, double Value)> validSegmentData;

            if (segments.Count == 0)
            {
                // Scenario C: No segments found, use entire buffer data
                steadyStateTrueValue = bufferData.Average(dp => dp.Value);
                validSegmentData = bufferData;
            }
            else
            {
                // Calculate segment averages
                var segmentAverages = CalculateSegmentAverages(segments, bufferData, settings);

                // Determine steady-state true value
                if (AllSegmentsMatch(segmentAverages, settings.SegmentMatchPercentage))
                {
                    // Scenario A: All segment averages match within threshold
                    steadyStateTrueValue = segmentAverages.Average();

                }
                else
                {
                    // Scenario B: Use last segment's average
                    steadyStateTrueValue = segmentAverages.Last();

                }

                if (steadyStateTrueValue <= 0)
                {
                    return new ThresholdResult
                    {
                        LowerThreshold = 0,
                        UpperThreshold = 0,
                        SteadyStateTrueValue = 0,
                        AverageTrueErrorPercentage = 0
                    };
                }

                // Collect all data points from valid segments
                validSegmentData = segments
                    .SelectMany(s => bufferData.Where(dp => dp.Time >= s.StartTime && dp.Time <= s.EndTime))
                    .ToList();
            }

            // Calculate error percentages
            var errorPercentages = validSegmentData
                .Select(dp => Math.Abs((Math.Abs(dp.Value / steadyStateTrueValue) - 1) * 100))
                .ToList();

            var averageTrueErrorPercentage = errorPercentages.Average();
            /// _logger.LogInformation("Average true error percentage = {Value}", averageTrueErrorPercentage);

            // Calculate threshold range
            var thresholdRange = averageTrueErrorPercentage * steadyStateTrueValue / 100;
            var lowerThreshold = steadyStateTrueValue - thresholdRange;
            var upperThreshold = steadyStateTrueValue + thresholdRange;



            return new ThresholdResult
            {
                LowerThreshold = lowerThreshold,
                UpperThreshold = upperThreshold,
                SteadyStateTrueValue = steadyStateTrueValue,
                AverageTrueErrorPercentage = averageTrueErrorPercentage
            };
        }

        /// <inheritdoc />
        public ThresholdResult CalculateDynamicThreshold(List<(DateTime Time, double Value)> dataPoints, FlowRocDetectionConfiguration settings)
        {
            if (dataPoints == null || dataPoints.Count == 0)
            {
                throw new ArgumentException("Data points list cannot be null or empty.", nameof(dataPoints));
            }


            // Calculate new steady-state value as average of post-transient window
            var steadyStateTrueValue = dataPoints.Average(dp => dp.Value);

            // Calculate error percentages
            var errorPercentages = dataPoints
                .Select(dp => Math.Abs((Math.Abs(dp.Value / steadyStateTrueValue) - 1) * 100))
                .ToList();

            var averageTrueErrorPercentage = errorPercentages.Average();

            // Calculate threshold range
            var thresholdRange = averageTrueErrorPercentage * steadyStateTrueValue / 100;
            ////var lowerThreshold = steadyStateTrueValue - thresholdRange;
            ////var upperThreshold = steadyStateTrueValue + thresholdRange;
            var lowerThreshold = steadyStateTrueValue * 0.99;
            var upperThreshold = steadyStateTrueValue * 1.01;



            return new ThresholdResult
            {
                LowerThreshold = lowerThreshold,
                UpperThreshold = upperThreshold,
                SteadyStateTrueValue = steadyStateTrueValue,
                AverageTrueErrorPercentage = averageTrueErrorPercentage
            };
        }


        private List<Segment> DetectSegments(List<(DateTime Time, double Value)> bufferData, FlowRocDetectionConfiguration settings)
        {
            var segments = new List<Segment>();
            var minimumSegmentDuration = TimeSpan.FromMinutes(settings.MinimumSegmentDurationMinutes);
            var exitWindow = TimeSpan.FromSeconds(settings.SegmentExitWindowSeconds);
            var matchPercentage = settings.SegmentMatchPercentage / 100.0;

            var i = 0;
            while (i < bufferData.Count - 1)
            {
                var segmentStart = i;
                var segmentStartTime = bufferData[segmentStart].Time;
                //// var consecutiveMatches = 0;
                var consecutiveNonMatches = 0;
                var lastMatchedValue = bufferData[segmentStart].Value;

                // Check if we can start a segment (need at least 5 minutes of data)
                var segmentEndTimeForDuration = segmentStartTime.Add(minimumSegmentDuration);
                if (bufferData.Last().Time < segmentEndTimeForDuration)
                {
                    break; // Not enough data left for a valid segment
                }

                var segmentDataPoints = new List<(DateTime Time, double Value)> { bufferData[segmentStart] };
                var j = segmentStart + 1;
                var inSegment = true;

                while (j < bufferData.Count && inSegment)
                {
                    var currentValue = bufferData[j].Value;
                    var previousValue = j > 0 ? bufferData[j - 1].Value : lastMatchedValue;

                    // Calculate percent match
                    var percentMatch = CalculatePercentMatch(currentValue, previousValue);
                    var matches = percentMatch >= matchPercentage;

                    if (matches)
                    {
                        consecutiveNonMatches = 0;
                        lastMatchedValue = currentValue;
                        segmentDataPoints.Add(bufferData[j]);
                    }
                    else
                    {
                        consecutiveNonMatches++;
                        //// consecutiveMatches = 0;

                        // Check if we've exceeded the exit window
                        if (consecutiveNonMatches * settings.TimeGapBetweenRecords >= exitWindow.TotalSeconds)
                        {
                            // End of segment

                            consecutiveNonMatches = 0;
                            inSegment = false;
                            break;
                        }
                        else
                        {
                            segmentDataPoints.Add(bufferData[j]);
                        }
                    }

                    j++;

                    // Check if we've reached minimum duration
                    if (bufferData[j - 1].Time - segmentStartTime >= minimumSegmentDuration)
                    {
                        // Valid segment found, continue until exit condition
                        // We'll end when consecutiveNonMatches exceeds exit window

                    }
                }

                if (segmentDataPoints.Count > 1 &&
                    segmentDataPoints.Last().Time - segmentStartTime >= minimumSegmentDuration)
                {
                    // Valid segment found
                    var segmentEndTime = inSegment
                        ? segmentDataPoints.Last().Time
                        : segmentDataPoints[segmentDataPoints.Count - consecutiveNonMatches - 1].Time;

                    segments.Add(new Segment
                    {
                        StartTime = segmentStartTime,
                        EndTime = segmentEndTime,
                        DataPoints = segmentDataPoints.Where(dp => dp.Time <= segmentEndTime).ToList()
                    });


                }

                // Move to next potential segment start
                i = j;
            }

            return segments;
        }

        private double CalculatePercentMatch(double value1, double value2)
        {
            if (value1 == 0 && value2 == 0) return 1.0;
            if (value2 == 0) return 0.0;

            var ratio = Math.Min(value1, value2) / Math.Max(value1, value2);
            return ratio;
        }

        private List<double> CalculateSegmentAverages(
            List<Segment> segments,
            List<(DateTime Time, double Value)> bufferData,
            FlowRocDetectionConfiguration settings)
        {
            var segmentAverages = new List<double>();
            var matchPercentage = settings.SegmentMatchPercentage / 100.0;

            foreach (var segment in segments)
            {
                var adjustedValues = new List<double>();
                double? lastMatchedValue = null;

                foreach (var dp in segment.DataPoints.OrderBy(dp => dp.Time))
                {
                    if (lastMatchedValue.HasValue)
                    {
                        var percentMatch = CalculatePercentMatch(dp.Value, lastMatchedValue.Value);
                        if (percentMatch >= matchPercentage)
                        {
                            adjustedValues.Add(dp.Value);
                            lastMatchedValue = dp.Value;
                        }
                        else
                        {
                            // Use previous matched value
                            adjustedValues.Add(lastMatchedValue.Value);
                        }
                    }
                    else
                    {
                        adjustedValues.Add(dp.Value);
                        lastMatchedValue = dp.Value;
                    }
                }

                var segmentAverage = adjustedValues.Average();
                segmentAverages.Add(segmentAverage);
            }

            return segmentAverages;
        }

        private bool AllSegmentsMatch(List<double> segmentAverages, double matchPercentage)
        {
            if (segmentAverages.Count <= 1) return true;

            var threshold = matchPercentage / 100.0;
            var firstAverage = segmentAverages[0];

            return segmentAverages.All(avg =>
            {
                var percentMatch = CalculatePercentMatch(avg, firstAverage);
                return percentMatch >= threshold;
            });
        }
    }
}
