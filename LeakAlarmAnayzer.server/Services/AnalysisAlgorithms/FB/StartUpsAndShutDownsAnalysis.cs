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
    public class StartUpsAndShutDownsAnalysis
    {
        private readonly IConfiguration _configuration;
        private readonly CommonOperations _commonOperations;
        private readonly int c ;
        public StartUpsAndShutDownsAnalysis(IConfiguration configuration, CommonOperations commonOperations)
        {
            c = 0;
            _configuration = configuration;
            _commonOperations = commonOperations;
        }
        private static List<(DateTime Time, double Value)> GetValueData(string instrument, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache)
        {
            return _valueDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, double Value)>();
        }
        public static bool IsConnected(List<List<(string name, string type)>> allPaths, DateTime timestamp, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache)
        {
            bool isConnected = false;
            foreach (List<(string name, string type)> path in allPaths)
            {
                bool validPath = true;
                foreach ((string name, string type) in path)
                {
                    //Use cached data instead of reading file - valves are treated as instruments
                    if (type != "1") continue;
                    var valveData = GetValueData(name, _valueDataCache);

                    // Find the value at the specific timestamp
                    var valveValue = valveData.FirstOrDefault(v => v.Time == timestamp);

                    if (valveValue.Value >= 1) // Valve is closed (1 = closed, 0 = open)
                    {
                        validPath = false;
                        break;
                    }

                }
                if (validPath)
                {
                    return true;
                }
            }

            return isConnected;
        }
        public StartUpAndShutDownAnalysisResult StartUpAndShutDowns(List<string> supplyMeters, List<string> deliveryMeters, MultiDiGraph graph,   DataTable devices, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache, List<DateTime> instrumentsLocalTimes)
        {
            StartUpAndShutDownAnalysisResult res= new StartUpAndShutDownAnalysisResult();
            Dictionary<DateTime, int> n_connected = new Dictionary<DateTime, int>();
            List<InstrumentConnectionEvent> connectionEvents = new List<InstrumentConnectionEvent>();
            Dictionary<string, List<DateTime>> instrumentStartUps = new Dictionary<string, List<DateTime>>();
            Dictionary<string, List<DateTime>> instrumentShutDowns = new Dictionary<string, List<DateTime>>();
            Dictionary<string, List<List<(string name, string type)>>> instrumentPaths = new Dictionary<string, List<List<(string name, string type)>>>();
            try
            {
                double minVal = Convert.ToDouble(_configuration["MinValueAtConnection"]);
                int minShuDownMinutes = int.Parse(_configuration["MinimumShutDownMinutes"]!);
                int minStartUpMinutes = int.Parse(_configuration["MinimumStartUpMinutes"]!);
                foreach (string instrument in supplyMeters.Concat(deliveryMeters))
                {
                    bool isShutDownDetected = true, isStartUpDetected = true;
                    bool isSupplyInstrument = supplyMeters.Contains(instrument);
                    List<List<(string name, string type)>> allDevicesInPath;
                    if (isSupplyInstrument)
                    {
                        allDevicesInPath = _commonOperations.GetAllPathsToLeg(graph, instrument, devices, "device");
                    }
                    else
                    {
                        allDevicesInPath = _commonOperations.GetAllPathsToLegReverse(graph, instrument, devices, "device");
                    }
                    instrumentPaths[instrument] = allDevicesInPath;
                    // Use cached data instead of reading file
                    var valueData = GetValueData(instrument, _valueDataCache);

                    int shutDownSeconds = 0, startUpSeconds = 0;

                    DateTime previousValue = DateTime.MinValue, previousShutDownValue = DateTime.MinValue;

                  

                    for (int i = valueData.Count - 1; i >= 0; i--)
                    {
                        var (currentTime, value) = valueData[i];
                        bool isConnected = IsConnected(allDevicesInPath, currentTime, _valueDataCache);
                        if (isConnected)
                        {

                            if (value > minVal)
                            {
                                n_connected[currentTime] = (n_connected.ContainsKey(currentTime) ? n_connected[currentTime] : 0) + 1;

                                // Record connection event
                                var connectionEvent = new InstrumentConnectionEvent
                                {
                                    Timestamp = currentTime,
                                    InstrumentName = instrument,
                                    Status = "Connected",
                                    IsConnected = true,
                                    IsSupply = isSupplyInstrument,
                                };
                                connectionEvents.Add(connectionEvent);

                                previousValue = currentTime;
                                startUpSeconds += 5;
                                if (isStartUpDetected && (shutDownSeconds >= 30 || (shutDownSeconds / 60) >= minShuDownMinutes)) //5 min for shutdownTime
                                {
                                    if (!instrumentShutDowns.TryGetValue(instrument, out var shutdownList))
                                    {
                                        shutdownList = new List<DateTime>();
                                        instrumentShutDowns[instrument] = shutdownList;
                                    }
                                    instrumentShutDowns[instrument].Add(previousShutDownValue);
                                    isShutDownDetected = true;
                                    isStartUpDetected = false;
                                }
                                shutDownSeconds = 0;
                                continue;
                            }
                            else
                            {
                                if (isShutDownDetected && (startUpSeconds >= 30 || (startUpSeconds / 60) >= minStartUpMinutes)) // 2 min for startup time
                                {
                                    if (!instrumentStartUps.TryGetValue(instrument, out var startUpList))
                                    {
                                        startUpList = new List<DateTime>();
                                        instrumentStartUps[instrument] = startUpList;
                                    }
                                    instrumentStartUps[instrument].Add(previousValue);
                                    isStartUpDetected = true;
                                    isShutDownDetected = false;
                                }
                                startUpSeconds = 0;
                                shutDownSeconds += 5;
                                previousShutDownValue = currentTime;
                            }

                        }
                        else
                        {
                            if (isShutDownDetected && (startUpSeconds >= 30 || (startUpSeconds / 60) >= minStartUpMinutes)) // 2 min for startup time
                            {
                                if (!instrumentStartUps.TryGetValue(instrument, out var startUpList))
                                {
                                    startUpList = new List<DateTime>();
                                    instrumentStartUps[instrument] = startUpList;
                                }
                                instrumentStartUps[instrument].Add(previousValue);
                                isStartUpDetected = true;
                                isShutDownDetected = false;

                            }
                            startUpSeconds = 0;
                            shutDownSeconds += 5;
                            previousShutDownValue = currentTime;
                        }
                        ////if(i==0 && ((shutDownSeconds / 60) >= minShuDownMinutes))
                        ////{
                        ////    if (!instrumentShutDowns.TryGetValue(instrument, out var shutdownList))
                        ////    {
                        ////        shutdownList = new List<DateTime>();
                        ////        instrumentShutDowns[instrument] = shutdownList;
                        ////    }
                        ////    instrumentShutDowns[instrument].Add(previousShutDownValue);
                        ////}
                        int conns = (n_connected.ContainsKey(currentTime) ? n_connected[currentTime] : 0);
                        n_connected[currentTime] = (conns>0 ?conns : 0);

                        // Record connection event
                        var disConnectionEvent = new InstrumentConnectionEvent
                        {
                            Timestamp = currentTime,
                            InstrumentName = instrument,
                            Status = "Disconnected",
                            IsConnected = false,
                            IsSupply = isSupplyInstrument
                        };
                        connectionEvents.Add(disConnectionEvent);

                    }

                }

                /////(Dictionary<DateTime, int> n_conn, Dictionary<DateTime, int> n_discon) = NConnectedOrDisconnected(connectionEvents, instrumentsLocalTimes);


                res.N_connected = n_connected.OrderBy(kvp => kvp.Key).ToDictionary(kvp => kvp.Key, kvp => kvp.Value);
                res.ConnectionEvents = connectionEvents;
                res.InstrumentStartUps = instrumentStartUps;
                res.InstrumentShutDowns = instrumentShutDowns;
                res.InstrumentPaths = instrumentPaths;
                ////res.N_conn = n_conn;
                ////res.N_discon= n_discon;
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }
            return res;
        }

        public (Dictionary<DateTime, int>, Dictionary<DateTime, int>) NConnectedOrDisconnected( List<InstrumentConnectionEvent> connectionEvents, List<DateTime> instrumentDates)
        {
            
            Dictionary<DateTime, int> n_conn=new Dictionary<DateTime, int>();
            Dictionary<DateTime, int> n_discon =new Dictionary<DateTime, int>();
            if (c != 0) return (n_conn, n_discon);

            foreach (DateTime date in instrumentDates)
            {
                // Count connected instruments for this date
                int connectedCount = connectionEvents
                    .Count(e => e.Timestamp == date && e.IsConnected);

                // Count disconnected instruments for this date
                int disconnectedCount = connectionEvents
                    .Count(e => e.Timestamp == date && !e.IsConnected);

                // Add to dictionaries
                n_conn[date] = connectedCount;
                n_discon[date] = disconnectedCount;
            }

            return (n_conn, n_discon);
        }
    }
}
