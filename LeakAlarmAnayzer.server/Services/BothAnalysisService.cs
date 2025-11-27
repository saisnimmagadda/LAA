using Data.Repositories.Contracts;
using Domain.AnalysisEntities;
using Domain.AnalysisEntities.FB;
using Domain.AnalysisEntities.PR;
using Domain.Entities;
using InstrumentsRetriever;
using Microsoft.Extensions.Configuration;
using Services.AnalysisAlgorithms;
using Services.AnalysisAlgorithms.FB;
using Services.AnalysisAlgorithms.PR;
using Services.Contracts;
using System;
using System.Collections.Generic;
using System.Data;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services
{
    public class BothAnalysisService :IBothAnalysisService
    {
        private readonly IInputDataRepository _inputDataRepository;
        private readonly IConfiguration _configuration;
        private readonly StartUpsAndShutDownsAnalysis _startUpShutDown;
        private readonly MilePosts _milePosts;
        private readonly CommonOperations _commonOperations;
        private readonly QualityAndValueAnalysis _qualityAndValueAnalysis;
        private readonly VbsStartUpShutDowns _vbsStartShut;
        private readonly MeterSwitchOverAnalysis _meterSwitchOverAnalysis;
        private readonly OperationalResultsInCsv _operationalResults;
        private readonly AdvancedQualityAnalysis _advancedQualityAnalysis;
        private readonly FlowMetersIsolationByValves _flowMetersIsolation;
        private readonly DetailedOperationalAnalysis _detailedOperationalAnalysis;
        private readonly DynamicCorrelation _dynamicCorrelation;
        private readonly FbReportTables _fbReportTables;
        private readonly PRDynamicCorrelation _prDynamicCorrelations;
        private readonly PRReportTables _prReportTables;
        private readonly ScrapperDetectionNew _scraperDetection;
        private readonly PumpOrValveStateDetection _pumpOrValveStateDetection;
        private readonly GetTransients _getTransients;
        private readonly DeviceStateTogglingNew _deiveStateToggling;
        private readonly OperationsCorrelation _operationsCorrelation;
        private readonly PressureBehaviours _pressureBehaviours;

        public BothAnalysisService(IInputDataRepository inputDataRepository, IConfiguration configuration, StartUpsAndShutDownsAnalysis startUpsAndShutDowns, MilePosts milePosts,
                                CommonOperations commonOperations, QualityAndValueAnalysis qualityAndValueAnalysis, VbsStartUpShutDowns vbsStartUpShut,
                                MeterSwitchOverAnalysis meterSwitchOverAnalysis, OperationalResultsInCsv operationalResultsInCsv, AdvancedQualityAnalysis advancedQualityAnalysis,
                                FlowMetersIsolationByValves flowMetersIsolation, DetailedOperationalAnalysis detailedOperationalAnalysis, DynamicCorrelation dynamicCorrelation,
                                FbReportTables fbReportTables, PRDynamicCorrelation prDynamicCorrelation, PRReportTables prReportTable,
                                ScrapperDetectionNew scrapperDetection, PumpOrValveStateDetection pumpOrValveState, GetTransients getTransients,
                                DeviceStateTogglingNew deviceStateToggling, OperationsCorrelation operationsCorrelation, PressureBehaviours pressureBehaviours)
        {
            _inputDataRepository = inputDataRepository;
            _configuration = configuration;
            _startUpShutDown = startUpsAndShutDowns;
            _milePosts = milePosts;
            _commonOperations = commonOperations;
            _qualityAndValueAnalysis = qualityAndValueAnalysis;
            _vbsStartShut = vbsStartUpShut;
            _meterSwitchOverAnalysis = meterSwitchOverAnalysis;
            _operationalResults = operationalResultsInCsv;
            _advancedQualityAnalysis = advancedQualityAnalysis;
            _flowMetersIsolation = flowMetersIsolation;
            _detailedOperationalAnalysis = detailedOperationalAnalysis;
            _dynamicCorrelation = dynamicCorrelation;
            _fbReportTables = fbReportTables;
            _prDynamicCorrelations = prDynamicCorrelation;
            _prReportTables = prReportTable;
            _scraperDetection = scrapperDetection;
            _pumpOrValveStateDetection = pumpOrValveState;
            _getTransients = getTransients;
            _deiveStateToggling = deviceStateToggling;
            _operationsCorrelation = operationsCorrelation;
            _pressureBehaviours = pressureBehaviours;
        }

        private static List<(DateTime Time, int Quality)> GetQualityData(string instrument, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        {
            return _qualityDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, int Quality)>();
        }
        private static List<(DateTime Time, double Value)> GetValueData(string instrument, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache)
        {
            return _valueDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, double Value)>();
        }

        public AnalysisResult BothAnalysis(VbsInformation vbsInfo, string csvFileName, AnalyzeRequest analyzeRequest, ConfigurationData configData,
                                                                                                                        MultiDiGraph graph, DateTime secondCycleStartTime, string csvResultsPath, DateTime firstCycleDate, List<DateTime> ldTimes)
        {
            AnalysisResult res = new AnalysisResult();
            res.ResultMessage = "Leak result will be Provided";
            try
            {
                List<string> instruments = new List<string>();
                instruments.AddRange(vbsInfo.AllInstruments);
                ////var _valueDataCache = _inputDataRepository.LoadInstrumentsData(instruments, csvFiles);
                ////var _qualityDataCache = _inputDataRepository.LoadInstrumentsQuality(instruments, csvFiles);
                var _valueDataCache = _inputDataRepository.ReadParamSeries(csvFileName, instruments, false, true);
                var _qualityDataCache = _inputDataRepository.ReadParamSeriesQuality(csvFileName, instruments);
                _commonOperations.SupplyDeliveryStore(_valueDataCache, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, csvResultsPath);

                List<DateTime> instrumentsLocalTimes = _valueDataCache.Values.FirstOrDefault()?.Select(v => v.Time).OrderBy(t => t).ToList() ?? new List<DateTime>();
                StartUpAndShutDownAnalysisResult startUpres = _startUpShutDown.StartUpAndShutDowns(vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, graph, configData.TblDEVICE!, _valueDataCache, instrumentsLocalTimes);

                var instrumentMilePosts = _milePosts.GetMilePosts(startUpres.InstrumentPaths, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, configData.TblLEG!, graph);
                _commonOperations.SaveStartupsandShutDownsToCsv(startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, csvResultsPath);
                /////  (Dictionary<DateTime, int> n_conn, Dictionary<DateTime, int> n_discon) = _startUpShutDown.NConnectedOrDisconnected(startUpres.ConnectionEvents, instrumentsLocalTimes);
                var qualityRes = _qualityAndValueAnalysis.GetQualityAndValueAnalysis(vbsInfo.ExternalFlowInstruments, vbsInfo.Valves, configData.TblSENSOR!, startUpres.ConnectionEvents, _valueDataCache, _qualityDataCache, csvResultsPath, secondCycleStartTime);
                (List<DateTime> vbsStartUps, List<DateTime> vbsShutDowns) = _vbsStartShut.GetVBSStartUpsAndShutDowns(startUpres.N_connected);
                var meterSwitchDetails = _meterSwitchOverAnalysis.DetectMeterSwitchovers(startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, startUpres.InstrumentPaths, csvResultsPath);

                var operationalTypesResult = _operationalResults.StoreOperationalTypes(vbsStartUps, vbsShutDowns, qualityRes.RocResults, meterSwitchDetails, startUpres.N_connected);
                if (operationalTypesResult == null) return res;
                _commonOperations.SaveDataTableToCsv(operationalTypesResult, "OperationalEventsFinalResult", csvResultsPath);
                var effectedFlowMeters = _advancedQualityAnalysis.EffectedFlowMetersInAdvancedQualityAnalysis(qualityRes.NotGoodFlowMeters, qualityRes.NotGoodValves, startUpres.InstrumentPaths, _valueDataCache, _qualityDataCache, startUpres.ConnectionEvents, qualityRes.InstrumentsQualities, csvResultsPath);
                List<ManuallyClosedOrBadlyClosed> manuallyOrBadlyClosedValves = new List<ManuallyClosedOrBadlyClosed>();
                List<FlowMetersIsolationResult> flowMetersIsolatedByValves = new List<FlowMetersIsolationResult>();
                List<DetailedOperationsResult> detailedOperations = new List<DetailedOperationsResult>();
                List <FlowRocResult>flowRocs = new List<FlowRocResult >();
                if (effectedFlowMeters.Any())
                {
                    manuallyOrBadlyClosedValves = _flowMetersIsolation.ValvesClosedManuallyOrBadly(graph, _valueDataCache, _qualityDataCache);

                    flowMetersIsolatedByValves = _flowMetersIsolation.FlowMetersIsolations(operationalTypesResult, manuallyOrBadlyClosedValves, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, effectedFlowMeters, startUpres.ConnectionEvents, startUpres.InstrumentPaths, analyzeRequest.Vbs, _valueDataCache, _qualityDataCache, instrumentMilePosts, secondCycleStartTime, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, csvResultsPath);

                }
                if (!flowMetersIsolatedByValves.Any() || !effectedFlowMeters.Any())
                {
                    (detailedOperations, flowRocs) = _detailedOperationalAnalysis.DetailedOperations(operationalTypesResult, startUpres.N_connected, startUpres.ConnectionEvents, _valueDataCache, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, instrumentMilePosts, qualityRes.Instrumentaverages, qualityRes.RocResults, meterSwitchDetails, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, secondCycleStartTime, csvResultsPath, analyzeRequest.LeakEndTime, instrumentsLocalTimes, analyzeRequest.Vbs);
                }

                List<OperationsTrends> opTrends1 = new List<OperationsTrends>();
                var operationalEvents = _dynamicCorrelation.GetFormattedEvents(detailedOperations, flowMetersIsolatedByValves, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime, analyzeRequest.LeakMilePost, opTrends1);

                

                (bool isOperationalLeakFB, List<OperationalLeakAlarmsResult> operationalLeaksFB, double fbCausalitySum, List<(DateTime Time, double Value)> instantFbs) = _dynamicCorrelation.CorrelateOperationalLeaks(operationalEvents, analyzeRequest.AvgPeriod, configData.HistoricalFrequency, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, _valueDataCache, configData.TblLEG!, configData.ModelFrequency, startUpres.ConnectionEvents, flowMetersIsolatedByValves.Any(), csvResultsPath, analyzeRequest.Vbs, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, flowRocs, ldTimes, detailedOperations);

                if (flowRocs.Count > 0)
                {
                    _detailedOperationalAnalysis.SaveFlowRocResults(flowRocs, "FlowRocs", csvResultsPath);
                }
                if (detailedOperations.Count > 0)
                {
                    _detailedOperationalAnalysis.SaveDetailedOperationalResultsToCsv(detailedOperations, "Detailed Operational Analysis", csvResultsPath);
                }

                DataTable operationalEventsTable = _dynamicCorrelation.OperationDetails(operationalEvents);
                _commonOperations.SaveDataTableToCsv(operationalEventsTable, "Formatted Operations Result", csvResultsPath);

                DataTable operationsCausalityFB = _dynamicCorrelation.OperationLeaksTable(operationalLeaksFB);

                SaveDataTableToCsv(operationsCausalityFB, "operationsCausalityFB", csvResultsPath);
                //////////////////////

                List<ScraperDetectionResult> scraperEvents = new List<ScraperDetectionResult>();

                List<PumpOrValveStateDetectionResult> deviceStateEvents = new List<PumpOrValveStateDetectionResult>();
                List<DeviceStateToggleResult> devicesStateToggles;
                List<GetTransientsResult> pressureTransients = new List<GetTransientsResult>();

                List<GetTransientsResult> calPressureTransients = new List<GetTransientsResult>();
                List<NotGoodQualityInfo> notGoodQualityInfo = new List<NotGoodQualityInfo>();
                var _calcDataCache = _inputDataRepository.ReadParamSeries(csvFileName, vbsInfo.CalculatedPressures, true, false);

                foreach (string instrument in vbsInfo.PigInstruments)
                {
                    var qualityData = GetQualityData(instrument, _qualityDataCache);
                    var valueData = GetValueData(instrument, _valueDataCache);
                    var res1 = _scraperDetection.GetScraperEvents(qualityData, valueData, instrument, graph, configData.TblLEG!, configData.TblSENSOR!, secondCycleStartTime);
                    scraperEvents.AddRange(res1);
                    _ = _qualityAndValueAnalysis.GetQualities(instrument, _qualityDataCache, notGoodQualityInfo, secondCycleStartTime);
                }

                foreach (string instrument in vbsInfo.Valves)
                {
                    var qualityData = GetQualityData(instrument, _qualityDataCache);
                    var valueData = GetValueData(instrument, _valueDataCache);
                    deviceStateEvents.AddRange(_pumpOrValveStateDetection.StateDetection(qualityData, valueData, instrument, graph, configData.TblLEG!, configData.TblDEVICE!, false, secondCycleStartTime));
                }
                foreach (string instrument in vbsInfo.Pumps)
                {
                    var qualityData = GetQualityData(instrument, _qualityDataCache);
                    var valueData = GetValueData(instrument, _valueDataCache);
                    deviceStateEvents.AddRange(_pumpOrValveStateDetection.StateDetection(qualityData, valueData, instrument, graph, configData.TblLEG!, configData.TblDEVICE!, true, secondCycleStartTime));
                    _ = _qualityAndValueAnalysis.GetQualities(instrument, _qualityDataCache, notGoodQualityInfo, secondCycleStartTime);
                }

                int trasnsientId = 1;
                foreach (string instrument in vbsInfo.PressureInstruments)
                {
                    ////pressureTransients.AddRange(_getTransients.GetTransientsInfo(GetValueData(instrument,_valueDataCache), instrument, secondCycleStartTime, ref trasnsientId));
                    pressureTransients.AddRange(_pressureBehaviours.GetTransientsInfo(GetValueData(instrument, _valueDataCache), instrument, secondCycleStartTime, ref trasnsientId));
                }

                trasnsientId = 1;
                foreach (string instrument in vbsInfo.CalculatedPressures)
                {
                    ////pressureTransients.AddRange(_getTransients.GetTransientsInfo(GetValueData(instrument,_valueDataCache), instrument, secondCycleStartTime, ref trasnsientId));
                    pressureTransients.AddRange(_pressureBehaviours.GetTransientsInfo(GetValueData(instrument, _calcDataCache), instrument, secondCycleStartTime, ref trasnsientId));
                }

                devicesStateToggles = _deiveStateToggling.DeviceStateTogglings(deviceStateEvents, instruments, configData.TblSENSOR!, configData.TblLEG!, configData.TblDEVICE!, graph);
                if (deviceStateEvents.Count > 0)
                {
                    SaveDeviceStateEvents(deviceStateEvents, "PumpOrValveStateChangeDetections", csvResultsPath);
                }
                if (scraperEvents.Count > 0)
                {
                    SaveScraperEvents(scraperEvents, "ScraperEvents", csvResultsPath);
                }
                if (devicesStateToggles.Count > 0)
                {
                    SaveDeviceToggles(devicesStateToggles, "DeviceStateToggles", csvResultsPath);
                }
                if (pressureTransients.Count > 0)
                {
                    SavePressureTransients(pressureTransients, "Pressure Transients", csvResultsPath);
                }
                List<OperationsTrends> opTrends2 = new List<OperationsTrends>();
                var operationCorrelations = _operationsCorrelation.GetOperationsCorrelations(detailedOperations, deviceStateEvents, scraperEvents, devicesStateToggles, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime, analyzeRequest.LeakMilePost, opTrends2);
                (_, List<OperationalLeakAlarmsResult> operationalLeaksPR, double prCausalitySum) = _prDynamicCorrelations.GetDynamicCorrelations(operationCorrelations, pressureTransients, analyzeRequest.AvgPeriod, configData.HistoricalFrequency,  _valueDataCache, configData.TblLEG!, configData.ModelFrequency, csvResultsPath, configData.TblSENSOR!, graph, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime, ldTimes);
                bool isFalseLeak = fbCausalitySum + prCausalitySum >= 0.3;
                (string resultMessage, List<string> effInstruments, List<string> effQualities) = _commonOperations.ResultMessageBoth(fbCausalitySum, prCausalitySum, operationalLeaksFB, flowMetersIsolatedByValves, detailedOperations, isFalseLeak, manuallyOrBadlyClosedValves,
                                                                                                     operationalLeaksPR, operationCorrelations, pressureTransients, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, deviceStateEvents, scraperEvents, devicesStateToggles);
                DataTable operationsCausalityPR = _dynamicCorrelation.OperationLeaksTable(operationalLeaksPR);
                SaveDataTableToCsv(operationsCausalityPR, "operationsCausalityPR", csvResultsPath);

                DataTable operationsCausality = fbCausalitySum >= prCausalitySum ? operationsCausalityFB : operationsCausalityPR;

                DataTable first3Rows = operationsCausality.AsEnumerable()
                                 .Take(3)
                                 .CopyToDataTable();

                PressureTrends(pressureTransients, opTrends2);

                //// List<AffectedInstrumentDetails> affInstruments;
                List<LeakResultTable> lkResultTable;
                List<AffectedInstrumentsDetailsTable> affInstruments;
                List<OperationsInstruments> opInstruments;
                if (fbCausalitySum > prCausalitySum)
                {
                    /////affInstruments= _commonOperations.GetEffectedDetailsFB(operationalLeaksFB.Take(3).ToList(), flowMetersIsolatedByValves, detailedOperations, flowMetersIsolatedByValves.Any(), notGoodFlowMeters, instrumentStartUps, instrumentShutDowns, firstCycleDate);
                    affInstruments = _fbReportTables.GetAffectedInstrumentsTable(operationalLeaksFB, flowMetersIsolatedByValves, detailedOperations, flowMetersIsolatedByValves.Any(), qualityRes.NotGoodFlowMeters, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, firstCycleDate, instantFbs, analyzeRequest.Vbs, vbsInfo.DeliveryFlowInstruments);
                   ( lkResultTable, opInstruments )= _fbReportTables.GetLeakResultFB(operationalLeaksFB, flowMetersIsolatedByValves, detailedOperations, isOperationalLeakFB, manuallyOrBadlyClosedValves, "FlowBalance", startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, firstCycleDate, analyzeRequest.Vbs, instantFbs, vbsInfo.DeliveryFlowInstruments, effInstruments, effQualities);
                    res.OperationalTrends = opTrends1;
                    
                }
                else
                {
                    //////affInstruments = _commonOperations.EffectedInstrumentsPR(operationalLeaksPR.Take(3).ToList(), detailedOperations, instrumentStartUps, instrumentShutDowns, pressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, notGoodFlowMeters, firstCycleDate);
                    affInstruments = _prReportTables.GetAffectedInstrumentsTable(operationalLeaksPR, detailedOperations, pressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, qualityRes.NotGoodFlowMeters, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, firstCycleDate, vbsInfo.DeliveryFlowInstruments);
                    (lkResultTable,opInstruments) = _prReportTables.GetLeakResultPR(operationalLeaksPR, detailedOperations, pressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, startUpres.InstrumentStartUps, startUpres.InstrumentShutDowns, firstCycleDate, "PackingRate", effInstruments, effQualities);
                    res.OperationalTrends = opTrends2;
                }
                notGoodQualityInfo.AddRange(qualityRes.NotGoodQualityInfos);

                res.ResultMessage = resultMessage;
                res.EffectedInstruments = effInstruments;
                res.EffectedQualities = effQualities;
                res.CausalityTable = first3Rows;
                res.AffectedInstrumentsTbale = affInstruments;
                res.LeakResultsTable = lkResultTable;
                res.OperationsEffectedInstruments = opInstruments;
                

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());
            }
            return res;
        }

        public void PressureTrends(List<GetTransientsResult> pressures, List<OperationsTrends> operationsTrends)
        {
            foreach (var presEvent in pressures)
            {
                OperationsTrends op = new OperationsTrends()
                {
                    OperationName = "ROC in Pressure",
                    StartTime = presEvent.TransientStartTime,
                    EndTime = presEvent.TransientEndTime,
                    InstrumentsInvolved = new List<string>() { presEvent.InstrumentName }

                };
                operationsTrends.Add(op);
            }
        }
        public void SaveDataTableToCsv(DataTable table, string file, string csvResultsPath)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string folderPath = string.Format(_configuration["LAAResults"]!, drive) + $@"\{csvResultsPath}";
            string fileName = $"{file}.csv";
            string csvPath = Path.Combine(folderPath, fileName);

            // Ensure the folder exists
            Directory.CreateDirectory(folderPath);

            

            using (StreamWriter writer = new StreamWriter(csvPath))
            {
                // Write result message on first line
                ////  writer.WriteLine(resultMessage);

                // Write header on second line
                for (int i = 0; i < table.Columns.Count; i++)
                {
                    writer.Write(table.Columns[i].ColumnName);
                    if (i < table.Columns.Count - 1)
                        writer.Write(",");
                }
                writer.WriteLine();

                // Write data rows starting from third line
                foreach (DataRow row in table.Rows)
                {
                    for (int i = 0; i < table.Columns.Count; i++)
                    {
                        var value = row[i]?.ToString()?.Replace(",", ""); // Clean value
                        writer.Write(value);
                        if (i < table.Columns.Count - 1)
                            writer.Write(",");
                    }
                    writer.WriteLine();
                }
            }
        }


        private void SaveDeviceStateEvents(List<PumpOrValveStateDetectionResult> deviceStateEvents, string name, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns for ValveStateDetectionResult properties
                dataTable.Columns.Add("IsPumpStateDetected", typeof(bool));
                dataTable.Columns.Add("IsValveStateDetected", typeof(bool));
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("IsGoodQuality", typeof(bool));
                dataTable.Columns.Add("DetectedTime", typeof(DateTime));

                dataTable.Columns.Add("LegName", typeof(string));
                dataTable.Columns.Add("MilePost", typeof(double));

                // Add data rows
                foreach (var valveEvent in deviceStateEvents)
                {
                    dataTable.Rows.Add(
                        valveEvent.IsPumpStateDetected,
                        valveEvent.IsValveStateDetected,
                        valveEvent.InstrumentName,
                        valveEvent.IsGoodQuality,
                        valveEvent.DetectedTime,

                        valveEvent.LegName,
                        valveEvent.MilePost
                    );
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    name,
                    csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving valve state events CSV: {ex.Message}");
            }
        }

        private void SaveScraperEvents(List<ScraperDetectionResult> scraperEvents, string name, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns for ScraperDetectionResult properties
                dataTable.Columns.Add("IsScraperDetected", typeof(bool));
                dataTable.Columns.Add("IsScraperLaunched", typeof(bool));
                dataTable.Columns.Add("IsScraperRecieved", typeof(bool));
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("IsGoodQuality", typeof(bool));
                dataTable.Columns.Add("StartTime", typeof(DateTime));
                dataTable.Columns.Add("EndTime", typeof(DateTime));
                dataTable.Columns.Add("LegName", typeof(string));
                dataTable.Columns.Add("MilePost", typeof(double));

                // Add data rows
                foreach (var scraperEvent in scraperEvents)
                {
                    dataTable.Rows.Add(
                        scraperEvent.IsScraperDetected,
                        scraperEvent.IsScraperLaunched,
                        scraperEvent.IsScraperRecieved,
                        scraperEvent.InstrumentName,
                        scraperEvent.IsGoodQuality,
                        scraperEvent.StartTime,
                        scraperEvent.EndTime,
                        scraperEvent.LegName,
                        scraperEvent.MilePost
                    );
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    name,
                    csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving scraper events CSV: {ex.Message}");
            }
        }
        private void SaveDeviceToggles(List<DeviceStateToggleResult> devicesStateToggles, string name, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns for DeviceStateToggleResult properties
                dataTable.Columns.Add("EventType", typeof(string));
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("IsGoodQuality", typeof(bool));
                dataTable.Columns.Add("ToggleStart", typeof(DateTime));
                dataTable.Columns.Add("ToggleEnd", typeof(DateTime));
                dataTable.Columns.Add("LegName", typeof(string));
                dataTable.Columns.Add("MilePost", typeof(double));
                dataTable.Columns.Add("NumberOfCycles", typeof(int));

                // Add data rows
                foreach (var deviceToggle in devicesStateToggles)
                {
                    dataTable.Rows.Add(
                        deviceToggle.EventType,
                        deviceToggle.InstrumentName,
                        deviceToggle.IsGoodQuality,
                        deviceToggle.ToggleStart,
                        deviceToggle.ToggleEnd,
                        deviceToggle.LegName,
                        deviceToggle.MilePost,
                        deviceToggle.NumberOfCycles
                    );
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    name,
                    csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving device toggles CSV: {ex.Message}");
            }
        }
        private void SavePressureTransients(List<GetTransientsResult> pressureTransients, string name, string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns for GetTransientsResult properties
                dataTable.Columns.Add("Id", typeof(int));
                dataTable.Columns.Add("InstrumentName", typeof(string));
                dataTable.Columns.Add("TransientStartTime", typeof(DateTime));
                dataTable.Columns.Add("TransientEndTime", typeof(DateTime));
                dataTable.Columns.Add("HighMagnitudes", typeof(string)); // Convert list to comma-separated string

                // Add data rows
                foreach (var transient in pressureTransients)
                {
                    dataTable.Rows.Add(
                        transient.Id,
                        transient.InstrumentName,
                        transient.TransientStartTime,
                        transient.TransientEndTime,
                        string.Join(",", transient.HighMagnitudes) // Convert list to string
                    );
                }

                // Save using the repository method
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    name,
                    csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving pressure transients CSV: {ex.Message}");
            }
        }

    }
}
