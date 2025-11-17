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
    public class AdvancedQualityAnalysis
    {
        private readonly CommonOperations _commonOperations;

        public readonly double minValueAtConnection;
        public readonly int minTime;
        public AdvancedQualityAnalysis(CommonOperations commonOperations, IConfiguration configuration)
        {
            _commonOperations = commonOperations;

            minValueAtConnection = Convert.ToDouble(configuration["MinValueAtConnection"]);
            minTime = int.Parse(configuration["MinimumEffectedMinutesInAdvancedQualityCheck"]!);
        }


        public AdvancedQualityAnalysisResults? IsEffectedBadly(string instrument, List<List<(string name, string type)>> paths,
                                                                      Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                                                      Dictionary<string, List<(DateTime Time, int Quality)>> qualityDataCache,
                                                                      List<InstrumentConnectionEvent> connectionEvents, Dictionary<string, List<string>> instrumentsQualities
                                                                      )
        {
            List<(DateTime Time, int Quality)> fmQuality = qualityDataCache[instrument];
            List<(DateTime Time, double Value)> fmValues = valueDataCache[instrument];
            // Find the first timestamp where quality changes from non-zero to different non-zero
            DateTime qualityChangeTimestamp = fmQuality[0].Time;

            for (int i = 1; i < fmQuality.Count; i++)
            {
                var previousQuality = fmQuality[i - 1].Quality;
                var currentQuality = fmQuality[i].Quality;

                if (currentQuality != 0 && previousQuality != currentQuality)
                {
                    qualityChangeTimestamp = fmQuality[i].Time;

                    foreach (var path in paths)
                    {
                        foreach ((string name, string type) in path)
                        {
                            if (type == "1")
                            {
                                List<(DateTime Time, int Quality)> valveQuality = qualityDataCache[name];
                                ////  List<(DateTime Time, double Value)> valveValues= valueDataCache[name];


                                // Check if instrument is disconnected at transient time
                                bool isInstrumentDisconnected = connectionEvents.Any(e =>
                                    e.InstrumentName == instrument &&
                                    e.Timestamp == qualityChangeTimestamp &&
                                    !e.IsConnected);
                                // Check if flow instrument has value > 50 at qualityChangeTimestamp using already accessed fmValues
                                bool hasValueAboveFifty = false;
                                double valueAtTransition = 0;
                                var valueAtTime = fmValues.FirstOrDefault(fv =>
                                    fv.Time == qualityChangeTimestamp);

                                if (valueAtTime.Time != default && valueAtTime.Value > minValueAtConnection)
                                {
                                    hasValueAboveFifty = true;
                                    valueAtTransition = valueAtTime.Value;
                                }

                                // Check if valve quality != 0 at transient time
                                bool isValveQualityNonZero = valveQuality.Any(vq =>
                                    vq.Time == qualityChangeTimestamp &&
                                    vq.Quality != 0);

                                if (isInstrumentDisconnected && isValveQualityNonZero && hasValueAboveFifty)
                                {
                                    // Check if same conditions persist for next 1 minute
                                    DateTime endTime = qualityChangeTimestamp.AddMinutes(minTime);

                                    // Check if instrument remains disconnected for the next minute
                                    bool instrumentStaysDisconnected = connectionEvents
                                        .Where(e => e.InstrumentName == instrument &&
                                                   e.Timestamp > qualityChangeTimestamp &&
                                                   e.Timestamp <= endTime)
                                        .All(e => !e.IsConnected);

                                    // Check if instrument values remain > 50 for the next minute using fmValues
                                    bool instrumentValuesStayAboveFifty = fmValues
                                        .Where(fv => fv.Time > qualityChangeTimestamp &&
                                                    fv.Time <= endTime)
                                        .All(fv => fv.Value > minValueAtConnection);

                                    // Check if valve quality remains != 0 for the next minute
                                    bool valveQualityStaysNonZero = valveQuality
                                        .Where(vq => vq.Time > qualityChangeTimestamp &&
                                                    vq.Time <= endTime)
                                        .All(vq => vq.Quality != 0);


                                    if (instrumentStaysDisconnected && valveQualityStaysNonZero && instrumentValuesStayAboveFifty)
                                    {
                                        // Add Advanced Quality Analysis Result and return
                                        return new AdvancedQualityAnalysisResults
                                        {
                                            InstrumentName = instrument,
                                            Quality = instrumentsQualities[instrument],
                                            EffectedByValve = name,
                                            FlowValues = new List<double>() { valueAtTransition },
                                            EffectedFlowMeters = new List<string>() { instrument }
                                        };
                                    }
                                }


                            }
                        }
                    }


                }
            }




            return null;
        }

        public AdvancedQualityAnalysisResults? IsEffectedGoodly(string valveName, Dictionary<string, List<List<(string name, string type)>>> instrumentPaths,
                                                                       Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                                                       Dictionary<string, List<(DateTime Time, int Quality)>> qualityDataCache,
                                                                       List<InstrumentConnectionEvent> connectionEvents, Dictionary<string, List<string>> instrumentsQualities

            )
        {
            try
            {
                List<string> effectedFms = new List<string>();
                List<double> flowMeterValues = new List<double>();
                // Find all flow instruments that have this valve in their paths
                List<string> instrumentsWithValve = new List<string>();
                foreach (var instrumentPath in instrumentPaths)
                {
                    string instrumentName = instrumentPath.Key;
                    var paths = instrumentPath.Value;

                    // Check if valve exists in any path of this instrument
                    bool valveInPaths = paths.Any(path =>
                        path.Any(device => device.name == valveName && device.type == "1"));

                    if (valveInPaths)
                    {
                        instrumentsWithValve.Add(instrumentName);
                    }
                }

                // Get valve quality data to find transition times
                if (!qualityDataCache.ContainsKey(valveName))
                    return null;

                List<(DateTime Time, int Quality)> valveQuality = qualityDataCache[valveName];

                // Find transition times of the valve (when quality changes)
                for (int i = 1; i < valveQuality.Count; i++)
                {
                    var previousQuality = valveQuality[i - 1].Quality;
                    var currentQuality = valveQuality[i].Quality;

                    if (currentQuality != 0 && previousQuality != currentQuality)
                    {
                        DateTime transitionTime = valveQuality[i].Time;

                        // Check each flow instrument that has this valve
                        foreach (string flowInstrument in instrumentsWithValve)
                        {
                            // Check if flow instrument is disconnected at transition time
                            ////bool isFlowInstrumentDisconnected = connectionEvents.Any(e =>
                            ////    e.InstrumentName == flowInstrument &&
                            ////    e.Timestamp == transitionTime &&
                            ////    !e.IsConnected);

                            // Check if flow instrument has good quality value > 50 at transition time
                            bool hasGoodQuality = false;
                            double valueAtTransition = 0.0;
                            if (valueDataCache.ContainsKey(flowInstrument))
                            {
                                var flowValues = valueDataCache[flowInstrument];
                                var flowQuality = qualityDataCache[flowInstrument];

                                hasGoodQuality = flowValues.Any(fv =>
                                    fv.Time == transitionTime &&
                                    fv.Value > minValueAtConnection) &&
                                flowQuality.Any(fq =>
                                    fq.Time == transitionTime &&
                                    fq.Quality == 0);
                                var valueAtTime = flowValues.FirstOrDefault(fv =>
                                    fv.Time == transitionTime);

                                valueAtTransition = valueAtTime.Value;

                            }

                            if (hasGoodQuality)
                            {
                                // Check if conditions persist for next 1 minute
                                DateTime endTime = transitionTime.AddMinutes(minTime);

                                // Check if flow instrument stays disconnected for the next minute
                                ////bool staysDisconnected = connectionEvents
                                ////    .Where(e => e.InstrumentName == flowInstrument &&
                                ////               e.Timestamp > transitionTime &&
                                ////               e.Timestamp <= endTime)
                                ////    .All(e => !e.IsConnected);

                                // Check if flow instrument maintains good quality > 50 and quality = 0 for the next minute
                                bool maintainsGoodQuality = valueDataCache[flowInstrument]
                                    .Where(fv => fv.Time > transitionTime &&
                                                fv.Time <= endTime)
                                    .All(fv => fv.Value > minValueAtConnection) &&
                                qualityDataCache[flowInstrument]
                                    .Where(fq => fq.Time > transitionTime &&
                                                fq.Time <= endTime)
                                    .All(fq => fq.Quality == 0);

                                if (maintainsGoodQuality && !effectedFms.Contains(flowInstrument))
                                {
                                    // Add to effected flow meters if not already added
                                    effectedFms.Add(flowInstrument);
                                    flowMeterValues.Add(valueAtTransition);
                                }
                            }
                        }
                    }
                }

                // Return result if there are any effected flow meters
                if (effectedFms.Count > 0)
                {
                    return new AdvancedQualityAnalysisResults
                    {
                        InstrumentName = valveName,
                        Quality = instrumentsQualities[valveName],
                        EffectedByValve = valveName,
                        ValveStateOneMinute = "Closed",
                        FlowValues = flowMeterValues,
                        EffectedFlowMeters = effectedFms
                    };
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }




            return null;
        }
        public List<string> EffectedFlowMetersInAdvancedQualityAnalysis(List<string> notGoodFlowMeters,
                                            List<string> notGoodValves,
                                            Dictionary<string, List<List<(string name, string type)>>> instrumentPaths,
                                            Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache,
                                            Dictionary<string, List<(DateTime Time, int Quality)>> qualityDataCache,
                                            List<InstrumentConnectionEvent> connectionEvents, Dictionary<string, List<string>> instrumentsQualities, string csvResultsPath
                                            )
        {
            List<string> badEffecetedFlowmeters = new List<string>();
            List<string> goodEffectedFlowmeters = new List<string>();
            try
            {
                List<AdvancedQualityAnalysisResults> advancedQualityResults = new List<AdvancedQualityAnalysisResults>();
                foreach (string instrument in notGoodFlowMeters)
                {
                    var res = IsEffectedBadly(instrument, instrumentPaths[instrument], valueDataCache, qualityDataCache, connectionEvents, instrumentsQualities);
                    if (res != null)
                    {
                        badEffecetedFlowmeters.Add(instrument);
                        advancedQualityResults.Add(res);
                    }
                }


                foreach (string instrument in notGoodValves)
                {
                    var res = IsEffectedGoodly(instrument, instrumentPaths, valueDataCache, qualityDataCache, connectionEvents, instrumentsQualities);
                    if (res != null)
                    {
                        goodEffectedFlowmeters.AddRange(res.EffectedFlowMeters);
                        advancedQualityResults.Add(res);
                    }

                }
                if (advancedQualityResults.Count > 0)
                {
                    SaveAdvancedQualityResultsToCsv(advancedQualityResults, "Advanced Quality Result", csvResultsPath);
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            List<string> allEffectedFlowmeters = new List<string>();
            allEffectedFlowmeters.AddRange(badEffecetedFlowmeters);
            allEffectedFlowmeters.AddRange(goodEffectedFlowmeters);

            ////////connection point here
            ////if (badEffecetedFlowmeters.Count > 0 || goodEffectedFlowmeters.Count > 0) return true;


            return allEffectedFlowmeters;

        }

        // Add this method to the class
        private void SaveAdvancedQualityResultsToCsv(List<AdvancedQualityAnalysisResults> results, string fileName, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns based on AdvancedQualityAnalysisResults properties
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("Quality", typeof(string));
                dataTable.Columns.Add("EffectedByValve", typeof(string));
                dataTable.Columns.Add("ValveStateOneMinute", typeof(string));
                dataTable.Columns.Add("FlowValues", typeof(string));
                dataTable.Columns.Add("EffectedFlowMeters", typeof(string));

                // Add data rows
                foreach (var result in results)
                {
                    dataTable.Rows.Add(
                        result.InstrumentName,
                        string.Join(", ", result.Quality), // Convert List<string> to comma-separated string
                        result.EffectedByValve,
                        result.ValveStateOneMinute,
                        string.Join(", ", result.FlowValues), // Convert List<double> to comma-separated string
                        string.Join(", ", result.EffectedFlowMeters) // Convert List<string> to comma-separated string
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
