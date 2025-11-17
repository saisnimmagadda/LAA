using Domain.AnalysisEntities.PR;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class DeviceStateTogglingNew
    {
        private readonly CommonOperations _commonOperations;
        private readonly MilePosts _milePosts;
        private readonly IConfiguration _configuration;
        private readonly int minToggleMinutes;
        public DeviceStateTogglingNew(CommonOperations commonOperations, MilePosts milePosts, IConfiguration configuration)
        {
            _commonOperations = commonOperations;
            _milePosts = milePosts;
            _configuration = configuration;
            minToggleMinutes = Convert.ToInt32(_configuration["MaxMinutesDeviceToggling"]);
        }

        public List<DeviceStateToggleResult> GetToggles(List<PumpOrValveStateDetectionResult> instrumentValveEvents, string instrumentName, bool isGood, DataTable legs, DataTable devices, MultiDiGraph graph)
        {
            List<DeviceStateToggleResult> res = new List<DeviceStateToggleResult>();

            try
            {
                List<List<(string name, string type)>> allpaths;

                allpaths = _commonOperations.GetAllPathsToLeg(graph, instrumentName, devices, "devices");
                (double milePost, string legName) = _milePosts.GetPigMilePosts(allpaths, legs, graph, false);

                DateTime prevWindowEnd = DateTime.Now;
                for (int i = 0; i < instrumentValveEvents.Count; i++)
                {
                    var currentEvent = instrumentValveEvents[i];
                    var windowStart = currentEvent.DetectedTime;
                    if (windowStart <= prevWindowEnd) continue;
                    var windowEnd = windowStart.AddMinutes(minToggleMinutes);

                    var eventsInWindow = instrumentValveEvents
                        .Where(v => v.DetectedTime >= windowStart && v.DetectedTime <= windowEnd)
                        .ToList();

                    if (eventsInWindow.Count >= Convert.ToInt32(_configuration["MinToggles"]))
                    {
                        ////var firstEvent = eventsInWindow.First();
                        ////var lastEvent = eventsInWindow.Last();

                        DeviceStateToggleResult result = new DeviceStateToggleResult()
                        {
                            InstrumentName = instrumentName,
                            IsGoodQuality = isGood,
                            ToggleStart = windowStart,
                            ToggleEnd = windowEnd,
                            LegName = legName,
                            MilePost = milePost,
                            NumberOfCycles = eventsInWindow.Count
                        };
                        if (currentEvent.IsPumpStateDetected) result.EventType = "PumpStateToggle";
                        else result.EventType = "ValveStateToggle";
                        res.Add(result);

                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }



            return res;

        }

        public List<DeviceStateToggleResult> DeviceStateTogglings(List<PumpOrValveStateDetectionResult> deviceStateEvents, List<string> instruments, DataTable sensors, DataTable legs, DataTable devices, MultiDiGraph graph)
        {
            List<DeviceStateToggleResult> res = new List<DeviceStateToggleResult>();
            try
            {
                foreach (string instrument in instruments)
                {
                    string type = sensors.AsEnumerable().Where(row => row.Field<string>("NAME") == instrument).Select(row => row.Field<string>("TYPE")).FirstOrDefault()!;
                    if (type != "20" && type != "25") continue;
                    var instrumentValveEvents = deviceStateEvents
                        .Where(v => v.InstrumentName == instrument && v.IsGoodQuality)
                        .OrderBy(v => v.DetectedTime)
                        .ToList();

                    if (instrumentValveEvents.Any()) res.AddRange(GetToggles(instrumentValveEvents, instrument, true, legs, devices, graph));


                    var instrumentValveEventsBad = deviceStateEvents
                       .Where(v => v.InstrumentName == instrument && !v.IsGoodQuality)
                       .OrderBy(v => v.DetectedTime)
                       .ToList();

                    if (instrumentValveEventsBad.Any()) res.AddRange(GetToggles(instrumentValveEventsBad, instrument, false, legs, devices, graph));


                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }

            return res;
        }
    }
}
