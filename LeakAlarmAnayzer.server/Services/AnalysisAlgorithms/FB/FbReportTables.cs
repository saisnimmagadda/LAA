using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.FB
{
    public class FbReportTables
    {
       /// private readonly IConfiguration _configuration;
        public FbReportTables() 
        {
            
        }

        public List<AffectedInstrumentsDetailsTable> GetAffectedInstrumentsTable(List<OperationalLeakAlarmsResult> causality, List<FlowMetersIsolationResult> flowIsolations, List<DetailedOperationsResult> detailedOperations, bool isFlowIsolation, List<string> notGoodFlowMeters, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, DateTime firstCycleDate, List<(DateTime Time, double Value)> instantFbs, string vbs, List<string> deliveryMeters)
        {
            ////var dict = _configuration.GetSection("IRsForVBS").Get<Dictionary<string, int>>();
            ////double impactReference = Convert.ToDouble(dict![vbs]);
            List<AffectedInstrumentsDetailsTable> affInstruments = new List<AffectedInstrumentsDetailsTable>();
            ////Dictionary<int, string> qualities = _configuration.GetSection("ModelQualities").Get<Dictionary<int, string>>()!;
            foreach (var op in causality)
            {
                int opId = op.OperationId;
                if (isFlowIsolation)
                {
                    var flowOp = flowIsolations.FirstOrDefault(f => f.Id == opId);
                    if (flowOp!.StartTime < firstCycleDate) continue;
                    var affObj1 = new AffectedInstrumentsDetailsTable();
                    affObj1.OperationId = opId;
                    List<string> devicesInfo = new List<string>();
                    string vale = flowOp.ValveName;
                    string valveQuality = flowOp.ValveQuality == -1 ? "Manual Change In Model" : "Bad";
                    //////string qualityRes = $"Valve: {vale}, Quality: {valveQuality}";
                    string qualityRes = $"Valve: {vale}";

                    if (flowOp.IsFlowMeterEffectedInVbsStartUp)
                    {
                        affObj1.OperationType = "VBSStartUp";
                        string effeDelivery = flowOp.EffectedFlowMeter;
                        string quality = notGoodFlowMeters.Contains(effeDelivery) ? "Not Good" : "Good";
                        ////string res = $"Flow Meter: {effeDelivery}, Quality: {quality}";
                        string res = $"Flow Meter: {effeDelivery}";

                        devicesInfo.Add(res);

                    }
                    else if (flowOp.IsFlowMeterEffectedInConnectionDisconnection)
                    {
                        affObj1.OperationType = "ConnectionDisconnection";
                        var effectedDelivery = deliveryMeters.Where(m => instrumentStartUps.ContainsKey(m) &&
                        instrumentStartUps[m].Any(d => d >= flowOp.StartTime && d <= flowOp.StartTime.AddMinutes(30))).ToList();
                        var effectedDelivery1 = deliveryMeters.Where(m => instrumentShutDowns.ContainsKey(m) &&
                        instrumentShutDowns[m].Any(d => d >= flowOp.StartTime && d <= flowOp.StartTime.AddMinutes(30))).ToList();
                        effectedDelivery.AddRange(effectedDelivery1);

                        foreach (var flowMeter in effectedDelivery)
                        {
                            string quality = notGoodFlowMeters.Contains(flowMeter) ? "Not Good" : "Good";
                            ////string res = $"Flow Meter: {flowMeter}, Quality: {quality}";
                            string res = $"Flow Meter: {flowMeter}";

                            devicesInfo.Add(res);
                        }

                    }
                    else if (flowOp.IsFlowMeterEffectedInMeterSwitchOver)
                    {
                        affObj1.OperationType = "MeterSwitchOver";
                        var effecetedDeliveryStartUps = deliveryMeters.Where(m => instrumentStartUps.ContainsKey(m) &&
                        instrumentStartUps[m].Any(d => d >= flowOp.StartTime && d <= flowOp.StartTime.AddMinutes(10))).ToList();
                        var effecetedDeliveryShutDowns = deliveryMeters.Where(m => instrumentShutDowns.ContainsKey(m) &&
                        instrumentStartUps[m].Any(d => d >= flowOp.StartTime && d <= flowOp.StartTime.AddMinutes(10))).ToList();
                        foreach (var flowMeter in effecetedDeliveryStartUps)
                        {
                            string quality = notGoodFlowMeters.Contains(flowMeter) ? "Not Good" : "Good";
                            ////string res = $"Flow Meter: {flowMeter}, Quality: {quality}";
                            string res = $"Flow Meter: {flowMeter}";
                            devicesInfo.Add(res);
                        }
                        foreach (var flowMeter in effecetedDeliveryShutDowns)
                        {
                            string quality = notGoodFlowMeters.Contains(flowMeter) ? "Not Good" : "Good";
                            ////string res = $"Flow Meter: {flowMeter}, Quality: {quality}";
                            string res = $"Flow Meter: {flowMeter}";
                            devicesInfo.Add(res);
                        }

                    }
                    devicesInfo.Add(qualityRes);
                    affObj1.DeviceName = devicesInfo;
                    affObj1.StartTime = flowOp.StartTime;
                    affObj1.EndTime = flowOp.EndTime;
                    affInstruments.Add(affObj1);
                }
                else
                {
                    var detailedOp = detailedOperations.FirstOrDefault(f => f.Id == opId);
                 ////   if ((detailedOp!.EventStartTime < firstCycleDate)) continue;
                    List<string> effectedSupply = detailedOp!.EffectedSupplyMeters;
                    List<string> effectedDelivery = detailedOp!.EffectedDeliveryMeters;
                    var affObj1 = new AffectedInstrumentsDetailsTable();
                    affObj1.OperationId = opId;
                    affObj1.OperationType = detailedOp.EventType;
                    affObj1.StartTime = detailedOp.EventStartTime;
                    affObj1.EndTime = detailedOp.EventEndTime;
                    List<string> devicesInfo = new List<string>();
                    foreach (var flowMeter in effectedSupply)
                    {
                        string quality = notGoodFlowMeters.Contains(flowMeter) ? "Not Good" : "Good";
                        ////string res = $"Flow Meter: {flowMeter}, Quality: {quality}";
                        string res = $"Flow Meter: {flowMeter}";
                        devicesInfo.Add(res);
                    }
                    foreach (var flowMeter in effectedDelivery)
                    {
                        string quality = notGoodFlowMeters.Contains(flowMeter) ? "Not Good" : "Good";
                        ////string res = $"Flow Meter: {flowMeter}, Quality: {quality}";
                        string res = $"Flow Meter: {flowMeter}";
                        devicesInfo.Add(res);
                    }
                    affObj1.DeviceName = devicesInfo;
                    ////affObj1.IsFBEffected = IsFBEffected(instantFbs, impactReference, detailedOp.EventStartTime, detailedOp.EventEndTime) ? "Yes - FB" : "No";
                    affInstruments.Add(affObj1);
                }
            }
            affInstruments = affInstruments.OrderByDescending(x => x.StartTime).ToList();

            return affInstruments;
        }


        public static List<string> StartUpMessage(DateTime eventStartTime, DateTime eventEndTime, List<string> effectedSupplies, List<string> effectedDeliveries, Dictionary<string, List<DateTime>> instrumentStartUps)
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
                    string flowResult = $"{flowMeter} (S) get into shut in at {firstDate}";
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
                    string flowResult = $"{flowMeter} (D) get into shut in at {firstDate}";
                    if (highestShutDownDelivery == null || highestShutDownDelivery < firstDate)
                    {
                        highestShutDownDelivery = firstDate;
                    }
                    effectedInfo.Add(flowResult);
                }


            }
            if (highestShutDownSupply != null && highestShutDownDelivery != null && highestShutDownDelivery < highestShutDownSupply)
            {
                string fb = "The Delivery flow stopped before supply flow stopped";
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
                    string flowResult = $"{triggeredMeterInStartUp}  is started at {eventStartTime}";
                    effectedInfo.Add(flowResult);
                    foreach (var flowMeter in effectedSupplies)
                    {
                        if (flowMeter == triggeredMeterInStartUp) continue;
                        var firstDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(10)).OrderBy(d => d).FirstOrDefault();
                        if (firstDate >= eventStartTime)
                        {
                            string flowRate = $"{flowMeter} is disconnected at {firstDate}";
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
                        string flowResult = $"{triggeredMeterInStartUp}  is disconnected at {eventStartTime}";
                        effectedInfo.Add(flowResult);
                        foreach (var flowMeter in effectedSupplies)
                        {
                            if (flowMeter == triggeredMeterInStartUp) continue;
                            var firstDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(10)).OrderBy(d => d).FirstOrDefault();
                            if (firstDate >= eventStartTime)
                            {
                                string flowRate = $"{flowMeter} is started at {firstDate}";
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

        public static List<string> ConnectionDisconnectionMessage(DateTime eventStartTime, DateTime eventEndTime, List<string> effectedSupplies, List<string> effectedDeliveries, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns)
        {
            List<string> effectedInfo = new List<string>();
            foreach (var flowMeter in effectedSupplies)
            {
                var firstDate = instrumentStartUps[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();
                var disconnectDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();

                if (firstDate >= eventStartTime && firstDate > disconnectDate)
                {
                    if (disconnectDate >= eventStartTime)
                    {
                        string flowResult2 = $"{flowMeter} (S) is disconnected at {disconnectDate}";
                        effectedInfo.Add(flowResult2);
                    }


                    string flowResult = $"{flowMeter} (S) is connected at {firstDate}";
                    effectedInfo.Add(flowResult);
                }
                else if (disconnectDate >= eventStartTime && disconnectDate > firstDate)
                {
                    if (firstDate >= eventStartTime)
                    {
                        string flowResult1 = $"{flowMeter} (S) is connected at {firstDate}";
                        effectedInfo.Add(flowResult1);
                    }

                    string flowResult = $"{flowMeter} (S) is disconnected at {disconnectDate}";
                    effectedInfo.Add(flowResult);
                }
            }
            foreach (var flowMeter in effectedDeliveries)
            {
                var firstDate = instrumentStartUps[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();
                var disconnectDate = instrumentShutDowns[flowMeter].Where(d => d >= eventStartTime && d <= eventStartTime.AddMinutes(30)).OrderBy(d => d).FirstOrDefault();

                if (firstDate >= eventStartTime && firstDate > disconnectDate)
                {
                    if (disconnectDate >= eventStartTime)
                    {
                        string flowResult2 = $"{flowMeter} (D) is disconnected at {disconnectDate}";
                        effectedInfo.Add(flowResult2);
                    }


                    string flowResult = $"{flowMeter} (D) is connected at {firstDate}";
                    effectedInfo.Add(flowResult);
                }
                else if (disconnectDate >= eventStartTime && disconnectDate > firstDate)
                {
                    if (firstDate >= eventStartTime)
                    {
                        string flowResult1 = $"{flowMeter} (D) is connected at {firstDate}";
                        effectedInfo.Add(flowResult1);
                    }

                    string flowResult = $"{flowMeter} (D) is disconnected at {disconnectDate}";
                    effectedInfo.Add(flowResult);
                }
            }

            ////string fb = "Due to these operations FB raised.";
            ////effectedInfo.Add(fb);
            return effectedInfo;
        }

        public static LeakResultTable GetFlowIsolationsResult(OperationalLeakAlarmsResult causalityObj, FlowMetersIsolationResult obj, string primaryCause, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<string> deliveryMeters)
        {
            LeakResultTable res = new LeakResultTable();
            res.PrimaryCause = primaryCause;
            res.OperationId = causalityObj.OperationId;
            res.OperationDuration = $"{obj.StartTime} - {obj.EndTime}";
            string quality = obj.ValveQuality == -1 ? "Manual Change In Model" : "Bad";

            if (obj.IsFlowMeterEffectedInVbsStartUp)
            {
                res.OperationType = "VBSStartUp";
                List<string> effectedSupplies = obj.ConnectedSupplyList;
                List<string> effectedDeliveries = new List<string> { obj.EffectedFlowMeter };
                List<string> flowres = StartUpMessage(obj.StartTime, obj.EndTime, effectedSupplies, effectedDeliveries, instrumentStartUps);
                string valveRes = $"The valve {obj.ValveName} with {quality} quality closed during {obj.StartTime} to {obj.EndTime}.";
                flowres.Add(valveRes);
                res.EffectedFlowMeters = flowres;
            }
            else if (obj.IsFlowMeterEffectedInConnectionDisconnection)
            {
                res.OperationType = "ConnectionDisconnection";
                var effecetedDelivery = deliveryMeters.Where(m => instrumentStartUps.ContainsKey(m) &&
                instrumentStartUps[m].Any(d => d >= obj.StartTime && d <= obj.StartTime.AddMinutes(30))).ToList();
                var effecetedDelivery1 = deliveryMeters.Where(m => instrumentShutDowns.ContainsKey(m) &&
                instrumentShutDowns[m].Any(d => d >= obj.StartTime && d <= obj.StartTime.AddMinutes(30))).ToList();
                effecetedDelivery.AddRange(effecetedDelivery1);
                List<string> flowres = ConnectionDisconnectionMessage(obj.StartTime, obj.EndTime, new List<string>(), effecetedDelivery, instrumentStartUps, instrumentShutDowns);
                string valveRes = $"The valve {obj.ValveName} with {quality} quality closed during {obj.StartTime} to {obj.EndTime}.";
                flowres.Add(valveRes);
                res.EffectedFlowMeters = flowres;
            }
            else if (obj.IsFlowMeterEffectedInMeterSwitchOver)
            {
                res.OperationType = "MeterSwitchOver";
                var effecetedDeliveryStartUps = deliveryMeters.Where(m => instrumentStartUps.ContainsKey(m) &&
                instrumentStartUps[m].Any(d => d >= obj.StartTime && d <= obj.StartTime.AddMinutes(10))).ToList();
                var effecetedDeliveryShutDowns = deliveryMeters.Where(m => instrumentShutDowns.ContainsKey(m) &&
                instrumentStartUps[m].Any(d => d >= obj.StartTime && d <= obj.StartTime.AddMinutes(10))).ToList();
                effecetedDeliveryStartUps.AddRange(effecetedDeliveryShutDowns);
                List<string> flowres = SwitchOverMessage(obj.StartTime, obj.EndTime, new List<string>(), effecetedDeliveryStartUps, instrumentStartUps, instrumentShutDowns);
                string valveRes = $"The valve {obj.ValveName} with {quality} quality closed during {obj.StartTime} to {obj.EndTime}.";
                flowres.Add(valveRes);
                res.EffectedFlowMeters = flowres;
            }

            return res;
        }
        public ( List<LeakResultTable>, List<OperationsInstruments>) GetLeakResultFB(List<OperationalLeakAlarmsResult> operationalLeaks, List<FlowMetersIsolationResult> flowIsolations, List<DetailedOperationsResult> detailedOperations,
                                                    bool isLeak, List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves, string primaryCause, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, DateTime firstCycleDate, string vbs, List<(DateTime Time, double Value)> instantFbs, List<string> deliveries,
                                                    List<string> effInstruments, List<string> effQualities)
        {
            List<LeakResultTable> leakResult = new List<LeakResultTable>();
            bool isFlowIsolation = flowIsolations.Count > 0;
            
            var effectedInstruments= new HashSet<string>();
            var effectedQualities = new HashSet<string>();
            effInstruments.Clear();
            effQualities.Clear();
            List<OperationsInstruments> opInstruments= new List<OperationsInstruments>();
            int c = 0;
            foreach (var operation in operationalLeaks)
            {
                List<string> opeffectedInstruments = new List<string>();
                

                if (operation.CausalityScore <= 0 || c>=3) continue;
                c++;
                if (isFlowIsolation)
                {
                    var obj = flowIsolations.FirstOrDefault(r => r.Id == operation.OperationId);
                  ///  if (obj!.StartTime < firstCycleDate) continue;

                    var tableRow = GetFlowIsolationsResult(operation, obj, primaryCause, instrumentStartUps, instrumentShutDowns, deliveries);
                    string res = "This operation caused positive flow balance, which raised a positive volume balance calculations.";
                    tableRow.EffectedFlowMeters.Add(res);
                    leakResult.Add(tableRow);
                    effectedInstruments.Add(obj.ValveName);
                    effectedInstruments.Add(obj.EffectedFlowMeter);
                    effectedQualities.Add(obj.ValveName);
                    opeffectedInstruments.Add(obj.ValveName);
                    opeffectedInstruments.Add(obj.EffectedFlowMeter);
                
                }
                else
                {
                    var obj = detailedOperations.FirstOrDefault(r => r.Id == operation.OperationId);
                  ///  if (obj!.EventStartTime < firstCycleDate) continue;
                    ////if (!IsFBEffected(instantFbs, impactReference, obj.EventStartTime, obj.EventEndTime)) continue;

                    string operationType = operation.EventType;
                    LeakResultTable tableRow = new LeakResultTable();
                    tableRow.PrimaryCause = primaryCause;
                    tableRow.OperationId = operation.OperationId;
                    tableRow.OperationType = operationType;
                    string durationMessage = $" {obj.EventStartTime} - {obj.EventEndTime} ";
                    tableRow.OperationDuration = durationMessage;
                    var effectedSupplyFlows = obj.EffectedSupplyMeters;
                    var effectedDeliveryFlows = obj.EffectedDeliveryMeters;
                    if (operationType == "VBSStartUp")
                    {
                        tableRow.EffectedFlowMeters = StartUpMessage(obj.EventStartTime, obj.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps);
                    }
                    else if (operationType == "VBSShutDown")
                    {
                        tableRow.EffectedFlowMeters = ShutDownMessage(obj, effectedSupplyFlows, effectedDeliveryFlows, instrumentShutDowns);
                    }
                    else if (operationType =="ROC in Flow")
                    {
                        tableRow.EffectedFlowMeters = ROCMessage(obj, effectedSupplyFlows, effectedDeliveryFlows);
                    }
                    else if (operationType == "MeterSwitchOver")
                    {
                        tableRow.EffectedFlowMeters = SwitchOverMessage(obj.EventStartTime, obj.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps, instrumentShutDowns);
                    }
                    else if (operationType == "ConnectionDisconnection")
                    {
                        tableRow.EffectedFlowMeters = ConnectionDisconnectionMessage(obj.EventStartTime, obj.EventEndTime, effectedSupplyFlows, effectedDeliveryFlows, instrumentStartUps, instrumentShutDowns);
                    }
                    string res = "This operation caused positive flow balance, which raised a positive volume balance calculations.";
                    tableRow.EffectedFlowMeters.Add(res);
                    leakResult.Add(tableRow);

                    effectedInstruments.UnionWith(obj.EffectedSupplyMeters);
                    effectedInstruments.UnionWith(obj.EffectedDeliveryMeters);

                    opeffectedInstruments.AddRange(obj.EffectedSupplyMeters);
                    opeffectedInstruments.AddRange(obj.EffectedDeliveryMeters);

                }
            
                OperationsInstruments opObj= new OperationsInstruments()
                {
                    Id= operation.OperationId,
                    Instruments= opeffectedInstruments
                };
                opInstruments.Add(opObj);
            }

            effInstruments.AddRange( effectedInstruments.ToList());
            effQualities.AddRange( effectedQualities.ToList());

            return (leakResult, opInstruments);
        }
    }
}
