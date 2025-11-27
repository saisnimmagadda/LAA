using Data.Repositories.Contracts;
using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Domain.Entities;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using Services.AnalysisAlgorithms.FB;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services.AnalysisAlgorithms.PR
{
    public class OperationalTypes
    {
        private readonly StartUpsAndShutDownsAnalysis _startUpShutDown;
        private readonly MilePosts _milePosts;
        private readonly CommonOperations _commonOperations;
        private readonly QualityAndValueAnalysis _qualityAndValueAnalysis;
        private readonly VbsStartUpShutDowns _vbsStartShut;
        private readonly MeterSwitchOverAnalysis _meterSwitchOverAnalysis;
        private readonly OperationalResultsInCsv _operationalResults;
        private readonly DetailedOperationalAnalysis _detailedOperationalAnalysis;
        public OperationalTypes(StartUpsAndShutDownsAnalysis startUpsAndShutDownsAnalysis, MilePosts milePosts,
                                CommonOperations commonOperations, QualityAndValueAnalysis qualityAndValueAnalysis, VbsStartUpShutDowns vbsStartUpShutDowns,
                                MeterSwitchOverAnalysis meterSwitchOverAnalysis, OperationalResultsInCsv operationalResultsInCsv, DetailedOperationalAnalysis detailedOperationalAnalysis) 
        { 
        
            _startUpShutDown= startUpsAndShutDownsAnalysis;
            _milePosts= milePosts;
            _commonOperations= commonOperations;
            _qualityAndValueAnalysis= qualityAndValueAnalysis;
            _vbsStartShut = vbsStartUpShutDowns;
            _meterSwitchOverAnalysis= meterSwitchOverAnalysis;
            _operationalResults= operationalResultsInCsv;
            _detailedOperationalAnalysis= detailedOperationalAnalysis;
        }

        public (List<DetailedOperationsResult>, Dictionary<string, List<DateTime>>, Dictionary<string, List<DateTime>>, List<string>, List<NotGoodQualityInfo>) GetOperationsTypes(VbsInformation vbsInfo, AnalyzeRequest analyzeRequest, ConfigurationData configData,
                                                                                                                        MultiDiGraph graph, DateTime secondCycleStartTime, string csvResultsPath, Dictionary<string, List<(DateTime Time, double Value)>> valueDataCache, Dictionary<string, List<(DateTime Time, int quality)>> qualityDataCache)
        {
           
            try
            {
                
                List<DateTime> instrumentsLocalTimes = valueDataCache.Values.FirstOrDefault()?.Select(v => v.Time).OrderBy(t => t).ToList() ?? new List<DateTime>();
                StartUpAndShutDownAnalysisResult startUpres = _startUpShutDown.StartUpAndShutDowns(vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, graph, configData.TblDEVICE!, valueDataCache, instrumentsLocalTimes);

                var instrumentMilePosts = _milePosts.GetMilePosts(startUpres.InstrumentPaths, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, configData.TblLEG!, graph);
                _commonOperations.SaveStartupsandShutDownsToCsv(startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, csvResultsPath);
                
                
                /////  (Dictionary<DateTime, int> n_conn, Dictionary<DateTime, int> n_discon) = _startUpShutDown.NConnectedOrDisconnected(startUpres.ConnectionEvents, instrumentsLocalTimes);
                var qualityRes = _qualityAndValueAnalysis.GetQualityAndValueAnalysis(vbsInfo.ExternalFlowInstruments, vbsInfo.Valves, configData.TblSENSOR!, startUpres.ConnectionEvents, valueDataCache, qualityDataCache, csvResultsPath, secondCycleStartTime);
                (List<DateTime> vbsStartUps, List<DateTime> vbsShutDowns) = _vbsStartShut.GetVBSStartUpsAndShutDowns(startUpres.N_connected);
                var meterSwitchDetails = _meterSwitchOverAnalysis.DetectMeterSwitchovers(startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, startUpres.InstrumentPaths, csvResultsPath);

                var operationalTypesResult = _operationalResults.StoreOperationalTypes(vbsStartUps, vbsShutDowns, qualityRes.RocResults, meterSwitchDetails, startUpres.N_connected);
                _commonOperations.SaveDataTableToCsv(operationalTypesResult, "OperationalEventsFinalResult", csvResultsPath);
               
                List<DetailedOperationsResult> detailedOperations;
                List<FlowRocResult> flowRocs = new List<FlowRocResult>();
                (detailedOperations, flowRocs) = _detailedOperationalAnalysis.DetailedOperations(operationalTypesResult, startUpres.N_connected, startUpres.ConnectionEvents, valueDataCache, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, instrumentMilePosts, qualityRes.Instrumentaverages, qualityRes.RocResults, meterSwitchDetails, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, secondCycleStartTime, csvResultsPath, analyzeRequest.LeakEndTime, instrumentsLocalTimes, analyzeRequest.Vbs);

                if (flowRocs.Count > 0)
                {
                    _detailedOperationalAnalysis.SaveFlowRocResults(flowRocs, "FlowRocs", csvResultsPath);
                }

                return (detailedOperations, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, qualityRes.NotGoodFlowMeters, qualityRes.NotGoodQualityInfos);


            }
            catch (Exception e)
            {
                Console.WriteLine(e.ToString());
            }

            return (new List<DetailedOperationsResult>(), new Dictionary<string, List<DateTime>>(), new Dictionary<string, List<DateTime>>(), new List<string>(), new List<NotGoodQualityInfo>());

        }



    }
}
