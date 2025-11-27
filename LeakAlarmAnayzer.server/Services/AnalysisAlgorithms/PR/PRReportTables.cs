using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Domain.AnalysisEntities.PR;
using Domain.Entities;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Xml.Linq;

namespace Services.AnalysisAlgorithms.PR
{
    public class PRReportTables
    {
        public PRReportTables() { }

        public List<string> StartUpMessage(DateTime eventStartTime, DateTime eventEndTime, List<string> effectedSupplies, List<string> effectedDeliveries, Dictionary<string, List<DateTime>> instrumentStartUps)
        {
            List<string> effectedInfo = new List<string>();
            DateTime? lowestStartUpSupply = null;
            DateTime? lowestStartUpDelivery = null;
            foreach (var flowMeter in effectedSupplies)
            {
                var firstDate = instrumentStartUps[flowMeter].Where(d => d >= eventStartTime && d <= eventEndTime).OrderBy(d => d).FirstOrDefault();
                if (firstDate >= eventStartTime)
                {
                    string flowResult = $"{flowMeter} (S) is started at {firstDate}.";
                    if (lowestStartUpSupply == null || lowestStartUpSupply > firstDate)
                    {
                        lowestStartUpSupply = firstDate;
                    }
                    effectedInfo.Add(flowResult);
                }

            }
            foreach (var flowMeter in effectedDeliveries)
            {
                var firstDate = instrumentStartUps[flowMeter].Where(d => d >= eventStartTime && d <= eventEndTime).OrderBy(d => d).FirstOrDefault();
                if (firstDate >= eventStartTime)
                {
                    string flowResult = $"{flowMeter} (D) is started at {firstDate}.";
                    if (lowestStartUpDelivery == null || lowestStartUpDelivery > firstDate)
                    {
                        lowestStartUpDelivery = firstDate;
                    }
                    effectedInfo.Add(flowResult);
                }

            }
            if (lowestStartUpDelivery != null && lowestStartUpSupply != null && lowestStartUpSupply < lowestStartUpDelivery)
            {
                string fb = "The supply flow started first, followed by the delivery flow.";
                effectedInfo.Add(fb);
            }


            return effectedInfo;
        }


        public static List<string> ShutDownMessage(DetailedOperationsResult obj, List<string> effectedSupplies, List<string> effectedDeliveries, Dictionary<string, List<DateTime>> instrumentShutDowns)
        {
            List<string> effectedInfo = new List<string>();
            DateTime? highestShutDownSupply = null;
            DateTime? highestShutDownDelivery = null;
            foreach (var flowMeter in effectedSupplies)
            {
                var firstDate = instrumentShutDowns[flowMeter].Where(d => d >= obj.EventStartTime && d <= obj.EventEndTime).OrderByDescending(d => d).FirstOrDefault();

                if (firstDate >= obj.EventStartTime)
                {
                    string flowResult = $"{flowMeter} (S) get into shut in at {firstDate}.";
                    if (highestShutDownSupply == null || highestShutDownSupply < firstDate)
                    {
                        highestShutDownSupply = firstDate;
                    }
                    effectedInfo.Add(flowResult);
                }

            }
            foreach (var flowMeter in effectedDeliveries)
            {
                var firstDate = instrumentShutDowns[flowMeter].Where(d => d >= obj.EventStartTime && d <= obj.EventEndTime).OrderByDescending(d => d).FirstOrDefault();
                if (firstDate >= obj.EventStartTime)
                {
                    string flowResult = $"{flowMeter} (D) get into shut in at {firstDate}.";
                    if (highestShutDownDelivery == null || highestShutDownDelivery < firstDate)
                    {
                        highestShutDownDelivery = firstDate;
                    }
                    effectedInfo.Add(flowResult);
                }


            }
            if (highestShutDownSupply != null && highestShutDownDelivery != null && highestShutDownDelivery < highestShutDownSupply)
            {
                string fb = "Here Delivery flow stopped before supply flow stopped.";
                effectedInfo.Add(fb);
            }


            return effectedInfo;
        }

        public static List<string> ROCMessage(DetailedOperationsResult obj, List<string> effectedSupplies, List<string> effectedDeliveries)
        {
            List<string> effectedInfo = new List<string>();
            foreach (var flowMeter in effectedSupplies)
            {
                string flowResult = $"{flowMeter} (S) having sudden change in flow during {obj.EventStartTime} - {obj.EventEndTime}";
                effectedInfo.Add(flowResult);
            }
            foreach (var flowMeter in effectedDeliveries)
            {
                string flowResult = $"{flowMeter} (D) having sudden change in flow during {obj.EventStartTime} - {obj.EventEndTime}";
                effectedInfo.Add(flowResult);
            }
            ////string fb = "Due to these operations FB raised.";
            ////effectedInfo.Add(fb);
            return effectedInfo;
        }
        public static List<string> SwitchOverMessage(DateTime eventStartTime, DateTime eventEndTime, List<string> effectedSupplies, List<string> effectedDeliveries, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns)
        {
            List<string> effectedInfo = new List<string>();
            effectedSupplies.AddRange(effectedDeliveries);
            if (effectedSupplies.Count > 0)
            {
                var triggeredMeterInStartUp = effectedSupplies.FirstOrDefault(n => instrumentStartUps.ContainsKey(n) &&
                         instrumentStartUps[n].Contains(eventStartTime));
                if (triggeredMeterInStartUp != null)
                {
                    string flowResult = $"{triggeredMeterInStartUp}  is started at {eventStartTime}.";
                    effectedInfo.Add(flowResult);
                    foreach (var flowMeter in effectedSupplies)
                    {
                        if (flowMeter == triggeredMeterInStartUp) continue;
                        var firstDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(10)).OrderBy(d => d).FirstOrDefault();
                        if (firstDate >= eventStartTime)
                        {
                            string flowRate = $"{flowMeter} is disconnected at {firstDate}.";
                            effectedInfo.Add(flowRate);
                        }

                    }
                }
                else
                {
                    var triggeredMeterInShutDown = effectedSupplies.FirstOrDefault(n => instrumentShutDowns.ContainsKey(n) &&
                         instrumentShutDowns[n].Contains(eventStartTime));
                    if (triggeredMeterInShutDown != null)
                    {
                        string flowResult = $"{triggeredMeterInStartUp}  is disconnected at {eventStartTime}.";
                        effectedInfo.Add(flowResult);
                        foreach (var flowMeter in effectedSupplies)
                        {
                            if (flowMeter == triggeredMeterInStartUp) continue;
                            var firstDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(10)).OrderBy(d => d).FirstOrDefault();
                            if (firstDate >= eventStartTime)
                            {
                                string flowRate = $"{flowMeter} is started at {firstDate}.";
                                effectedInfo.Add(flowRate);
                            }

                        }
                    }
                }
                string switchRes = $"These meters are switched with in shorter time and contributed in raise of positive volume balance";
                effectedInfo.Add(switchRes);
            }

            ////string fb = "Due to these meters switch over FB raised.";
            ////effectedInfo.Add(fb);

            return effectedInfo;
        }

        public List<string> ConnectionDisconnectionMessage(DateTime eventStartTime, DateTime eventEndTime, List<string> effectedSupplies, List<string> effectedDeliveries, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns)
        {
            List<string> effectedInfo = new List<string>();
            foreach (var flowMeter in effectedSupplies)
            {
                var firstDate = instrumentStartUps[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();
                if (firstDate >= eventStartTime)
                {
                    string flowResult = $"{flowMeter}  is connected at {firstDate}.";
                    effectedInfo.Add(flowResult);
                }
                var disconnectDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();
                if (disconnectDate >= eventStartTime)
                {
                    string flowResult = $"{flowMeter}  is disconnected at {disconnectDate}.";
                    effectedInfo.Add(flowResult);
                }
            }
            foreach (var flowMeter in effectedDeliveries)
            {
                var firstDate = instrumentStartUps[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();
                if (firstDate >= eventStartTime)
                {
                    string flowResult = $"{flowMeter}  is connected at {firstDate}.";
                    effectedInfo.Add(flowResult);
                }
                var disconnectDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();
                if (disconnectDate >= eventStartTime)
                {
                    string flowResult = $"{flowMeter}  is disconnected at {disconnectDate}.";
                    effectedInfo.Add(flowResult);
                }
            }

            ////string fb = "Due to these operations FB raised.";
            ////effectedInfo.Add(fb);
            return effectedInfo;
        }

        public (List<LeakResultTable>, List<OperationsInstruments>) GetLeakResultPR(List<OperationalLeakAlarmsResult> causality, List<DetailedOperationsResult> detailedOperations, List<GetTransientsResult> transients, List<PumpOrValveStateDetectionResult> deviceChanges, List<ScraperDetectionResult> scraperDetections, List<DeviceStateToggleResult> toggles, List<OperationsCorrelationResults> operationCorrelations, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, DateTime firstCycleDate, string primaryCause,
                                                     List<string> effInstruments, List<string> effQualities)
        {
            List<LeakResultTable> res = new List<LeakResultTable>();

            var effectedInstruments = new HashSet<string>();
            var effectedQualities = new HashSet<string>();
            effInstruments.Clear();
            effQualities.Clear();
            List<OperationsInstruments> opInstruments = new List<OperationsInstruments>();
            int c = 0;
            foreach (var operation in causality)
            {
                List<string> opeffectedInstruments = new List<string>();

                if (operation.CausalityScore <= 0 || c>=3) continue;
                c++;
                LeakResultTable tableRow = new LeakResultTable();
                string operationType = operation.EventType;
                tableRow.OperationId = operation.OperationId;
                tableRow.OperationType = operationType;
                tableRow.PrimaryCause = primaryCause;


                if (operation.EventType == "ROC in Pressure")
                {
                    var transEvent = transients.FirstOrDefault(f => f.Id == operation.OperationId);
                    if (transEvent!.TransientStartTime < firstCycleDate) continue;

                    string durationMessage = $" {transEvent.TransientStartTime} - {transEvent.TransientEndTime} ";
                    tableRow.OperationDuration = durationMessage;
                    List<string> resMessages = new List<string>();
                    string message = $"Here pressure instrument {transEvent.InstrumentName} having transients during {transEvent.TransientStartTime} to {transEvent.TransientEndTime}, created negative Packing Rate";
                    
                    resMessages.Add(message);
                    tableRow.EffectedFlowMeters = resMessages;
                    effectedInstruments.Add(transEvent.InstrumentName);
                    opeffectedInstruments.Add(transEvent.InstrumentName);
                }
                else
                {
                    var opEvent = operationCorrelations.FirstOrDefault(r => r.EventId == operation.OperationId);
                    if (opEvent!.EventStartTime < firstCycleDate) continue;
                    var transEvent = transients.FirstOrDefault(r => r.Id == operation.TransientId);
                    List<string> resMessages = new List<string>();

                    if (opEvent!.EventStartTime == opEvent.EventEndTime)
                    {
                        string durationMessage = $" {opEvent.EventStartTime}";
                        tableRow.OperationDuration = durationMessage;
                        if (opEvent.EventType == "ValveStateDetected" || opEvent.EventType == "PumpStateDetected")
                        {


                            foreach (var obj in deviceChanges)
                            {
                                string device = "";
                                string quality = "";
                                if (obj.DetectedTime == opEvent.EventStartTime)
                                {
                                    if (obj.IsValveStateDetected) device = "Valve";
                                    else device = "Pump";
                                    if (obj.IsGoodQuality) quality = "Good";
                                    else {
                                        quality = "Not Good";
                                        effectedQualities.Add(obj.InstrumentName);

                                    }
                                    string res1 = $"The {device} {obj.InstrumentName}'s state changed at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res1);
                                    effectedInstruments.Add(obj.InstrumentName);
                                    opeffectedInstruments.Add(obj.InstrumentName);

                                }
                            }


                        }
                        else
                        {


                            foreach (var obj in scraperDetections)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else
                                {
                                    quality = "Bad";
                                    effectedQualities.Add(obj.InstrumentName);
                                }
                                if (obj.StartTime == opEvent.EventStartTime && obj.IsScraperDetected)
                                {

                                    string res2 = $"The scaraper {obj.InstrumentName} detected at {obj.MilePost} at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                else if (obj.StartTime == opEvent.EventStartTime && obj.EndTime == opEvent.EventEndTime && obj.IsScraperLaunched)
                                {

                                    string res2 = $"The scaraper {obj.InstrumentName} launched at {obj.MilePost} at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                else if (obj.StartTime == opEvent.EventStartTime && obj.EndTime == opEvent.EventEndTime && obj.IsScraperRecieved)
                                {

                                    string res2 = $"The scaraper {obj.InstrumentName} received at {obj.MilePost} at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                effectedInstruments.Add(obj.InstrumentName);
                                opeffectedInstruments.Add(obj.InstrumentName);
                            }


                        }

                    }
                    else
                    {
                        bool toggleEvent = toggles.Any(t => t.EventType == operation.EventType);
                        string durationMessage = $" {opEvent.EventStartTime} - {opEvent.EventEndTime}";
                        tableRow.OperationDuration = durationMessage;
                        if (toggleEvent)
                        {
                            foreach (var obj in toggles)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else
                                {
                                    quality = "Bad";
                                    effectedQualities .Add( obj.InstrumentName);
                                }

                                string device = "";
                                if (operation.EventType == "PumpStateToggle") device = "Pump";
                                else device = "Valve";

                                if (obj.ToggleStart == opEvent.EventStartTime && obj.ToggleEnd == opEvent.EventEndTime && obj.EventType == operation.EventType)
                                {
                                    string res2 = $"The {device} {obj.InstrumentName} toggled at {obj.MilePost} during {opEvent.EventStartTime} to {opEvent.EventEndTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                effectedInstruments.Add(obj.InstrumentName);
                                opeffectedInstruments.Add(obj.InstrumentName);
                            }
                        }
                        else
                        {
                            var effectedDevice = deviceChanges.Where(transient => Math.Abs((opEvent.EventStartTime - transient.DetectedTime).TotalMinutes) <= 5).ToList();
                            var effectedScraper = scraperDetections.Where(transient => Math.Abs((opEvent.EventStartTime - (DateTime)transient.StartTime!).TotalMinutes) <= 5).ToList();
                            var detailedOp = detailedOperations.FirstOrDefault(r => r.Id == operation.OperationId);
                            var effectedSupplyFlows = detailedOp.EffectedSupplyMeters;
                            var effectedDeliveryFlows = detailedOp.EffectedDeliveryMeters;
                            effectedInstruments.UnionWith(effectedDeliveryFlows);
                            effectedInstruments.UnionWith(effectedSupplyFlows);

                            opeffectedInstruments.AddRange(effectedDeliveryFlows);
                            opeffectedInstruments.AddRange(effectedSupplyFlows);

                            if (operation.EventType == "VBSStartUp")
                            {
                                resMessages = StartUpMessage(detailedOp.EventStartTime, detailedOp.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps);

                            }
                            else if (operation.EventType == "VBSShutDown")
                            {
                                resMessages = ShutDownMessage(detailedOp, effectedSupplyFlows, effectedDeliveryFlows, instrumentShutDowns);

                            }
                            else if (operation.EventType == "ROC in Flow")
                            {
                                resMessages = ROCMessage(detailedOp, effectedSupplyFlows, effectedDeliveryFlows);

                            }
                            else if (operation.EventType == "MeterSwitchOver")
                            {
                                resMessages = SwitchOverMessage(detailedOp.EventStartTime, detailedOp.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps, instrumentShutDowns);

                            }
                            else if (operation.EventType == "ConnectionDisconnection")
                            {
                                resMessages = ConnectionDisconnectionMessage(detailedOp.EventStartTime, detailedOp.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps, instrumentShutDowns);

                            }
                            if (effectedDevice.Any() || effectedScraper.Any())
                            {
                                string res1 = $"The device/s ";
                                if (effectedScraper.Any())
                                {
                                    string qualityString = effectedScraper[0].IsGoodQuality ? "Good" : "Not Good";
                                    res1 += $"{effectedScraper[0].InstrumentName} with {qualityString} quality";
                                    effectedInstruments.Add(effectedScraper[0].InstrumentName);
                                    opeffectedInstruments.Add(effectedScraper[0].InstrumentName);
                                    if (qualityString != "Good")
                                    {
                                        effectedQualities.Add(effectedScraper[0].InstrumentName);
                                    }
                                }
                                if (effectedDevice.Any())
                                {
                                    string qualityString = effectedDevice[0].IsGoodQuality ? "Good" : "Not Good";
                                    res1 += $"{effectedDevice[0].InstrumentName} with {qualityString} quality";
                                    effectedInstruments.Add(effectedDevice[0].InstrumentName);
                                    opeffectedInstruments.Add(effectedDevice[0].InstrumentName);
                                    if (qualityString != "Good")
                                    {
                                        effectedQualities.Add(effectedDevice[0].InstrumentName);
                                    }

                                }
                                res1 += " also changed their State.";
                                resMessages.Add(res1);
                            }



                        }



                    }
                    string s = $"This operation made transients in pressure {transEvent!.InstrumentName} and created negative Packing Rate";
                    
                    resMessages.Add(s);

                    tableRow.EffectedFlowMeters = resMessages;
                    OperationsInstruments opObj = new OperationsInstruments()
                    {
                        Id = operation.OperationId,
                        Instruments = opeffectedInstruments
                    };
                    opInstruments.Add(opObj);
                }

                res.Add(tableRow);


            }
            effInstruments.AddRange(effectedInstruments.ToList());
            effQualities.AddRange(effectedQualities.ToList());
            return (res, opInstruments);
        }



        public (List<LeakResultTable>, List<OperationsInstruments>) GetLeakResultCalcPR(List<OperationalLeakAlarmsResult> causality, List<DetailedOperationsResult> detailedOperations, List<GetTransientsResult> transients, List<PumpOrValveStateDetectionResult> deviceChanges, List<ScraperDetectionResult> scraperDetections, 
                                                         List<DeviceStateToggleResult> toggles, List<OperationsCorrelationResults> operationCorrelations, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, DateTime firstCycleDate, string primaryCause,
                                                         List<GetTransientsResult> pressureTransients, ConfigurationData configData, List<string> pressureInstruments, List<string> effInstruments, List<string> effQualities)
        {
            List<LeakResultTable> res = new List<LeakResultTable>();
            var effectedInstruments = new HashSet<string>();
            var effectedQualities = new HashSet<string>();
            effInstruments.Clear();
            effQualities.Clear();
            List<OperationsInstruments> opInstruments = new List<OperationsInstruments>();
            int c = 0;
            foreach (var operation in causality)
            {
                List<string> opeffectedInstruments = new List<string>();
                if (operation.CausalityScore <=0 || c>=3) continue;
                c++;
                LeakResultTable tableRow = new LeakResultTable();
                string operationType = operation.EventType;
                tableRow.OperationId = operation.OperationId;
                tableRow.OperationType = operationType;
                tableRow.PrimaryCause = primaryCause;


                if (operation.EventType == "ROC in Pressure")
                {
                    var transEvent = transients.FirstOrDefault(f => f.Id == operation.OperationId);
                    if (transEvent!.TransientStartTime < firstCycleDate) continue;

                    string durationMessage = $" {transEvent.TransientStartTime} - {transEvent.TransientEndTime} ";
                    tableRow.OperationDuration = durationMessage;
                    List<string> resMessages = new List<string>();
                    string message = $"Here calculated pressure  {transEvent.InstrumentName} having transients during {transEvent.TransientStartTime} to {transEvent.TransientEndTime}, created negative Packing Rate";

                    effectedInstruments.Add(transEvent.InstrumentName);
                    opeffectedInstruments.Add(transEvent.InstrumentName);

                    string legName = transEvent.InstrumentName.Split(':')[0];
                    string position = transEvent.InstrumentName.Split(':')[1];

                    if (position == "UpstreamPressure")
                    {
                        string upnode = configData.TblDEVICE!.AsEnumerable().Where(row => row.Field<string>("NAME") == legName).Select(row => row.Field<string>("UPNODE")).FirstOrDefault()!;
                        string pressurInstrumentName = configData.TblSENSOR!.AsEnumerable().Where(row => row.Field<string>("NODE") == upnode).Select(row => row.Field<string>("NAME")).FirstOrDefault(n => pressureInstruments.Contains(n!))!;
                        bool transientPresent = pressureTransients.Any(t => t.InstrumentName == pressurInstrumentName && t.TransientStartTime >= transEvent.TransientStartTime && t.TransientEndTime <= transEvent.TransientEndTime);
                        if (!transientPresent)
                        {
                            string s1 = $" But the measured pressure doesn't have transients.";
                            message = message + s1;
                            effectedInstruments.Add(pressurInstrumentName);
                            opeffectedInstruments.Add(pressurInstrumentName);
                        }
                    }
                    else if (position == "DownstreamPressure")
                    {
                        string dnnode = configData.TblDEVICE!.AsEnumerable().Where(row => row.Field<string>("NAME") == legName).Select(row => row.Field<string>("DNNODE")).FirstOrDefault()!;
                        string pressurInstrumentName = configData.TblSENSOR!.AsEnumerable().Where(row => row.Field<string>("NODE") == dnnode).Select(row => row.Field<string>("NAME")).FirstOrDefault(n => pressureInstruments.Contains(n!))!;
                        bool transientPresent = pressureTransients.Any(t => t.InstrumentName == pressurInstrumentName && t.TransientStartTime >= transEvent.TransientStartTime && t.TransientEndTime <= transEvent.TransientEndTime);
                        if (!transientPresent)
                        {
                            string s1 = $" due to pipeline pressure measured pressure {pressurInstrumentName} doesn't have transients.";
                            message = message + s1;
                            effectedInstruments.Add(pressurInstrumentName);
                            opeffectedInstruments.Add(pressurInstrumentName);
                        }
                    }

                    resMessages.Add(message);
                    tableRow.EffectedFlowMeters = resMessages;
                }
                else
                {
                    var opEvent = operationCorrelations.FirstOrDefault(r => r.EventId == operation.OperationId);
                    if (opEvent!.EventStartTime < firstCycleDate) continue;
                    var transEvent = transients.FirstOrDefault(r => r.Id == operation.TransientId);
                    List<string> resMessages = new List<string>();

                    if (opEvent!.EventStartTime == opEvent.EventEndTime)
                    {
                        string durationMessage = $" {opEvent.EventStartTime}";
                        tableRow.OperationDuration = durationMessage;
                        if (opEvent.EventType == "ValveStateDetected" || opEvent.EventType == "PumpStateDetected")
                        {


                            foreach (var obj in deviceChanges)
                            {
                                string device = "";
                                string quality = "";
                                if (obj.DetectedTime == opEvent.EventStartTime)
                                {
                                    if (obj.IsValveStateDetected) device = "Valve";
                                    else device = "Pump";
                                    if (obj.IsGoodQuality) quality = "Good";
                                    else
                                    {
                                        quality = "Not Good";
                                        effectedQualities.Add(obj.InstrumentName);
                                    }
                                    string res1 = $"The {device} {obj.InstrumentName}'s state changed at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res1);
                                    effectedInstruments.Add(obj.InstrumentName);
                                    opeffectedInstruments.Add(obj.InstrumentName);
                                }
                            }


                        }
                        else
                        {


                            foreach (var obj in scraperDetections)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else
                                {
                                    quality = "Bad";
                                    effectedQualities.Add(obj.InstrumentName);
                                }
                                if (obj.StartTime == opEvent.EventStartTime && obj.IsScraperDetected)
                                {

                                    string res2 = $"The scaraper {obj.InstrumentName} detected at {obj.MilePost} at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                else if (obj.StartTime == opEvent.EventStartTime && obj.EndTime == opEvent.EventEndTime && obj.IsScraperLaunched)
                                {

                                    string res2 = $"The scaraper {obj.InstrumentName} launched at {obj.MilePost} at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                else if (obj.StartTime == opEvent.EventStartTime && obj.EndTime == opEvent.EventEndTime && obj.IsScraperRecieved)
                                {

                                    string res2 = $"The scaraper {obj.InstrumentName} received at {obj.MilePost} at {opEvent.EventStartTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                effectedInstruments.Add(obj.InstrumentName);
                                opeffectedInstruments.Add(obj.InstrumentName);

                            }


                        }

                    }
                    else
                    {
                        bool toggleEvent = toggles.Any(t => t.EventType == operation.EventType);
                        string durationMessage = $" {opEvent.EventStartTime} - {opEvent.EventEndTime}";
                        tableRow.OperationDuration = durationMessage;
                        if (toggleEvent)
                        {
                            foreach (var obj in toggles)
                            {
                                string quality = "";
                                if (obj.IsGoodQuality) quality = "Good";
                                else
                                {
                                    quality = "Bad";
                                    effectedQualities.Add(obj.InstrumentName);
                                }
                                string device = "";
                                if (operation.EventType == "PumpStateToggle") device = "Pump";
                                else device = "Valve";

                                if (obj.ToggleStart == opEvent.EventStartTime && obj.ToggleEnd == opEvent.EventEndTime && obj.EventType == operation.EventType)
                                {
                                    string res2 = $"The {device} {obj.InstrumentName} toggled at {obj.MilePost} during {opEvent.EventStartTime} to {opEvent.EventEndTime} with {quality} quality.";
                                    resMessages.Add(res2);
                                }
                                effectedInstruments.Add(obj.InstrumentName);
                                opeffectedInstruments.Add(obj.InstrumentName);
                            }
                        }
                        else
                        {
                            var effectedDevice = deviceChanges.Where(transient => Math.Abs((opEvent.EventStartTime - transient.DetectedTime).TotalMinutes) <= 5).ToList();
                            var effectedScraper = scraperDetections.Where(transient => Math.Abs((opEvent.EventStartTime - (DateTime)transient.StartTime!).TotalMinutes) <= 5).ToList();
                            var detailedOp = detailedOperations.FirstOrDefault(r => r.Id == operation.OperationId);
                            var effectedSupplyFlows = detailedOp.EffectedSupplyMeters;
                            var effectedDeliveryFlows = detailedOp.EffectedDeliveryMeters;
                            effectedInstruments.UnionWith(effectedDeliveryFlows);
                            effectedInstruments.UnionWith(effectedSupplyFlows);
                            opeffectedInstruments.AddRange(effectedDeliveryFlows);
                            opeffectedInstruments.AddRange(effectedSupplyFlows);
                            if (operation.EventType == "VBSStartUp")
                            {
                                resMessages = StartUpMessage(detailedOp.EventStartTime, detailedOp.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps);

                            }
                            else if (operation.EventType == "VBSShutDown")
                            {
                                resMessages = ShutDownMessage(detailedOp, effectedSupplyFlows, effectedDeliveryFlows, instrumentShutDowns);

                            }
                            else if (operation.EventType == "ROC in Flow")
                            {
                                resMessages = ROCMessage(detailedOp, effectedSupplyFlows, effectedDeliveryFlows);

                            }
                            else if (operation.EventType == "MeterSwitchOver")
                            {
                                resMessages = SwitchOverMessage(detailedOp.EventStartTime, detailedOp.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps, instrumentShutDowns);

                            }
                            else if (operation.EventType == "ConnectionDisconnection")
                            {
                                resMessages = ConnectionDisconnectionMessage(detailedOp.EventStartTime, detailedOp.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps, instrumentShutDowns);

                            }
                            if (effectedDevice.Any() || effectedScraper.Any())
                            {
                                string res1 = $"The device/s ";
                                if (effectedScraper.Any())
                                {
                                    string qualityString = effectedScraper[0].IsGoodQuality ? "Good" : "Not Good";
                                    res1 += $"{effectedScraper[0].InstrumentName} with {qualityString} quality";
                                    effectedInstruments.Add(effectedScraper[0].InstrumentName);
                                    opeffectedInstruments.Add(effectedScraper[0].InstrumentName);
                                    if (qualityString != "Godd")
                                    {
                                        effectedQualities.Add(effectedScraper[0].InstrumentName);
                                    }
                                }
                                if (effectedDevice.Any())
                                {
                                    string qualityString = effectedDevice[0].IsGoodQuality ? "Good" : "Not Good";
                                    res1 += $"{effectedDevice[0].InstrumentName} with {qualityString} quality";

                                    effectedInstruments.Add(effectedDevice[0].InstrumentName);
                                    opeffectedInstruments.Add(effectedDevice[0].InstrumentName);
                                    if (qualityString != "Godd")
                                    {
                                        effectedQualities.Add(effectedDevice[0].InstrumentName);
                                    }
                                }
                                res1 += " also changed their State.";
                                resMessages.Add(res1);
                            }



                        }



                    }
                    string s = $"This operation made transients in calculated pressure {transEvent!.InstrumentName} and created negative Packing Rate.";
                    string legName= transEvent.InstrumentName.Split(':')[0];
                    string position = transEvent.InstrumentName.Split(':')[1];

                    if(position== "UpstreamPressure")
                    {
                        string upnode = configData.TblDEVICE!.AsEnumerable().Where(row => row.Field<string>("NAME") == legName).Select(row => row.Field<string>("UPNODE")).FirstOrDefault()!;
                        string pressurInstrumentName = configData.TblSENSOR!.AsEnumerable().Where(row => row.Field<string>("NODE") == upnode).Select(row => row.Field<string>("NAME")).FirstOrDefault(n => pressureInstruments.Contains(n!))!;
                        bool transientPresent = pressureTransients.Any(t=>t.InstrumentName == pressurInstrumentName && t.TransientStartTime>= transEvent.TransientStartTime && t.TransientEndTime<= transEvent.TransientEndTime);
                        if (!transientPresent)
                        {
                            string s1 = $" Due to pipeline pressure the measured pressure {pressurInstrumentName} doesn't have transients.";
                            s = s + s1;
                            effectedInstruments.Add(pressurInstrumentName);
                            opeffectedInstruments.Add(pressurInstrumentName);
                        }
                    }
                    else if(position== "DownstreamPressure")
                    {
                        string dnnode = configData.TblDEVICE!.AsEnumerable().Where(row => row.Field<string>("NAME") == legName).Select(row => row.Field<string>("DNNODE")).FirstOrDefault()!;
                        string pressurInstrumentName = configData.TblSENSOR!.AsEnumerable().Where(row => row.Field<string>("NODE") == dnnode).Select(row => row.Field<string>("NAME")).FirstOrDefault(n => pressureInstruments.Contains(n!))!;
                        bool transientPresent = pressureTransients.Any(t => t.InstrumentName == pressurInstrumentName && t.TransientStartTime >= transEvent.TransientStartTime && t.TransientEndTime <= transEvent.TransientEndTime);
                        if (!transientPresent)
                        {
                            string s1 = $" Due to pipeline pressure the measured pressure {pressurInstrumentName} doesn't have transients.";
                            s = s + s1;
                            effectedInstruments.Add(pressurInstrumentName);
                            opeffectedInstruments.Add(pressurInstrumentName);
                        }
                    }

                    resMessages.Add(s);

                    tableRow.EffectedFlowMeters = resMessages;
                }

                res.Add(tableRow);

                OperationsInstruments opObj = new OperationsInstruments()
                {
                    Id = operation.OperationId,
                    Instruments = opeffectedInstruments
                };
                opInstruments.Add(opObj);
            }

            effInstruments.AddRange(effectedInstruments.ToList());
            effQualities.AddRange(effectedQualities.ToList());
            return (res,opInstruments);
        }
        public List<AffectedInstrumentsDetailsTable> GetAffectedInstrumentsTable(List<OperationalLeakAlarmsResult> causality, List<DetailedOperationsResult> detailedOperations, List<GetTransientsResult> transients, List<PumpOrValveStateDetectionResult> deviceChanges, List<ScraperDetectionResult> scraperDetections, List<DeviceStateToggleResult> toggles, List<OperationsCorrelationResults> operationCorrelations, List<string> notGoodFlowMeters, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, DateTime firstCycleDate, List<string> deliveryMeters)
        {
            List<AffectedInstrumentsDetailsTable> res = new List<AffectedInstrumentsDetailsTable>();
            try
            {
                foreach (var op in causality)
                {
                    var affObj1 = new AffectedInstrumentsDetailsTable();
                    affObj1.OperationId= op.OperationId;
                    List<string> devicesInfo = new List<string>();
                    if (op.EventType == "ROC in Pressure")
                    {
                        var transEvent = transients.FirstOrDefault(f => f.Id == op.OperationId);
                        if (transEvent!.TransientStartTime < firstCycleDate) continue;
                        ////string deviceRes = $"Pressure Instrument: {transEvent.InstrumentName}, Quality: Good";
                        string deviceRes = $"Pressure Instrument: {transEvent.InstrumentName}";
                        devicesInfo.Add(deviceRes);
                        affObj1.StartTime = transEvent.TransientStartTime;
                        affObj1.EndTime = transEvent.TransientEndTime;
                        affObj1.OperationType = op.EventType;
                    }
                    else
                    {
                        var opEvent = operationCorrelations.FirstOrDefault(r => r.EventId == op.OperationId);
                        var effectedDevice = deviceChanges.Where(transient => Math.Abs((opEvent!.EventStartTime - transient.DetectedTime).TotalMinutes) <= 5).ToList();
                        var effectedScraper = scraperDetections.Where(transient => Math.Abs((opEvent!.EventStartTime - (DateTime)transient.StartTime!).TotalMinutes) <= 5).ToList();
                        var transEvent = transients.FirstOrDefault(r => r.Id == op.TransientId);
                        if (opEvent!.EventStartTime < firstCycleDate) continue;
                        if (opEvent!.EventStartTime == opEvent.EventEndTime)
                        {
                            if (opEvent.EventType == "ValveStateDetected" || opEvent.EventType == "PumpStateDetected")
                            {
                                var deviceEvent = deviceChanges.FirstOrDefault(f => f.DetectedTime == opEvent.EventStartTime);
                                string qualityString = deviceEvent!.IsGoodQuality ? "Good" : "Not Good";
                                string namee = deviceEvent.IsValveStateDetected ? "Valve" : "Pump";
                                ////string deviceRes = $"{namee}: {deviceEvent.InstrumentName},  Quality: {qualityString}";
                                string deviceRes = $"{namee}: {deviceEvent.InstrumentName}";
                                if (!devicesInfo.Contains(deviceRes)) devicesInfo.Add(deviceRes);
                                affObj1.StartTime = opEvent.EventStartTime;
                                affObj1.EndTime = opEvent.EventEndTime;
                                affObj1.OperationType = deviceEvent.IsValveStateDetected ? "ValveStateChangeDetected" : "PumpStateChangeDetected";
                            }
                            else
                            {
                                var scrapEvent = scraperDetections.FirstOrDefault(f => f.StartTime == opEvent.EventStartTime);
                                string qualityString = scrapEvent!.IsGoodQuality ? "Good" : "Not Good";

                                ////string deviceRes = $"Pig device: {scrapEvent.InstrumentName},  Quality: {qualityString}";
                                string deviceRes = $"Pig device: {scrapEvent.InstrumentName}";

                                devicesInfo.Add(deviceRes);
                                affObj1.StartTime = opEvent.EventStartTime;
                                affObj1.EndTime = opEvent.EventEndTime;
                                affObj1.OperationType = op.EventType;
                            }

                        }
                        else
                        {
                            bool toggleEvent = toggles.Any(t => t.EventType == opEvent.EventType);

                            if (toggleEvent)
                            {
                                var toggle = toggles.FirstOrDefault(t => t.ToggleStart == opEvent.EventStartTime && t.ToggleEnd == opEvent.EventEndTime);
                                string qualityString = toggle!.IsGoodQuality ? "Good" : "Not Good";
                                ////string deviceRes = $"Device Name: {toggle.InstrumentName},  Quality: {qualityString}";
                                string deviceRes = $"Device Name: {toggle.InstrumentName}";
                                devicesInfo.Add(deviceRes);
                                affObj1.StartTime = opEvent.EventStartTime;
                                affObj1.EndTime = opEvent.EventEndTime;

                            }
                            else
                            {
                                string effectedFlow = opEvent.EffectedFlows;
                                List<string> effectedFlows = effectedFlow.Split(", ", StringSplitOptions.RemoveEmptyEntries).ToList();

                                foreach (var flowMeter in effectedFlows)
                                {

                                    string qualityString = notGoodFlowMeters.Contains(flowMeter) ? "Not Good" : "Good";
                                    ////string deviceRes = $"Flow Meter: {flowMeter},  Quality: {qualityString}";
                                    string deviceRes = $"Flow Meter: {flowMeter}";
                                    devicesInfo.Add(deviceRes);
                                }
                                affObj1.StartTime = opEvent.EventStartTime;
                                affObj1.EndTime = opEvent.EventEndTime;
                            }
                            affObj1.OperationType = op.EventType;
                        }
                        ////string deviceRes1 = $"Pressure Instrument: {transEvent!.InstrumentName}  Quality: Good";
                        string deviceRes1 = $"Pressure Instrument: {transEvent!.InstrumentName}";
                        devicesInfo.Add(deviceRes1);

                        if (effectedDevice.Count > 0)
                        {
                            var ob1 = effectedDevice[0];
                            string qualityString = ob1.IsGoodQuality ? "Good" : "Not Good";
                            string device = ob1.IsValveStateDetected ? "Valve" : "Pump";
                            ////string deviceRes = $"{device}: {ob1.InstrumentName},  Quality: {qualityString}";
                            string deviceRes = $"{device}: {ob1.InstrumentName}";
                            if (!devicesInfo.Contains(deviceRes)) devicesInfo.Add(deviceRes);
                        }

                        if (effectedScraper.Count > 0)
                        {
                            var ob2 = effectedScraper[0];
                            string qualityString = ob2.IsGoodQuality ? "Good" : "Not Good";
                            ////string deviceRes = $"Pig device: {ob2.InstrumentName},  Quality: {qualityString}";
                            string deviceRes = $"Pig device: {ob2.InstrumentName}";
                            devicesInfo.Add(deviceRes);
                        }

                    }



                    affObj1.DeviceName = devicesInfo;
                    res.Add(affObj1);

                }
                res = res.OrderByDescending(x => x.StartTime).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }



            return res;
        }

    }
}
