using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class FlowBehaviours
    {
        private readonly IConfiguration _configuration;
        private readonly ThresholdCalculator _thresholdCalculator;
        public FlowBehaviours(IConfiguration configuration, ThresholdCalculator thresholdCalculator)
        {
            _configuration = configuration;
            _thresholdCalculator = thresholdCalculator;
        }


        private static int DetectRocStart(
       List<(DateTime Time, double Value)> dataPoints,
       int startIndex,
       ThresholdResult threshold,
       FlowRocDetectionConfiguration settings, TimeSpan movingAverageWindow)
        {
            var consecutiveBreaches = 0;
            var firstBreachIndex = -1;
            try
            {
                for (var i = startIndex; i < dataPoints.Count; i++)
                {

                    var windowStart = dataPoints[i].Time - movingAverageWindow;
                    var windowData = dataPoints
                        .Where(dp => dp.Time > windowStart && dp.Time <= dataPoints[i].Time)
                        .ToList();


                    var value = dataPoints[i].Value;
                    ////var value = windowData.Average(dp => dp.Value);
                    var isOutsideThreshold = value < threshold.LowerThreshold || value > threshold.UpperThreshold;

                    if (isOutsideThreshold)
                    {
                        if (consecutiveBreaches == 0)
                        {
                            firstBreachIndex = i - 1;
                        }

                        consecutiveBreaches++;

                        if (consecutiveBreaches >= settings.ConsecutiveSamplesForROCStart)
                        {
                            return firstBreachIndex;
                        }
                    }
                    else
                    {
                        consecutiveBreaches = 0;
                        firstBreachIndex = -1;
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);

            }



            return -1;
        }

        private static int DetectRocEndNew(
            List<(DateTime Time, double Value)> dataPoints,
            int rocStartIndex,
            ThresholdResult threshold,
            FlowRocDetectionConfiguration settings,
            TimeSpan movingAverageWindow)
        {
            var consecutiveWithinThreshold = 0;
            var consecutiveOutofThreshold = 0;

            var firstWithinThresholdIndex = -1;

            var matchCount = 0;
            var firstMatchIndex = -1;
            double prevAvg = -1;
            bool firstElement = true;
            // Moving average tracking
            //// var movingAverages = new List<(DateTime Time, double Average)>();

            for (var i = rocStartIndex + settings.ConsecutiveSamplesForROCStart; i < dataPoints.Count; i++)
            {
                var windowStart = dataPoints[i].Time - movingAverageWindow;
                var windowData = dataPoints
                    .Where(dp => dp.Time > windowStart && dp.Time <= dataPoints[i].Time)
                    .ToList();
                ////var value = dataPoints[i].Value;
                var value = windowData.Average(dp => dp.Value);
                var isWithinThreshold = value >= threshold.LowerThreshold && value <= threshold.UpperThreshold;

                // Exit Condition 1: 6 consecutive samples within threshold
                if (isWithinThreshold)
                {
                    if (consecutiveWithinThreshold == 0)
                    {
                        firstWithinThresholdIndex = i;
                    }

                    consecutiveWithinThreshold++;

                    if (consecutiveWithinThreshold >= settings.ConsecutiveSamplesForROCEnd && firstWithinThresholdIndex != -1)
                    {
                        return firstWithinThresholdIndex;
                    }
                }
                else
                {

                    consecutiveOutofThreshold++;
                    if (consecutiveWithinThreshold >= settings.ConsecutiveSamplesForROCEnd && firstWithinThresholdIndex != -1)
                    {
                        return firstWithinThresholdIndex;
                    }
                    consecutiveWithinThreshold = 0;
                    firstWithinThresholdIndex = -1;
                }

                //// Exit Condition2
                if (firstElement)
                {
                    firstElement = false;
                    prevAvg = value;
                    continue;
                }
                var percentMatch = CalculatePercentMatch(dataPoints[i].Value, prevAvg);
                var matchThreshold = settings.MovingAverageMatchPercentage / 100.0;
                if (percentMatch >= matchThreshold)
                {
                    if (firstMatchIndex == -1) firstMatchIndex = i;
                    matchCount++;

                    if (matchCount >= settings.ConsecutiveSamplesForROCEnd && firstMatchIndex != -1)
                    {
                        return firstMatchIndex;
                    }
                }
                else
                {
                    if (matchCount >= settings.ConsecutiveSamplesForROCEnd && firstMatchIndex != -1)
                    {
                        return firstMatchIndex;
                    }

                    matchCount = 0;
                    firstMatchIndex = -1;
                }

                prevAvg = value;

                if (i == dataPoints.Count - 1)
                {
                    return i;
                }



                ////// Exit Condition 2: check if the next 6 minutes are stable
                ////if (IsWindowStable(
                ////        dataPoints,
                ////        i,
                ////        TimeSpan.FromMinutes(2),
                ////        settings.MovingAverageMatchPercentage / 100.0))
                ////{
                ////    return i;
                ////}

                if (i == dataPoints.Count - 1)
                {
                    return i;
                }
            }

            return -1;
        }

        private static double CalculatePercentMatch(double value1, double value2)
        {
            if (value1 == 0 && value2 == 0) return 1.0;
            if (value2 == 0) return 0.0;

            var ratio = Math.Min(value1, value2) / Math.Max(value1, value2);
            return ratio;
        }

        private static List<(DateTime Time, double Value)> GetPostTransientWindow(
            List<(DateTime Time, double Value)> dataPoints,
            int transientEndIndex)
        {
            var postTransientStartIndex = transientEndIndex + 1;
            if (postTransientStartIndex >= dataPoints.Count)
            {
                return new List<(DateTime Time, double Value)>();
            }

            var windowStartTime = dataPoints[postTransientStartIndex].Time;
            var windowEndTime = windowStartTime.AddMinutes(2);//5 min

            var windowData = dataPoints
                .Where(dp => dp.Time >= windowStartTime && dp.Time <= windowEndTime)
                .ToList();

            return windowData;
        }

        public (List<DetailedOperationsResult>, List<FlowRocResult>) GetFlowBehaviors(Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, List<string> supplyMeters, List<string> deliveryMeters, List<InstrumentConnectionEvent> connectionEvents, DateTime secondCycleStartTime)
        {
            List<DetailedOperationsResult> result = new List<DetailedOperationsResult>();
            List<FlowRocResult> flowRocs= new List<FlowRocResult>();

            try
            {
                var configSection = _configuration.GetSection("FlowRocDetectionConfiguration");
                var settings = new FlowRocDetectionConfiguration();
                configSection.Bind(settings);
                foreach (var instrument in supplyMeters)
                {
                    var dataPoints = valueDataCache[instrument];
                    var bufferStartTime = dataPoints.First().Time;
                    var bufferEndTime = bufferStartTime.AddHours(1);
                    var bufferData = dataPoints
                        .Where(dp => dp.Time >= bufferStartTime && dp.Time < bufferEndTime)
                        .ToList();
                    var currentThreshold = _thresholdCalculator.CalculateInitialThreshold(bufferData, settings);
                    var movingAverageWindow = TimeSpan.FromMinutes(settings.MovingAverageWindowMinutes);


                    var i = 0;
                    while (i < dataPoints.Count)
                    {

                        // Check for ROC start
                        var rocStartIndex = DetectRocStart(dataPoints, i, currentThreshold, settings, movingAverageWindow);

                        if (rocStartIndex == -1)
                        {
                            i++;
                            continue;
                        }

                        ////_logger.LogInformation("ROC start detected at index {Index}, time {Time}",
                        ////    rocStartIndex, dataPoints[rocStartIndex].Time);

                        // Detect ROC end
                        var rocEndIndex = DetectRocEndNew(
                            dataPoints,
                            rocStartIndex,
                            currentThreshold,
                            settings,
                            movingAverageWindow);

                        if (rocEndIndex == -1)
                        {
                            i = rocStartIndex + 1;
                            continue;
                        }
                        
                        if(dataPoints[rocStartIndex].Time > secondCycleStartTime)
                        {
                            DetailedOperationsResult resObj = new DetailedOperationsResult();
                            resObj.EventType = "ROC in Flow";
                            resObj.EventStartTime = dataPoints[rocStartIndex].Time;
                            resObj.EventEndTime = dataPoints[rocEndIndex].Time;
                            resObj.EffectedSupplyMeters = new List<string>() { instrument };
                            result.Add(resObj);

                            FlowRocResult flowObj = new FlowRocResult();
                            flowObj.InstrumentName = instrument;
                            flowObj.EventStartTime = dataPoints[rocStartIndex].Time;
                            flowObj.EventEndTime = dataPoints[rocEndIndex].Time;
                            flowObj.SteadyStateTrueValue = currentThreshold.SteadyStateTrueValue;
                            flowRocs.Add(flowObj);
                        }
                        

                        // Calculate dynamic threshold after transient
                        if (rocEndIndex + 24 < dataPoints.Count)
                        {
                            var postTransientWindow = GetPostTransientWindow(
                                dataPoints,
                                rocEndIndex);

                            if (postTransientWindow.Count > 0)
                            {
                                currentThreshold = _thresholdCalculator.CalculateDynamicThreshold(
                                    postTransientWindow,
                                    settings);


                            }
                        }

                        i = rocEndIndex + 24;
                    }

                }

                foreach (var instrument in deliveryMeters)
                {
                    var dataPoints = valueDataCache[instrument];
                    var bufferStartTime = dataPoints.First().Time;
                    var bufferEndTime = bufferStartTime.AddHours(1);
                    var bufferData = dataPoints
                        .Where(dp => dp.Time >= bufferStartTime && dp.Time < bufferEndTime)
                        .ToList();
                    var currentThreshold = _thresholdCalculator.CalculateInitialThreshold(bufferData, settings);
                    var movingAverageWindow = TimeSpan.FromMinutes(settings.MovingAverageWindowMinutes);


                    var i = 0;
                    while (i < dataPoints.Count)
                    {

                        // Check for ROC start
                        var rocStartIndex = DetectRocStart(dataPoints, i, currentThreshold, settings, movingAverageWindow);

                        if (rocStartIndex == -1)
                        {
                            i++;
                            continue;
                        }

                        ////_logger.LogInformation("ROC start detected at index {Index}, time {Time}",
                        ////    rocStartIndex, dataPoints[rocStartIndex].Time);

                        // Detect ROC end
                        var rocEndIndex = DetectRocEndNew(
                            dataPoints,
                            rocStartIndex,
                            currentThreshold,
                            settings,
                            movingAverageWindow);

                        if (rocEndIndex == -1)
                        {
                            i = rocStartIndex + 1;
                            continue;
                        }


                        if (dataPoints[rocStartIndex].Time > secondCycleStartTime)
                        {
                            DetailedOperationsResult resObj = new DetailedOperationsResult();
                            resObj.EventType = "ROC in Flow";
                            resObj.EventStartTime = dataPoints[rocStartIndex].Time;
                            resObj.EventEndTime = dataPoints[rocEndIndex].Time;
                            resObj.EffectedDeliveryMeters = new List<string>() { instrument };
                            result.Add(resObj);

                            FlowRocResult flowObj = new FlowRocResult();
                            flowObj.InstrumentName = instrument;
                            flowObj.EventStartTime = dataPoints[rocStartIndex].Time;
                            flowObj.EventEndTime = dataPoints[rocEndIndex].Time;
                            flowObj.SteadyStateTrueValue = currentThreshold.SteadyStateTrueValue;
                            flowRocs.Add(flowObj);
                        }
                        
                        // Calculate dynamic threshold after transient
                        if (rocEndIndex + 24 < dataPoints.Count)
                        {
                            var postTransientWindow = GetPostTransientWindow(
                                dataPoints,
                                rocEndIndex);

                            if (postTransientWindow.Count > 0)
                            {
                                currentThreshold = _thresholdCalculator.CalculateDynamicThreshold(
                                    postTransientWindow,
                                    settings);


                            }
                        }

                        i = rocEndIndex + 24;
                    }

                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex);
            }

            return (result, flowRocs);
        }


    }
}
