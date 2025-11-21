using Domain.AnalysisEntities;
using Domain.DTOs;
using Domain.Entities;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Services;
using Services.AnalysisAlgorithms;
using Services.Contracts;
using Services.Manage;
using Services.Manage.NewDataExtractor;
using System.Data;
using System.Reflection;

namespace LeakAlarmAnayzer.server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AlarmAnalysisController : ControllerBase
    {
        private readonly IConfiguration _configuration;
        private readonly IDataLoadingService _dataLoadingService;
        private readonly LdTrendsBatchFileManager _ldTrendsBatchFileManager;
        private readonly BatFileExecutor _batFileExecutor;
        private readonly IPrimaryCauseAnalysisService _primaryCauseAnalysisService;
        private readonly IFBAnalysisService _fbanalysisService;
        private readonly CommonOperations _commonOperations;
        private readonly ILeakAlarmsService _leakAlarmsService;
        private readonly IPRAnalysisService _prAnalysisService;
        private readonly IBothAnalysisService _bothAnalysisService;
        private readonly BatFileCreator _batFileCreator;
        public AlarmAnalysisController(IConfiguration configuration, IDataLoadingService dataLoadingService, LdTrendsBatchFileManager ldTrendsBatchFileManager, BatFileExecutor batFileExecutor,
                                       IPrimaryCauseAnalysisService primaryCauseAnalysisService, IFBAnalysisService fbanalysisService, CommonOperations commonOperations, ILeakAlarmsService leakAlarmsService,
                                       IPRAnalysisService prAnalysisService, IBothAnalysisService bothAnalysisService, BatFileCreator batFileCreator)
        {
            _configuration = configuration;
            _dataLoadingService = dataLoadingService;
            _ldTrendsBatchFileManager = ldTrendsBatchFileManager;
            _batFileExecutor = batFileExecutor;
            _primaryCauseAnalysisService = primaryCauseAnalysisService;
            _fbanalysisService = fbanalysisService;
            _commonOperations = commonOperations;
            _leakAlarmsService = leakAlarmsService;
            _prAnalysisService = prAnalysisService;
            _bothAnalysisService = bothAnalysisService;
            _batFileCreator = batFileCreator;
        }

        [HttpPost("Analyze")]
        public async Task<IActionResult> Analyze([FromBody] AnalyzeRequestDto request)
        {
            try
            {
                AnalyzeRequest analyzeRequest = _dataLoadingService.GetRequestData(request);
                var configData = await _dataLoadingService.LoadDataTables(analyzeRequest.Model);
                ConfigurationData structuredConfigData = _dataLoadingService.StructuredConfigData(configData, analyzeRequest.Vbs, analyzeRequest.AvgPeriod);


                string safeDate = analyzeRequest.LeakStartTime.ToString("yyyy-MM-dd_HH-mm-ss");
                string csvResultsPath = analyzeRequest.Model + "_" + analyzeRequest.Vbs + "_" + analyzeRequest.AvgPeriod + "_" + safeDate;

                ////(List<string> trendCsvFiles, DateTime secondCycleStartDate) = await _ldTrendsBatchFileManager.CreateTrendsBatchFile(configData, analyzeRequest.Model, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime.AddMinutes(1).ToString(), analyzeRequest.Vbs, analyzeRequest.AvgPeriod, structuredConfigData.HistoricalFrequency, structuredConfigData.Persistence, "Both");
                (List<string> trendCsvFiles, List<string>batFiles,DateTime secondCycleStartDate) = await _batFileCreator.CreateTrendsBatchFile(configData, analyzeRequest.Model, analyzeRequest.LeakStartTime, analyzeRequest.LeakEndTime.AddMinutes(1).ToString(), analyzeRequest.Vbs, analyzeRequest.AvgPeriod, structuredConfigData.HistoricalFrequency, structuredConfigData.Persistence, "Both");

                string csvFileName =_dataLoadingService.MergeCsvFiles(trendCsvFiles);

                var trendBatchFile = trendCsvFiles[trendCsvFiles.Count - 1]; // Batch file is the last file in the list
                trendCsvFiles.RemoveAt(trendCsvFiles.Count - 1); // Remove the batch file from the list then Execute Bat File

                if (Convert.ToBoolean(_configuration["IsBatFileExecute"]))
                {
                    await _batFileExecutor.RunBatchFileAsync(trendBatchFile);
                }
                var networkX = await _dataLoadingService.GetNetWorkX(configData, analyzeRequest.Model, analyzeRequest.Vbs, trendCsvFiles);

                var vbsInfo = _dataLoadingService.GetVBSInfo(networkX, structuredConfigData, analyzeRequest.Vbs);

                (string primaryCause, List<DateTime>ldTimes )= _primaryCauseAnalysisService.AnalyzeBasicParameters(csvFileName, secondCycleStartDate, analyzeRequest.LeakStartTime, csvResultsPath);
                DateTime firstCycleDate = analyzeRequest.LeakStartTime.AddSeconds(-(_commonOperations.GetSeconds(analyzeRequest.AvgPeriod)));
                firstCycleDate = firstCycleDate.AddSeconds(-(_commonOperations.GetSeconds(structuredConfigData.HistoricalFrequency) * structuredConfigData.Persistence));
                

                string leakResultt = "Due to low FB and PR, it seems like there is no leak";
                AnalysisResult res = new AnalysisResult();
                res.ResultMessage = leakResultt;
                secondCycleStartDate = secondCycleStartDate.AddMinutes(-2);

                if (primaryCause == "FlowBalance")
                {
                    res = _fbanalysisService.FBAnalysis(vbsInfo, csvFileName, analyzeRequest, structuredConfigData, networkX.graph, secondCycleStartDate, csvResultsPath, firstCycleDate, ldTimes);

                }
                else if (primaryCause == "PackingRate")
                {

                    res = _prAnalysisService.PRAnalysis(vbsInfo, csvFileName, analyzeRequest, structuredConfigData, networkX.graph, secondCycleStartDate, csvResultsPath, firstCycleDate, ldTimes);

                }
                else if (primaryCause == "Both")
                {

                    res = _bothAnalysisService.BothAnalysis(vbsInfo, csvFileName, analyzeRequest, structuredConfigData, networkX.graph, secondCycleStartDate, csvResultsPath, firstCycleDate, ldTimes);

                }
                else if (primaryCause != "No Leak")
                {
                    return Ok(new { success = false, errorMessage = $"Error occured while calculating Primary Cause {primaryCause}" });
                }
                string leakInfo = $"Model: {analyzeRequest.Model}, VBS: {analyzeRequest.Vbs}, Avg.Period: {analyzeRequest.AvgPeriod}, Leak Size:{request.LeakSize}, Leak StartTime :{analyzeRequest.LeakStartTime.ToString()}, Leak EndTime:{analyzeRequest.LeakEndTime.ToString()}";

                _commonOperations.SaveData(res, leakInfo, csvResultsPath);
                await _leakAlarmsService.UpdateIsAnalyzedAsync(request.Id, 1);

                bool debugModeOn = Convert.ToBoolean(_configuration["DebugMode"]);
                return Ok(new { success = true , debugMode=debugModeOn});
            }
            catch (Exception ex)
            {
                return Ok(new { success = false, errorMessage = ex.Message.ToString() });

            }

        }


    }
}
