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
using System.Diagnostics.Metrics;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Services
{
    public class PRAnalysisService :IPRAnalysisService
    {
        private readonly ScrapperDetectionNew _scraperDetection;
        private readonly PumpOrValveStateDetection _pumpOrValveStateDetection;
        private readonly GetTransients _getTransients;
        private readonly DeviceStateTogglingNew _deiveStateToggling;
        private readonly OperationalTypes _operatingTypes;
        private readonly PRDynamicCorrelation _prDynamicCorrelations;
        private readonly IInputDataRepository _inputDataRepository;
        private readonly OperationsCorrelation _operationsCorrelation;
        private readonly DynamicCorrelation _dynamicCorrelation;
        private readonly CommonOperations _commonOperations;
        private readonly PRReportTables _prReportTables;
        private readonly IConfiguration _configuration;
        private readonly PressureBehaviours _pressureBehaviours;
        private readonly QualityAndValueAnalysis _qualityAndValueAnalysis;
        public PRAnalysisService(ScrapperDetectionNew scrapperDetection, PumpOrValveStateDetection pumpOrValveStateDetection, GetTransients getTransients,
                                 DeviceStateTogglingNew deiveStateToggling, OperationalTypes operatingTypes, PRDynamicCorrelation prDynamicCorrelations, IInputDataRepository inputDataRepo, 
                                 OperationsCorrelation operationsCorrelation, DynamicCorrelation dynamicCorrelation, CommonOperations commonOperations, PRReportTables pRReportTables, IConfiguration configuration, PressureBehaviours pressureBehaviours,
                                 QualityAndValueAnalysis qualityAndValueAnalysis)
        {
            _scraperDetection = scrapperDetection;
            _pumpOrValveStateDetection = pumpOrValveStateDetection;
            _getTransients = getTransients;
            _deiveStateToggling = deiveStateToggling;
            _operatingTypes = operatingTypes;
            _prDynamicCorrelations = prDynamicCorrelations;
            _inputDataRepository = inputDataRepo;
            _operationsCorrelation = operationsCorrelation;
            _dynamicCorrelation = dynamicCorrelation;
            _commonOperations = commonOperations;
            _prReportTables = pRReportTables;
            _configuration = configuration;
            _pressureBehaviours= pressureBehaviours;
            _qualityAndValueAnalysis = qualityAndValueAnalysis;
        }
        private static List<(DateTime Time, int Quality)> GetQualityData(string instrument, Dictionary<string, List<(DateTime Time, int Quality)>> _qualityDataCache)
        {
            return _qualityDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, int Quality)>();
        }
        private static List<(DateTime Time, double Value)> GetValueData(string instrument, Dictionary<string, List<(DateTime Time, double Value)>> _valueDataCache)
        {
            return _valueDataCache.TryGetValue(instrument, out var data) ? data : new List<(DateTime Time, double Value)>();
        }

        public AnalysisResult PRAnalysis(VbsInformation vbsInfo, string csvFileName, AnalyzeRequest analyzeRequest, ConfigurationData configData,
                                                                                                                        MultiDiGraph graph, DateTime secondCycleStartTime, string csvResultsPath, DateTime firstCycleDate, List<DateTime>ldTimes)
        {
            AnalysisResult res = new AnalysisResult();
            List<string> fileNames= new List<string>();
            res.ResultMessage = "Leak result will be Provided";
            try
            {
                List<string> instruments = new List<string>();
                instruments.AddRange(vbsInfo.AllInstruments);
                ////var _valueDataCache = _inputDataRepository.LoadInstrumentsData(instruments, csvFiles);
                ////var _qualityDataCache = _inputDataRepository.LoadInstrumentsQuality(instruments, csvFiles);
                var _valueDataCache = _inputDataRepository.ReadParamSeries(csvFileName, instruments, false, true);
                var _qualityDataCache = _inputDataRepository.ReadParamSeriesQuality(csvFileName, instruments);
                var _calcDataCache = _inputDataRepository.ReadParamSeries(csvFileName, vbsInfo.CalculatedPressures, true, false);
                
                _commonOperations.SupplyDeliveryStore(_valueDataCache, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, csvResultsPath);

                List<ScraperDetectionResult> scraperEvents = new List<ScraperDetectionResult>();

                List<PumpOrValveStateDetectionResult> deviceStateEvents = new List<PumpOrValveStateDetectionResult>();
                List<DeviceStateToggleResult> devicesStateToggles;
                List<GetTransientsResult> pressureTransients = new List<GetTransientsResult>();
                List<GetTransientsResult> calPressureTransients = new List<GetTransientsResult>();
                List<NotGoodQualityInfo> notGoodQualityInfo= new List<NotGoodQualityInfo>();


                foreach (string instrument in vbsInfo.PigInstruments)
                {
                    var qualityData = GetQualityData(instrument,_qualityDataCache);
                    var valueData = GetValueData(instrument,_valueDataCache);
                    var res1 = _scraperDetection.GetScraperEvents(qualityData, valueData, instrument, graph, configData.TblLEG!, configData.TblSENSOR!, secondCycleStartTime);
                    scraperEvents.AddRange(res1);
                    _ = _qualityAndValueAnalysis.GetQualities(instrument, _qualityDataCache, notGoodQualityInfo, secondCycleStartTime);
                }

                foreach(string instrument in vbsInfo.Valves)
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
                    fileNames.Add("PumpOrValveStateChangeDetections");
                    SaveDeviceStateEvents(deviceStateEvents, "PumpOrValveStateChangeDetections", csvResultsPath);
                }
                if (scraperEvents.Count > 0)
                {
                    fileNames.Add("ScraperEvents");
                    SaveScraperEvents(scraperEvents, "ScraperEvents", csvResultsPath);
                }
                if (devicesStateToggles.Count > 0)
                {
                    fileNames.Add("DeviceStateToggles");
                    SaveDeviceToggles(devicesStateToggles, "DeviceStateToggles", csvResultsPath);
                }
                if (pressureTransients.Count > 0)
                {
                    fileNames.Add("Pressure Transients");
                    SavePressureTransients(pressureTransients, "Pressure Transients", csvResultsPath);
                }
                if (calPressureTransients.Count > 0)
                {
                    fileNames.Add("Calculated Pressure Transients");
                    SavePressureTransients(calPressureTransients, "Calculated Pressure Transients", csvResultsPath);
                }

                

                (List<DetailedOperationsResult> detailedVBOperations, Dictionary<string, List<DateTime>> instrumentStartUps, Dictionary<string, List<DateTime>> instrumentShutDowns, List<string> notGoodFlowMeters, List<NotGoodQualityInfo> notGoodQualityInfos) = _operatingTypes.GetOperationsTypes(vbsInfo, analyzeRequest, configData, graph, secondCycleStartTime, csvResultsPath, _valueDataCache, _qualityDataCache);
                List<OperationsTrends> opTrends = new List<OperationsTrends>();
                var operationCorrelations = _operationsCorrelation.GetOperationsCorrelations(detailedVBOperations, deviceStateEvents, scraperEvents, devicesStateToggles, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime, analyzeRequest.LeakMilePost, opTrends);
                
                
                (bool isOperationalLeak, List<OperationalLeakAlarmsResult> operationalLeaks, double causalityPressures) = _prDynamicCorrelations.GetDynamicCorrelations(operationCorrelations, pressureTransients, analyzeRequest.AvgPeriod, configData.HistoricalFrequency, _valueDataCache, configData.TblLEG!, configData.ModelFrequency, csvResultsPath, configData.TblSENSOR!, graph, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime, ldTimes);
                
                
                (bool isOperationalLeakCalP, List<OperationalLeakAlarmsResult> operationalLeaksCalP, double causalityCalPressures) = _prDynamicCorrelations.GetDynamicCorrelations(operationCorrelations, calPressureTransients, analyzeRequest.AvgPeriod, configData.HistoricalFrequency, _valueDataCache, configData.TblLEG!, configData.ModelFrequency, csvResultsPath, configData.TblSENSOR!, graph, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime, ldTimes);

                if (causalityPressures >= 0.3)
                {
                    DataTable operationsCausality = _dynamicCorrelation.OperationLeaksTable(operationalLeaks);
                    (string resultMessage, List<string> effInstruments, List<string> effQualities) = _commonOperations.ResultMessagePR(operationalLeaks, operationCorrelations, pressureTransients, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, isOperationalLeak, instrumentStartUps, instrumentShutDowns, deviceStateEvents, scraperEvents, devicesStateToggles, "PackingRate");
                    SaveDataTableToCsv(operationsCausality, "operationsCausality", resultMessage, csvResultsPath);
                    DataTable first3Rows = operationsCausality.AsEnumerable().Take(3).CopyToDataTable();

                    List<AffectedInstrumentsDetailsTable> affInstruments = _prReportTables.GetAffectedInstrumentsTable(operationalLeaks, detailedVBOperations, pressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, notGoodFlowMeters, instrumentStartUps, instrumentShutDowns, firstCycleDate, vbsInfo.DeliveryFlowInstruments);
                    (var lkResultTable, var opInstruments) = _prReportTables.GetLeakResultPR(operationalLeaks, detailedVBOperations, pressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, instrumentStartUps, instrumentShutDowns, firstCycleDate, "PackingRate", effInstruments, effQualities);

                    PressureTrends(pressureTransients, opTrends);
                    res.ResultMessage = resultMessage;
                    res.EffectedInstruments = effInstruments;
                    res.EffectedQualities = effQualities;
                    res.CausalityTable = first3Rows;
                    res.AffectedInstrumentsTbale = affInstruments;
                    res.LeakResultsTable = lkResultTable;
                    res.OperationsEffectedInstruments= opInstruments;
                }
                else if(causalityCalPressures>causalityPressures) 
                {
                    DataTable operationsCausality = _dynamicCorrelation.OperationLeaksTable(operationalLeaksCalP);
                    (string resultMessage, List<string> effInstruments, List<string> effQualities) = _commonOperations.ResultMessageCalcPR(operationalLeaksCalP, operationCorrelations, calPressureTransients, vbsInfo.SupplyFlowInstruments, vbsInfo.DeliveryFlowInstruments, isOperationalLeakCalP, instrumentStartUps, instrumentShutDowns, deviceStateEvents, scraperEvents, devicesStateToggles, "PackingRate");
                    SaveDataTableToCsv(operationsCausality, "operationsCausality", resultMessage, csvResultsPath);
                    DataTable first3Rows = operationsCausality.AsEnumerable().Take(3).CopyToDataTable();

                    List<AffectedInstrumentsDetailsTable> affInstruments = _prReportTables.GetAffectedInstrumentsTable(operationalLeaks, detailedVBOperations, calPressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, notGoodFlowMeters, instrumentStartUps, instrumentShutDowns, firstCycleDate, vbsInfo.DeliveryFlowInstruments);
                    (var lkResultTable, var opInstruments) = _prReportTables.GetLeakResultCalcPR(operationalLeaks, detailedVBOperations, calPressureTransients, deviceStateEvents, scraperEvents, devicesStateToggles, operationCorrelations, instrumentStartUps, instrumentShutDowns, firstCycleDate, "PackingRate", pressureTransients,configData, vbsInfo.PressureInstruments, effInstruments, effQualities);

                    PressureTrends(calPressureTransients, opTrends);

                    res.ResultMessage = resultMessage;
                    res.EffectedInstruments = effInstruments;
                    res.EffectedQualities = effQualities;
                    res.CausalityTable = first3Rows;
                    res.AffectedInstrumentsTbale = affInstruments;
                    res.LeakResultsTable = lkResultTable;
                    res.OperationsEffectedInstruments = opInstruments;
                }
                var sortedTrends = opTrends.OrderBy(r => r.StartTime).ToList();

                notGoodQualityInfo.AddRange(notGoodQualityInfos);
                res.OperationalTrends = sortedTrends;
                res.NotGoodQualityInfos = notGoodQualityInfo;
                fileNames.Add("operationsCausality");

            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.ToString());   
            }

            return res;
        }

        public void PressureTrends(List<GetTransientsResult> pressures, List<OperationsTrends> operationsTrends)
        {
            foreach(var presEvent in pressures)
            {
                OperationsTrends op = new OperationsTrends()
                {
                    OperationName = "ROC in Pressure",
                    StartTime= presEvent.TransientStartTime,
                    EndTime= presEvent.TransientEndTime,
                    InstrumentsInvolved=new List<string>() { presEvent.InstrumentName}

                };
                operationsTrends.Add(op);
            }
        }

        public void SaveDataTableToCsv(DataTable table, string file, string resultMessage, string csvResultsPath)
        {
            string drive = _configuration["LDSystemInstallationDrive"]!;
            string folderPath = string.Format(_configuration["LAAResults"]!, drive) + $@"\{csvResultsPath}";
            string fileName = $"{file}.csv";
            string textFileName = "Result Message.txt";
            string csvPath = Path.Combine(folderPath, fileName);

            string fullPath = Path.Combine(folderPath, textFileName);



            // Ensure the folder exists
            Directory.CreateDirectory(folderPath);

            // Write to the file (overwrites if it already exists)
            File.WriteAllText(fullPath, resultMessage);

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

        private void SaveOperationsCorrelationResults(
    List<OperationsCorrelationResults> data,
    string name,
    string csvResultsPath)
        {
            try
            {
                DataTable dataTable = new DataTable();

                // Add columns
                dataTable.Columns.Add("EventId", typeof(int));
                dataTable.Columns.Add("EventType", typeof(string));
                dataTable.Columns.Add("EventStartTime", typeof(DateTime));
                dataTable.Columns.Add("EventEndTime", typeof(DateTime));
                dataTable.Columns.Add("MilePost", typeof(double));
                dataTable.Columns.Add("LeakStartTime", typeof(DateTime));
                dataTable.Columns.Add("LeakEndTime", typeof(DateTime));
                dataTable.Columns.Add("LeakMilePost", typeof(double));
                dataTable.Columns.Add("EffectedFlows", typeof(string)); // CSV-safe string

                // Add rows
                foreach (var x in data)
                {
                    dataTable.Rows.Add(
                        x.EventId,
                        x.EventType,
                        x.EventStartTime,
                        x.EventEndTime,
                        x.MilePost,
                        x.LeakStartTime,
                        x.LeakEndTime,
                        x.LeakMilePost,
                        x.EffectedFlows   // string already safe
                    );
                }

                // Save using your common CSV writer
                _commonOperations.SaveDataTableToCsv(
                    dataTable,
                    name,
                    csvResultsPath
                );
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error saving operations correlation CSV: {ex.Message}");
            }
        }


    }
}
