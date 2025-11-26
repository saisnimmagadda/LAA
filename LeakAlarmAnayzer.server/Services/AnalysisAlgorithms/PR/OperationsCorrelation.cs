using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Domain.AnalysisEntities.PR;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class OperationsCorrelation
    {
        public OperationsCorrelation() { }

        public List<OperationsCorrelationResults> GetOperationsCorrelations(List<DetailedOperationsResult> detailedOperations, List<PumpOrValveStateDetectionResult> deviceStateDetections, List<ScraperDetectionResult> scraperDetections, List<DeviceStateToggleResult> deviceStateToggles, DateTime leakStartTime, DateTime leakEndTime, double leakMilePost, List<OperationsTrends> opTrends)
        {
            List<OperationsCorrelationResults> res = new List<OperationsCorrelationResults>();
            /////List<OperationsTrends> opTrends = new List<OperationsTrends>();
            try
            {
                int id = 0;
                foreach (var opEvent in detailedOperations)
                {
                    OperationsCorrelationResults obj = new OperationsCorrelationResults();
                    obj.EventId = opEvent.Id;
                    obj.EventType = opEvent.EventType;
                    obj.EventStartTime = opEvent.EventStartTime;
                    obj.EventEndTime = opEvent.EventEndTime;
                    obj.MilePost = opEvent.MilePost;
                    obj.LeakStartTime = leakStartTime;
                    obj.LeakEndTime = leakEndTime;
                    obj.LeakMilePost = leakMilePost;
                    string effFlows = "";
                    effFlows = string.Join(", ", opEvent.EffectedSupplyMeters.Concat(opEvent.EffectedDeliveryMeters));
                    obj.EffectedFlows = effFlows;
                    res.Add(obj);
                    id = id < opEvent.Id ? opEvent.Id : id;

                    OperationsTrends op = new OperationsTrends()
                    {
                        OperationName= opEvent.EventType,
                        StartTime= opEvent.EventStartTime,
                        EndTime= opEvent.EventEndTime,
                        InstrumentsInvolved= opEvent.EffectedDeliveryMeters
                    };
                    op.InstrumentsInvolved.AddRange(opEvent.EffectedSupplyMeters);
                    opTrends.Add(op);
                }
                id++;
                foreach (var deviceEvent in deviceStateDetections)
                {
                    DateTime startTime = deviceEvent.DetectedTime;
                    DateTime endTime = deviceEvent.DetectedTime;

                    bool inDetailedOperations = false;
                    foreach (var opEvent in detailedOperations)
                    {
                        var timeDiff = Math.Abs((startTime - opEvent.EventStartTime).TotalMinutes);
                        //// var timeDiffEnd= Math.Abs((endTime- opEvent.EventEndTime).TotalMinutes);
                        if (timeDiff <= 5)
                        {
                            inDetailedOperations = true;
                            break;
                        }

                    }
                    if (!inDetailedOperations)
                    {
                        OperationsCorrelationResults obj = new OperationsCorrelationResults();
                        obj.EventId = id;
                        if (deviceEvent.IsValveStateDetected) obj.EventType = "ValveStateDetected";
                        else obj.EventType = "PumpStateDetected";
                        obj.EventStartTime = startTime;
                        obj.EventEndTime = endTime;
                        obj.MilePost = deviceEvent.MilePost;
                        obj.LeakStartTime = leakStartTime;
                        obj.LeakEndTime = leakEndTime;
                        obj.LeakMilePost = leakMilePost;
                        res.Add(obj);
                        id = id + 1;

                        OperationsTrends op = new OperationsTrends()
                        {
                            OperationName = obj.EventType,
                            StartTime = startTime,
                            EndTime = endTime,
                            InstrumentsInvolved = new List<string>() { deviceEvent.InstrumentName }
                        };
                        opTrends.Add(op);
                    }
                }

                foreach (var scraperEvent in scraperDetections)
                {
                    DateTime startTime = (DateTime)scraperEvent.StartTime!;
                    DateTime endTime = (DateTime)scraperEvent.EndTime!;

                    bool inDetailedOperations = false;
                    foreach (var opEvent in detailedOperations)
                    {
                        var timeDiff = Math.Abs((startTime - opEvent.EventStartTime).TotalMinutes);
                        ////var timeDiffEnd = Math.Abs((endTime - opEvent.EventEndTime).TotalMinutes);
                        if (timeDiff <= 5)
                        {
                            inDetailedOperations = true;
                            break;
                        }

                    }
                    if (!inDetailedOperations)
                    {
                        OperationsCorrelationResults obj = new OperationsCorrelationResults();
                        obj.EventId = id;
                        if (scraperEvent.IsScraperDetected) obj.EventType = "ScrapperDetected";
                        if (scraperEvent.IsScraperLaunched) obj.EventType = "ScrapperLaunched";
                        if (scraperEvent.IsScraperRecieved) obj.EventType = "ScrapperReceived";
                        obj.EventStartTime = startTime;
                        obj.EventEndTime = endTime;
                        obj.MilePost = scraperEvent.MilePost;
                        obj.LeakStartTime = leakStartTime;
                        obj.LeakEndTime = leakEndTime;
                        obj.LeakMilePost = leakMilePost;
                        res.Add(obj);
                        id = id + 1;

                        OperationsTrends op = new OperationsTrends()
                        {
                            OperationName = obj.EventType,
                            StartTime = startTime,
                            EndTime = endTime,
                            InstrumentsInvolved = new List<string>() { scraperEvent.InstrumentName }
                        };
                        opTrends.Add(op);
                    }
                }
                foreach (var toggleEvent in deviceStateToggles)
                {
                    DateTime startTime = toggleEvent.ToggleStart;
                    DateTime endTime = toggleEvent.ToggleEnd;

                    bool inDetailedOperations = false;
                    foreach (var opEvent in detailedOperations)
                    {
                        var timeDiffStart = Math.Abs((startTime - opEvent.EventStartTime).TotalMinutes);
                        var timeDiffEnd = Math.Abs((endTime - opEvent.EventEndTime).TotalMinutes);
                        if (timeDiffStart <= 5 && timeDiffEnd <= 5)
                        {
                            inDetailedOperations = true;
                            break;
                        }

                    }
                    if (!inDetailedOperations)
                    {
                        OperationsCorrelationResults obj = new OperationsCorrelationResults();
                        obj.EventId = id;
                        obj.EventType = toggleEvent.EventType;
                        obj.EventStartTime = startTime;
                        obj.EventEndTime = endTime;
                        obj.MilePost = toggleEvent.MilePost;
                        obj.LeakStartTime = leakStartTime;
                        obj.LeakEndTime = leakEndTime;
                        obj.LeakMilePost = leakMilePost;
                        res.Add(obj);
                        id = id + 1;

                        OperationsTrends op = new OperationsTrends()
                        {
                            OperationName = obj.EventType,
                            StartTime = startTime,
                            EndTime = endTime,
                            InstrumentsInvolved = new List<string>() { toggleEvent.InstrumentName }
                        };
                        opTrends.Add(op);
                    }
                }

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
            }

            return res;
        }
    }
}
